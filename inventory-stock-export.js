"use strict";
const fs = require("node:fs/promises");
const path = require("node:path");
const { pathToFileURL } = require("node:url");
const { tablePackage: { zip, stringCell, escape, displayDate } } = require("./system-logs-export");

const MAX_ROWS = 10000;
const medicineColumns = [
  ["medicineId", "Medicine ID", 20], ["medicine", "Medicine", 28],
  ["generic", "Generic Name", 28], ["category", "Category", 18],
  ["stock", "Stock", 12], ["unit", "Unit", 14], ["reorder", "Reorder Level", 15],
  ["expiry", "Expiry", 18], ["supplier", "Supplier", 28],
  ["location", "Storage Location", 28], ["status", "Status", 18],
];
const supplyColumns = [
  ["supplyId", "Supply ID", 20], ["supply", "Supply", 28], ["category", "Category", 18],
  ["stock", "Stock", 12], ["unit", "Unit", 14], ["reorder", "Reorder Level", 15],
  ["supplier", "Supplier", 28], ["location", "Storage Location", 28], ["status", "Status", 18],
];
const exportKinds = {
  medicine: { plural: "Medicines", title: "Medicine Inventory", collection: "Medicine Inventory", id: "medicineId", item: "medicine", columns: medicineColumns },
  supply: { plural: "Supplies", title: "Supply Inventory", collection: "Supply Inventory", id: "supplyId", item: "supply", columns: supplyColumns },
};
const stockFilterLabels = Object.freeze({
  all: "All Stock", in_stock: "In Stock", low_stock: "Low Stock", out_of_stock: "Out of Stock",
});
const invalid = message => Object.assign(new Error(message), { code: "INVENTORY_STOCK_EXPORT_INPUT" });

function text(value, max = 300) {
  if (value === undefined || value === null) return "";
  if (typeof value !== "string" || value.length > max) throw invalid("An inventory item is invalid or too large. Try again.");
  return value.replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f\ufffe\uffff]/g, "");
}

function quantity(value) {
  const number = typeof value === "number" ? value : typeof value === "string" && /^\d{1,9}$/.test(value) ? Number(value) : NaN;
  return Number.isSafeInteger(number) && number >= 0 ? number : null;
}

function validatePayload(payload) {
  if (!payload || !["xlsx", "pdf"].includes(payload.format) || !Array.isArray(payload.rows) || !payload.rows.length) {
    throw invalid("There are no inventory records to export, or the format is invalid.");
  }
  const kind = payload.kind === undefined ? "medicine" : payload.kind;
  const config = exportKinds[kind];
  if (!config) throw invalid("Choose a supported inventory type to export.");
  const stockFilter = payload.stockFilter ?? "all";
  if (typeof stockFilter !== "string" || !Object.hasOwn(stockFilterLabels, stockFilter)) throw invalid("Choose a supported stock filter to export.");
  if (payload.rows.length > MAX_ROWS || JSON.stringify(payload).length > 8 * 1024 * 1024) {
    throw invalid("Export up to 10,000 inventory records at once.");
  }
  const rows = payload.rows.map(row => {
    if (!row || typeof row !== "object" || Array.isArray(row)) throw invalid("An inventory item is invalid.");
    const stock = quantity(row.stock), reorder = quantity(row.reorder);
    if (!row[config.id] || stock === null || reorder === null) throw invalid("An inventory item is missing valid stock details.");
    const statusKey = stock === 0 ? "out_of_stock" : stock <= reorder ? "low_stock" : "in_stock";
    if (stockFilter !== "all" && stockFilter !== statusKey) throw invalid("An item no longer matches the selected stock filter. Refresh and try again.");
    const status = stockFilterLabels[statusKey];
    const normalized = {
      [config.id]: text(row[config.id], 80), [config.item]: text(row[config.item], 160),
      category: text(row.category, 100), stock, unit: text(row.unit, 60), reorder,
      supplier: text(row.supplier, 160), location: text(row.location, 160), status,
    };
    if (kind === "medicine") Object.assign(normalized, { generic: text(row.generic, 160), expiry: text(row.expiry, 40) });
    return normalized;
  });
  return { format: payload.format, kind, stockFilter, rows };
}

function columnName(number) {
  let value = "";
  while (number > 0) {
    number--;
    value = String.fromCharCode(65 + number % 26) + value;
    number = Math.floor(number / 26);
  }
  return value;
}

