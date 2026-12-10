"use strict";

const fs = require("node:fs/promises");
const path = require("node:path");
const { pathToFileURL } = require("node:url");
const Reports = require("./src/js/workspace-reports");
const { exportFilename: timestampedFilename } = require("./export-filename");
const { tablePackage: { escape, displayDate, stringCell, zip } } = require("./system-logs-export");

function exportFilename(report, format, now) {
  const ids = report.sections.map(section => section.id);
  const combined = [
    ["all", "Generate All Reports"],
    ["forms", "Medical Forms"],
    ["stock", "Medicine & Supply Stock"],
  ].find(([selection]) => {
    const expected = Reports.selectedIds(selection);
    return ids.length === expected.length && expected.every(id => ids.includes(id));
  });
  const subject = combined?.[1] || ids.map(id => Reports.definitions[id].title).join(" and ");
  return timestampedFilename("generate-reports", subject, format, now);
}

function buildWorkspaceWorkbook(report) {
  const { period, sections } = Reports.validate(report);
  const namespace = "http://schemas.openxmlformats.org/spreadsheetml/2006/main";
  const relationships = "http://schemas.openxmlformats.org/officeDocument/2006/relationships";
  const entries = {};
  const sheets = [];
  const parts = [];
  const links = [];
  for (const { id, groups } of sections) {
    const { title, columns } = Reports.definitions[id];
    const index = sheets.length + 1;
    const part = `worksheets/sheet${index}.xml`;
    const rows = [[title], [`${period.start} to ${period.end} (Asia/Manila)`]];
    if (!groups.length) rows.push(columns, ["No matching records."]);
    for (const group of groups) {
      if (group.label) rows.push([], [group.label]);
      rows.push(Reports.columnsFor(id, group));
      rows.push(...(group.rows.length ? group.rows : [["No matching records."]]));
    }
    const cells = rows.map((row, i) => `<row r="${i + 1}">${row.map((value, col) => stringCell(String.fromCharCode(65 + col), i + 1, value, 0)).join("")}</row>`).join("");
    entries[`xl/${part}`] = `<worksheet xmlns="${namespace}"><cols><col min="1" max="${columns.length}" width="30" customWidth="1"/></cols><sheetData>${cells}</sheetData></worksheet>`;
    sheets.push(`<sheet name="${escape(title)}" sheetId="${index}" r:id="rId${index}"/>`);
    parts.push(`<Override PartName="/xl/${part}" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>`);
    links.push(`<Relationship Id="rId${index}" Type="${relationships}/worksheet" Target="${part}"/>`);
  }
  return zip({
    ...entries,
    "[Content_Types].xml": `<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/>${parts.join("")}</Types>`,
    "_rels/.rels": `<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="${relationships}/officeDocument" Target="xl/workbook.xml"/></Relationships>`,
    "xl/workbook.xml": `<workbook xmlns="${namespace}" xmlns:r="${relationships}"><sheets>${sheets.join("")}</sheets></workbook>`,
    "xl/_rels/workbook.xml.rels": `<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">${links.join("")}</Relationships>`,
  });
}

function buildReportHtml(report, logo) {
  const { period, generatedAt, sections } = Reports.validate(report);
  const dateFormat = new Intl.DateTimeFormat("en-PH", { dateStyle: "medium", timeZone: "UTC" });
  const labelDate = day => dateFormat.format(new Date(day + "T00:00:00Z"));
  const rangeLabel = period.start === period.end ? labelDate(period.start) : `${labelDate(period.start)} to ${labelDate(period.end)}`;
  const markup = sections.map(({ id, groups }) => {
    const { title } = Reports.definitions[id];
    const tables = groups.map(group => {
      const columns = Reports.columnsFor(id, group);
      return `<table><thead>
      <tr><th class="table-title" colspan="${columns.length}">${escape(title)}${group.label ? " / " + escape(group.label) : ""}</th></tr>
      <tr>${columns.map(column => `<th scope="col">${escape(column)}</th>`).join("")}</tr></thead>
      <tbody>${group.rows.length ? group.rows.map(row => `<tr>${row.map(cell => `<td>${escape(cell || "—")}</td>`).join("")}</tr>`).join("") : `<tr><td colspan="${columns.length}">No matching records.</td></tr>`}</tbody></table>`;
    }).join("");
    return `<section><h2>${escape(title)}</h2>${tables || '<p class="empty">No matching records.</p>'}</section>`;
  }).join("");
  return `<!doctype html><html lang="en"><head><meta charset="utf-8">
    <meta http-equiv="Content-Security-Policy" content="default-src 'none'; img-src data:; style-src 'unsafe-inline'">
    <title>AlphaStar Clinic Report</title><style>
    @page { margin: 12mm 12mm 16mm; }
    * { box-sizing: border-box; }
    body { margin: 0; font: 11px/1.45 Arial, sans-serif; color: #193a37; }
    header { display: flex; justify-content: space-between; align-items: center; gap: 16px; padding-bottom: 10px; border-bottom: 2px solid #0c786e; }
    header img { width: 140px; height: 44px; object-fit: contain; }
    h1 { font-size: 22px; margin: 0; } h2 { font-size: 17px; margin: 0; break-after: avoid; }
    p { margin: 3px 0 0; } section { margin: 18px 0; }
    section + section { margin-top: 20px; }
    table { width: 100%; margin: 8px 0 12px; table-layout: fixed; border-collapse: collapse; }
    thead { display: table-header-group; break-after: avoid; } tr { break-inside: avoid; }
    th, td { padding: 7px; text-align: left; vertical-align: top; overflow-wrap: anywhere; border: 1px solid #d9e8e3; }
    th { background: #e8f5f1; color: #193a37; } .table-title { background: #d4ebe5; }
    tr:nth-child(even) td { background: #f5faf8; } .empty { padding: 12px; border: 1px solid #d9e8e3; }
    </style></head><body>
    <header><div><h1>AlphaStar Clinic Report</h1><p>${escape(rangeLabel)} (Asia/Manila)</p><p>Generated ${escape(displayDate(generatedAt))} · Confidential clinic records</p></div>
    <img src="data:image/png;base64,${logo}" alt="AlphaStar"></header>${markup}</body></html>`;
}

