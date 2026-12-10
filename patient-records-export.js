"use strict";
// Local exports of the visible patient directory only. Never reads clinic storage.
const fs = require("node:fs/promises");
const path = require("node:path");
const { pathToFileURL } = require("node:url");
const { tablePackage: { zip, stringCell, escape, displayDate } } = require("./system-logs-export");
const MAX_ROWS = 10000;
const columns = [
  ["patientId", "Patient ID", 20], ["fullName", "Full Name", 34],
  ["age", "Age", 10], ["sex", "Sex", 14],
  ["contact", "Contact", 23], ["email", "Email Address", 40],
];
const invalid = message => Object.assign(new Error(message), { code: "PATIENT_RECORDS_EXPORT_INPUT" });
function text(value, max = 500) {
  if (value === undefined || value === null) return "";
  if (typeof value !== "string" || value.length > max) throw invalid("A patient entry is too large or invalid. Narrow the search and try again.");
  return value.replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f\ufffe\uffff]/g, "");
}
function validatePayload(payload) {
  if (!payload || !["xlsx", "pdf"].includes(payload.format) || !Array.isArray(payload.rows) || !payload.rows.length) throw invalid("Choose matching patient records and a valid export format.");
  if (payload.rows.length > MAX_ROWS || JSON.stringify(payload).length > 8 * 1024 * 1024) throw invalid("Export up to 10,000 patients at once. Narrow the search and try again.");
  const rows = payload.rows.map(row => {
    if (!row || typeof row !== "object" || Array.isArray(row)) throw invalid("A patient record is invalid.");
    return Object.fromEntries(columns.map(([key]) => [key, text(row[key])]));
  });
  const month = text(payload.filters?.month, 16);
  if (month && !/^(all|undated|[1-9]\d{3}-(0[1-9]|1[0-2]))$/.test(month)) throw invalid("Choose a valid registration month.");
  return { format: payload.format, rows, filters: { search: text(payload.filters?.search, 1000), ...(month ? { month } : {}) } };
}
function filterSummary(filters) {
  const month = filters.month === "undated" ? "Legacy / undated records" : filters.month && filters.month !== "all" ? "Registration month: " + new Intl.DateTimeFormat("en-PH", { month:"long", year:"numeric", timeZone:"Asia/Manila" }).format(new Date(filters.month + "-01T00:00:00+08:00")) : "All months";
  return filters.month ? month + (filters.search ? " | Search: " + filters.search : "") : filters.search ? "Search: " + filters.search : "All loaded patient records";
}
function exportFilename(format, now = new Date()) {
  const stamp = new Intl.DateTimeFormat("sv-SE", { timeZone: "Asia/Manila", year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit", second: "2-digit", hour12: false }).format(now).replace(/[^0-9]/g, "-");
  return `alphastar-patient-records-${stamp}.${format}`;
}
function buildPatientRecordsWorkbook(payload, now = new Date()) {
  const input = validatePayload(payload), ns = "http://schemas.openxmlformats.org/spreadsheetml/2006/main", last = input.rows.length + 7;
  const rows = input.rows.map((record, index) => {
    const row = index + 8, stripe = index % 2 ? 5 : 4;
    const cells = columns.map(([key], col) => {
      const letter = String.fromCharCode(65 + col), value = record[key];
      // Age is numeric when the source has a plain non-negative age; unknown values stay text.
      return key === "age" && /^\d{1,4}(?:\.\d{1,3})?$/.test(value)
        ? `<c r="${letter}${row}" s="${index % 2 ? 7 : 6}"><v>${Number(value)}</v></c>`
        : stringCell(letter, row, value, stripe);
    }).join("");
    const lines = Math.max(...columns.map(([key, , width]) => String(record[key]).split(/\r?\n/).reduce((count, line) => count + Math.max(1, Math.ceil(line.length / Math.max(8, width - 2))), 0)));
    return `<row r="${row}" ht="${Math.min(409, Math.max(30, lines * 15 + 9))}" customHeight="1">${cells}</row>`;
  }).join("");
  const styles = `<styleSheet xmlns="${ns}"><fonts count="4"><font><sz val="11"/><name val="Arial"/><color rgb="FF173F3C"/></font><font><b/><sz val="16"/><name val="Arial"/><color rgb="FF173F3C"/></font><font><b/><sz val="11"/><name val="Arial"/><color rgb="FFFFFFFF"/></font><font><sz val="10"/><name val="Arial"/><color rgb="FF53716B"/></font></fonts><fills count="4"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill><fill><patternFill patternType="solid"><fgColor rgb="FF0C786E"/><bgColor indexed="64"/></patternFill></fill><fill><patternFill patternType="solid"><fgColor rgb="FFF0F8F6"/><bgColor indexed="64"/></patternFill></fill></fills><borders count="2"><border><left/><right/><top/><bottom/><diagonal/></border><border><left/><right/><top/><bottom style="hair"><color rgb="FFD9E8E3"/></bottom><diagonal/></border></borders><cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs><cellXfs count="9"><xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0"/><xf numFmtId="0" fontId="1" fillId="0" borderId="0" xfId="0"/><xf numFmtId="0" fontId="3" fillId="0" borderId="0" xfId="0"/><xf numFmtId="0" fontId="2" fillId="2" borderId="0" xfId="0" applyAlignment="1"><alignment horizontal="center" vertical="center" wrapText="1"/></xf>${[4,5,6,7].map(style => `<xf numFmtId="${style < 6 ? 49 : 0}" fontId="0" fillId="${style % 2 ? 3 : 0}" borderId="1" xfId="0" applyAlignment="1" applyNumberFormat="1"><alignment horizontal="${style > 5 ? "right" : "left"}" vertical="center" wrapText="1"/></xf>`).join("")}<xf numFmtId="0" fontId="3" fillId="0" borderId="0" xfId="0" applyAlignment="1"><alignment vertical="center" wrapText="1"/></xf></cellXfs><cellStyles count="1"><cellStyle name="Normal" xfId="0" builtinId="0"/></cellStyles></styleSheet>`;
  const summary = "Filters: " + filterSummary(input.filters);
  const sheet = `<worksheet xmlns="${ns}"><sheetPr><tabColor rgb="FF0C786E"/><pageSetUpPr fitToPage="1"/></sheetPr><dimension ref="A1:F${last}"/><sheetViews><sheetView showGridLines="0" workbookViewId="0"><pane xSplit="2" ySplit="7" topLeftCell="C8" activePane="bottomRight" state="frozen"/></sheetView></sheetViews><sheetFormatPr defaultRowHeight="18"/><cols>${columns.map(([, , width], i) => `<col min="${i+1}" max="${i+1}" width="${width}" customWidth="1"/>`).join("")}</cols><sheetData><row r="1" ht="8" customHeight="1"/><row r="2" ht="26" customHeight="1">${stringCell("A",2,"Patient Records",1)}</row><row r="3">${stringCell("A",3,"Exported: " + displayDate(now.toISOString()),2)}${stringCell("D",3,"Patients",2)}<c r="E3"><v>${input.rows.length}</v></c></row><row r="4" ht="${Math.max(22, Math.ceil(summary.length / 125) * 15 + 5)}" customHeight="1">${stringCell("A",4,summary,8)}</row><row r="5" ht="30" customHeight="1">${stringCell("A",5,"Source: Alphastar Patient Records. Filtered loaded directory; export time: Asia/Manila.",8)}</row><row r="6" ht="8" customHeight="1"/><row r="7" ht="34" customHeight="1">${columns.map(([,label],i) => stringCell(String.fromCharCode(65+i),7,label,3)).join("")}</row>${rows}</sheetData><autoFilter ref="A7:F${last}"/><mergeCells count="2"><mergeCell ref="A4:F4"/><mergeCell ref="A5:F5"/></mergeCells><pageMargins left="0.3" right="0.3" top="0.4" bottom="0.4" header="0.2" footer="0.2"/><pageSetup paperSize="9" orientation="landscape" fitToWidth="1" fitToHeight="0"/><headerFooter><oddFooter>&amp;LAlphastar - Confidential Patient Records&amp;RPage &amp;P of &amp;N</oddFooter></headerFooter></worksheet>`;
  return zip({
    "[Content_Types].xml": '<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/><Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/><Override PartName="/xl/worksheets/sheet1.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/></Types>',
    "_rels/.rels": '<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/></Relationships>',
    "xl/workbook.xml": `<workbook xmlns="${ns}" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"><bookViews><workbookView/></bookViews><sheets><sheet name="Patient Records" sheetId="1" r:id="rId1"/></sheets><definedNames><definedName name="_xlnm.Print_Titles" localSheetId="0">'Patient Records'!$7:$7</definedName></definedNames></workbook>`,
    "xl/_rels/workbook.xml.rels": '<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet1.xml"/><Relationship Id="rId2" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/></Relationships>',
    "xl/styles.xml": styles, "xl/worksheets/sheet1.xml": sheet,
  });
}
function buildPdfHtml(input, now, logo, font) {
  return `<!doctype html><html><head><meta charset="utf-8"><title>Patient Records - Alphastar</title>
    <meta http-equiv="Content-Security-Policy" content="default-src 'none'; img-src data:; font-src data:; style-src 'unsafe-inline'">
    <style>
      @font-face{font-family:Poppins;src:url(data:font/ttf;base64,${font}) format('truetype')}
      @page{size:A4 landscape;margin:12mm 10mm 16mm}
      *{box-sizing:border-box}body{margin:0;color:#173f3c;font:11px/1.5 Poppins,Arial,sans-serif}
      header{display:flex;align-items:center;justify-content:space-between;gap:20px;padding-bottom:12px;border-bottom:2px solid #0c786e}
      header img{width:180px;height:52px;object-fit:contain}h1{margin:0;font-size:21px}
      header p{margin:4px 0 0;color:#53716b}.meta{margin:12px 0;overflow-wrap:anywhere}.meta p{margin:4px 0}
      table{width:100%;border-collapse:collapse;table-layout:fixed}thead{display:table-header-group}tr{break-inside:avoid}
      th{padding:8px;background:#0c786e;color:white;text-align:left;font-size:10px}
      td{padding:8px;border-bottom:1px solid #d9e8e3;vertical-align:top;overflow-wrap:anywhere;white-space:pre-wrap}
      tbody tr:nth-child(even){background:#f0f8f6}td:nth-child(3){text-align:right}
    </style></head><body>
    <header><div><h1>Patient Records</h1><p>Alphastar Laboratory</p></div><img src="data:image/png;base64,${logo}" alt="Alphastar Laboratory"></header>
    <section class="meta"><p><strong>Exported:</strong> ${escape(displayDate(now.toISOString()))} (Asia/Manila). <strong>Patients:</strong> ${input.rows.length}</p>
      <p><strong>Filters:</strong> ${escape(filterSummary(input.filters))}</p><p>Source: Alphastar Patient Records. Filtered loaded directory.</p></section>
    <table><colgroup>${[16,26,8,10,18,22].map(width => `<col style="width:${width}%">`).join("")}</colgroup>
      <thead><tr>${columns.map(([,label]) => `<th>${escape(label)}</th>`).join("")}</tr></thead>
      <tbody>${input.rows.map(row => '<tr>' + columns.map(([key]) => `<td>${escape(row[key])}</td>`).join("") + '</tr>').join("")}</tbody>
    </table></body></html>`;
}
async function createPatientRecordsPdf(BrowserWindow, payload, now = new Date()) {
  const input = validatePayload(payload), [logo,font] = await Promise.all([fs.readFile(path.join(__dirname,"src/assets/alphastar picture.png")),fs.readFile(path.join(__dirname,"src/assets/fonts/Poppins-Medium.ttf"))]);
  const win = new BrowserWindow({show:false,webPreferences:{sandbox:true,contextIsolation:true,nodeIntegration:false,javascript:false,backgroundThrottling:false,partition:"patient-records-export"}});
  win.webContents.setWindowOpenHandler(()=>({action:"deny"}));
  win.webContents.session.webRequest.onBeforeRequest((details,done)=>done({cancel:!details.url.startsWith("data:")}));
  win.webContents.on("will-navigate",event=>event.preventDefault());
  try {
    await win.loadURL("data:text/html;charset=utf-8," + encodeURIComponent(buildPdfHtml(input,now,logo.toString("base64"),font.toString("base64"))));
    return await win.webContents.printToPDF({pageSize:"A4",landscape:true,preferCSSPageSize:true,printBackground:true,displayHeaderFooter:true,headerTemplate:"<span></span>",footerTemplate:'<div style="font:9px Arial;color:#53716b;width:100%;padding:0 10mm;display:flex;justify-content:space-between"><span>Alphastar - Confidential Patient Records</span><span>Page <span class="pageNumber"></span> of <span class="totalPages"></span></span></div>',generateTaggedPDF:true});
  } finally { if(!win.isDestroyed())win.destroy(); }
}
function registerPatientRecordsExports({ipcMain,BrowserWindow,dialog},mainWindow) {
  const trusted = pathToFileURL(path.join(__dirname,"src/index.html")).href;
  let busy = false;
  ipcMain.removeHandler("desktop:patient-records-export");
  ipcMain.handle("desktop:patient-records-export",async(event,payload)=>{
    if(event.sender!==mainWindow.webContents||event.senderFrame!==mainWindow.webContents.mainFrame||event.sender.getURL().split(/[?#]/)[0]!==trusted)throw Error("Untrusted patient records export request.");
    if(busy)return{ok:false,error:"A patient records export is already open."};
    busy=true;
    try {
      const input=validatePayload(payload),now=new Date(),{format}=input;
      const choice=await dialog.showSaveDialog(mainWindow,{title:"Export Patient Records to "+(format==="xlsx"?"Excel":"PDF"),defaultPath:exportFilename(format,now),filters:[{name:format==="xlsx"?"Excel workbook":"PDF document",extensions:[format]}],properties:["showOverwriteConfirmation"]});
      if(choice.canceled||!choice.filePath)return{canceled:true};
      if(path.extname(choice.filePath).toLowerCase()!=="."+format)throw invalid("Please choose a ."+format+" filename.");
      const bytes=format==="xlsx"?buildPatientRecordsWorkbook(input,now):await createPatientRecordsPdf(BrowserWindow,input,now);
      await fs.writeFile(choice.filePath,bytes);
      return{ok:true,filename:path.basename(choice.filePath)};
    } catch(error) { return{ok:false,error:error.code==="PATIENT_RECORDS_EXPORT_INPUT"?error.message:"Patient records could not be saved. Check the folder and try again."}; }
    finally { busy=false; }
  });
}
module.exports={MAX_ROWS,validatePayload,filterSummary,exportFilename,buildPatientRecordsWorkbook,buildPdfHtml,createPatientRecordsPdf,registerPatientRecordsExports};
