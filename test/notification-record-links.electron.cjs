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
    await win.webContents.insertCSS("*,*::before,*::after{transition:none!important;animation:none!important;scroll-behavior:auto!important}");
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
      window.__prepare("admin"); window.__records();
      data.staff = [{ id: "ADM-SYNTHETIC" }, { id: "STF-SYNTHETIC" }, { id: "DR-SYNTHETIC" }];
      data.patients = [{ id: "PAT-MOBILE-1", userId: "synthetic-patient" }, { id: "PAT-MOBILE-2", userId: "synthetic-patient-2", status: "disabled" }, { id: "PAT-CLINIC", clinicRecordId: "desktop-only" }];
      data.notifications.push(...[
        { id: "general", title: "Clinic announcement", message: "General clinic update." },
        { id: "supply", title: "Supply inventory updated", referenceType: "supplies", message: "Review supply stock." },
        { id: "medicine", title: "Medicine inventory updated", referenceType: "inventory", message: "Review medicine stock.", createdAt: Date.now() - 2 * 86400000 },
        { id: "account", title: "Mobile patient account updated", referenceType: "patientProfiles", message: "Review account information." },
        { id: "clinical", title: "Visit updated", referenceType: "clinicalVisits", referenceId: "synthetic-visit", message: "Review the patient visit history." },
        { id: "chat", title: "Staff support requested", type: "human_chat", referenceType: "humanChats", referenceId: "a".repeat(64), message: "A patient requested support." },
      ].map(row => ({ userId: "desktop-staff", createdAt: Date.now(), ...row })));
      data.notifications.push({ id: "yesterday", userId: "desktop-staff", title: "Earlier clinic update", createdAt: Date.now() - 86400000 });
      data.notifications.push({ id: "private", userId: "another-patient", title: "PRIVATE-PATIENT-NOTIFICATION", createdAt: Date.now() });
      const snapshot = JSON.stringify({ patients: data.patients, staff: data.staff, notifications: data.notifications });
      renderAtWorkspaceTop(); await settle();
      const accountCard = [...document.querySelectorAll(".metric-card")].find(card => card.textContent.includes("Registered Clinic Accounts"));
      check(accountCard.querySelector(".metric-value").textContent === "5" && accountCard.textContent.includes("3 clinic · 2 patients"), "Combined account count excludes desktop-only patient records");
      const activity = document.querySelector("[data-dashboard-recent-activity]");
      check(activity === document.querySelector(".dashboard-scroll-content").lastElementChild && activity.querySelector('h2').textContent === "Recent Activities", "Recent Activities appears at the bottom");
      check(!activity.querySelector('.dashboard-today-summary, [data-notifications]'), 'The daily summary and its notification shortcut are removed');
      check(activity.querySelectorAll('[data-dashboard-activity-icon]').length === 6 && [...activity.querySelectorAll('[data-dashboard-activity-icon]')].every(icon => icon.getBoundingClientRect().width > 0 && icon.getBBox().width > 0 && icon.getAttribute('aria-hidden') === 'true'), 'Activity icons render with external requests blocked');
      check(activity.querySelectorAll("[data-dashboard-notice]").length === 6 && !activity.textContent.includes("PRIVATE-PATIENT-NOTIFICATION"), "Activity is limited and respects notification recipients");
      check(activity.textContent.includes('Earlier clinic update') && !activity.querySelector('[data-dashboard-notice="medicine"], [data-today-count]'), "The feed shows the six latest accessible updates across days");
      const updates = document.querySelector('.dashboard-recent-list');
      updates.scrollTop = updates.scrollHeight;
      const scroll = updates.scrollTop; refreshDashboardBlocksInPlace();
      check(scroll > 0 && document.querySelector('.dashboard-recent-list').scrollTop === scroll, 'Live activity refresh preserves update-list scrolling');
      document.querySelector('.dashboard-recent-list').scrollTop = 0;
      document.querySelector('[data-dashboard-notice="general"]').click();
      check(state.notificationDetailOrigin === "dashboard" && document.querySelector(".notification-context").textContent.includes("Dashboard"), "Activity opens an explanatory popup");
      check(link().textContent === "Open" && document.querySelector("[data-notification-detail-back]").textContent === "Close", "Consistent Open and Close buttons");
      document.querySelector("[data-notification-detail-back]").click();
      check(!document.querySelector(".notification-modal") && document.activeElement?.dataset.dashboardNotice === "general", "Close returns focus to the dashboard activity item");
      showNotifications(); check(!!row('yesterday'), 'All notifications retains earlier updates'); closeModal();
      document.querySelector('[data-dashboard-notice="general"]').click(); link().click(); await settle();
      check(state.page === "dashboard" && !document.querySelector(".notification-modal"), "General update opens Dashboard, not a legacy appointment page");
      showNotifications(); detail("supply"); link().click(); await settle();
      check(state.page === "inventory" && state.inventoryView === "supplies", "Supply notification opens Supply Inventory");
      showNotifications(); detail("account"); link().click(); await settle();
      check(state.page === "patients", "Mobile account notification opens Mobile Accounts");
      showNotifications(); detail("clinical"); link().click(); await settle();
      check(state.page === "patient-records", "Clinical visit notification opens Patient Records, not a medical form");
      check(JSON.stringify({ patients: data.patients, staff: data.staff, notifications: data.notifications }) === snapshot, "Viewing notifications does not mutate records or account IDs");
      state.role = "staff"; data.profile.accountType = "Staff"; showNotifications(); detail("account"); link().click(); await settle();
      check(state.page === "access", "Staff account updates do not grant account-directory access");
      state.role = "staff"; data.profile.accountType = "Doctor"; state.page = "dashboard"; renderAtWorkspaceTop(); await settle();
      check(!document.querySelector("[data-dashboard-recent-activity]").textContent.includes("Staff support requested") && !!document.querySelector("[data-dashboard-recent-activity]"), "Doctor activity retains role-scoped workspace access");
      state.role = "admin"; data.profile.accountType = "Staff"; state.page = "dashboard";
      const today = AlphaReports.dateKey(Date.now());
      window.__activityLayoutFixture = { ...JSON.parse(snapshot), medicalRecords: [...structuredClone(data.medicalRecords),
        { id: 'today-pending', userId: 'synthetic-patient-2', patientSubmitted: true, recordType: 'patient_medical_record', examinationType: 'mape', status: 'Pending Review', submittedAt: today + 'T01:00:00+08:00' },
        { id: 'today-reviewed', userId: 'synthetic-patient-3', patientSubmitted: true, recordType: 'patient_medical_record', examinationType: 'smape', status: 'Approved', submittedAt: today + 'T01:00:00+08:00', reviewedAt: today + 'T02:00:00+08:00' },
      ] };
      window.__activityLayoutFixture.patients.find(patient => patient.clinicRecordId).clinicRegisteredAt = today + 'T01:00:00+08:00';
      for (const role of ["admin", "staff"]) {
        window.__prepare(role); window.__records(); render(); showNotifications();
        detail("form"); check(link().textContent === "Open", "Medical form action label");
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
        state.formDirty = false; showNotifications(); detail("visit");
        check(!link() && document.querySelector(".modal-footer button[disabled]").textContent === "Open", "Retired appointment workspace cannot bypass role permissions");
        check(document.querySelector(".notification-context").textContent.includes("not available for your account"), "Unavailable destination has a useful explanation");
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
    for (const width of [1280, 650, 390]) for (const theme of ["light", "dark"]) {
      win.setContentSize(width, 900);
      const fits = await evaluate(async ({ theme }) => {
        closeModal({ notificationNavigate: true }); window.__prepare("admin");
        Object.assign(data, window.__activityLayoutFixture);
        renderAtWorkspaceTop(); await document.fonts.ready;
        await new Promise(resolve => setTimeout(resolve, 120));
        document.documentElement.dataset.theme = theme;
        document.querySelector("[data-dashboard-recent-activity]").scrollIntoView({ block: "center", behavior: "instant" });
        await new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)));
        await new Promise(resolve => setTimeout(resolve, 120));
        const panel = document.querySelector("[data-dashboard-recent-activity]"), p = panel.getBoundingClientRect();
        return { fits: !document.querySelector(".notification-modal") && p.top >= 72 && p.bottom <= innerHeight + 1 && document.documentElement.dataset.theme === theme && panel.querySelectorAll("[data-dashboard-notice]").length === 6 && !panel.querySelector('[data-today-count]') && panel.querySelectorAll('[data-dashboard-activity-icon]').length === 6 && [...panel.querySelectorAll('[data-dashboard-activity-icon]')].every(icon => icon.getBoundingClientRect().width >= 20 && icon.getBBox().width > 0) && document.documentElement.scrollWidth <= innerWidth &&
          [...panel.querySelectorAll("button, strong, time")].every(node => { const r = node.getBoundingClientRect(); return r.left >= p.left && r.right <= p.right + 1; }), panel: p.toJSON(), count: panel.querySelectorAll("[data-dashboard-notice]").length, theme: document.documentElement.dataset.theme };
      }, { theme });
      if (!fits.fits) throw Error("Dashboard activity overflow: " + width + "/" + theme + " " + JSON.stringify(fits));
      fs.writeFileSync(path.join(output, "dashboard-activity-" + width + "-" + theme + ".png"), (await win.webContents.capturePage(undefined, { stayHidden: true, stayAwake: true })).toPNG());
    }
    safeWrite(1, "PASS: " + checks + " account/activity/notification navigation checks and 14 responsive/theme layouts. Synthetic offline records only.\nQA output: " + output + "\n");
  } finally { if (!win.isDestroyed()) win.destroy(); }
}).then(() => app.quit()).catch(error => { safeWrite(2, String(error.stack || error) + "\n"); app.exit(1); });