function exportFilename(format, now = new Date(), kind = "medicine", stockFilter = "all") {
  if (!exportKinds[kind]) throw invalid("Choose a supported inventory type to export.");
  if (!Object.hasOwn(stockFilterLabels, stockFilter)) throw invalid("Choose a supported stock filter to export.");
  const stamp = new Intl.DateTimeFormat("sv-SE", {
    timeZone: "Asia/Manila", year: "numeric", month: "2-digit", day: "2-digit",
    hour: "2-digit", minute: "2-digit", second: "2-digit", hour12: false,
  }).format(now).replace(/[^0-9]/g, "-");
  const name = kind === "supply" ? "supplies" : "medicines";
  const suffix = stockFilter === "all" ? "" : "-" + stockFilter.replaceAll("_", "-");
  return `alphastar-inventory-${name}${suffix}-${stamp}.${format}`;
}

function buildWorkbook(payload, now = new Date()) {
  const input = validatePayload(payload), config = exportKinds[input.kind], columns = config.columns;
  const ns = "http://schemas.openxmlformats.org/spreadsheetml/2006/main";
  const lastRow = input.rows.length + 5, lastColumn = columnName(columns.length);
  const dataRows = input.rows.map((record, index) => {
    const rowNumber = index + 6;
    const fill = record.status === "Out of Stock" ? 7 : record.status === "Low Stock" ? 6 : index % 2 ? 5 : 4;
    const cells = columns.map(([key], columnIndex) => {
      const column = columnName(columnIndex + 1), value = record[key];
      if (["stock", "reorder"].includes(key)) return `<c r="${column}${rowNumber}" s="${fill}" t="n"><v>${value}</v></c>`;
      return stringCell(column, rowNumber, value, fill);
    }).join("");
    const lines = Math.max(...columns.map(([key, , width]) =>
      String(record[key] ?? "").split(/\r?\n/).reduce((sum, line) => sum + Math.max(1, Math.ceil(line.length / (width - 2))), 0)));
    return `<row r="${rowNumber}" ht="${Math.max(30, lines * 15 + 10)}" customHeight="1">${cells}</row>`;
  }).join("");
  const styles = `<styleSheet xmlns="${ns}"><fonts count="4"><font><sz val="10"/><name val="Arial"/><color rgb="FF173F3C"/></font><font><b/><sz val="16"/><name val="Arial"/><color rgb="FF173F3C"/></font><font><sz val="10"/><name val="Arial"/><color rgb="FF53716B"/></font><font><b/><sz val="10"/><name val="Arial"/><color rgb="FFFFFFFF"/></font></fonts><fills count="6"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill><fill><patternFill patternType="solid"><fgColor rgb="FF0C786E"/><bgColor indexed="64"/></patternFill></fill><fill><patternFill patternType="solid"><fgColor rgb="FFF0F8F6"/><bgColor indexed="64"/></patternFill></fill><fill><patternFill patternType="solid"><fgColor rgb="FFFFF3CD"/><bgColor indexed="64"/></patternFill></fill><fill><patternFill patternType="solid"><fgColor rgb="FFFDE2E2"/><bgColor indexed="64"/></patternFill></fill></fills><borders count="2"><border><left/><right/><top/><bottom/><diagonal/></border><border><left/><right/><top/><bottom style="hair"><color rgb="FFD9E8E3"/></bottom><diagonal/></border></borders><cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs><cellXfs count="8"><xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0"/><xf numFmtId="0" fontId="1" fillId="0" borderId="0" xfId="0"/><xf numFmtId="0" fontId="2" fillId="0" borderId="0" xfId="0"/><xf numFmtId="0" fontId="3" fillId="2" borderId="0" xfId="0" applyAlignment="1"><alignment vertical="center" wrapText="1"/></xf><xf numFmtId="0" fontId="0" fillId="0" borderId="1" xfId="0" applyAlignment="1"><alignment vertical="center" wrapText="1"/></xf><xf numFmtId="0" fontId="0" fillId="3" borderId="1" xfId="0" applyAlignment="1"><alignment vertical="center" wrapText="1"/></xf><xf numFmtId="0" fontId="0" fillId="4" borderId="1" xfId="0" applyFill="1" applyAlignment="1"><alignment vertical="center" wrapText="1"/></xf><xf numFmtId="0" fontId="0" fillId="5" borderId="1" xfId="0" applyFill="1" applyAlignment="1"><alignment vertical="center" wrapText="1"/></xf></cellXfs><cellStyles count="1"><cellStyle name="Normal" xfId="0" builtinId="0"/></cellStyles></styleSheet>`;
  const headers = columns.map(([, label], index) => stringCell(columnName(index + 1), 5, label, 3)).join("");
  const title = `${config.title} - ${stockFilterLabels[input.stockFilter]}`;
  const worksheet = `<worksheet xmlns="${ns}"><sheetPr><tabColor rgb="FF0C786E"/><pageSetUpPr fitToPage="1"/></sheetPr><dimension ref="A1:${lastColumn}${lastRow}"/><sheetViews><sheetView showGridLines="0" workbookViewId="0"><pane xSplit="1" ySplit="5" topLeftCell="B6" activePane="bottomRight" state="frozen"/><selection pane="topRight" activeCell="B5" sqref="B5"/><selection pane="bottomLeft" activeCell="A6" sqref="A6"/><selection pane="bottomRight" activeCell="B6" sqref="B6"/></sheetView></sheetViews><sheetFormatPr defaultRowHeight="19"/><cols>${columns.map(([, , width], index) => `<col min="${index + 1}" max="${index + 1}" width="${width}" customWidth="1"/>`).join("")}</cols><sheetData><row r="1" ht="8" customHeight="1"/><row r="2" ht="26" customHeight="1">${stringCell("A", 2, title, 1)}</row><row r="3">${stringCell("A", 3, `Exported: ${displayDate(now.toISOString())} (Asia/Manila)`, 2)}${stringCell("D", 3, config.plural, 2)}<c r="E3"><v>${input.rows.length}</v></c></row><row r="4" ht="8" customHeight="1"/><row r="5" ht="32" customHeight="1">${headers}</row>${dataRows}</sheetData><autoFilter ref="A5:${lastColumn}${lastRow}"/><mergeCells count="2"><mergeCell ref="A2:${lastColumn}2"/><mergeCell ref="A3:C3"/></mergeCells><pageMargins left="0.3" right="0.3" top="0.4" bottom="0.4" header="0.2" footer="0.2"/><pageSetup paperSize="9" orientation="landscape" fitToWidth="1" fitToHeight="0"/><headerFooter><oddFooter>&amp;LAlphastar - ${config.collection}&amp;RPage &amp;P of &amp;N</oddFooter></headerFooter></worksheet>`;
  return zip({
    "[Content_Types].xml": '<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/><Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/><Override PartName="/xl/worksheets/sheet1.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/></Types>',
    "_rels/.rels": '<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/></Relationships>',
    "xl/workbook.xml": `<workbook xmlns="${ns}" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"><bookViews><workbookView/></bookViews><sheets><sheet name="${config.collection}" sheetId="1" r:id="rId1"/></sheets><definedNames><definedName name="_xlnm.Print_Titles" localSheetId="0">'${config.collection}'!$5:$5</definedName></definedNames></workbook>`,
    "xl/_rels/workbook.xml.rels": '<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet1.xml"/><Relationship Id="rId2" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/></Relationships>',
    "xl/styles.xml": styles,
    "xl/worksheets/sheet1.xml": worksheet,
  });
}

