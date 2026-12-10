"use strict";

const fs = require("node:fs/promises");
const path = require("node:path");
const { pathToFileURL } = require("node:url");
const { tablePackage: { escape, displayDate } } = require("./system-logs-export");

const MAX_ENTRIES = 10000;
const invalid = message => Object.assign(new Error(message), { code: "PATIENT_VISIT_HISTORY_EXPORT_INPUT" });

function text(value, maximum = 500) {
  if (value === undefined || value === null) return "";
  if (typeof value !== "string" || value.length > maximum) throw invalid("A visit history entry is too large or invalid. Choose a different month and try again.");
  return value.replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f\ufffe\uffff]/g, "");
}

function validMonth(value) {
  const month = text(value, 7);
  if (!/^(?!0000)\d{4}-(0[1-9]|1[0-2])$/.test(month)) throw invalid("Choose a valid visit-report month.");
  return month;
}

function validatePayload(payload) {
  if (!payload || payload.format !== "pdf" || !Array.isArray(payload.groups)) throw invalid("Choose a visit-report month before exporting to PDF.");
  if (JSON.stringify(payload).length > 8 * 1024 * 1024) throw invalid("This visit report is too large. Choose a different month and try again.");
  let count = 0;
  const groups = payload.groups.map(group => {
    if (!group || typeof group !== "object" || Array.isArray(group) || !Array.isArray(group.entries)) throw invalid("A service group is invalid.");
    const entries = group.entries.map(entry => {
      if (!entry || typeof entry !== "object" || Array.isArray(entry)) throw invalid("A visit history entry is invalid.");
      const visitAt = text(entry.visitAt, 100);
      if (!Number.isFinite(Date.parse(visitAt))) throw invalid("A visit date is invalid.");
      count += 1;
      return { patientName: text(entry.patientName, 200) || "Patient name not recorded", visitAt };
    });
    return { serviceName: text(group.serviceName, 250) || "Clinic service not recorded", entries };
  });
  if (count > MAX_ENTRIES) throw invalid("Export up to 10,000 visit entries at once. Choose a different month and try again.");
  return { format: "pdf", month: validMonth(payload.month), groups, count };
}

function monthLabel(month) {
  return new Intl.DateTimeFormat("en-PH", { month: "long", year: "numeric", timeZone: "Asia/Manila" })
    .format(new Date(month + "-01T00:00:00+08:00"));
}

function exportFilename(month) {
  return `alphastar-patient-visit-history-${validMonth(month)}.pdf`;
}

function buildPdfHtml(input, now, logo, font) {
  const body = input.groups.length
    ? input.groups.map(group => `<section class="service-group"><table><colgroup><col style="width:58%"><col style="width:42%"></colgroup><thead><tr><th colspan="2" class="service-heading">${escape(group.serviceName)}</th></tr><tr><th scope="col">Patient Name</th><th scope="col">Visit Date (Asia/Manila)</th></tr></thead><tbody>${group.entries.map(entry => `<tr><td>${escape(entry.patientName)}</td><td>${escape(displayDate(entry.visitAt))}</td></tr>`).join("")}</tbody></table></section>`).join("")
    : '<section class="empty"><h2>No Patient Visit Records</h2><p>No patient visits were recorded for the selected month.</p></section>';
  return `<!doctype html><html><head><meta charset="utf-8"><meta http-equiv="Content-Security-Policy" content="default-src \'none\'; img-src data:; font-src data:; style-src \'unsafe-inline\'"><style>
    @font-face{font-family:Poppins;src:url(data:font/ttf;base64,${font}) format('truetype')}
    @page{size:A4 portrait;margin:12mm 10mm 16mm}*{box-sizing:border-box}body{margin:0;color:#173f3c;font:10.5px/1.5 Poppins,Arial,sans-serif}
    header{display:flex;align-items:center;justify-content:space-between;gap:20px;padding-bottom:12px;border-bottom:2px solid #0c786e}header img{width:160px;height:48px;object-fit:contain}h1{margin:0;font-size:20px}header p,.meta{color:#53716b}.meta{margin:12px 0}.meta p{margin:4px 0}
    .service-group{margin:18px 0}table{width:100%;border-collapse:collapse;table-layout:fixed}thead{display:table-header-group}tr{break-inside:avoid}th{padding:8px;background:#0c786e;color:#fff;text-align:left;font-size:9px}.service-heading{background:#e7f7f3;border:1px solid #bfe5dc;color:#173f3c;font-size:13px;overflow-wrap:anywhere}td{padding:8px;border-bottom:1px solid #d9e8e3;vertical-align:top;overflow-wrap:anywhere}tbody tr:nth-child(even){background:#f0f8f6}.empty{margin-top:28px;padding:24px;text-align:center;border:1px solid #d9e8e3;border-radius:12px;background:#f8fcfb}.empty h2{margin:0 0 8px;font-size:16px}.empty p{margin:0;color:#53716b}
  </style></head><body><header><div><h1>Patient Visit History</h1><p>Alphastar Laboratory</p></div><img src="data:image/png;base64,${logo}" alt="Alphastar Laboratory"></header><section class="meta"><p><strong>Report month:</strong> ${escape(monthLabel(input.month))}</p><p><strong>Exported:</strong> ${escape(displayDate(now.toISOString()))}. <strong>Visit entries:</strong> ${input.count}</p><p>Visits are grouped by the service provided. A visit with more than one service appears under each selected service.</p></section>${body}</body></html>`;
}

