"use strict";
const test = require("node:test"), assert = require("node:assert/strict"), fs = require("node:fs/promises"), path = require("node:path"), { pathToFileURL } = require("node:url");
const { validatePayload, exportFilename, buildPdfHtml, createQueueDetailPdf, registerQueueDetailPdf } = require("../queue-detail-pdf");
const record = { queueNo: 'A-013', patientName: 'Synthetic Patient', service: 'ECG', status: 'cancelled', date: 'Oct 24, 2026', time: '08:00 AM', estimatedWait: '0 minutes', floor: '2nd Floor', room: 'Room 01', nextService: 'No next service' };
test('queue detail PDF whitelists visible values, escapes untrusted text and contains no UI actions/secrets', () => {
  const input = { record: { ...record, patientName: '<script>literal</script>', userId: 'SECRET-UID', password: 'SECRET-PASSWORD', medicalHistory: 'SECRET-SMPE' } };
  assert.deepEqual(Object.keys(validatePayload(input).record), Object.keys(record));
  const html = buildPdfHtml(input, new Date('2026-10-24T08:00:00Z'), 'logo', 'font');
  assert.match(html, /&lt;script&gt;/); assert.match(html, /Oct 24, 2026/); assert.match(html, /08:00 AM/);
  assert.doesNotMatch(html, /<script>|SECRET-|<button|Return to Waiting|No actions are/); assert.match(html, /size:A4 portrait/);
  for (const input of [null, {}, { record: [] }, { record: { ...record, room: {} } }, { record: { ...record, patientName: 'x'.repeat(501) } }]) assert.throws(() => validatePayload(input));
  assert.match(exportFilename({ queueNo: '../../A-013' }, new Date('2026-10-23T16:00:00Z')), /^alphastar-queue-A-013-2026-10-24/);
});
test('queue detail PDF renders in an offline hidden sandbox and closes its window', async () => {
  let destroyed = false, filter, options, html;
  class PdfWindow {
    constructor(settings) { assert.equal(settings.show, false); assert.equal(settings.webPreferences.javascript, false); assert.equal(settings.webPreferences.sandbox, true);
      this.webContents = { setWindowOpenHandler() {}, session: { webRequest: { onBeforeRequest(fn) { filter = fn; } } }, on() {}, async printToPDF(value) { options = value; return Buffer.from('%PDF-synthetic'); } }; }
    async loadURL(url) { html = decodeURIComponent(url.split('charset=utf-8,')[1]); }
    isDestroyed() { return destroyed; } destroy() { destroyed = true; }
  }
  await createQueueDetailPdf(PdfWindow, { record }); assert.equal(destroyed, true); assert.equal(options.landscape, false); assert.equal(options.pageSize, 'A4');
  assert.match(options.footerTemplate, /Confidential Queue Details/); assert.match(html, /Queue Details/);
  filter({ url: 'https://example.invalid' }, value => assert.equal(value.cancel, true)); filter({ url: 'data:image/png;base64,abc' }, value => assert.equal(value.cancel, false));
});
function native(choice = { canceled: true }) {
  let handler, calls = 0;
  const frame = {}, contents = { mainFrame: frame, getURL: () => pathToFileURL(path.join(__dirname, '../src/index.html')).href };
  registerQueueDetailPdf({ ipcMain: { removeHandler() {}, handle(name, fn) { assert.equal(name, 'desktop:queue-detail-pdf'); handler = fn; } }, BrowserWindow: class { constructor() { throw Error('Unexpected PDF render'); } },
    dialog: { async showSaveDialog(_window, options) { calls++; assert.deepEqual(options.filters, [{ name: 'PDF document', extensions: ['pdf'] }]); return typeof choice === 'function' ? choice() : choice; } } }, { webContents: contents });
  return { invoke: (input = { record }, event = { sender: contents, senderFrame: frame }) => handler(event, input), contents, frame, calls: () => calls };
}
test('native queue export validates before Save, honors Cancel, prevents duplicate dialogs and rejects other origins/frames', async () => {
  const f = native(); assert.deepEqual(await f.invoke(), { canceled: true }); assert.equal((await f.invoke({})).ok, false); assert.equal(f.calls(), 1);
  await assert.rejects(f.invoke({ record }, { sender: {}, senderFrame: f.frame }), /Untrusted/); await assert.rejects(f.invoke({ record }, { sender: f.contents, senderFrame: {} }), /Untrusted/);
  f.contents.getURL = () => 'https://example.invalid'; await assert.rejects(f.invoke(), /Untrusted/);
  let finish; const busy = native(() => new Promise(resolve => { finish = resolve; })), one = busy.invoke(); assert.match((await busy.invoke()).error, /already open/); finish({ canceled: true }); await one;
  assert.match((await native({ canceled: false, filePath: 'wrong.xlsx' }).invoke()).error, /\.pdf filename/);
});
test('main and preload register a separate single-queue PDF bridge', async () => {
  assert.match(await fs.readFile(path.join(__dirname, '../main.js'), 'utf8'), /registerQueueDetailPdf\(\{ ipcMain, BrowserWindow, dialog \}, mainWindow\)/);
  assert.match(await fs.readFile(path.join(__dirname, '../preload.js'), 'utf8'), /exportQueueDetailPdf:.*desktop:queue-detail-pdf/);
});