function buildPdfHtml(payload, now, logo, font) {
  const input = validatePayload(payload), config = exportKinds[input.kind], columns = config.columns;
  const totalWidth = columns.reduce((total, [, , width]) => total + width, 0);
  const colgroup = columns.map(([, , width]) => '<col style="width:' + (width / totalWidth * 100).toFixed(2) + '%">').join("");
  const headers = columns.map(([key, label]) => '<th' + (["stock", "reorder"].includes(key) ? ' class="numeric"' : "") + '>' + escape(label) + '</th>').join("");
  const rows = input.rows.map(row => {
    const tone = row.status === "Out of Stock" ? "out-of-stock" : row.status === "Low Stock" ? "low-stock" : "in-stock";
    return '<tr class="' + tone + '">' + columns.map(([key]) => '<td' + (["stock", "reorder"].includes(key) ? ' class="numeric"' : key === "status" ? ' class="status"' : "") + '>' + escape(row[key]) + '</td>').join("") + '</tr>';
  }).join("");
  return '<!doctype html><html><head><meta charset="utf-8"><meta http-equiv="Content-Security-Policy" content="default-src \'none\'; img-src data:; font-src data:; style-src \'unsafe-inline\'"><style>' +
    '@font-face{font-family:Poppins;src:url(data:font/ttf;base64,' + font + ') format("truetype")}@page{size:A4 landscape;margin:12mm 10mm 16mm}' +
    '*{box-sizing:border-box;print-color-adjust:exact;-webkit-print-color-adjust:exact}body{margin:0;color:#173f3c;font:10px/1.45 Poppins,Arial,sans-serif}' +
    'header{display:flex;align-items:center;justify-content:space-between;gap:20px;padding-bottom:10px;border-bottom:2px solid #0c786e}header img{width:170px;height:48px;object-fit:contain}' +
    'h1{margin:0;font-size:20px}header p{margin:4px 0 0;color:#53716b}.meta{margin:12px 0;color:#53716b}.meta p{margin:3px 0}' +
    'table{width:100%;border-collapse:collapse;table-layout:fixed}thead{display:table-header-group}tr{break-inside:avoid}th{padding:7px 6px;background:#0c786e;color:#fff;text-align:left;font-size:9px}' +
    'td{padding:7px 6px;border-bottom:1px solid #d9e8e3;vertical-align:top;overflow-wrap:anywhere}tbody tr:nth-child(even)>td{background:#f0f8f6}' +
    'tbody tr.low-stock>td{background:#fff3cd;color:#7a4a00}tbody tr.out-of-stock>td{background:#fde2e2;color:#9f1d20}.numeric{text-align:right}.status{font-weight:600}' +
    '</style></head><body><header><div><h1>' + escape(config.title) + '</h1><p>Alphastar Laboratory</p></div><img src="data:image/png;base64,' + logo +
    '" alt="Alphastar Laboratory"></header><section class="meta"><p><strong>Exported:</strong> ' + escape(displayDate(now.toISOString())) +
    ' (Asia/Manila) · <strong>' + escape(config.plural) + ':</strong> ' + input.rows.length +
    ' &middot; <strong>Stock filter:</strong> ' + escape(stockFilterLabels[input.stockFilter]) +
    '</p></section><table><colgroup>' + colgroup + '</colgroup><thead><tr>' + headers + '</tr></thead><tbody>' + rows + '</tbody></table></body></html>';
}

