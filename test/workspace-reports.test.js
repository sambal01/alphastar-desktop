"use strict";
const { test } = require("node:test");
const assert = require("node:assert/strict");
const path = require("node:path");
const { EventEmitter } = require("node:events");
const { pathToFileURL } = require("node:url");
const Reports = require("../src/js/workspace-reports");
const { buildReportHtml, printReport, registerWorkspaceReports } = require("../workspace-reports-output");

const date = "2026-10-31T16:00:00.000Z";
const source = {
  patients: [{ id: "PAT-1", name: "Test Patient", clinicRecordId: "clinic-1", clinicRegisteredAt: date }],
  medicalRecords: ["smape", "mape"].map(type => ({
    id: type + "-1", examinationType: type, clinicEntered: true, clinicRecordId: "clinic-1",
    recordType: "patient_medical_record", submittedAt: date, status: "Pending",
    medicalHistory: { private: "MUST_NOT_EXPORT" },
  })),
  inventory: [{ name: "Synthetic Medicine", stock: 2, reorder: 3, unit: "Boxes" }],
  supplies: [{ name: "Synthetic Supplies", stock: 0, reorder: 1 }],
};
const visits = [{ serviceName: "Digital X-Ray", entries: [
  { patientName: "Test Patient", visitAt: date },
  { patientName: "October only", visitAt: "2026-10-31T15:59:59.000Z" },
] }];

test("the requested selection determines the only sections and rows emitted", () => {
  for (const id of Object.keys(Reports.definitions)) {
    const report = Reports.build(id, "2026-11", source, visits, date);
    assert.deepEqual(report.sections.map(section => section.id), [id]);
    assert.equal(report.sections[0].groups[0].rows.length, 1, id);
  }
  const medical = Reports.build("forms", "2026-11", source, visits, date);
  assert.deepEqual(medical.sections.map(section => section.id), ["smape", "mape"]);
  assert.doesNotMatch(JSON.stringify(medical), /MUST_NOT_EXPORT/);
  const all = Reports.build("all", "2026-11", source, visits, date);
  assert.equal(all.sections.length, 6);
  assert.deepEqual(all.sections[0].groups[0].rows[0], ["Test Patient", "Nov 1, 2026"]);
  const medicine = all.sections.find(section => section.id === "medicine").groups[0];
  const supplies = all.sections.find(section => section.id === "supplies").groups[0];
  assert.equal(Reports.columnsFor("medicine", medicine)[0], "Medicine ID");
  assert.deepEqual(medicine.rows[0], ["MED-001", "Synthetic Medicine", "", "2", "Boxes", "3", "Low stock"]);
  assert.equal(Reports.columnsFor("supplies", supplies)[0], "Supply ID");
  assert.deepEqual(supplies.rows[0].slice(0, 2), ["SUP 001", "Synthetic Supplies"]);
});

test("output HTML uses fixed columns and escapes patient and service values", () => {
  const report = Reports.build("visits", "2026-11", source,
    [{serviceName:"<Service>",entries:[{patientName:"<b>Test Patient</b>",visitAt:date}]}], date);
  const html = buildReportHtml(report, "");
  assert.match(html, /Patient Visit History \/ &lt;Service&gt;/);
  assert.match(html, /&lt;b&gt;Test Patient&lt;\/b&gt;/);
  assert.doesNotMatch(html, /<b>Test Patient|Medicine Stock|SMAPE/);
  report.sections.push(report.sections[0]);
  assert.throws(() => Reports.validate(report), /section/);
});

test("period filters use Manila dates and stock distinguishes quantities from movements", () => {
  const data = {
    ...source,
    transactions: [{ medicine: "Synthetic Medicine", mode: "add", quantity: 2, after: 2, date }],
    supplyTransactions: [{ supply: "Synthetic Supplies", mode: "remove", quantity: -1, after: 0, date: "2026-10-23" }],
  };
  const weekly = Reports.build("all", { kind: "weekly", anchor: "2026-11-01" }, data, visits, date);
  assert.deepEqual(weekly.period, { kind: "weekly", anchor: "2026-11-01", start: "2026-10-26", end: "2026-11-01" });
  assert.equal(weekly.sections[0].groups[0].rows.length, 2);
  const daily = Reports.build("all", { kind: "daily", anchor: "2026-11-01" }, data, visits, date);
  assert.equal(daily.sections[0].groups[0].rows.length, 1);
  assert.ok(daily.sections.slice(1, 4).every(section => section.groups[0].rows.length === 1));
  const stock = Reports.build("stock", { kind: "daily", anchor: "2026-11-01" }, data, [], date);
  assert.deepEqual(stock.sections.map(section => section.id), ["medicine", "supplies"]);
  assert.deepEqual(stock.sections[0].groups[1].rows[0], ["Synthetic Medicine", "Nov 1, 2026", "Added", "2", "2"]);
  assert.equal(stock.sections[1].groups[0].rows.length, 1);
  assert.equal(stock.sections[1].groups[1].rows.length, 0);
  assert.match(buildReportHtml(weekly, ""), /Oct 26, 2026 to Nov 1, 2026/);
  assert.throws(() => Reports.validate({ ...weekly, period: { ...weekly.period, end: "2026-11-02" } }), /dates do not match/);
});