async function createPatientVisitHistoryPdf(BrowserWindow, payload, now = new Date()) {
  const input = validatePayload(payload);
  const [logo, font] = await Promise.all([
    fs.readFile(path.join(__dirname, "src/assets/alphastar picture.png")),
    fs.readFile(path.join(__dirname, "src/assets/fonts/Poppins-Medium.ttf")),
  ]);
  const win = new BrowserWindow({ show: false, webPreferences: { sandbox: true, contextIsolation: true, nodeIntegration: false, javascript: false, backgroundThrottling: false, partition: "patient-visit-history-export" } });
  win.webContents.setWindowOpenHandler(() => ({ action: "deny" }));
  win.webContents.session.webRequest.onBeforeRequest((details, done) => done({ cancel: !details.url.startsWith("data:") }));
  win.webContents.on("will-navigate", event => event.preventDefault());
  try {
    await win.loadURL("data:text/html;charset=utf-8," + encodeURIComponent(buildPdfHtml(input, now, logo.toString("base64"), font.toString("base64"))));
    return await win.webContents.printToPDF({ pageSize: "A4", preferCSSPageSize: true, printBackground: true, displayHeaderFooter: true, headerTemplate: "<span></span>", footerTemplate: '<div style="font:9px Arial;color:#53716b;width:100%;padding:0 10mm;display:flex;justify-content:space-between"><span>Alphastar - Confidential Patient Visit History</span><span>Page <span class="pageNumber"></span> of <span class="totalPages"></span></span></div>', generateTaggedPDF: true });
  } finally {
    if (!win.isDestroyed()) win.destroy();
  }
}

function registerPatientVisitHistoryExport({ ipcMain, BrowserWindow, dialog }, mainWindow) {
  const trusted = pathToFileURL(path.join(__dirname, "src/index.html")).href;
  let busy = false;
  ipcMain.removeHandler("desktop:patient-visit-history-export");
  ipcMain.handle("desktop:patient-visit-history-export", async (event, payload) => {
    if (event.sender !== mainWindow.webContents || event.senderFrame !== mainWindow.webContents.mainFrame || event.sender.getURL().split(/[?#]/)[0] !== trusted) throw new Error("Untrusted patient visit history export request.");
    if (busy) return { ok: false, error: "A patient visit history export is already open." };
    busy = true;
    try {
      const input = validatePayload(payload), now = new Date();
      const choice = await dialog.showSaveDialog(mainWindow, { title: "Export Patient Visit History to PDF", defaultPath: exportFilename(input.month), filters: [{ name: "PDF document", extensions: ["pdf"] }], properties: ["showOverwriteConfirmation"] });
      if (choice.canceled || !choice.filePath) return { canceled: true };
      if (path.extname(choice.filePath).toLowerCase() !== ".pdf") throw invalid("Please choose a .pdf filename.");
      await fs.writeFile(choice.filePath, await createPatientVisitHistoryPdf(BrowserWindow, input, now));
      return { ok: true, filename: path.basename(choice.filePath) };
    } catch (error) {
      return { ok: false, error: error.code === "PATIENT_VISIT_HISTORY_EXPORT_INPUT" ? error.message : "Patient visit history could not be saved. Check the folder and try again." };
    } finally {
      busy = false;
    }
  });
}

module.exports = { MAX_ENTRIES, validatePayload, exportFilename, buildPdfHtml, createPatientVisitHistoryPdf, registerPatientVisitHistoryExport };
