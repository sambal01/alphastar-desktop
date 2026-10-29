"use strict";
const { app, BrowserWindow } = require("electron"), fs = require("node:fs"), path = require("node:path");
const { installTestLifecycle, safeWrite } = require("./electron-test-lifecycle.cjs");
installTestLifecycle(app); app.disableHardwareAcceleration();
const output = path.join(__dirname, "../out/notification-record-links-qa"); fs.mkdirSync(output, { recursive: true });
app.whenReady().then(async () => {
  const win = new BrowserWindow({ show: false, width: 1280, height: 900, webPreferences: { sandbox: true, contextIsolation: true, nodeIntegration: false, backgroundThrottling: false, offscreen: true, partition: "notification-links-" + process.pid } });
  win.webContents.session.webRequest.onBeforeRequest((details, done) => done({ cancel: !/^(file|data):/.test(details.url) }));
  const evaluate = (fn, value) => win.webContents.executeJavaScript("(" + fn.toString() + ")(" + JSON.stringify(value) + ")");
  try {
    await win.loadFile(path.join(__dirname, "../src/index.html"));
    await win.webContents.insertCSS("*,*::before,*::after{transition:none!important;animation:none!important}");
    await evaluate(() => {
      document.querySelector("#introSplash")?.remove(); stopRealtimeSync(); scheduleRealtimePoll = () => {};
      ensureFirebaseSession = async () => {}; renewSecureDesktopSession = async () => {}; loadFirebaseData = async () => false;
      saveLocalData = () => {}; syncDesktopNotificationReadAll = async () => {};
      window.__messages = []; toast = (...args) => window.__messages.push(args);
      window.__prepare = (role = "staff") => {
        closeModal({ notificationNavigate: true });
        Object.assign(state, { screen: "app", role, page: "dashboard", filter: "all", search: "", formDirty: false, subview: "list", smpeSelection: null, smpeSaving: false, selectedId: null, pendingRemoteData: null,
          medicalRecordsView: "patients", appointmentView: "mobile", appointmentListView: "ongoing", syncGeneration: 1, firebase: { uid: "synthetic-staff", idToken: "synthetic-token", expiresAt: Date.now() + 3600000 } });
        Object.assign(data, { patients: [], queue: [], services: [], appointments: [], medicalRecords: [], inventory: [], staff: [], schedules: [], transactions: [], auditLogs: [], notifications: [], profile: { name: "Synthetic Staff" } });
        render();
      };
      window.__records = () => {
        data.appointments = [{ id: "visit", recordKey: "visit", appointmentNumber: "APT-SYNTHETIC", userId: "synthetic-patient", patientName: "Synthetic Patient", serviceName: "Vaccination Services", bookingSource: "mobile", visitType: "home_service", status: "pending", date: "2027-02-10", appointmentDate: "2027-02-10", scheduledAt: "2027-02-10T07:00:00+08:00", startTime: "07:00", endTime: "09:00", updatedAt: "2026-10-29T02:00:00Z" }];
        data.medicalRecords = ["pending", "approved"].map(kind => ({ id: "smpe-" + kind, recordKey: "smpe-" + kind, medicalRecordId: "SMPE-" + kind.toUpperCase(), userId: "synthetic-patient", patientSubmitted: true, recordType: "patient_medical_record", status: kind === "pending" ? "Pending Review" : "Approved", submittedAt: "2026-10-29T01:00:00Z", revision: 1, personalBackground: { firstName: "Synthetic", lastName: "Patient" }, medicalHistory: {}, physicalAssessment: {} }));
        data.notifications = [
          { id: "form", referenceId: "smpe-pending", referenceType: "medical_record", title: "SMPE submitted" },
          { id: "approved", referenceId: "smpe-approved", referenceType: "medical_record", title: "SMPE reviewed" },
          { id: "visit", referenceId: "APT-SYNTHETIC", referenceType: "appointment", title: "Home-service request" },
          { id: "missing", referenceId: "removed-form", referenceType: "medical_record", title: "Older SMPE" },
        ].map(row => ({ ...row, userId: "desktop-staff", message: "Synthetic notification details.", createdAt: "2026-10-29T01:00:00Z" }));
      };
      window.__prepare();
    });
    const checks = await evaluate(async () => {
      let count = 0; const check = (ok, message) => { if (!ok) throw Error(message); count++; };
      const settle = () => new Promise(resolve => setTimeout(resolve, 80));
      const row = id => [...document.querySelectorAll("[data-notice-open]")].find(button => button.dataset.noticeOpen === id);
      const detail = id => { row(id).click(); check(state.notificationDetailId === id, "Notification opens its detail view"); };
      const link = () => document.querySelector("[data-notification-open-record]");
      for (const role of ["admin", "staff"]) {
        window.__prepare(role); window.__records(); render(); showNotifications();
        detail("form"); check(link().textContent === "Open this Form", "SMPE action label");
        check(!document.querySelector(".notification-modal").textContent.includes("Back to notifications"), "No old footer label");
        const parent = document.querySelector(".notification-modal"), page = state.page;
        check(getComputedStyle(parent.querySelector(".modal-close"), "::before").content.includes("×"), "Close X is visible without an external icon font");
        document.querySelector(".notification-modal .modal-close").click();
        check(document.querySelector(".notification-modal") === parent && !state.notificationDetailId && state.page === page, "Detail X returns to first Notifications view without navigating");
        check(document.activeElement === row("form"), "Focus returns to the selected notification");
        detail("form"); document.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", bubbles: true }));
        check(!!document.querySelector(".notification-modal") && !state.notificationDetailId, "Escape closes only detail");
        detail("form"); document.querySelector("[data-modal-backdrop]").click();
        check(!!document.querySelector(".notification-modal") && !state.notificationDetailId, "Backdrop closes only detail");
        detail("form"); link().click(); await settle();
        check(state.page === "records" && state.medicalRecordsView === "approval" && state.subview === "smpe_detail", "Pending form opens in SMPE Approval");
        check(state.smpeSelection?.key === "smpe-pending" && !state.smpeSelection.historical && !document.querySelector(".notification-modal"), "Correct pending form opens, not another patient or form");
        state.formDirty = false; showNotifications(); detail("approved"); link().click(); await settle();
        check(state.medicalRecordsView === "history" && state.smpeSelection?.key === "smpe-approved" && state.smpeSelection.historical, "Reviewed form remains read-only History");
        state.formDirty = false; showNotifications(); detail("visit"); check(link().textContent === "Open this Appointment", "Appointment action label"); link().click(); await settle();
        check(state.page === "appointments" && state.appointmentListView === "ongoing" && state.appointmentView === "mobile", "Visit opens Home Service Appointments");
        check(state.appointmentDetailView?.id === "visit", "Matching appointment details open");
        closeModal(); showNotifications(); detail("missing"); const before = state.page; link().click();
        check(state.page === before && state.notificationDetailId === "missing" && !!document.querySelector(".notification-modal"), "Missing records cannot open an unrelated record or exit Notifications");
        closeModal(); detail("form"); state.formDirty = true; link().click();
        check(state.notificationDetailId === "form" && state.formDirty, "Notification cannot discard unsaved work"); state.formDirty = false;
        closeModal(); document.querySelector(".notification-modal .modal-close").click();
        check(!document.querySelector(".notification-modal"), "First-view X closes Notifications");
      }
      window.__prepare();
      for (const n of [1, 2, 3, 12, 99, 100]) {
        data.notifications = Array.from({ length: n }, (_, i) => ({ id: "count-" + n + "-" + i, userId: "desktop-staff", title: "Synthetic update", message: "Synthetic notification", createdAt: Date.now() }));
        render(); const badge = document.querySelector(".notification-badge"), box = badge.getBoundingClientRect();
        check(badge.textContent === (n > 99 ? "99+" : String(n)) && box.width === 22 && box.height === 22, "Unread badge count and circular size remain correct");
      }
      window.__prepare(); window.__records(); render(); showNotifications();
      return count;
    });
    for (const [width, height, theme] of [[1280, 900, "light"], [414, 760, "light"], [414, 400, "light"], [1280, 900, "dark"]]) {
      win.setContentSize(width, height);
      for (const screen of ["list", "detail"]) {
        const ok = await evaluate(async ({ theme, screen }) => {
          document.documentElement.dataset.theme = theme; showNotifications();
          if (screen === "detail") document.querySelector('[data-notice-open="form"]').click();
          await document.fonts.ready; await new Promise(resolve => setTimeout(resolve, 80));
          const modal = document.querySelector(".notification-modal"), m = modal.getBoundingClientRect(), list = modal.querySelector(".notification-list");
          return m.left >= 0 && m.right <= innerWidth + .5 && m.top >= 0 && m.bottom <= innerHeight + .5 && list.scrollWidth <= list.clientWidth &&
            [...modal.querySelectorAll(".modal-footer button")].every(button => { const b = button.getBoundingClientRect(); return b.left >= m.left && b.right <= m.right + .5 && b.bottom <= m.bottom + .5; });
        }, { theme, screen });
        if (!ok) throw Error("Notification layout overflow: " + [width, height, theme, screen].join(" "));
        fs.writeFileSync(path.join(output, [screen, width, height, theme].join("-") + ".png"), (await win.webContents.capturePage(undefined, { stayHidden: true, stayAwake: true })).toPNG());
      }
    }
    safeWrite(1, "PASS: " + checks + " notification navigation/action checks and 8 responsive/theme layouts. Synthetic offline records only.\nQA output: " + output + "\n");
  } finally { if (!win.isDestroyed()) win.destroy(); }
}).then(() => app.quit()).catch(error => { safeWrite(2, String(error.stack || error) + "\n"); app.exit(1); });
