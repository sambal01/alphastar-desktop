"use strict";
// Single visible queue-detail snapshot only; never reads clinic storage.
const fs = require("node:fs/promises"), path = require("node:path"), { pathToFileURL } = require("node:url");
const { tablePackage: { escape, displayDate } } = require("./system-logs-export");
const fields = ["queueNo", "patientName", "service", "status", "date", "time", "estimatedWait", "floor", "room", "nextService"];
const inputError = message => Object.assign(new Error(message), { code: "QUEUE_DETAIL_PDF_INPUT" });
function validatePayload(input) {
  if (!input?.record || typeof input.record !== "object" || Array.isArray(input.record) || JSON.stringify(input).length > 16384) throw inputError("Open the queue details before exporting.");
  const record = {};
  for (const key of fields) {
    const value = input.record[key];
    if (typeof value !== "string" || value.length > 500) throw inputError("A queue detail is missing or too long to export. Reopen the details and try again.");
    record[key] = value.replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f\ufffe\uffff]/g, "");
  }
  return { record };
}
function exportFilename(record, now = new Date()) {
  const number = record.queueNo.replace(/[^a-zA-Z0-9_-]/g, "").slice(0, 40) || "details";
  const stamp = new Intl.DateTimeFormat("sv-SE", { timeZone: "Asia/Manila", year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit", second: "2-digit", hour12: false }).format(now).replace(/[^0-9]/g, "-");
  return `alphastar-queue-${number}-${stamp}.pdf`;
}
function buildPdfHtml(payload, now, logo, font) {
  const { record: r } = validatePayload(payload);
  const section = (title, rows) => `<section><h2>${title}</h2><dl>${rows.map(([label, key]) => `<div><dt>${label}</dt><dd>${escape(r[key])}</dd></div>`).join("")}</dl></section>`;
  return `<!doctype html><html><head><meta charset="utf-8"><title>Queue Details - Alphastar</title>
    <meta http-equiv="Content-Security-Policy" content="default-src 'none'; img-src data:; font-src data:; style-src 'unsafe-inline'">
    <style>@font-face{font-family:Poppins;src:url(data:font/ttf;base64,${font}) format('truetype')}
    @page{size:A4 portrait;margin:14mm 14mm 18mm}*{box-sizing:border-box}body{margin:0;color:#173f3c;font:11px/1.5 Poppins,Arial,sans-serif}
    header{display:flex;justify-content:space-between;align-items:center;gap:20px;padding-bottom:14px;border-bottom:2px solid #0c786e}
    header img{width:165px;height:50px;object-fit:contain}h1{font-size:22px;margin:0}header p{margin:4px 0 0;color:#53716b}
    .identity{padding:16px 0;overflow-wrap:anywhere}.identity h2{font-size:18px;margin:0 0 4px}.identity p{margin:4px 0}
    section{border:1px solid #7ea99d;border-radius:8px;padding:14px;margin-bottom:16px}section h2{font-size:13px;margin:0;padding-bottom:9px;border-bottom:1px solid #7ea99d}
    dl{margin:0}dl>div{display:grid;grid-template-columns:135px minmax(0,1fr);gap:14px;padding:9px 0;border-bottom:1px solid #b7cec7;break-inside:avoid}
    dl>div:last-child{border-bottom:0;padding-bottom:0}dt{color:#53716b}dd{margin:0;overflow-wrap:anywhere;white-space:pre-wrap}
    .exported{font-size:10px;color:#53716b;margin:10px 0;overflow-wrap:anywhere}
    </style></head><body><header><div><h1>Queue Details</h1><p>Alphastar Laboratory</p></div><img src="data:image/png;base64,${logo}" alt="Alphastar Laboratory"></header>
    <div class="identity"><h2>${escape(r.patientName)}</h2><p>${escape(r.service)}</p></div>
    ${section("Queue", [["Queue number", "queueNo"], ["Current status", "status"], ["Date", "date"], ["Time", "time"], ["Estimated wait", "estimatedWait"]])}
    ${section("Destination", [["Floor", "floor"], ["Room / department", "room"], ["Next service", "nextService"]])}
    <p class="exported">Exported: ${escape(displayDate(now.toISOString()))} (Asia/Manila). Snapshot of the displayed queue details.</p></body></html>`;
}
async function createQueueDetailPdf(BrowserWindow, payload, now = new Date()) {
  const input = validatePayload(payload), [logo, font] = await Promise.all([fs.readFile(path.join(__dirname, "src/assets/alphastar picture.png")), fs.readFile(path.join(__dirname, "src/assets/fonts/Poppins-Medium.ttf"))]);
  const win = new BrowserWindow({ show: false, webPreferences: { sandbox: true, contextIsolation: true, nodeIntegration: false, javascript: false, backgroundThrottling: false, partition: "queue-detail-pdf" } });
  win.webContents.setWindowOpenHandler(() => ({ action: "deny" }));
  win.webContents.session.webRequest.onBeforeRequest((details, done) => done({ cancel: !details.url.startsWith("data:") }));
  win.webContents.on("will-navigate", event => event.preventDefault());
  try {
    await win.loadURL("data:text/html;charset=utf-8," + encodeURIComponent(buildPdfHtml(input, now, logo.toString("base64"), font.toString("base64"))));
    return await win.webContents.printToPDF({ pageSize: "A4", landscape: false, preferCSSPageSize: true, printBackground: true, displayHeaderFooter: true, headerTemplate: "<span></span>",
      footerTemplate: '<div style="font:9px Arial;color:#53716b;width:100%;padding:0 14mm;display:flex;justify-content:space-between"><span>Alphastar - Confidential Queue Details</span><span>Page <span class="pageNumber"></span> of <span class="totalPages"></span></span></div>', generateTaggedPDF: true });
  } finally { if (!win.isDestroyed()) win.destroy(); }
}
function registerQueueDetailPdf({ ipcMain, BrowserWindow, dialog }, mainWindow) {
  const trusted = pathToFileURL(path.join(__dirname, "src/index.html")).href;
  let busy = false;
  ipcMain.removeHandler("desktop:queue-detail-pdf");
  ipcMain.handle("desktop:queue-detail-pdf", async (event, payload) => {
    if (event.sender !== mainWindow.webContents || event.senderFrame !== mainWindow.webContents.mainFrame || event.sender.getURL().split(/[?#]/)[0] !== trusted) throw Error("Untrusted queue detail PDF request.");
    if (busy) return { ok: false, error: "A queue detail PDF export is already open." };
    busy = true;
    try {
      const input = validatePayload(payload), now = new Date();
      const choice = await dialog.showSaveDialog(mainWindow, { title: "Export Queue Details to PDF", defaultPath: exportFilename(input.record, now), filters: [{ name: "PDF document", extensions: ["pdf"] }], properties: ["showOverwriteConfirmation"] });
      if (choice.canceled || !choice.filePath) return { canceled: true };
      if (path.extname(choice.filePath).toLowerCase() !== ".pdf") throw inputError("Please choose a .pdf filename.");
      await fs.writeFile(choice.filePath, await createQueueDetailPdf(BrowserWindow, input, now));
      return { ok: true, filename: path.basename(choice.filePath) };
    } catch (error) { return { ok: false, error: error.code === "QUEUE_DETAIL_PDF_INPUT" ? error.message : "Queue details could not be saved. Check the folder and try again." }; }
    finally { busy = false; }
  });
}
module.exports = { validatePayload, exportFilename, buildPdfHtml, createQueueDetailPdf, registerQueueDetailPdf };
