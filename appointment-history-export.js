"use strict";
const fs = require("node:fs/promises");
const path = require("node:path");
const { pathToFileURL } = require("node:url");
const { tablePackage: { zip, stringCell, escape, displayDate } } = require("./system-logs-export");
const MAX_ROWS = 10000;
const columns = [
  ["patientName", "Patient Name", 30], ["patientNo", "Patient ID", 20],
  ["appointmentId", "Appointment ID", 25], ["service", "Home-service Offer", 32],
  ["date", "Appointment Date", 20], ["time", "Time Slot", 26], ["status", "Status", 18],
];
const invalid = message => Object.assign(new Error(message), { code: "APPOINTMENT_HISTORY_EXPORT_INPUT" });
function text(value, max = 500) {
  if (value === undefined || value === null) return "";
  if (typeof value !== "string" || value.length > max) throw invalid("An appointment entry is too large or invalid. Narrow the filters and try again.");
  return value.replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f\ufffe\uffff]/g, "");
}
function validatePayload(payload) {
  if (!payload || !["xlsx", "pdf"].includes(payload.format)) throw invalid("Choose matching home service history and a valid export format.");
  if (payload.scope === "appointment") {
    if (payload.format !== "pdf" || !payload.appointment || typeof payload.appointment !== "object" || Array.isArray(payload.appointment)) throw invalid("Choose one valid home service appointment to export.");
    const appointment = Object.fromEntries([
      ["appointmentId",100],["patientName",200],["patientId",100],["email",320],["phone",100],["address",500],
      ["service",250],["provider",200],["date",100],["time",100],["bookingSource",100],["status",50],
      ["bookedAt",100],["createdBy",200],["completedAt",100],["cancelledAt",100],["expiredAt",100],
      ["updatedAt",100],["notes",2000],["cancellationReason",1000],
    ].map(([key,max]) => [key,text(payload.appointment[key],max)]));
    if (!appointment.appointmentId) throw invalid("The home service appointment ID is unavailable.");
    return { format: "pdf", scope: "appointment", appointment };
  }
  if (payload.scope !== undefined && payload.scope !== "history" || !Array.isArray(payload.rows) || !payload.rows.length) throw invalid("Choose matching home service history and a valid export format.");
  if (payload.rows.length > MAX_ROWS || JSON.stringify(payload).length > 10 * 1024 * 1024) throw invalid("Export up to 10,000 appointments at once. Narrow the search or date filter.");
  const rows = payload.rows.map(row => {
    if (!row || typeof row !== "object" || Array.isArray(row)) throw invalid("An home service history entry is invalid.");
    const result = Object.fromEntries(columns.map(([key]) => [key, text(row[key])]));
    if (!["completed", "expired", "cancelled", "no show"].includes(result.status.toLowerCase())) throw invalid("Only completed, expired, cancelled or no-show appointments can be exported from History.");
    return result;
  });
  const filters = Object.fromEntries([["search",1000],["source",20],["dateMode",20],["date",10],["dateFrom",10],["dateTo",10],["bookedDate",10],["status",50],["service",500],["doctor",500]].map(([key,max]) => [key, text(payload.filters?.[key],max)]));
  return { format: payload.format, rows, filters };
}
function appointmentSection(label, value) {
  return `<div class="row"><dt>${escape(label)}</dt><dd>${escape(value || "Not recorded")}</dd></div>`;
}
function filterSummary(filters) {
  const parts = [], modes = { today: "Today", tomorrow: "Tomorrow", this_week: "This Week", custom_date: "Custom Date", custom_range: "Custom Date Range" };
  if (filters.search) parts.push("Search: " + filters.search);
  if (filters.source && filters.source !== "all") parts.push("Source: " + filters.source);
  if (filters.date) parts.push("Appointment date: " + filters.date);
  else if (filters.dateMode && filters.dateMode !== "all") {
    parts.push("Date: " + (modes[filters.dateMode] || filters.dateMode));
    if (filters.dateMode.startsWith("custom") && filters.dateFrom) parts.push("From: " + filters.dateFrom);
    if (filters.dateMode === "custom_range" && filters.dateTo) parts.push("To: " + filters.dateTo);
  }
  for (const [key, label] of [["bookedDate", "Booked date"], ["status", "Status"], ["service", "Service"], ["doctor", "Doctor"]]) if (filters[key] && filters[key] !== "all") parts.push(label + ": " + filters[key]);
  return parts.join("; ") || "All loaded home service history";
}
function exportFilename(format, now = new Date(), scope = "history") {
  const stamp = new Intl.DateTimeFormat("sv-SE", { timeZone: "Asia/Manila", year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit", second: "2-digit", hour12: false }).format(now).replace(/[^0-9]/g, "-");
  return `alphastar-home-service-${scope === "appointment" ? "appointment" : "history"}-${stamp}.${format}`;
}
function dateSerial(value) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return null;
  const time = Date.parse(value + "T00:00:00Z");
  return Number.isFinite(time) && new Date(time).toISOString().slice(0, 10) === value ? time / 86400000 + 25569 : null;
}
function buildAppointmentHistoryWorkbook(payload, now = new Date()) {
  const input = validatePayload(payload), ns = "http://schemas.openxmlformats.org/spreadsheetml/2006/main", last = input.rows.length + 7;
  const rows = input.rows.map((record, index) => {
    const row = index + 8, stripe = index % 2 ? 5 : 4;
    const cells = columns.map(([key], col) => {
      const letter = String.fromCharCode(65 + col), value = record[key], date = key === "date" ? dateSerial(value) : null;
      return date !== null ? `<c r="${letter}${row}" s="${index % 2 ? 7 : 6}"><v>${date}</v></c>` : stringCell(letter, row, value || (key === "date" ? "Not scheduled" : ""), stripe);
    }).join("");
    const lines = Math.max(...columns.map(([key, , width]) => String(record[key]).split(/\r?\n/).reduce((count, line) => count + Math.max(1, Math.ceil(line.length / Math.max(10, width - 2))), 0)));
    return `<row r="${row}" ht="${Math.min(409, Math.max(30, lines * 15 + 9))}" customHeight="1">${cells}</row>`;
  }).join("");
  const styles = `<styleSheet xmlns="${ns}"><numFmts count="1"><numFmt numFmtId="164" formatCode="yyyy-mm-dd"/></numFmts><fonts count="4"><font><sz val="11"/><name val="Arial"/><color rgb="FF173F3C"/></font><font><b/><sz val="16"/><name val="Arial"/><color rgb="FF173F3C"/></font><font><b/><sz val="11"/><name val="Arial"/><color rgb="FFFFFFFF"/></font><font><sz val="10"/><name val="Arial"/><color rgb="FF53716B"/></font></fonts><fills count="4"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill><fill><patternFill patternType="solid"><fgColor rgb="FF0C786E"/><bgColor indexed="64"/></patternFill></fill><fill><patternFill patternType="solid"><fgColor rgb="FFF0F8F6"/><bgColor indexed="64"/></patternFill></fill></fills><borders count="2"><border><left/><right/><top/><bottom/><diagonal/></border><border><left/><right/><top/><bottom style="hair"><color rgb="FFD9E8E3"/></bottom><diagonal/></border></borders><cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs><cellXfs count="9"><xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0"/><xf numFmtId="0" fontId="1" fillId="0" borderId="0" xfId="0"/><xf numFmtId="0" fontId="3" fillId="0" borderId="0" xfId="0"/><xf numFmtId="0" fontId="2" fillId="2" borderId="0" xfId="0" applyAlignment="1"><alignment horizontal="center" vertical="center" wrapText="1"/></xf>${[4,5,6,7].map(style => `<xf numFmtId="${style > 5 ? 164 : 0}" fontId="0" fillId="${style % 2 ? 3 : 0}" borderId="1" xfId="0" applyAlignment="1"${style > 5 ? ' applyNumberFormat="1"' : ''}><alignment horizontal="${style > 5 ? "center" : "left"}" vertical="center" wrapText="1"/></xf>`).join("")}<xf numFmtId="0" fontId="3" fillId="0" borderId="0" xfId="0" applyAlignment="1"><alignment vertical="center" wrapText="1"/></xf></cellXfs><cellStyles count="1"><cellStyle name="Normal" xfId="0" builtinId="0"/></cellStyles></styleSheet>`;
  const sheet = `<worksheet xmlns="${ns}"><sheetPr><tabColor rgb="FF0C786E"/><pageSetUpPr fitToPage="1"/></sheetPr><dimension ref="A1:G${last}"/><sheetViews><sheetView showGridLines="0" workbookViewId="0"><pane xSplit="2" ySplit="7" topLeftCell="C8" activePane="bottomRight" state="frozen"/></sheetView></sheetViews><sheetFormatPr defaultRowHeight="18"/><cols>${columns.map(([, , width], i) => `<col min="${i+1}" max="${i+1}" width="${width}" customWidth="1"/>`).join("")}</cols><sheetData><row r="1" ht="8" customHeight="1"/><row r="2" ht="26" customHeight="1">${stringCell("A",2,"Home Service History",1)}</row><row r="3">${stringCell("A",3,"Exported: " + displayDate(now.toISOString()),2)}${stringCell("D",3,"Appointments",2)}<c r="E3"><v>${input.rows.length}</v></c></row><row r="4" ht="${Math.max(18, Math.ceil(("Filters: " + filterSummary(input.filters)).length / 150) * 14 + 4)}" customHeight="1">${stringCell("A",4,"Filters: " + filterSummary(input.filters),8)}</row><row r="5">${stringCell("A",5,"Source: Alphastar Home Service History. Schedule: Asia/Manila (UTC+08:00).",2)}</row><row r="6" ht="8" customHeight="1"/><row r="7" ht="34" customHeight="1">${columns.map(([,label],i) => stringCell(String.fromCharCode(65+i),7,label,3)).join("")}</row>${rows}</sheetData><autoFilter ref="A7:G${last}"/><mergeCells count="1"><mergeCell ref="A4:G4"/></mergeCells><pageMargins left="0.3" right="0.3" top="0.4" bottom="0.4" header="0.2" footer="0.2"/><pageSetup paperSize="9" orientation="landscape" fitToWidth="1" fitToHeight="0"/><headerFooter><oddFooter>&amp;LAlphastar - Confidential Home Service History&amp;RPage &amp;P of &amp;N</oddFooter></headerFooter></worksheet>`;
  return zip({
    "[Content_Types].xml": '<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/><Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/><Override PartName="/xl/worksheets/sheet1.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/></Types>',
    "_rels/.rels": '<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/></Relationships>',
    "xl/workbook.xml": `<workbook xmlns="${ns}" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"><bookViews><workbookView/></bookViews><sheets><sheet name="Home Service History" sheetId="1" r:id="rId1"/></sheets><definedNames><definedName name="_xlnm.Print_Titles" localSheetId="0">'Home Service History'!$7:$7</definedName></definedNames></workbook>`,
    "xl/_rels/workbook.xml.rels": '<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet1.xml"/><Relationship Id="rId2" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/></Relationships>',
    "xl/styles.xml": styles, "xl/worksheets/sheet1.xml": sheet,
  });
}
function buildPdfHtml(input, now, logo, font) {
  return `<!doctype html><html><head><meta charset="utf-8"><meta http-equiv="Content-Security-Policy" content="default-src 'none'; img-src data:; font-src data:; style-src 'unsafe-inline'"><style>@font-face{font-family:Poppins;src:url(data:font/ttf;base64,${font}) format('truetype')}@page{size:A4 landscape;margin:12mm 10mm 16mm}*{box-sizing:border-box}body{margin:0;color:#173f3c;font:11px/1.5 Poppins,Arial,sans-serif}header{display:flex;align-items:center;justify-content:space-between;gap:20px;padding-bottom:12px;border-bottom:2px solid #0c786e}header img{width:180px;height:52px;object-fit:contain}h1{margin:0;font-size:21px}header p{margin:4px 0 0;color:#53716b}.meta{margin:12px 0;overflow-wrap:anywhere}.meta p{margin:4px 0}table{width:100%;border-collapse:collapse;table-layout:fixed}thead{display:table-header-group}tr{break-inside:avoid}th{padding:8px;background:#0c786e;color:#fff;text-align:left;font-size:10px}td{padding:8px;border-bottom:1px solid #d9e8e3;vertical-align:top;overflow-wrap:anywhere;white-space:pre-wrap}tbody tr:nth-child(even){background:#f0f8f6}</style></head><body><header><div><h1>Home Service History</h1><p>Alphastar Laboratory</p></div><img src="data:image/png;base64,${logo}" alt="Alphastar Laboratory"></header><section class="meta"><p><strong>Exported:</strong> ${escape(displayDate(now.toISOString()))} (Asia/Manila). <strong>Appointments:</strong> ${input.rows.length}</p><p><strong>Filters:</strong> ${escape(filterSummary(input.filters))}</p><p>Schedule: Asia/Manila (UTC+08:00).</p></section><table><colgroup>${[20,12,15,21,12,12,8].map(width => `<col style="width:${width}%">`).join("")}</colgroup><thead><tr>${columns.map(([,label]) => `<th>${escape(label)}</th>`).join("")}</tr></thead><tbody>${input.rows.map(row => '<tr>' + columns.map(([key]) => `<td>${escape(row[key] || (key === "date" ? "Not scheduled" : ""))}</td>`).join("") + '</tr>').join("")}</tbody></table></body></html>`;
}
function buildAppointmentPdfHtml(input, now, logo, font) {
  const a = input.appointment;
  const sections = [
    ["Appointment details", [["Appointment ID",a.appointmentId],["Service",a.service],["Status",a.status],["Booking source",a.bookingSource]]],
    ["Patient", [["Patient name",a.patientName],["Patient ID",a.patientId],["Email",a.email],["Contact number",a.phone],["Current profile address",a.address]]],
    ["Schedule", [["Selected service",a.service],["Doctor / provider",a.provider],["Appointment date",a.date],["Time slot",a.time]]],
    ["Record", [["Date booked (PH time)",a.bookedAt],["Created by",a.createdBy],...(a.completedAt ? [["Completed on (PH time)",a.completedAt]] : []),...(a.cancelledAt ? [["Cancelled on (PH time)",a.cancelledAt]] : []),...(a.expiredAt ? [["Expired on (PH time)",a.expiredAt]] : []),["Last updated (PH time)",a.updatedAt]]],
    ["Notes", [["Patient concerns",a.notes],["Cancellation reason",a.cancellationReason]]],
  ];
  const blocks = sections.map(([title,rows]) => `<section class="card"><h2>${escape(title)}</h2><dl>${rows.map(([label,value]) => appointmentSection(label,value)).join("")}</dl></section>`).join("");
  return `<!doctype html><html><head><meta charset="utf-8"><meta http-equiv="Content-Security-Policy" content="default-src 'none'; img-src data:; font-src data:; style-src 'unsafe-inline'"><style>@font-face{font-family:Poppins;src:url(data:font/ttf;base64,${font}) format('truetype')}@page{size:A4 portrait;margin:13mm 12mm 18mm}*{box-sizing:border-box}body{margin:0;color:#173f3c;font:10px/1.5 Poppins,Arial,sans-serif}header{display:flex;align-items:center;justify-content:space-between;gap:18px;padding-bottom:12px;border-bottom:2px solid #0c786e}header img{width:150px;height:44px;object-fit:contain}h1{margin:0;font-size:20px}header p{margin:4px 0 0;color:#53716b}.meta{margin:10px 0 14px;color:#53716b}.card{margin:0 0 10px;padding:10px 12px;border:1px solid #d9e8e3;border-radius:8px;break-inside:avoid}h2{margin:0 0 7px;padding-bottom:5px;border-bottom:1px solid #d9e8e3;color:#0c786e;font-size:11px;text-transform:uppercase;letter-spacing:.08em}dl{margin:0}.row{display:grid;grid-template-columns:34% 1fr;gap:10px;padding:3px 0;break-inside:avoid}dt{color:#53716b}dd{margin:0;font-weight:600;white-space:pre-wrap;overflow-wrap:anywhere}</style></head><body><header><div><h1>Home Service Appointment</h1><p>Alphastar Laboratory</p></div><img src="data:image/png;base64,${logo}" alt="Alphastar Laboratory"></header><p class="meta"><strong>Exported:</strong> ${escape(displayDate(now.toISOString()))} (Asia/Manila) &nbsp; <strong>Appointment:</strong> ${escape(a.appointmentId)}</p>${blocks}</body></html>`;
}
async function createAppointmentHistoryPdf(BrowserWindow, payload, now = new Date()) {
  const input = validatePayload(payload), [logo,font] = await Promise.all([fs.readFile(path.join(__dirname,"src/assets/alphastar picture.png")),fs.readFile(path.join(__dirname,"src/assets/fonts/Poppins-Medium.ttf"))]);
  const win = new BrowserWindow({ show:false, webPreferences:{sandbox:true,contextIsolation:true,nodeIntegration:false,javascript:false,backgroundThrottling:false,partition:"appointment-history-export"} });
  win.webContents.setWindowOpenHandler(() => ({ action:"deny" }));
  win.webContents.session.webRequest.onBeforeRequest((details,done) => done({cancel:!details.url.startsWith("data:")}));
  win.webContents.on("will-navigate", event => event.preventDefault());
  try {
    const html = input.scope === "appointment"
      ? buildAppointmentPdfHtml(input,now,logo.toString("base64"),font.toString("base64"))
      : buildPdfHtml(input,now,logo.toString("base64"),font.toString("base64"));
    await win.loadURL("data:text/html;charset=utf-8," + encodeURIComponent(html));
    const documentLabel = input.scope === "appointment" ? "Home Service Appointment" : "Home Service History";
    return await win.webContents.printToPDF({pageSize:"A4",landscape:input.scope !== "appointment",preferCSSPageSize:true,printBackground:true,displayHeaderFooter:true,headerTemplate:"<span></span>",
      footerTemplate:`<div style="font:9px Arial;color:#53716b;width:100%;padding:0 10mm;display:flex;justify-content:space-between"><span>Alphastar - Confidential ${documentLabel}</span><span>Page <span class="pageNumber"></span> of <span class="totalPages"></span></span></div>`,generateTaggedPDF:true});
  } finally { if (!win.isDestroyed()) win.destroy(); }
}
function registerAppointmentHistoryExports({ ipcMain, BrowserWindow, dialog }, mainWindow) {
  let busy = false;
  const trusted = pathToFileURL(path.join(__dirname,"src/index.html")).href;
  ipcMain.removeHandler("desktop:appointment-history-export");
  ipcMain.handle("desktop:appointment-history-export", async (event,payload) => {
    if (event.sender !== mainWindow.webContents || event.senderFrame !== mainWindow.webContents.mainFrame || event.sender.getURL().split(/[?#]/)[0] !== trusted) throw new Error("Untrusted home service history export request.");
    if (busy) return {ok:false,error:"An home service history export is already open."};
    busy = true;
    try {
      const input = validatePayload(payload), now = new Date(), format = input.format;
      const choice = await dialog.showSaveDialog(mainWindow,{title:input.scope === "appointment" ? "Export Home Service Appointment to PDF" : "Export Home Service History to " + (format === "xlsx" ? "Excel" : "PDF"),defaultPath:exportFilename(format,now,input.scope),filters:[{name:format === "xlsx" ? "Excel workbook" : "PDF document",extensions:[format]}],properties:["showOverwriteConfirmation"]});
      if (choice.canceled || !choice.filePath) return {canceled:true};
      if (path.extname(choice.filePath).toLowerCase() !== "." + format) throw invalid("Please choose a ." + format + " filename.");
      const bytes = format === "xlsx" ? buildAppointmentHistoryWorkbook(input,now) : await createAppointmentHistoryPdf(BrowserWindow,input,now);
      await fs.writeFile(choice.filePath,bytes);
      return {ok:true,filename:path.basename(choice.filePath)};
    } catch (error) { return {ok:false,error:error.code === "APPOINTMENT_HISTORY_EXPORT_INPUT" ? error.message : "Home service history could not be saved. Check the folder and try again."}; }
    finally { busy = false; }
  });
}
module.exports = { validatePayload, filterSummary, exportFilename, buildAppointmentHistoryWorkbook, buildPdfHtml, createAppointmentHistoryPdf, registerAppointmentHistoryExports, MAX_ROWS };
