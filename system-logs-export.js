"use strict";
const fs = require("node:fs/promises");
const path = require("node:path");
const { deflateRawSync } = require("node:zlib");
const { pathToFileURL } = require("node:url");
const { exportFilename: timestampedFilename } = require("./export-filename");
const MAX_ROWS = 10000;
const fields = { id: 500, actorName: 500, actorEmail: 500, actorRole: 80, actionLabel: 200, summary: 5000, source: 80, status: 80, createdAt: 100 };
const headers = ["Date / Time (Asia/Manila)", "User", "Email", "Role", "Action", "Summary", "Source", "Status", "Log ID"];
const widths = [26, 24, 34, 14, 28, 72, 14, 14, 28];
function inputError(message) { return Object.assign(new Error(message), { code: "SYSTEM_LOG_EXPORT_INPUT" }); }
function cleanText(value, max) {
  if (value === undefined || value === null) return "";
  if (typeof value !== "string" || value.length > max) throw inputError("A log entry is too large or invalid. Narrow the filters and try again.");
  return value.replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f\ufffe\uffff]/g, "");
}
function validatePayload(input) {
  if (!input || !["xlsx", "pdf"].includes(input.format) || !Array.isArray(input.rows) || !input.rows.length) throw inputError("Choose matching system logs and a valid download format.");
  if (input.rows.length > MAX_ROWS) throw inputError(`Download up to ${MAX_ROWS.toLocaleString("en-US")} logs at once. Narrow the search or date filter.`);
  if (JSON.stringify(input).length > 20 * 1024 * 1024) throw inputError("This download is too large. Narrow the filters and try again.");
  const rows = input.rows.map(row => {
    if (!row || typeof row !== "object" || Array.isArray(row)) throw inputError("A log entry is invalid.");
    return Object.fromEntries(Object.entries(fields).map(([key, max]) => [key, cleanText(row[key], max)]));
  });
  const filters = {};
  for (const key of ["search", "role", "action", "source", "date"]) filters[key] = cleanText(input.filters?.[key], key === "search" ? 1000 : 120);
  if (input.filters?.section) {
    if (!['desktop', 'mobile', 'activity'].includes(input.filters.section)) throw inputError('Choose a valid system log section.');
    filters.section = input.filters.section;
  }
  return { format: input.format, rows, filters };
}
function escape(value) { return String(value ?? "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&apos;" })[c]); }
function label(value) { return String(value || "").replace(/_/g, " ").replace(/\b[a-z]/g, c => c.toUpperCase()); }
function filterSummary(filters) {
  const parts = [];
  if (filters.section) parts.push('Section: ' + label(filters.section) + ' Logs');
  if (filters.search) parts.push(`Search: ${filters.search}`);
  for (const key of ["role", "action", "source"]) if (filters[key] && filters[key] !== "all") parts.push(`${label(key)}: ${label(filters[key])}`);
  if (filters.date) parts.push(`Date: ${filters.date}`);
  return parts.length ? parts.join("; ") : "All loaded system logs";
}
function displayDate(value) {
  const date = new Date(value);
  if (!value || !Number.isFinite(date.getTime())) return "Not recorded";
  return new Intl.DateTimeFormat("en-GB", { timeZone: "Asia/Manila", year: "numeric", month: "short", day: "2-digit", hour: "2-digit", minute: "2-digit", second: "2-digit", hour12: false }).format(date);
}
function exportFilename(format, now = new Date(), section) {
  const titles = new Map([["desktop", "Desktop Logs"], ["mobile", "Mobile Logs"], ["activity", "Activity Logs"]]);
  return timestampedFilename("system-logs", titles.get(section) || "Activity Logs", format, now);
}

