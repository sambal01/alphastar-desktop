"use strict";
const test = require("node:test"), assert = require("node:assert/strict"), fs = require("node:fs/promises"), path = require("node:path"), os = require("node:os");
const { inflateRawSync } = require("node:zlib"), { pathToFileURL } = require("node:url");
const { MAX_ROWS, validatePayload, filterSummary, exportFilename, buildPatientAccountsWorkbook, buildPdfHtml, createPatientAccountsPdf, registerPatientAccountsExports } = require("../patient-accounts-export");
const row = { patientId: "PAT-0001", fullName: "Synthetic Patient", email: "synthetic@example.test", contact: "09000000001", lastActivityAt: "2026-10-23T17:00:00.000Z", status: "active" };
const payload = (patch = {}) => ({ format: "xlsx", rows: [row], filters: { search: "Synthetic", status: "all" }, ...patch });
function entries(buffer) {
  const files = {}; let offset = 0;
  while (buffer.readUInt32LE(offset) === 0x04034b50) {
    const size = buffer.readUInt32LE(offset + 18), n = buffer.readUInt16LE(offset + 26), extra = buffer.readUInt16LE(offset + 28), name = buffer.subarray(offset + 30, offset + 30 + n).toString(), start = offset + 30 + n + extra;
    files[name] = inflateRawSync(buffer.subarray(start, start + size)).toString(); offset = start + size;
  }
  return files;
}
test("Patient Accounts XLSX has exactly six headers, no Action, literal IDs/phones and typed Manila activity dates", () => {
  const files = entries(buildPatientAccountsWorkbook(payload({ rows: [row, { ...row, patientId: "PAT-0002", lastActivityAt: "", status: "disabled" }] }))), sheet = files["xl/worksheets/sheet1.xml"];
  assert.match(files["xl/workbook.xml"], /sheet name="Patient Accounts"/); assert.match(files["xl/workbook.xml"], /Print_Titles/);
  const headings = sheet.match(/<row r="7"[\s\S]*?<\/row>/)[0];
  for (const label of ["Patient ID", "Full Name", "Email", "Contact", "Last Mobile Activity", "Status"]) assert.ok(headings.includes(label));
  assert.equal((headings.match(/<c /g) || []).length, 6); assert.doesNotMatch(headings, /Action/);
  assert.match(sheet, /autoFilter ref="A7:F9"/); assert.match(sheet, /xSplit="2" ySplit="7"/);
  assert.match(sheet, /<c r="A8"[^>]*t="inlineStr"/); assert.match(sheet, /<c r="D8"[^>]*t="inlineStr"[^>]*>[\s\S]*?09000000001/);
  const serial = Number(sheet.match(/<c r="E8"[^>]*><v>([^<]+)<\/v>/)[1]);
  assert.equal(serial, (Date.parse(row.lastActivityAt) + 8 * 3600000) / 86400000 + 25569);
  assert.match(sheet, /<c r="E9"[^>]*t="inlineStr"[\s\S]*?Not recorded/); assert.match(sheet, /Disabled/);
  assert.match(files["xl/styles.xml"], /formatCode="mmm d, yyyy"/); assert.match(sheet, /orientation="landscape"/);
});
test("whitelisting excludes Action, buttons, login/security/medical fields and escapes formula/XML-like strings", () => {
  const input = payload({ rows: [{ ...row, fullName: '=HYPERLINK("https://example.invalid")', email: '<script>literal</script>', action: "SECRET-ACTION", userId: "SECRET-UID", password: "SECRET-PASSWORD", medicalHistory: "SECRET-SMPE" }] });
  assert.deepEqual(Object.keys(validatePayload(input).rows[0]), Object.keys(row));
  const files = entries(buildPatientAccountsWorkbook(input)), content = Object.values(files).join();
  assert.match(content, /t="inlineStr".*=HYPERLINK/); assert.match(content, /&lt;script&gt;/); assert.doesNotMatch(content, /<f>|SECRET-|externalLink|<script>/);
  const html = buildPdfHtml(input, new Date(), "logo", "font");
  assert.match(html, /&lt;script&gt;/); assert.doesNotMatch(html, /<th>Action<\/th>|SECRET-|<button|<script>/);
  assert.match(html, /Oct 24, 2026/);
});
test("filter metadata matches search/status; unknown/empty/oversized/malformed exports fail without dropping rows", () => {
  assert.equal(filterSummary({}), "All loaded patient accounts");
  assert.equal(filterSummary({ search: "Synthetic", status: "disabled" }), "Search: Synthetic; Status: Disabled");
  assert.match(exportFilename("pdf", new Date("2026-10-23T16:02:03Z")), /2026-10-24-00-02-03.pdf/);
  for (const input of [null, payload({ format: "csv" }), payload({ rows: [] }), payload({ rows: Array(MAX_ROWS + 1).fill(row) }), payload({ rows: [null] }), payload({ rows: [{ ...row, email: {} }] }), payload({ rows: [{ ...row, fullName: "x".repeat(501) }] }), payload({ rows: [{ ...row, status: "administrator" }] }), payload({ rows: [{ ...row, lastActivityAt: "not-a-date" }] }), payload({ filters: { status: "unknown" } })]) assert.throws(() => validatePayload(input));
});
function native(choice = { canceled: true }) {
  let handler, calls = 0; const frame = {}, contents = { mainFrame: frame, getURL: () => pathToFileURL(path.join(__dirname, "../src/index.html")).href };
  registerPatientAccountsExports({ ipcMain: { removeHandler() {}, handle(name, fn) { assert.equal(name, "desktop:patient-accounts-export"); handler = fn; } },
    BrowserWindow: class { constructor() { throw Error("Unexpected PDF generation"); } },
    dialog: { async showSaveDialog(_win, options) { calls++; assert.match(options.title, /Export Patient Accounts to/); assert.deepEqual(options.properties, ["showOverwriteConfirmation"]); return typeof choice === "function" ? choice() : choice; } },
  }, { webContents: contents });
  return { invoke: (input = payload(), event = { sender: contents, senderFrame: frame }) => handler(event, input), contents, frame, calls: () => calls };
}
test("Cancel writes nothing; explicit native Save creates real XLSX and extension/disk failures stay failures", async () => {
  const dir = await fs.mkdtemp(path.join(os.tmpdir(), "alphastar-patient-accounts-test-")), file = path.join(dir, "accounts.xlsx");
  try {
    assert.deepEqual(await native().invoke(), { canceled: true }); assert.deepEqual(await fs.readdir(dir), []);
    assert.equal((await native({ canceled: false, filePath: file }).invoke()).ok, true); assert.ok(entries(await fs.readFile(file))["xl/workbook.xml"]);
    assert.match((await native({ canceled: false, filePath: path.join(dir, "wrong.pdf") }).invoke()).error, /\.xlsx filename/);
    const failed = await native({ canceled: false, filePath: path.join(dir, "missing", "accounts.xlsx") }).invoke(); assert.equal(failed.ok, false); assert.doesNotMatch(failed.error, /ENOENT|C:\\/);
  } finally { await fs.rm(file, { force: true }); await fs.rmdir(dir); }
});
test("native IPC rejects other windows, subframes, navigated origins, empty data and duplicate dialogs", async () => {
  const f = native(); await assert.rejects(f.invoke(payload(), { sender: {}, senderFrame: f.frame }), /Untrusted/);
  await assert.rejects(f.invoke(payload(), { sender: f.contents, senderFrame: {} }), /Untrusted/);
  f.contents.getURL = () => "https://example.invalid"; await assert.rejects(f.invoke(), /Untrusted/); assert.equal(f.calls(), 0);
  const empty = native(); assert.equal((await empty.invoke(payload({ rows: [] }))).ok, false); assert.equal(empty.calls(), 0);
  let finish; const busy = native(() => new Promise(resolve => { finish = resolve; })), one = busy.invoke();
  assert.match((await busy.invoke()).error, /already open/); assert.equal(busy.calls(), 1); finish({ canceled: true }); await one;
  const retry = busy.invoke(); assert.equal(busy.calls(), 2); finish({ canceled: true }); assert.deepEqual(await retry, { canceled: true });
});
test("PDF uses only six columns in an offline sandbox, repeats headers and closes its hidden window", async () => {
  let html, settings, filter, destroyed = false;
  class PdfWindow {
    constructor(options) { assert.equal(options.show, false); assert.equal(options.webPreferences.sandbox, true); assert.equal(options.webPreferences.javascript, false);
      this.webContents = { setWindowOpenHandler() {}, session: { webRequest: { onBeforeRequest(fn) { filter = fn; } } }, on() {}, async printToPDF(options) { settings = options; return Buffer.from("%PDF-test"); } }; }
    async loadURL(url) { html = decodeURIComponent(url.split("charset=utf-8,")[1]); }
    isDestroyed() { return destroyed; } destroy() { destroyed = true; }
  }
  await createPatientAccountsPdf(PdfWindow, payload({ format: "pdf" }));
  assert.equal(settings.pageSize, "A4"); assert.equal(settings.landscape, true); assert.equal(destroyed, true);
  assert.match(settings.footerTemplate, /Confidential Patient Accounts/); assert.match(settings.footerTemplate, /pageNumber/);
  assert.match(html, /thead\{display:table-header-group\}/); assert.equal((html.match(/<th>/g) || []).length, 6); assert.doesNotMatch(html, /<th>Action<\/th>/);
  filter({ url: "https://example.invalid" }, reply => assert.equal(reply.cancel, true)); filter({ url: "data:image/png;base64,test" }, reply => assert.equal(reply.cancel, false));
});
test("preload and main wire the separate Patient Accounts export bridge", async () => {
  assert.match(await fs.readFile(path.join(__dirname, "../preload.js"), "utf8"), /exportPatientAccounts:.*ipcRenderer.invoke\("desktop:patient-accounts-export", payload\)/);
  assert.match(await fs.readFile(path.join(__dirname, "../main.js"), "utf8"), /registerPatientAccountsExports\(\{ ipcMain, BrowserWindow, dialog \}, mainWindow\)/);
});