async function withReportWindow(BrowserWindow, report, action, parent) {
  const logo = await fs.readFile(path.join(__dirname, "src/assets/alphastar picture.png"));
  const html = buildReportHtml(report, logo.toString("base64"));
  const win = new BrowserWindow({ show: false, parent, webPreferences: {
    sandbox: true, contextIsolation: true, nodeIntegration: false, javascript: false,
    backgroundThrottling: false, partition: "alphastar-workspace-reports",
  } });
  win.webContents.setWindowOpenHandler(() => ({ action: "deny" }));
  win.webContents.on("will-navigate", event => event.preventDefault());
  win.webContents.session.webRequest.onBeforeRequest((details, done) => done({ cancel: !details.url.startsWith("data:") }));
  try {
    await win.loadURL("data:text/html;charset=utf-8;base64," + Buffer.from(html).toString("base64"));
    return await action(win.webContents);
  } finally {
    if (!win.isDestroyed()) win.destroy();
  }
}

function createWorkspaceReportPdf(BrowserWindow, report) {
  return withReportWindow(BrowserWindow, report, contents => contents.printToPDF({
    pageSize: "A4", preferCSSPageSize: true, printBackground: true, generateTaggedPDF: true,
    displayHeaderFooter: true, headerTemplate: "<span></span>",
    footerTemplate: '<div style="font:9px Arial;width:100%;padding:0 12mm;text-align:right">Page <span class="pageNumber"></span> of <span class="totalPages"></span></div>',
  }));
}

function printReport(contents, landscape = false) {
  return new Promise((resolve, reject) => {
    const finish = (printed, reason) => {
      contents.removeListener("destroyed", onDestroyed);
      if (printed) resolve({ ok: true });
      else if (reason === "Print job canceled") resolve({ canceled: true });
      else reject(Error("Windows could not send the report. Select an available printer or export the report to PDF."));
    };
    const onDestroyed = () => finish(false, "Print job canceled");
    contents.once("destroyed", onDestroyed);
    try {
      contents.print({ silent: false, pageSize: "A4", printBackground: true, landscape }, finish);
    } catch {
      finish(false);
    }
  });
}

function registerWorkspaceReports({ ipcMain, BrowserWindow, dialog }, mainWindow) {
  const trusted = pathToFileURL(path.join(__dirname, "src/index.html")).href;
  const checkSender = event => {
    if (event.sender !== mainWindow.webContents || event.senderFrame !== mainWindow.webContents.mainFrame ||
      event.sender.getURL().split(/[?#]/)[0] !== trusted) throw Error("Untrusted report request.");
  };
  let busy = false;
  ipcMain.removeHandler("desktop:workspace-report-output");
  ipcMain.handle("desktop:workspace-report-output", async (event, payload) => {
    checkSender(event);
    if (busy) return { ok: false, error: "A report is already being processed." };
    busy = true;
    try {
      if (!["print", "pdf", "xlsx"].includes(payload?.action)) throw Error("Choose Print, PDF, or Excel.");
      const report = Reports.validate(payload.report);
      if (payload.action === "print") {
        if (payload.confirmPrint === true) {
          return await withReportWindow(BrowserWindow, report, printReport, mainWindow);
        }
        return { ok: true, previewPdf: await createWorkspaceReportPdf(BrowserWindow, report) };
      }
      const format = payload.action;
      const excel = format === "xlsx";
      const choice = await dialog.showSaveDialog(mainWindow, {
        title: excel ? "Export report to Excel" : "Export report to PDF",
        defaultPath: exportFilename(report, format),
        filters: [{ name: excel ? "Excel workbook" : "PDF document", extensions: [format] }], properties: ["showOverwriteConfirmation"],
      });
      if (choice.canceled || !choice.filePath) return { canceled: true };
      if (path.extname(choice.filePath).toLowerCase() !== `.${format}`) throw Error(`Choose a .${format} filename.`);
      const bytes = excel ? buildWorkspaceWorkbook(report) : await createWorkspaceReportPdf(BrowserWindow, report);
      await fs.writeFile(choice.filePath, bytes);
      return { ok: true, filename: path.basename(choice.filePath) };
    } catch (error) {
      return { ok: false, error: error.message || "The report could not be processed." };
    } finally {
      busy = false;
    }
  });
}

module.exports = { buildReportHtml, buildWorkspaceWorkbook, createWorkspaceReportPdf, exportFilename, printReport, registerWorkspaceReports };
