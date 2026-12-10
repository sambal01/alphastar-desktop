"use strict";
const test = require("node:test");
const assert = require("node:assert/strict");
const path = require("node:path");
const { inflateRawSync } = require("node:zlib");
const { pathToFileURL } = require("node:url");
const {
  validatePayload, exportFilename, buildWorkbook, buildPdfHtml, registerInventoryStockExports,
} = require("../inventory-stock-export");

const now = new Date("2026-11-10T01:00:00.000Z");
const supplyPayload = (format = "xlsx") => ({
  kind: "supply", format, rows: [
    { supplyId: "SUP-LOW", supply: "Gauze", category: "First aid", stock: 2, unit: "packs", reorder: 5, supplier: "Local supplier", location: "Cabinet A" },
    { supplyId: "SUP-OUT", supply: "Gloves", category: "PPE", stock: 0, unit: "boxes", reorder: 3, supplier: "", location: "" },
    { supplyId: "SUP-OK", supply: "Cotton", category: "First aid", stock: 20, unit: "packs", reorder: 5, supplier: "", location: "" },
  ],
});

function workbookEntries(buffer) {
  const entries = new Map();
  for (let offset = 0; offset < buffer.length && buffer.readUInt32LE(offset) === 0x04034b50;) {
    const compression = buffer.readUInt16LE(offset + 8), compressedSize = buffer.readUInt32LE(offset + 18);
    const nameLength = buffer.readUInt16LE(offset + 26), extraLength = buffer.readUInt16LE(offset + 28);
    const nameStart = offset + 30, dataStart = nameStart + nameLength + extraLength;
    const name = buffer.toString("utf8", nameStart, nameStart + nameLength);
    const compressed = buffer.subarray(dataStart, dataStart + compressedSize);
    entries.set(name, (compression === 8 ? inflateRawSync(compressed) : compressed).toString("utf8"));
    offset = dataStart + compressedSize;
  }
  return entries;
}

test("supply exports include all stock states and highlight only low/out-of-stock rows", () => {
  const input = validatePayload(supplyPayload());
  assert.equal(input.kind, "supply");
  assert.deepEqual(input.rows.map(row => row.status), ["Low Stock", "Out of Stock", "In Stock"]);
  assert.match(exportFilename("xlsx", now, "supply"), /^alphastar-inventory-supplies-.*\.xlsx$/);

  const entries = workbookEntries(buildWorkbook(input, now));
  const sheet = entries.get("xl/worksheets/sheet1.xml");
  assert.match(sheet, /Supply Inventory/);
  assert.match(sheet, /Supply Inventory - All Stock/);
  assert.match(sheet, /Supply ID/);
  assert.match(sheet, /SUP-LOW/);
  assert.match(sheet, /SUP-OUT/);
  assert.match(sheet, /SUP-OK/);
  for (const [row, style] of [[6, 6], [7, 7], [8, 4]]) {
    const cells = sheet.match(new RegExp('<row r="' + row + '"[^>]*>(.*?)</row>'))[1];
    assert.ok([...cells.matchAll(/<c [^>]*s="(\d+)"/g)].every(match => Number(match[1]) === style));
  }
  assert.match(entries.get("xl/styles.xml"), /fgColor rgb="FFFFF3CD"/);
  assert.match(entries.get("xl/styles.xml"), /fgColor rgb="FFFDE2E2"/);
  assert.match(sheet, /<pane xSplit="1" ySplit="5" topLeftCell="B6" activePane="bottomRight" state="frozen"\/>/);
  assert.match(sheet, /autoFilter ref="A5:I8"/);
  assert.doesNotMatch(sheet, /Scope:|only\.|Low and Out of Stock/);
  assert.doesNotMatch(sheet, /Generic Name|Expiry/);
  assert.match(sheet, /Supply Inventory/);

  const html = buildPdfHtml(supplyPayload("pdf"), now, "logo-data", "font-data");
  assert.match(html, /<h1>Supply Inventory<\/h1>/);
  assert.match(html, /Stock filter:<\/strong> All Stock/);
  assert.match(html, /SUP-OUT/);
  assert.match(html, /<tr class="low-stock">.*SUP-LOW/);
  assert.match(html, /<tr class="out-of-stock">.*SUP-OUT/);
  assert.match(html, /<tr class="in-stock">.*SUP-OK/);
  assert.doesNotMatch(html, /Scope:|only\.|Low and Out of Stock/);
  assert.doesNotMatch(html, /Generic Name|Expiry|Medicines/);
});

