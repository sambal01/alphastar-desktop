"use strict";
const test = require("node:test"), assert = require("node:assert/strict"), fs = require("node:fs"), path = require("node:path"), vm = require("node:vm");
const source = fs.readFileSync(path.join(__dirname, "../src/app.js"), "utf8");
function appFunction(name) {
  const matches = [...source.matchAll(new RegExp("^(?:async )?function " + name + "\\(", "gm"))];
  const rest = source.slice(matches.at(-1).index); return rest.slice(0, rest.indexOf("\n}") + 2);
}
function fixture() {
  const payloads = [], notices = [], buttons = ["xlsx", "pdf"].map(format => ({ dataset: { patientAccountsExport: format }, setAttribute() {}, querySelector: () => ({ textContent: "" }) }));
  const c = vm.createContext({
    state: { screen: "app", page: "patients", role: "admin", search: "", filter: "all", firebase: { uid: "synthetic-admin", idToken: "fake" }, syncGeneration: 1 },
    data: { patients: [
      { id: "PAT-02", userId: "patient_two", name: "Zelda Active", email: "z@example.test", contact: "09000000002", lastActivityAt: new Date().toISOString(), accessStatus: "active", password: "NEVER-EXPORT" },
      { id: "PAT-01", userId: "patient_one", name: "Alpha Inactive", email: "a@example.test", contact: "09000000001", lastActivityAt: "2020-01-01T00:00:00.000Z", accessStatus: "active", medicalHistory: "NEVER-EXPORT" },
      { id: "PAT-03", userId: "patient_three", name: "Beta Disabled", accessStatus: "disabled", lastActivityAt: "invalid-date" },
      { id: "PAT-C-QA", clinicRecordId: "clinic_test", name: "Clinic only", email: "clinic@example.test" },
    ] }, document: { querySelectorAll: () => buttons }, esc: value => String(value ?? ""), initials: () => "SP", cap: value => value[0].toUpperCase() + value.slice(1), fmtDate: String, statusBadge: String,
    toast: (...args) => notices.push(args), window: { desktopBridge: { exportPatientAccounts: async payload => { payloads.push(payload); return { canceled: true }; } } },
  });
  for (const name of ["filteredPatientAccounts", "patientAccountsExportPayload", "syncPatientAccountsExportControls", "exportPatientAccounts", "renderPatients"]) vm.runInContext(appFunction(name), c);
  return { c, payloads, notices, buttons };
}
test("Patient Accounts exports the same sorted/filtered rows and six columns only, never Action or clinic-only records", () => {
  const { c } = fixture(), html = c.renderPatients();
  assert.match(html, /data-patient-accounts-export="xlsx"/); assert.match(html, /data-patient-accounts-export="pdf"/); assert.doesNotMatch(html, /<th>Action<\/th>|data-patient-access/);
  const payload = c.patientAccountsExportPayload("xlsx");
  assert.deepEqual(Array.from(payload.rows, row => row.patientId), ["PAT-01", "PAT-03", "PAT-02"]);
  assert.deepEqual(Object.keys(payload.rows[0]), ["patientId", "fullName", "email", "contact", "lastActivityAt", "status"]);
  assert.deepEqual(Array.from(payload.rows, row => row.status), ["inactive", "disabled", "active"]);
  assert.doesNotMatch(JSON.stringify(payload), /NEVER-EXPORT|userId|medicalHistory|password|[Aa]ction|PAT-C-QA/);
  assert.equal(payload.rows[1].lastActivityAt, ""); assert.equal(payload.rows[1].email, "");
  for (const [status, id] of [["active", "PAT-02"], ["inactive", "PAT-01"], ["disabled", "PAT-03"]]) {
    c.state.filter = status; const filtered = c.patientAccountsExportPayload("pdf");
    assert.equal(filtered.filters.status, status); assert.deepEqual(Array.from(filtered.rows, row => row.patientId), [id]);
    c.state.search = "no match"; assert.equal(c.patientAccountsExportPayload("pdf").rows.length, 0); c.state.search = "";
  }
  c.state.filter = "all"; c.state.search = "  ZELDA  "; assert.equal(c.patientAccountsExportPayload("pdf").rows[0].patientId, "PAT-02");
});
test("only Admin can export on Patient Accounts; wrong pages, sessions, formats, bridges and empty matches are blocked", async () => {
  for (const kind of ["staff", "patient", "page", "screen", "session", "format", "bridge", "empty"]) {
    const { c, payloads } = fixture();
    if (["staff", "patient"].includes(kind)) { c.state.role = kind; assert.doesNotMatch(c.renderPatients(), /data-patient-accounts-export/); }
    if (kind === "page") c.state.page = "records";
    if (kind === "screen") c.state.screen = "login";
    if (kind === "session") c.state.firebase = null;
    if (kind === "bridge") c.window.desktopBridge = null;
    if (kind === "empty") { c.state.search = "no match"; assert.match(c.renderPatients(), /data-patient-accounts-export="xlsx" disabled/); }
    assert.equal(await c.exportPatientAccounts(kind === "format" ? "csv" : "pdf"), false, kind); assert.equal(payloads.length, 0, kind);
  }
});
test("saved ISO activity timestamps display the same Manila calendar date as the downloads", () => {
  const { c } = fixture(); c.data.patients = [{ id: "PAT-TZ", name: "Timezone Patient", lastActivityAt: "2026-10-23T17:00:00.000Z" }];
  const html = c.renderPatients(); assert.match(html, /Oct 24, 2026/); assert.doesNotMatch(html, /Not recorded/);
  c.data.patients[0].lastActivityAt = "invalid-date"; assert.match(c.renderPatients(), /Not recorded/);
});
test("native cancellation, success and failure have truthful messages and restore both buttons", async () => {
  const { c, notices, buttons } = fixture();
  assert.equal(await c.exportPatientAccounts("pdf"), false); assert.equal(notices.length, 0);
  c.window.desktopBridge.exportPatientAccounts = async () => ({ ok: true, filename: "accounts.xlsx" });
  assert.equal(await c.exportPatientAccounts("xlsx"), true); assert.equal(notices.at(-1)[0], "Excel saved: accounts.xlsx");
  c.window.desktopBridge.exportPatientAccounts = async () => ({ ok: false, error: "Synthetic disk failure" });
  assert.equal(await c.exportPatientAccounts("pdf"), false); assert.deepEqual(notices.at(-1), ["Synthetic disk failure", "error"]);
  assert.ok(buttons.every(button => !button.disabled)); assert.equal(c.state.patientAccountsExportBusy, "");
});
test("duplicate clicks are blocked and a late export cannot report success to a different session", async () => {
  const { c, payloads, notices, buttons } = fixture(); let finish;
  c.window.desktopBridge.exportPatientAccounts = payload => { payloads.push(payload); return new Promise(resolve => { finish = resolve; }); };
  const pending = c.exportPatientAccounts("pdf"); assert.ok(buttons.every(button => button.disabled));
  assert.equal(await c.exportPatientAccounts("xlsx"), false); assert.equal(payloads.length, 1);
  c.state.firebase.uid = "different-admin"; c.state.syncGeneration++;
  finish({ ok: true, filename: "not-shown.pdf" }); assert.equal(await pending, false); assert.equal(notices.length, 0);
  assert.ok(buttons.every(button => !button.disabled));
});
