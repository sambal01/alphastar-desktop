"use strict";
const fs = require("node:fs/promises");
const path = require("node:path");
const { pathToFileURL } = require("node:url");
const smpe = require("./src/js/smpe");

function validatePayload(input) {
  if (!input || typeof input !== "object" || JSON.stringify(input).length > 440000 || !smpe.isSmpe(input.record)) {
    throw new Error("Open a patient medical examination form before downloading.");
  }
  const record = input.record;
  require("./backend/src/examination-photo").examinationPhoto(record.patientPhoto);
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
  const id = smpe.displayReference(input.record.medicalRecordId || input.record.recordKey || input.record.id || "SMAPE").replace(/[^A-Za-z0-9_-]/g, "-").slice(0, 100);
  return id + "-revision-" + smpe.revision(input.record) + ".pdf";
}
async function createSmpePdf(BrowserWindow, payload) {
  const input = validatePayload(payload);
  // Local, interactive source PDF. No renderer window or remote conversion.
  const template = await fs.readFile(path.join(__dirname, 'src/assets', smpe.formMeta(input.record).pdf));
  if (template.subarray(0,5).toString() !== '%PDF-') throw new Error('The medical form PDF is unavailable.');
  const base64 = await require('./src/js/examination-pdf').fillExaminationPdf(template, input.record, smpe.historyFields);
  return Buffer.from(base64, 'base64');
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