test("filtered exports label the selected status and reject mismatched stock", () => {
  const payload = supplyPayload();
  for (const [index, stockFilter, label] of [[0, "low_stock", "Low Stock"], [1, "out_of_stock", "Out of Stock"], [2, "in_stock", "In Stock"]]) {
    const filtered = { ...payload, stockFilter, rows: [payload.rows[index]] };
    const sheet = workbookEntries(buildWorkbook(filtered, now)).get("xl/worksheets/sheet1.xml");
    const html = buildPdfHtml({ ...filtered, format: "pdf" }, now, "logo", "font");
    assert.ok(sheet.includes(`Supply Inventory - ${label}`));
    assert.ok(html.includes(`Stock filter:</strong> ${label}`));
    assert.ok(exportFilename("xlsx", now, "supply", stockFilter).includes(stockFilter.replaceAll("_", "-")));
    assert.throws(() => validatePayload({ ...filtered, rows: payload.rows }), /no longer matches/);
  }
});

test("medicine export accepts in-stock rows and derives statuses from saved quantities", () => {
  const medicine = {
    format: "xlsx", rows: [{ medicineId: "MED-LOW", medicine: "Paracetamol", generic: "Acetaminophen", category: "None", stock: 1, unit: "tablets", reorder: 10, expiry: "2027-12-31", supplier: "Clinic", location: "Shelf 1" }],
  };
  assert.equal(validatePayload(medicine).kind, "medicine");
  medicine.rows = [11, 10, 0].map((stock, index) => ({ ...medicine.rows[0], medicineId: "MED-" + index, stock, status: "In Stock" }));
  assert.deepEqual(validatePayload(medicine).rows.map(row => row.status), ["In Stock", "Low Stock", "Out of Stock"]);
  const entries = workbookEntries(buildWorkbook(medicine, now));
  assert.match(entries.get("xl/worksheets/sheet1.xml"), /Medicine Inventory/);
  assert.match(entries.get("xl/worksheets/sheet1.xml"), /In Stock/);
  assert.match(entries.get("xl/workbook.xml"), /'Medicine Inventory'!\$5:\$5/);
  for (const stock of [-1, 1.5, NaN, null, "invalid"]) {
    assert.throws(() => validatePayload({ ...medicine, rows: [{ ...medicine.rows[0], stock }] }), /valid stock details/);
  }
  const html = buildPdfHtml({ ...medicine, format: "pdf" }, now, "logo", "font");
  assert.match(html, /<h1>Medicine Inventory<\/h1>/);
  assert.match(html, /class="in-stock"/);
  assert.match(html, /class="low-stock"/);
  assert.match(html, /class="out-of-stock"/);
});

test("desktop save dialog names the supply export clearly and allows the user to cancel", async () => {
  const trustedUrl = pathToFileURL(path.join(__dirname, "../src/index.html")).href;
  const webContents = { mainFrame: {}, getURL: () => trustedUrl };
  const mainWindow = { webContents };
  let handler, dialogOptions;
  const ipcMain = { removeHandler() {}, handle(channel, callback) { assert.equal(channel, "desktop:inventory-stock-export"); handler = callback; } };
  registerInventoryStockExports({ ipcMain, BrowserWindow: class {}, dialog: { async showSaveDialog(_window, options) { dialogOptions = options; return { canceled: true }; } } }, mainWindow);
  const result = await handler({ sender: webContents, senderFrame: webContents.mainFrame }, supplyPayload());
  assert.deepEqual(result, { canceled: true });
  assert.match(dialogOptions.title, /Supply Inventory.*Excel/);
  assert.match(dialogOptions.defaultPath, /supplies-.*\.xlsx$/);
});
