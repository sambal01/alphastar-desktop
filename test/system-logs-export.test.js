"use strict";
const test = require("node:test"), assert = require("node:assert/strict");
const fs = require("node:fs/promises"), os = require("node:os"), path = require("node:path"), { inflateRawSync } = require("node:zlib"), { pathToFileURL } = require("node:url");
const { validatePayload, buildSystemLogWorkbook, createSystemLogPdf, registerSystemLogExports, exportFilename, MAX_ROWS } = require("../system-logs-export");
const row = { id: "LOG-TEST", actorName: "Synthetic Admin", actorEmail: "synthetic@example.invalid", actorRole: "admin", actionLabel: "Account Updated", summary: "Updated the clinic profile.", source: "desktop", status: "success", createdAt: "2026-10-21T01:20:30Z" };
const payload = (patch = {}) => ({ format: "xlsx", rows: [row], filters: { role: "admin", search: "clinic" }, ...patch });
function entries(buffer) {
  const result = {}; let offset = 0;
  while (buffer.readUInt32LE(offset) === 0x04034b50) {
    const size = buffer.readUInt32LE(offset + 18), nameLength = buffer.readUInt16LE(offset + 26), extra = buffer.readUInt16LE(offset + 28);
    const name = buffer.subarray(offset + 30, offset + 30 + nameLength).toString(), start = offset + 30 + nameLength + extra;
    result[name] = inflateRawSync(buffer.subarray(start, start + size)).toString(); offset = start + size;
  }
  return result;
}
test("Excel is a real styled XLSX with typed dates, filters, frozen headers and complete records", () => {
  const workbook = buildSystemLogWorkbook(payload(), new Date("2026-10-21T01:00:00Z"));
  assert.equal(workbook.subarray(0, 2).toString(), "PK");
  const files = entries(workbook), sheet = files["xl/worksheets/sheet1.xml"];
  assert.match(files["[Content_Types].xml"], /spreadsheetml.sheet.main/);
  assert.match(sheet, /autoFilter ref="A7:I8"/); assert.match(sheet, /state="frozen"/); assert.match(sheet, /showGridLines="0"/);
  assert.match(sheet, /Synthetic Admin/); assert.match(sheet, /Filters: Search: clinic; Role: Admin/);
  assert.match(sheet, /<c r="A8" s="6"><v>[0-9.]+<\/v>/); assert.match(files["xl/styles.xml"], /yyyy-mm-dd hh:mm:ss/);
  assert.equal(Number(sheet.match(/<c r="A8"[^>]*><v>([^<]+)/)[1]), Date.parse(row.createdAt) / 86400000 + 25569 + 8 / 24);
});
test("log content stays literal text, escapes markup, and never exports hidden security details", () => {
  const input = payload({ rows: [{ ...row, actorName: '=HYPERLINK("https://example.invalid")', summary: '<script>bad()</script> & Ñandú', details: { password: "NEVER-EXPORT", otp: "654321" } }] });
  const files = entries(buildSystemLogWorkbook(input)), xml = files["xl/worksheets/sheet1.xml"];
  assert.match(xml, /t="inlineStr".*=HYPERLINK/); assert.doesNotMatch(xml, /<f>|<script>|NEVER-EXPORT|654321|externalLink/);
  assert.match(xml, /&lt;script&gt;bad\(\)&lt;\/script&gt; &amp; Ñandú/);
  assert.deepEqual(Object.keys(validatePayload(input).rows[0]).sort(), Object.keys(row).sort());
});
test("invalid, empty, oversized and unexpected export data is rejected instead of silently truncated", () => {
  for (const input of [null, payload({ format: "csv" }), payload({ rows: [] }), payload({ rows: Array(MAX_ROWS + 1).fill(row) }), payload({ rows: [{ ...row, actorName: {} }] }), payload({ rows: [{ ...row, summary: "x".repeat(5001) }] })]) assert.throws(() => validatePayload(input));
  const files = entries(buildSystemLogWorkbook(payload({ rows: [{ ...row, createdAt: "invalid", summary: "Missing date" }] })));
  assert.match(files["xl/worksheets/sheet1.xml"], /Missing date/); assert.doesNotMatch(files["xl/worksheets/sheet1.xml"], /NaN/);
  for (const [section, title] of [["desktop", "Desktop Logs"], ["mobile", "Mobile Logs"], ["activity", "Activity Logs"]]) {
    for (const format of ["pdf", "xlsx"]) {
      assert.equal(exportFilename(format, new Date("2026-11-23T22:36:02Z"), section), `alphastar-system-logs-${title}-2026-11-24-06-36-02.${format}`);
    }
  }
});
function nativeFixture(choice = { canceled: true }) {
  let handler, dialogCalls = 0;
  const frame = {}, contents = { mainFrame: frame, getURL: () => pathToFileURL(path.join(__dirname, "../src/index.html")).href };
  registerSystemLogExports({ ipcMain: { removeHandler() {}, handle: (_, fn) => { handler = fn; } }, BrowserWindow: class { constructor() { throw new Error("Unexpected PDF generation"); } },
    dialog: { showSaveDialog: async (_, options) => { dialogCalls++; assert.deepEqual(options.filters, [{ name: "Excel workbook", extensions: ["xlsx"] }]); return typeof choice === "function" ? choice() : choice; } } }, { webContents: contents });
  return { invoke: (input = payload(), event = { sender: contents, senderFrame: frame }) => handler(event, input), contents, frame, calls: () => dialogCalls };
}
test("Cancel creates no file, while a successful native Excel download writes the real workbook", async () => {
  const canceled = nativeFixture(); assert.deepEqual(await canceled.invoke(), { canceled: true });
  const dir = await fs.mkdtemp(path.join(os.tmpdir(), "alphastar-log-export-")), file = path.join(dir, "system-logs.xlsx");
  try { const f = nativeFixture({ canceled: false, filePath: file }); const saved = await f.invoke(); assert.equal(saved.ok, true); assert.equal(saved.filename, "system-logs.xlsx"); assert.ok(entries(await fs.readFile(file))["xl/workbook.xml"]); }
  finally { await fs.rm(file, { force: true }); await fs.rmdir(dir); }
});
test("untrusted windows, subframes and navigated origins cannot invoke native exports", async () => {
  const f = nativeFixture();
  await assert.rejects(f.invoke(payload(), { sender: {}, senderFrame: f.frame }), /Untrusted/);
  await assert.rejects(f.invoke(payload(), { sender: f.contents, senderFrame: {} }), /Untrusted/);
  f.contents.getURL = () => "https://example.invalid"; await assert.rejects(f.invoke(), /Untrusted/); assert.equal(f.calls(), 0);
});
test("invalid requests never open a Save dialog, and mismatched filename extensions never write", async () => {
  const f = nativeFixture({ canceled: false, filePath: "wrong.pdf" });
  assert.equal((await f.invoke(payload({ rows: [] }))).ok, false); assert.equal(f.calls(), 0);
  assert.match((await f.invoke()).error, /\.xlsx filename/);
});
test("duplicate export requests open only one dialog and cancellation releases the lock", async () => {
  let finish; const f = nativeFixture(() => new Promise(resolve => { finish = resolve; }));
  const first = f.invoke(); assert.match((await f.invoke()).error, /already open/); assert.equal(f.calls(), 1);
  finish({ canceled: true }); await first; const next = f.invoke(); finish({ canceled: true }); await next; assert.equal(f.calls(), 2);
});
test("PDF rendering is offline, sandboxed, escaped, paginated and landscape A4", async () => {
  let html, options, destroyed = false, filter;
  class PdfWindow {
    constructor(settings) { assert.equal(settings.show, false); assert.equal(settings.webPreferences.sandbox, true); assert.equal(settings.webPreferences.javascript, false);
      this.webContents = { setWindowOpenHandler: fn => assert.deepEqual(fn(), { action: "deny" }), session: { webRequest: { onBeforeRequest: fn => { filter = fn; } } }, on() {}, printToPDF: async settings => { options = settings; return Buffer.from("%PDF-synthetic"); } }; }
    async loadURL(url) { html = decodeURIComponent(url.split("charset=utf-8,")[1]); }
    isDestroyed() { return destroyed; } destroy() { destroyed = true; }
  }
  const bytes = await createSystemLogPdf(PdfWindow, payload({ format: "pdf", rows: [{ ...row, summary: "<script>never()</script>" }] }));
  assert.equal(bytes.toString(), "%PDF-synthetic"); assert.equal(destroyed, true); assert.equal(options.pageSize, "A4"); assert.equal(options.landscape, true);
  assert.match(html, /&lt;script&gt;never\(\)&lt;\/script&gt;/); assert.doesNotMatch(html, /<script>|src="https?:/);
  assert.match(html, /src="data:image\/png;base64/); assert.match(html, /display:table-header-group/); assert.match(options.footerTemplate, /pageNumber.*totalPages/);
  filter({ url: "https://example.invalid" }, result => assert.equal(result.cancel, true)); filter({ url: "file:///private" }, result => assert.equal(result.cancel, true)); filter({ url: "data:font/ttf;base64,test" }, result => assert.equal(result.cancel, false));
});