test("confirmed printing opens the system dialog without preselecting an offline printer", async () => {
  const contents = new EventEmitter();
  let finish;
  contents.print = (options, callback) => {
    assert.deepEqual(options, { silent: false, pageSize: "A4", printBackground: true, landscape: false });
    finish = callback;
  };
  const printing = printReport(contents);
  finish(false, "Print job canceled");
  assert.deepEqual(await printing, { canceled: true });
  assert.equal(contents.listenerCount("destroyed"), 0);

  const failure = printReport(contents);
  finish(false, "EPSON L360 Series (Copy 1) is offline");
  await assert.rejects(failure, error => /Select an available printer/.test(error.message) && !error.message.includes("EPSON"));

  const closed = printReport(contents);
  contents.emit("destroyed");
  assert.deepEqual(await closed, { canceled: true });
});

test("detailed report IPC previews without touching printers and prints only after confirmation", async () => {
  const trustedUrl = pathToFileURL(path.join(__dirname, "../src/index.html")).href;
  const handlers = new Map();
  const contents = {
    mainFrame: {},
    getURL: () => trustedUrl,
    getPrintersAsync: () => assert.fail("Preview must not query printers"),
  };
  const event = { sender: contents, senderFrame: contents.mainFrame };
  let previews = 0, printDialogs = 0, destroyed = 0;
  const owner = { webContents: contents };
  class PrintWindow {
    constructor(options) {
      assert.equal(options.show, false);
      assert.equal(options.webPreferences.sandbox, true);
      this.webContents = Object.assign(new EventEmitter(), {
        setWindowOpenHandler() {},
        session: { webRequest: { onBeforeRequest() {} } },
        printToPDF(settings) {
          assert.equal(settings.pageSize, "A4");
          previews++;
          return Buffer.from("%PDF-synthetic");
        },
        print(settings, complete) {
          printDialogs++;
          assert.equal(options.parent, owner);
          assert.equal(settings.silent, false);
          assert.ok(!("deviceName" in settings));
          complete(true);
        },
      });
    }
    async loadURL(url) {
      const html = Buffer.from(url.split(",")[1], "base64").toString("utf8");
      assert.match(html, /Digital X-Ray/);
    }
    isDestroyed() { return false; }
    destroy() { destroyed++; }
  }
  registerWorkspaceReports({
    ipcMain: {
      removeHandler: name => handlers.delete(name),
      handle: (name, handler) => handlers.set(name, handler),
    },
    BrowserWindow: PrintWindow,
    dialog: { showSaveDialog: () => assert.fail("Print must not open a save dialog") },
  }, owner);
  const print = handlers.get("desktop:workspace-report-output");
  const request = { action: "print", report: Reports.build("visits", "2026-11", source, visits, date) };
  await assert.rejects(print({ ...event, sender: { ...contents } }, request), /Untrusted/);
  await assert.rejects(print({ ...event, senderFrame: {} }, request), /Untrusted/);
  contents.getURL = () => "https://example.invalid";
  await assert.rejects(print(event, request), /Untrusted/);
  contents.getURL = () => trustedUrl;
  assert.equal((await print(event, { ...request, report: {} })).ok, false);
  assert.deepEqual(await print(event, request), { ok: true, previewPdf: Buffer.from("%PDF-synthetic") });
  assert.equal(previews, 1);
  assert.equal(printDialogs, 0);
  assert.deepEqual(await print(event, { ...request, confirmPrint: true }), { ok: true });
  assert.equal(printDialogs, 1);
  assert.equal(destroyed, 2);
});