// Minimal standard XLSX package: no macros, formulas, hyperlinks, or runtime dependencies.
// Every user-controlled value is an explicit inline string, never an Excel formula.
const crcTable = Array.from({ length: 256 }, (_, n) => {
  for (let i = 0; i < 8; i++) n = n & 1 ? 0xedb88320 ^ (n >>> 1) : n >>> 1;
  return n >>> 0;
});
function crc32(bytes) { let crc = 0xffffffff; for (const byte of bytes) crc = crcTable[(crc ^ byte) & 255] ^ (crc >>> 8); return (crc ^ 0xffffffff) >>> 0; }
function zip(entries) {
  const chunks = [], directory = []; let offset = 0;
  for (const [filename, value] of Object.entries(entries)) {
    const name = Buffer.from(filename), bytes = Buffer.from(value, "utf8"), compressed = deflateRawSync(bytes), crc = crc32(bytes);
    const local = Buffer.alloc(30); local.writeUInt32LE(0x04034b50); local.writeUInt16LE(20, 4); local.writeUInt16LE(0x800, 6); local.writeUInt16LE(8, 8); local.writeUInt16LE(33, 12);
    local.writeUInt32LE(crc, 14); local.writeUInt32LE(compressed.length, 18); local.writeUInt32LE(bytes.length, 22); local.writeUInt16LE(name.length, 26);
    const central = Buffer.alloc(46); central.writeUInt32LE(0x02014b50); central.writeUInt16LE(20, 4); central.writeUInt16LE(20, 6); central.writeUInt16LE(0x800, 8); central.writeUInt16LE(8, 10); central.writeUInt16LE(33, 14);
    central.writeUInt32LE(crc, 16); central.writeUInt32LE(compressed.length, 20); central.writeUInt32LE(bytes.length, 24); central.writeUInt16LE(name.length, 28); central.writeUInt32LE(offset, 42);
    chunks.push(local, name, compressed); directory.push(central, name); offset += local.length + name.length + compressed.length;
  }
  const end = Buffer.alloc(22), directoryBytes = Buffer.concat(directory); end.writeUInt32LE(0x06054b50); end.writeUInt16LE(directory.length / 2, 8); end.writeUInt16LE(directory.length / 2, 10); end.writeUInt32LE(directoryBytes.length, 12); end.writeUInt32LE(offset, 16);
  return Buffer.concat([...chunks, directoryBytes, end]);
}
function stringCell(column, row, value, style) { return `<c r="${column}${row}" s="${style}" t="inlineStr"><is><t xml:space="preserve">${escape(value)}</t></is></c>`; }
function buildSystemLogWorkbook(payload, now = new Date()) {
  const input = validatePayload(payload), lastRow = input.rows.length + 7;
  const data = input.rows.map((log, index) => {
    const row = index + 8, time = Date.parse(log.createdAt), style = index % 2 ? 5 : 4;
    const values = [log.actorName, log.actorEmail, label(log.actorRole), log.actionLabel, log.summary, label(log.source), label(log.status), log.id];
    const dateCell = Number.isFinite(time) ? `<c r="A${row}" s="${index % 2 ? 7 : 6}"><v>${time / 86400000 + 25569 + 8 / 24}</v></c>` : stringCell("A", row, "", style);
    const lines = Math.max(1, Math.ceil(log.summary.length / 65), Math.ceil(log.actorEmail.length / 32), Math.ceil(log.actorName.length / 24));
    return `<row r="${row}" ht="${Math.min(409, Math.max(30, lines * 15 + 9))}" customHeight="1">${dateCell}${values.map((value, column) => stringCell(String.fromCharCode(66 + column), row, value, style)).join("")}</row>`;
  }).join("");
  const ns = "http://schemas.openxmlformats.org/spreadsheetml/2006/main";
  const sheet = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><worksheet xmlns="${ns}"><sheetPr><tabColor rgb="FF0C786E"/><pageSetUpPr fitToPage="1"/></sheetPr><dimension ref="A1:I${lastRow}"/><sheetViews><sheetView showGridLines="0" workbookViewId="0"><pane xSplit="2" ySplit="7" topLeftCell="C8" activePane="bottomRight" state="frozen"/><selection pane="bottomRight" activeCell="C8" sqref="C8"/></sheetView></sheetViews><sheetFormatPr defaultRowHeight="18"/><cols>${widths.map((width, i) => `<col min="${i + 1}" max="${i + 1}" width="${width}" customWidth="1"/>`).join("")}</cols><sheetData><row r="1" ht="8" customHeight="1"/><row r="2" ht="26" customHeight="1">${stringCell("A", 2, "Alphastar System Logs", 1)}</row><row r="3">${stringCell("A", 3, `Exported: ${displayDate(now.toISOString())}`, 2)}${stringCell("E", 3, "Records", 2)}<c r="F3"><v>${input.rows.length}</v></c></row><row r="4">${stringCell("A", 4, `Filters: ${filterSummary(input.filters)}`, 2)}</row><row r="5">${stringCell("A", 5, "Source: Alphastar System Logs. Times: Asia/Manila (UTC+08:00).", 2)}</row><row r="6" ht="8" customHeight="1"/><row r="7" ht="32" customHeight="1">${headers.map((header, i) => stringCell(String.fromCharCode(65 + i), 7, header, 3)).join("")}</row>${data}</sheetData><autoFilter ref="A7:I${lastRow}"/><printOptions horizontalCentered="1"/><pageMargins left="0.3" right="0.3" top="0.4" bottom="0.4" header="0.2" footer="0.2"/><pageSetup paperSize="9" orientation="landscape" fitToWidth="1" fitToHeight="0"/><headerFooter><oddFooter>&amp;LAlphastar - Confidential System Logs&amp;RPage &amp;P of &amp;N</oddFooter></headerFooter></worksheet>`;
  const styles = `<?xml version="1.0" encoding="UTF-8"?><styleSheet xmlns="${ns}"><numFmts count="1"><numFmt numFmtId="164" formatCode="yyyy-mm-dd hh:mm:ss"/></numFmts><fonts count="4"><font><sz val="11"/><color rgb="FF173F3C"/><name val="Arial"/></font><font><b/><sz val="16"/><color rgb="FF173F3C"/><name val="Arial"/></font><font><b/><sz val="11"/><color rgb="FFFFFFFF"/><name val="Arial"/></font><font><sz val="10"/><color rgb="FF53716B"/><name val="Arial"/></font></fonts><fills count="4"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill><fill><patternFill patternType="solid"><fgColor rgb="FF0C786E"/><bgColor indexed="64"/></patternFill></fill><fill><patternFill patternType="solid"><fgColor rgb="FFF0F8F6"/><bgColor indexed="64"/></patternFill></fill></fills><borders count="3"><border><left/><right/><top/><bottom/><diagonal/></border><border><left/><right/><top/><bottom style="hair"><color rgb="FFD9E8E3"/></bottom><diagonal/></border><border><left/><right style="thin"><color rgb="FFFFFFFF"/></right><top/><bottom/><diagonal/></border></borders><cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs><cellXfs count="8"><xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0"/><xf numFmtId="0" fontId="1" fillId="0" borderId="0" xfId="0"/><xf numFmtId="0" fontId="3" fillId="0" borderId="0" xfId="0"/><xf numFmtId="0" fontId="2" fillId="2" borderId="2" xfId="0" applyAlignment="1"><alignment horizontal="center" vertical="center" wrapText="1"/></xf>${[4, 5, 6, 7].map(style => `<xf numFmtId="${style > 5 ? 164 : 0}" fontId="0" fillId="${style % 2 ? 3 : 0}" borderId="1" xfId="0" applyAlignment="1"${style > 5 ? ' applyNumberFormat="1"' : ""}><alignment horizontal="left" vertical="top" wrapText="1"/></xf>`).join("")}</cellXfs><cellStyles count="1"><cellStyle name="Normal" xfId="0" builtinId="0"/></cellStyles></styleSheet>`;
  return zip({
    "[Content_Types].xml": '<?xml version="1.0"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/><Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/><Override PartName="/xl/worksheets/sheet1.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/></Types>',
    "_rels/.rels": '<?xml version="1.0"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/></Relationships>',
    "xl/workbook.xml": `<?xml version="1.0"?><workbook xmlns="${ns}" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"><bookViews><workbookView/></bookViews><sheets><sheet name="System Logs" sheetId="1" r:id="rId1"/></sheets><definedNames><definedName name="_xlnm.Print_Titles" localSheetId="0">'System Logs'!$7:$7</definedName></definedNames></workbook>`,
    "xl/_rels/workbook.xml.rels": '<?xml version="1.0"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet1.xml"/><Relationship Id="rId2" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/></Relationships>',
    "xl/styles.xml": styles, "xl/worksheets/sheet1.xml": sheet,
  });
}

