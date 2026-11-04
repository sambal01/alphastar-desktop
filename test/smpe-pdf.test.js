const test = require("node:test");
const assert = require("node:assert/strict");
const path = require("node:path");
const { pathToFileURL } = require("node:url");
const { registerSmpePdf, createSmpePdf } = require("../smpe-pdf");
function fixture(dialogResult = { canceled: true }) {
  let handler, calls = 0;
  const mainFrame = {};
  const webContents = { mainFrame, getURL: () => pathToFileURL(path.join(__dirname, "../src/index.html")).href };
  registerSmpePdf({ ipcMain: { removeHandler: () => {}, handle: (_, callback) => { handler = callback; } },
    BrowserWindow: class { constructor() { throw new Error("No PDF should be rendered after cancellation."); } },
    dialog: { showSaveDialog: async (_, options) => {
      calls++; assert.equal(options.defaultPath, "SMAPE-TEST-revision-1.pdf");
      assert.deepEqual(options.filters, [{ name: "PDF document", extensions: ["pdf"] }]);
      return typeof dialogResult === "function" ? dialogResult() : dialogResult;
    } } }, { webContents });
  const payload = { record: { id: "test", userId: "patient", patientSubmitted: true, recordType: "patient_medical_record", medicalRecordId: "SMPE-TEST", personalBackground: { firstName: "Synthetic" } } };
  return { invoke: (event = { sender: webContents, senderFrame: mainFrame }, input = payload) => handler(event, input),
    calls: () => calls, webContents, mainFrame };
}
test("native PDF cancellation returns without creating a document or writing a file", async () => {
  const f = fixture(); assert.deepEqual(await f.invoke(), { canceled: true }); assert.equal(f.calls(), 1);
});
test("untrusted windows, subframes and navigated renderer origins cannot export medical data", async () => {
  const f = fixture();
  await assert.rejects(f.invoke({ sender: {}, senderFrame: f.mainFrame }), /Untrusted/);
  await assert.rejects(f.invoke({ sender: f.webContents, senderFrame: {} }), /Untrusted/);
  f.webContents.getURL = () => "https://example.invalid/";
  await assert.rejects(f.invoke(), /Untrusted/);
  assert.equal(f.calls(), 0);
});
test("invalid PDF data never opens the Save dialog and does not expose internal failures", async () => {
  const f = fixture();
  const response = await f.invoke(undefined, { record: { patientSubmitted: true, recordType: "patient_medical_record", userId: "patient", personalBackground: { firstName: {} } } });
  assert.equal(response.ok, false); assert.equal(f.calls(), 0);
  assert.ok(!response.error.includes("metadata"));
});
test("duplicate export clicks open one native Save dialog at a time", async () => {
  let complete;
  const f = fixture(() => new Promise(resolve => { complete = resolve; }));
  const first = f.invoke();
  const second = await f.invoke();
  assert.equal(second.ok, false); assert.match(second.error, /already open/); assert.equal(f.calls(), 1);
  complete({ canceled: true }); assert.deepEqual(await first, { canceled: true });
  const third = f.invoke(); complete({ canceled: true }); await third; assert.equal(f.calls(), 2);
});

test("native PDF embeds the bundled form offline and keeps fixed A4 output and sandbox protections", async () => {
  let html, options, destroyed = false, requestFilter;
  class PdfWindow {
    constructor(settings) {
      assert.equal(settings.show, false);
      assert.equal(settings.webPreferences.javascript, false);
      assert.equal(settings.webPreferences.sandbox, true);
      this.webContents = { setWindowOpenHandler: fn => assert.deepEqual(fn(), { action: 'deny' }),
        session: { webRequest: { onBeforeRequest: fn => { requestFilter = fn; } } }, on: () => {},
        printToPDF: async settings => { options = settings; return Buffer.from('%PDF-test'); } };
    }
    async loadURL(url) { html = decodeURIComponent(url.split('charset=utf-8,')[1]); }
    isDestroyed() { return destroyed; }
    destroy() { destroyed = true; }
  }
  const bytes = await createSmpePdf(PdfWindow, { record: { id: 'test', userId: 'test-patient', patientSubmitted: true, recordType: 'patient_medical_record', personalBackground: { firstName: 'Fictional' } } });
  assert.equal(bytes.toString(), '%PDF-test'); assert.equal(destroyed, true);
  assert.match(html, /src="data:image\/jpeg;base64,\/9j\//);
  assert.doesNotMatch(html, /src="(?:file:|https?:|\.\/)/);
  assert.match(html, /aria-label="SMAPE form"/);assert.equal(options.displayHeaderFooter,false);assert.equal(options.footerTemplate,undefined); assert.doesNotMatch(html, /SMPE Record Details|class="smpe-continuation"/);
  assert.equal(options.pageSize, 'A4'); assert.equal(options.preferCSSPageSize, true);
  requestFilter({ url: 'https://example.test/' }, result => assert.equal(result.cancel, true));
  requestFilter({ url: 'file:///private' }, result => assert.equal(result.cancel, true));
  requestFilter({ url: 'data:image/jpeg;base64,/9j/' }, result => assert.equal(result.cancel, false));
});
