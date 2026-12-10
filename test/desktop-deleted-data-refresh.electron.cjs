"use strict";
// Isolated real desktop renderer. No live accounts, requests, or patient data.
const { app, BrowserWindow } = require("electron"), assert = require("node:assert/strict"), path = require("node:path"), fs = require("node:fs");
const { installTestLifecycle, safeWrite } = require("./electron-test-lifecycle.cjs");
installTestLifecycle(app); app.disableHardwareAcceleration();
app.whenReady().then(async () => {
  const win = new BrowserWindow({ show: false, width: 1280, height: 940, webPreferences: { sandbox: true, contextIsolation: true, nodeIntegration: false,
    backgroundThrottling: false, offscreen: true, partition: "deleted-data-offline-" + process.pid } });
  win.webContents.session.webRequest.onBeforeRequest((details, done) => done({ cancel: !details.url.startsWith("file:") && !details.url.startsWith("data:") }));
  try {
    await win.loadFile(path.join(__dirname, "../src/index.html"));
    const result = await win.webContents.executeJavaScript("(" + (async function () {
      const check = (value, message) => { if (!value) throw Error(message); };
      document.querySelector("#introSplash")?.remove(); stopRealtimeSync();
      startRealtimeSync = () => {}; scheduleRealtimePoll = () => {}; signIntoFirestoreAppointments = async () => true;
      Object.assign(state, { screen: "app", role: "admin", page: "logs", search: "", filter: "all", subview: "list", formDirty: false,
        firebase: { uid: "synthetic-reset-admin", idToken: "synthetic-not-real" }, syncGeneration: (state.syncGeneration || 0) + 1,
        realtimeAuditLogsCache: [], firestoreAuditLogsLoaded: false, systemLogRoleFilter: "all", systemLogActionFilter: "all", systemLogSourceFilter: "all", systemLogDateFilter: "" });
      activeAccountUid = "synthetic-reset-admin";
      const inventory = [{ id: "MED-QA", name: "Synthetic medicine", stock: 10, reorder: 2, unit: "Tablets" }];
      const supplies = [{ id: "SUP-QA", name: "Synthetic supply", stock: 20, reorder: 2, unit: "Pieces" }];
      Object.assign(data, structuredClone(cleanDefaults), { inventory, supplies,
        patients: [{ id: "PAT-LOCAL-QA", name: "Synthetic legacy record", consultations: [{ summary: "Synthetic old history" }] }],
        medicalRecords: [{ id: "SMAPE-QA", userId: "synthetic-patient", examinationType: "smape" }, { id: "MAPE-QA", userId: "synthetic-patient", examinationType: "mape" }],
        auditLogs: [{ id: "cached-qa-log", action: "patient_login", actorName: "Synthetic Patient", createdAt: "2026-11-01T00:00:00Z" }] });
      window.AlphaFirestoreAppointments = { subscribeAuditLogs: callback => { window.syntheticAuditSnapshot = callback; return () => {}; } };
      await startFirestoreAuditLogSync();
      window.syntheticAuditSnapshot([{ id: "fs-qa-log", action: "patient_login", createdAt: "2026-11-01T00:00:00Z" }]);
      applyRemoteData({ patients: [], medicalRecords: [], auditLogs: [], inventory, supplies, staff: [], notifications: [] });
      window.syntheticAuditSnapshot([]); render();
      check(filteredSystemLogs().length === 0, "Deleted logs disappear in the actual System Logs screen");
      check(!document.body.textContent.includes("Synthetic Patient"), "Old log actors are no longer rendered");
      state.page = "patient-records"; state.patientRecordsMonth = "all"; render();
      check(filteredPatientRecords().length === 0, "Patient Records is empty in the actual renderer");
      check(document.querySelectorAll("[data-patient-view]").length === 0, "No old patient action buttons remain");
      for (const view of ["approval", "history", "mape", "mape_history"]) {
        state.page = "records"; state.medicalRecordsView = view; state.subview = "list"; render();
        check(filteredSmpeDirectory().length === 0, "Empty " + view + " list does not resurrect cached forms");
      }
      check(data.inventory[0].stock === 10 && data.supplies[0].stock === 20, "Medicine and supply stock is unchanged");
      check(data.patientLinkArchive.length === 1, "The legacy row has a recoverable account-local archive");
      const persisted = JSON.parse(localStorage.getItem(accountStorageKey(DATA_KEY_BASE)));
      check(persisted.auditLogs.length === 0 && persisted.patients.length === 0 && persisted.medicalRecords.length === 0,
        "The refreshed empty lists are persisted, so a reopen cannot restore the old visible lists");
      state.page = "logs"; render(); stopRealtimeSync(); clearTimeout(formDraftSaveTimer);
      return { logs: filteredSystemLogs().length, patients: data.patients.length, forms: data.medicalRecords.length, inventory: data.inventory[0].stock, supplies: data.supplies[0].stock };
    }).toString() + ")()");
    assert.deepEqual(result, { logs: 0, patients: 0, forms: 0, inventory: 10, supplies: 20 });
    await new Promise(resolve => setTimeout(resolve, 350));
    const folder = path.join(__dirname, "../test-results/desktop-deleted-data"); fs.mkdirSync(folder, { recursive: true });
    fs.writeFileSync(path.join(folder, "empty-system-logs.png"), (await win.webContents.capturePage()).toPNG());
    safeWrite(1, "PASS: Real desktop screens show zero old logs/patients and empty SMAPE/MAPE approval/history; cleared visible lists persist without changing stock. Synthetic data only; all external requests blocked.\n");
  } finally { if (!win.isDestroyed()) win.destroy(); }
}).then(() => app.quit()).catch(error => { safeWrite(2, String(error.stack || error) + "\n"); app.exit(1); });
