"use strict";
const fs = require("node:fs/promises");
const path = require("node:path");
const { pathToFileURL } = require("node:url");
const smpe = require("./src/js/smpe");

function validatePayload(input) {
  if (!input || typeof input !== "object" || JSON.stringify(input).length > 256000 || !smpe.isSmpe(input.record)) {
    throw new Error("Open a patient medical examination form before downloading.");
  }
  const record = input.record;
  for (const section of ["personalBackground", "medicalHistory", "medicalHistoryDetails", "physicalAssessment"]) {
    const values = record[section] || {};
    if (typeof values !== "object" || Array.isArray(values)) throw new Error("Invalid form section.");
    for (const value of Object.values(values)) {
      if (value !== null && !["string", "number"].includes(typeof value)) throw new Error("Invalid form answer.");
      if (String(value ?? "").length > 5000) throw new Error("A form answer is too long to export.");
    }
  }
  for (const field of ["medicalRecordId", "id", "userId", "recordKey", "reviewerName", "staffRemarks", "status", "submittedAt", "recordedAt", "createdAt", "reviewedAt"]) {
    if (record[field] !== undefined && (typeof record[field] !== "string" || record[field].length > 5000)) throw new Error("Invalid form metadata.");
  }
  for (const field of ["name", "patientNo", "id"]) {
    if (input.patient?.[field] !== undefined && (typeof input.patient[field] !== "string" || input.patient[field].length > 500)) throw new Error("Invalid patient metadata.");
  }
  return { record, patient: input.patient || {} };
}
function filename(input) {
  const id = String(input.record.medicalRecordId || input.record.recordKey || input.record.id || "SMAPE").replace(/[^A-Za-z0-9_-]/g, "-").slice(0, 100);
  return id + "-revision-" + smpe.revision(input.record) + ".pdf";
}
async function createSmpePdf(BrowserWindow, payload) {
  const input = validatePayload(payload);
  // Bundle the original mobile form; never fetch images or send patient data
  // to a remote PDF service. A missing template must fail, not print blank.
  const template = await fs.readFile(path.join(__dirname, 'src/assets', smpe.formMeta(input.record).image));
  if (!template.length || template[0] !== 0xff || template[1] !== 0xd8) throw new Error('The medical form image is unavailable.');
  const templateDataUrl = 'data:image/jpeg;base64,' + template.toString('base64');
  const pdfWindow = new BrowserWindow({ show: false, webPreferences: {
    sandbox: true, contextIsolation: true, nodeIntegration: false, javascript: false,
    backgroundThrottling: false, partition: "smpe-pdf-export",
  } });
  pdfWindow.webContents.setWindowOpenHandler(() => ({ action: "deny" }));
  pdfWindow.webContents.session.webRequest.onBeforeRequest((details, callback) => callback({ cancel: !details.url.startsWith("data:") }));
  pdfWindow.webContents.on("will-navigate", event => event.preventDefault());
  try {
    await pdfWindow.loadURL("data:text/html;charset=utf-8," + encodeURIComponent(smpe.buildPdfHtml({ ...input, templateDataUrl })));
    return await pdfWindow.webContents.printToPDF({
      pageSize: "A4", preferCSSPageSize: true, printBackground: true, displayHeaderFooter: true,
      headerTemplate: "<span></span>",
      footerTemplate: '<div style="font:9px Arial;color:#53716b;width:100%;padding:0 14mm;display:flex;justify-content:space-between"><span>Alphastar - Confidential ' + smpe.formMeta(input.record).label + '</span><span>Page <span class="pageNumber"></span> of <span class="totalPages"></span></span></div>',
      generateTaggedPDF: true,
    });
  } finally { if (!pdfWindow.isDestroyed()) pdfWindow.destroy(); }
}
function registerSmpePdf({ ipcMain, BrowserWindow, dialog }, mainWindow) {
  let busy = false;
  const trustedUrl = pathToFileURL(path.join(__dirname, "src/index.html")).href;
  ipcMain.removeHandler("desktop:smpe-pdf");
  ipcMain.handle("desktop:smpe-pdf", async (event, payload) => {
    if (event.sender !== mainWindow.webContents || event.senderFrame !== mainWindow.webContents.mainFrame ||
        event.sender.getURL().split(/[?#]/)[0] !== trustedUrl) throw new Error("Untrusted PDF request.");
    if (busy) return { ok: false, error: "A PDF download is already open." };
    busy = true;
    try {
      const input = validatePayload(payload);
      const choice = await dialog.showSaveDialog(mainWindow, { title: "Export " + smpe.formMeta(input.record).label + " to PDF",
        defaultPath: filename(input), filters: [{ name: "PDF document", extensions: ["pdf"] }], properties: ["showOverwriteConfirmation"] });
      if (choice.canceled || !choice.filePath) return { canceled: true };
      if (path.extname(choice.filePath).toLowerCase() !== ".pdf") return { ok: false, error: "Please choose a .pdf filename." };
      const pdf = await createSmpePdf(BrowserWindow, input);
      await fs.writeFile(choice.filePath, pdf);
      return { ok: true, filename: path.basename(choice.filePath) };
    } catch {
      return { ok: false, error: "The PDF could not be saved. Please check the folder and try again." };
    } finally { busy = false; }
  });
}
module.exports = { createSmpePdf, registerSmpePdf, validatePayload, filename };