function buildPdfHtml(input, now, logo, font) {
  return `<!doctype html><html><head><meta charset="utf-8"><meta http-equiv="Content-Security-Policy" content="default-src 'none'; img-src data:; font-src data:; style-src 'unsafe-inline'"><title>Alphastar System Logs</title><style>@font-face{font-family:Poppins;src:url(data:font/ttf;base64,${font}) format('truetype')}@page{size:A4 landscape;margin:12mm 10mm 16mm}*{box-sizing:border-box}body{margin:0;color:#173f3c;font:12px/1.55 Poppins,Arial,sans-serif}header{display:flex;align-items:center;justify-content:space-between;gap:20px;padding-bottom:12px;border-bottom:2px solid #0c786e}header img{width:180px;height:52px;object-fit:contain}h1{margin:0;font-size:21px;line-height:1.3}header p{margin:4px 0 0;font-size:10px;color:#53716b}.meta{margin:12px 0;overflow-wrap:anywhere}.meta p{margin:4px 0}table{width:100%;border-collapse:collapse;table-layout:fixed}thead{display:table-header-group}tr{break-inside:avoid}th{padding:8px;background:#0c786e;color:white;text-align:left;font-size:11px;font-weight:bold}td{padding:8px;vertical-align:top;border-bottom:1px solid #d9e8e3;overflow-wrap:anywhere;white-space:pre-wrap}tbody tr:nth-child(even){background:#f0f8f6}td strong,td small{display:block}td small{font-size:10px;color:#53716b;margin-top:3px}td p{margin:4px 0 0} .status{text-transform:capitalize}</style></head><body><header><div><h1>System Logs</h1><p>Alphastar Laboratory</p></div><img src="data:image/png;base64,${logo}" alt="Alphastar Laboratory"></header><section class="meta"><p><strong>Exported:</strong> ${escape(displayDate(now.toISOString()))} (Asia/Manila, UTC+08:00). <strong>Records:</strong> ${input.rows.length}</p><p><strong>Filters:</strong> ${escape(filterSummary(input.filters))}</p></section><table><colgroup><col style="width:16%"><col style="width:21%"><col style="width:8%"><col style="width:37%"><col style="width:9%"><col style="width:9%"></colgroup><thead><tr><th>Date / Time</th><th>User</th><th>Role</th><th>Activity</th><th>Source</th><th>Status</th></tr></thead><tbody>${input.rows.map(log => `<tr><td>${escape(displayDate(log.createdAt))}<small>${escape(log.id)}</small></td><td><strong>${escape(log.actorName)}</strong><small>${escape(log.actorEmail)}</small></td><td>${escape(label(log.actorRole))}</td><td><strong>${escape(log.actionLabel)}</strong><p>${escape(log.summary)}</p></td><td>${escape(label(log.source))}</td><td class="status">${escape(label(log.status))}</td></tr>`).join("")}</tbody></table></body></html>`;
}
async function createSystemLogPdf(BrowserWindow, payload, now = new Date()) {
  const input = validatePayload(payload);
  const [logo, font] = await Promise.all([fs.readFile(path.join(__dirname, "src/assets/alphastar picture.png")), fs.readFile(path.join(__dirname, "src/assets/fonts/Poppins-Medium.ttf"))]);
  const win = new BrowserWindow({ show: false, webPreferences: { sandbox: true, contextIsolation: true, nodeIntegration: false, javascript: false, backgroundThrottling: false, partition: "system-log-pdf-export" } });
  win.webContents.setWindowOpenHandler(() => ({ action: "deny" }));
  win.webContents.session.webRequest.onBeforeRequest((details, callback) => callback({ cancel: !details.url.startsWith("data:") }));
  win.webContents.on("will-navigate", event => event.preventDefault());
  try {
    await win.loadURL("data:text/html;charset=utf-8," + encodeURIComponent(buildPdfHtml(input, now, logo.toString("base64"), font.toString("base64"))));
    return await win.webContents.printToPDF({ pageSize: "A4", landscape: true, preferCSSPageSize: true, printBackground: true, displayHeaderFooter: true, headerTemplate: "<span></span>",
      footerTemplate: '<div style="font:9px Arial;color:#53716b;width:100%;padding:0 10mm;display:flex;justify-content:space-between"><span>Alphastar - Confidential System Logs</span><span>Page <span class="pageNumber"></span> of <span class="totalPages"></span></span></div>', generateTaggedPDF: true });
  } finally { if (!win.isDestroyed()) win.destroy(); }
}
function registerSystemLogExports({ ipcMain, BrowserWindow, dialog }, mainWindow) {
  let busy = false;
  const trustedUrl = pathToFileURL(path.join(__dirname, "src/index.html")).href;
  ipcMain.removeHandler("desktop:system-logs-export");
  ipcMain.handle("desktop:system-logs-export", async (event, payload) => {
    if (event.sender !== mainWindow.webContents || event.senderFrame !== mainWindow.webContents.mainFrame || event.sender.getURL().split(/[?#]/)[0] !== trustedUrl) throw new Error("Untrusted log export request.");
    if (busy) return { ok: false, error: "A system log export is already open." };
    busy = true;
    try {
      const input = validatePayload(payload), now = new Date(), format = input.format;
      const choice = await dialog.showSaveDialog(mainWindow, { title: `Export System Logs to ${format === "xlsx" ? "Excel" : "PDF"}`, defaultPath: exportFilename(format, now, input.filters.section),
        filters: [{ name: format === "xlsx" ? "Excel workbook" : "PDF document", extensions: [format] }], properties: ["showOverwriteConfirmation"] });
      if (choice.canceled || !choice.filePath) return { canceled: true };
      if (path.extname(choice.filePath).toLowerCase() !== "." + format) throw inputError(`Please choose a .${format} filename.`);
      const bytes = format === "xlsx" ? buildSystemLogWorkbook(input, now) : await createSystemLogPdf(BrowserWindow, input, now);
      await fs.writeFile(choice.filePath, bytes);
      return { ok: true, filename: path.basename(choice.filePath) };
    } catch (error) {
      return { ok: false, error: error.code === "SYSTEM_LOG_EXPORT_INPUT" ? error.message : "The system logs could not be saved. Please check the folder and try again." };
    } finally { busy = false; }
  });
}
module.exports = { validatePayload, buildSystemLogWorkbook, buildPdfHtml, createSystemLogPdf, registerSystemLogExports, exportFilename, filterSummary, MAX_ROWS,
  tablePackage: { zip, stringCell, escape, displayDate } };