async function createPdf(BrowserWindow, payload, now = new Date()) {
  const input = validatePayload(payload), config = exportKinds[input.kind];
  const [logo, font] = await Promise.all([
    fs.readFile(path.join(__dirname, "src/assets/alphastar picture.png")),
    fs.readFile(path.join(__dirname, "src/assets/fonts/Poppins-Medium.ttf")),
  ]);
  const win = new BrowserWindow({ show: false, webPreferences: { sandbox: true, contextIsolation: true, nodeIntegration: false, javascript: false, backgroundThrottling: false, partition: "inventory-stock-export" } });
  win.webContents.setWindowOpenHandler(() => ({ action: "deny" }));
  win.webContents.session.webRequest.onBeforeRequest((details, done) => done({ cancel: !details.url.startsWith("data:") }));
  win.webContents.on("will-navigate", event => event.preventDefault());
  try {
    await win.loadURL("data:text/html;charset=utf-8," + encodeURIComponent(buildPdfHtml(input, now, logo.toString("base64"), font.toString("base64"))));
    return await win.webContents.printToPDF({ pageSize: "A4", landscape: true, preferCSSPageSize: true, printBackground: true, displayHeaderFooter: true, headerTemplate: "<span></span>", footerTemplate: `<div style="font:9px Arial;color:#53716b;width:100%;padding:0 10mm;display:flex;justify-content:space-between"><span>Alphastar - ${config.collection}</span><span>Page <span class="pageNumber"></span> of <span class="totalPages"></span></span></div>` });
  } finally { if (!win.isDestroyed()) win.destroy(); }
}

function registerInventoryStockExports({ ipcMain, BrowserWindow, dialog }, mainWindow) {
  const trusted = pathToFileURL(path.join(__dirname, "src/index.html")).href;
  let busy = false;
  ipcMain.removeHandler("desktop:inventory-stock-export");
  ipcMain.handle("desktop:inventory-stock-export", async (event, payload) => {
    if (event.sender !== mainWindow.webContents || event.senderFrame !== mainWindow.webContents.mainFrame || event.sender.getURL().split(/[?#]/)[0] !== trusted) throw Error("Untrusted inventory export request.");
    if (busy) return { ok: false, error: "An inventory export is already open." };
    busy = true;
    try {
      const input = validatePayload(payload), config = exportKinds[input.kind], now = new Date(), { format } = input;
      const choice = await dialog.showSaveDialog(mainWindow, {
        title: `Export ${config.title} to ${format === "xlsx" ? "Excel" : "PDF"}`,
        defaultPath: exportFilename(format, now, input.kind, input.stockFilter),
        filters: [{ name: format === "xlsx" ? "Excel workbook" : "PDF document", extensions: [format] }],
        properties: ["showOverwriteConfirmation"],
      });
      if (choice.canceled || !choice.filePath) return { canceled: true };
      if (path.extname(choice.filePath).toLowerCase() !== "." + format) throw invalid("Please choose a ." + format + " filename.");
      const bytes = format === "xlsx" ? buildWorkbook(input, now) : await createPdf(BrowserWindow, input, now);
      await fs.writeFile(choice.filePath, bytes);
      return { ok: true, filename: path.basename(choice.filePath) };
    } catch (error) {
      return { ok: false, error: error.code === "INVENTORY_STOCK_EXPORT_INPUT" ? error.message : "The inventory export could not be saved. Check the folder and try again." };
    } finally { busy = false; }
  });
}

module.exports = { MAX_ROWS, validatePayload, exportFilename, buildWorkbook, buildPdfHtml, createPdf, registerInventoryStockExports };
