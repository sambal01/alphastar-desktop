"use strict";
// Real renderer, isolated storage, synthetic forms, all external requests blocked.
const { app, BrowserWindow } = require("electron"), assert = require("node:assert/strict"), path = require("node:path"), fs = require("node:fs");
const { installTestLifecycle, safeWrite } = require("./electron-test-lifecycle.cjs");
installTestLifecycle(app); app.disableHardwareAcceleration();
app.whenReady().then(async () => {
  const win = new BrowserWindow({ show: false, width: 1280, height: 940, webPreferences: { sandbox: true, contextIsolation: true, nodeIntegration: false, offscreen: true, backgroundThrottling: false, partition: "previous-forms-" + process.pid } });
  win.webContents.session.webRequest.onBeforeRequest((request, done) => done({ cancel: !/^(file:|data:)/.test(request.url) }));
  try {
    await win.loadFile(path.join(__dirname, "../src/index.html"));
    const result = await win.webContents.executeJavaScript("(" + (async function () {
      const check = (value, message) => { if (!value) throw Error(message); };
      const tick = () => new Promise(resolve => setTimeout(resolve, 30));
      document.querySelector("#introSplash")?.remove(); stopRealtimeSync();
      startRealtimeSync = () => {}; scheduleRealtimePoll = () => {}; mountHumanChat = () => {};
      Object.assign(state, { screen: "app", page: "records", role: "admin", subview: "list", search: "", filter: "all", formDirty: false, pendingRemoteData: null,
        firebase: { uid: "synthetic-admin", idToken: "synthetic-not-real" }, syncGeneration: (state.syncGeneration || 0) + 1 });
      Object.assign(data, structuredClone(cleanDefaults));
      for (const type of ["smape", "mape"]) {
        const original = { id: type, recordKey: type, userId: "synthetic-patient", examinationType: type, patientSubmitted: true, recordType: "patient_medical_record", medicalRecordId: type.toUpperCase() + "-SYNTHETIC",
          status: "Approved", revision: 1, submittedAt: "2025-11-13T01:00:00Z", reviewedAt: "2025-11-13T02:00:00Z", updatedAt: "2025-11-13T02:00:00Z", reviewerName: "Synthetic Reviewer",
          personalBackground: { firstName: "Synthetic", lastName: "Patient" }, physicalAssessment: { weight: "60" } };
        const current = { ...original, status: "Pending", revision: 3, submittedAt: "2026-11-13T01:00:00Z", updatedAt: "2026-11-13T02:00:00Z", physicalAssessment: { weight: "65" }, reviewHistory: [original] };
        data.medicalRecords.push(current);
      }
      const before = JSON.stringify(data.medicalRecords);
      for (const type of ["smape", "mape"]) {
        state.medicalRecordsView = AlphaSmpe.viewFor(type); state.subview = "list"; state.smpeSelection = null; render();
        check(!/Revision [0-9]/.test(document.body.textContent), "Pending directory does not call an ordinary save Revision 3");
        document.querySelector('[data-smpe-open="' + type + '"]').click();
        check(document.querySelector("[data-smpe-previous]"), "Previous Forms is at the top of " + type + " form");
        check(!/Revision [0-9]/.test(document.querySelector(".smpe-record-heading").textContent), "Form metadata uses a save date");
        const remarks = document.querySelector("#smpeRemarks"); remarks.value = "Synthetic review note retained"; remarks.dispatchEvent(new Event("input", { bubbles: true }));
        document.querySelector("[data-smpe-previous]").click(); await tick();
        check(document.querySelectorAll(".smpe-previous-modal [data-smpe-previous-open]").length === 1, "Only the matching previous patient/type appears");
        const row = document.querySelector(".smpe-previous-form"), bounds = row.getBoundingClientRect();
        check(bounds.left >= 0 && bounds.right <= innerWidth, "Previous form row fits the desktop");
        document.querySelector("[data-smpe-previous-open]").click();
        check(state.smpeSelection.record.physicalAssessment.weight === "60", "The original clinical values are retained");
        check(!document.querySelector("[data-smpe-edit], #smpeEditForm, #smpeReviewForm"), "Previous completed form is read-only");
        document.querySelector("[data-smpe-current]").click();
        check(state.smpeSelection.record.physicalAssessment.weight === "65", "Return opens current clinical values");
        check(document.querySelector("#smpeRemarks").value === "Synthetic review note retained", "Browsing does not discard review notes");
        document.querySelector("[data-smpe-edit]").click();
        check(document.querySelector("[data-smpe-previous]").disabled, "History navigation is disabled while vital signs have an active edit");
        document.querySelector("[data-smpe-edit-cancel]").click();
        state.smpeSelection.reviewRemarks = ""; state.formDirty = false;
      }
      check(JSON.stringify(data.medicalRecords) === before, "Navigation does not write or change either patient form");
      document.querySelector("[data-smpe-previous]").click(); await tick();
      return { types: 2, readOnlyHistory: true, preservedReviewNotes: true, patientDataWrites: 0 };
    }).toString() + ")()");
    assert.equal(result.types, 2);
    await new Promise(resolve => setTimeout(resolve, 350));
    const folder = path.join(__dirname, "../test-results/previous-medical-forms"); fs.mkdirSync(folder, { recursive: true });
    fs.writeFileSync(path.join(folder, "previous-forms.png"), (await win.webContents.capturePage()).toPNG());
    safeWrite(1, "PASS: SMAPE/MAPE Previous Forms opens original read-only snapshots, fits the window, preserves review notes and blocks navigation during vital edits. No real data or network access.\n");
  } finally { if (!win.isDestroyed()) win.destroy(); }
}).then(() => app.quit()).catch(error => { safeWrite(2, String(error.stack || error) + "\n"); app.exit(1); });
