"use strict";
const fs = require("node:fs/promises"), path = require("node:path"), { pathToFileURL } = require("node:url");
const { tablePackage: { zip, stringCell, escape, displayDate } } = require("./system-logs-export");
const MAX_ROWS = 10000;
const columns = [["patientName", "Patient", 30], ["patientNo", "Patient ID", 20], ["recordId", "Medical Record", 24], ["revision", "Revision", 12],
  ["submittedAt", "Submitted (Asia/Manila)", 26], ["reviewedAt", "Completed Review (Asia/Manila)", 26], ["reviewer", "Reviewer", 28], ["status", "Status", 18]];
const invalid = message => Object.assign(new Error(message), { code: "SMPE_HISTORY_EXPORT_INPUT" });
function text(value, max = 500) {
  if (value === undefined || value === null) return "";
  if (typeof value !== "string" || value.length > max) throw invalid("A history entry is too large or invalid. Narrow the filters and try again.");
  return value.replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f\ufffe\uffff]/g, "");
}
function validatePayload(payload) {
  const examinationType = !payload?.examinationType || payload.examinationType === "smpe" ? "smape" : payload.examinationType;
  if (!["smape", "mape"].includes(examinationType)) throw invalid("Choose a valid medical examination type.");
  if (!payload || !["xlsx", "pdf"].includes(payload.format) || !Array.isArray(payload.rows) || !payload.rows.length) throw invalid("Choose matching SMAPE history and a valid download format.");
  if (payload.rows.length > MAX_ROWS || JSON.stringify(payload).length > 10 * 1024 * 1024) throw invalid("Download up to 10,000 history entries at once. Narrow the search or date filter.");
  const rows = payload.rows.map(row => {
    if (!row || typeof row !== "object" || Array.isArray(row) || !Number.isSafeInteger(row.revision) || row.revision < 1) throw invalid("A history revision is invalid.");
    if (!["approved", "completed", "reviewed", "rejected"].includes(String(row.status || "").toLowerCase())) throw invalid("Only completed SMAPE reviews can be downloaded from History.");
    return Object.fromEntries(columns.map(([key]) => [key, key === "revision" ? row[key] : text(row[key])]));
  });
  return { format: payload.format, examinationType, rows, filters: { search: text(payload.filters?.search, 1000), date: text(payload.filters?.date, 10) } };
}
function filterSummary(filters, examinationType = "smape") {
  const parts = [];
  if (filters.search) parts.push("Search: " + filters.search);
  if (filters.date) parts.push("Completed review date: " + filters.date);
  return parts.join("; ") || "All loaded " + examinationType.toUpperCase() + " history";
}
function exportFilename(format, now = new Date(), examinationType = "smape") {
  const stamp = new Intl.DateTimeFormat("sv-SE", { timeZone: "Asia/Manila", year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit", second: "2-digit", hour12: false }).format(now).replace(/[^0-9]/g, "-");
  return `alphastar-${examinationType === "mape" ? "mape" : "smape"}-history-${stamp}.${format}`;
}
function buildSmpeHistoryWorkbook(payload, now = new Date()) {
  const input = validatePayload(payload), ns = "http://schemas.openxmlformats.org/spreadsheetml/2006/main", last = input.rows.length + 7;
  const rows = input.rows.map((record, index) => {
    const row = index + 8, stripe = index % 2 ? 5 : 4;
    const cells = columns.map(([key], col) => {
      const letter = String.fromCharCode(65 + col), value = record[key];
      if (key === "revision") return `<c r="${letter}${row}" s="${stripe}"><v>${value}</v></c>`;
      if (["submittedAt", "reviewedAt"].includes(key)) {
        const time = Date.parse(value);
        return Number.isFinite(time) ? `<c r="${letter}${row}" s="${index % 2 ? 7 : 6}"><v>${time / 86400000 + 25569 + 8 / 24}</v></c>` : stringCell(letter, row, "Not recorded", stripe);
      }
      return stringCell(letter, row, value, stripe);
    }).join("");
    const lines = Math.max(...columns.map(([key, , width]) => Math.ceil(String(record[key]).length / Math.max(10, width - 2))));
    return `<row r="${row}" ht="${Math.min(409, Math.max(30, lines * 15 + 9))}" customHeight="1">${cells}</row>`;
  }).join("");
  const styles = `<styleSheet xmlns="${ns}"><numFmts count="1"><numFmt numFmtId="164" formatCode="yyyy-mm-dd hh:mm:ss"/></numFmts><fonts count="4"><font><sz val="11"/><name val="Arial"/><color rgb="FF173F3C"/></font><font><b/><sz val="16"/><name val="Arial"/><color rgb="FF173F3C"/></font><font><b/><sz val="11"/><name val="Arial"/><color rgb="FFFFFFFF"/></font><font><sz val="10"/><name val="Arial"/><color rgb="FF53716B"/></font></fonts><fills count="4"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill><fill><patternFill patternType="solid"><fgColor rgb="FF0C786E"/><bgColor indexed="64"/></patternFill></fill><fill><patternFill patternType="solid"><fgColor rgb="FFF0F8F6"/><bgColor indexed="64"/></patternFill></fill></fills><borders count="2"><border><left/><right/><top/><bottom/><diagonal/></border><border><left/><right/><top/><bottom style="hair"><color rgb="FFD9E8E3"/></bottom><diagonal/></border></borders><cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs><cellXfs count="8"><xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0"/><xf numFmtId="0" fontId="1" fillId="0" borderId="0" xfId="0"/><xf numFmtId="0" fontId="3" fillId="0" borderId="0" xfId="0"/><xf numFmtId="0" fontId="2" fillId="2" borderId="0" xfId="0" applyAlignment="1"><alignment horizontal="center" vertical="center" wrapText="1"/></xf>${[4,5,6,7].map(style => `<xf numFmtId="${style > 5 ? 164 : 0}" fontId="0" fillId="${style % 2 ? 3 : 0}" borderId="1" xfId="0" applyAlignment="1"${style > 5 ? ' applyNumberFormat="1"' : ''}><alignment vertical="top" wrapText="1"/></xf>`).join("")}</cellXfs><cellStyles count="1"><cellStyle name="Normal" xfId="0" builtinId="0"/></cellStyles></styleSheet>`;
  const sheet = `<worksheet xmlns="${ns}"><sheetPr><tabColor rgb="FF0C786E"/><pageSetUpPr fitToPage="1"/></sheetPr><dimension ref="A1:H${last}"/><sheetViews><sheetView showGridLines="0" workbookViewId="0"><pane xSplit="2" ySplit="7" topLeftCell="C8" activePane="bottomRight" state="frozen"/></sheetView></sheetViews><sheetFormatPr defaultRowHeight="18"/><cols>${columns.map(([, , width], i) => `<col min="${i+1}" max="${i+1}" width="${width}" customWidth="1"/>`).join("")}</cols><sheetData><row r="1" ht="8" customHeight="1"/><row r="2" ht="26" customHeight="1">${stringCell("A",2,input.examinationType.toUpperCase() + " History",1)}</row><row r="3">${stringCell("A",3,"Exported: " + displayDate(now.toISOString()),2)}${stringCell("D",3,"Records",2)}<c r="E3"><v>${input.rows.length}</v></c></row><row r="4">${stringCell("A",4,"Filters: " + filterSummary(input.filters,input.examinationType),2)}</row><row r="5">${stringCell("A",5,"Source: Alphastar " + input.examinationType.toUpperCase() + " History. Times: Asia/Manila (UTC+08:00).",2)}</row><row r="6" ht="8" customHeight="1"/><row r="7" ht="34" customHeight="1">${columns.map(([,label],i) => stringCell(String.fromCharCode(65+i),7,label,3)).join("")}</row>${rows}</sheetData><autoFilter ref="A7:H${last}"/><pageMargins left="0.3" right="0.3" top="0.4" bottom="0.4" header="0.2" footer="0.2"/><pageSetup paperSize="9" orientation="landscape" fitToWidth="1" fitToHeight="0"/><headerFooter><oddFooter>&amp;LAlphastar - Confidential ${input.examinationType.toUpperCase()} History&amp;RPage &amp;P of &amp;N</oddFooter></headerFooter></worksheet>`;
  return zip({
    "[Content_Types].xml": '<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/><Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/><Override PartName="/xl/worksheets/sheet1.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/></Types>',
    "_rels/.rels": '<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/></Relationships>',
    "xl/workbook.xml": `<workbook xmlns="${ns}" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"><bookViews><workbookView/></bookViews><sheets><sheet name="${input.examinationType.toUpperCase()} History" sheetId="1" r:id="rId1"/></sheets><definedNames><definedName name="_xlnm.Print_Titles" localSheetId="0">'${input.examinationType.toUpperCase()} History'!$7:$7</definedName></definedNames></workbook>`,
    "xl/_rels/workbook.xml.rels": '<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet1.xml"/><Relationship Id="rId2" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/></Relationships>',
    "xl/styles.xml": styles, "xl/worksheets/sheet1.xml": sheet
  });
}
function buildPdfHtml(input, now, logo, font) {
  return `<!doctype html><html><head><meta charset="utf-8"><meta http-equiv="Content-Security-Policy" content="default-src 'none'; img-src data:; font-src data:; style-src 'unsafe-inline'"><style>@font-face{font-family:Poppins;src:url(data:font/ttf;base64,${font}) format('truetype')}@page{size:A4 landscape;margin:12mm 10mm 16mm}*{box-sizing:border-box}body{margin:0;color:#173f3c;font:11px/1.5 Poppins,Arial,sans-serif}header{display:flex;align-items:center;justify-content:space-between;gap:20px;padding-bottom:12px;border-bottom:2px solid #0c786e}header img{width:180px;height:52px;object-fit:contain}h1{margin:0;font-size:21px}header p{margin:4px 0 0;color:#53716b}.meta{margin:12px 0;overflow-wrap:anywhere}.meta p{margin:4px 0}table{width:100%;border-collapse:collapse;table-layout:fixed}thead{display:table-header-group}tr{break-inside:avoid}th{padding:8px;background:#0c786e;color:#fff;text-align:left;font-size:10px}td{padding:8px;border-bottom:1px solid #d9e8e3;vertical-align:top;overflow-wrap:anywhere;white-space:pre-wrap}tbody tr:nth-child(even){background:#f0f8f6}</style></head><body><header><div><h1>${input.examinationType.toUpperCase()} History</h1><p>Alphastar Laboratory</p></div><img src="data:image/png;base64,${logo}" alt="Alphastar Laboratory"></header><section class="meta"><p><strong>Exported:</strong> ${escape(displayDate(now.toISOString()))} (Asia/Manila). <strong>Records:</strong> ${input.rows.length}</p><p><strong>Filters:</strong> ${escape(filterSummary(input.filters,input.examinationType))}</p></section><table><colgroup>${[17,11,14,6,14,14,14,10].map(width => `<col style="width:${width}%">`).join("")}</colgroup><thead><tr>${columns.map(([,label]) => `<th>${escape(label.replace(" (Asia/Manila)", ""))}</th>`).join("")}</tr></thead><tbody>${input.rows.map(row => '<tr>' + columns.map(([key]) => `<td>${escape(["submittedAt","reviewedAt"].includes(key) ? displayDate(row[key]) : row[key])}</td>`).join("") + '</tr>').join("")}</tbody></table></body></html>`;
}
async function createSmpeHistoryPdf(BrowserWindow, payload, now = new Date()) {
  const input = validatePayload(payload), [logo,font] = await Promise.all([fs.readFile(path.join(__dirname,"src/assets/alphastar picture.png")),fs.readFile(path.join(__dirname,"src/assets/fonts/Poppins-Medium.ttf"))]);
  const win = new BrowserWindow({ show:false, webPreferences:{sandbox:true,contextIsolation:true,nodeIntegration:false,javascript:false,backgroundThrottling:false,partition:"smpe-history-export"} });
  win.webContents.setWindowOpenHandler(() => ({ action:"deny" }));
  win.webContents.session.webRequest.onBeforeRequest((details,done) => done({cancel:!details.url.startsWith("data:")}));
  win.webContents.on("will-navigate", event => event.preventDefault());
  try {
    await win.loadURL("data:text/html;charset=utf-8," + encodeURIComponent(buildPdfHtml(input,now,logo.toString("base64"),font.toString("base64"))));
    return await win.webContents.printToPDF({pageSize:"A4",landscape:true,preferCSSPageSize:true,printBackground:true,displayHeaderFooter:true,headerTemplate:"<span></span>",
      footerTemplate:'<div style="font:9px Arial;color:#53716b;width:100%;padding:0 10mm;display:flex;justify-content:space-between"><span>Alphastar - Confidential ' + input.examinationType.toUpperCase() + ' History</span><span>Page <span class="pageNumber"></span> of <span class="totalPages"></span></span></div>',generateTaggedPDF:true});
  } finally { if (!win.isDestroyed()) win.destroy(); }
}
function registerSmpeHistoryExports({ ipcMain, BrowserWindow, dialog }, mainWindow) {
  let busy = false;
  const trusted = pathToFileURL(path.join(__dirname,"src/index.html")).href;
  ipcMain.removeHandler("desktop:smpe-history-export");
  ipcMain.handle("desktop:smpe-history-export", async (event,payload) => {
    if (event.sender !== mainWindow.webContents || event.senderFrame !== mainWindow.webContents.mainFrame || event.sender.getURL().split(/[?#]/)[0] !== trusted) throw new Error("Untrusted SMAPE history export request.");
    if (busy) return {ok:false,error:"An SMAPE history export is already open."};
    busy = true;
    try {
      const input = validatePayload(payload), now = new Date(), format = input.format;
      const choice = await dialog.showSaveDialog(mainWindow,{title:"Export " + input.examinationType.toUpperCase() + " History to " + (format === "xlsx" ? "Excel" : "PDF"),defaultPath:exportFilename(format,now,input.examinationType),filters:[{name:format === "xlsx" ? "Excel workbook" : "PDF document",extensions:[format]}],properties:["showOverwriteConfirmation"]});
      if (choice.canceled || !choice.filePath) return {canceled:true};
      if (path.extname(choice.filePath).toLowerCase() !== "." + format) throw invalid("Please choose a ." + format + " filename.");
      const bytes = format === "xlsx" ? buildSmpeHistoryWorkbook(input,now) : await createSmpeHistoryPdf(BrowserWindow,input,now);
      await fs.writeFile(choice.filePath,bytes); return {ok:true,filename:path.basename(choice.filePath)};
    } catch (error) { return {ok:false,error:error.code === "SMPE_HISTORY_EXPORT_INPUT" ? error.message : "SMAPE history could not be saved. Check the folder and try again."}; }
    finally { busy = false; }
  });
}
module.exports = { validatePayload, filterSummary, exportFilename, buildSmpeHistoryWorkbook, createSmpeHistoryPdf, registerSmpeHistoryExports, MAX_ROWS };
