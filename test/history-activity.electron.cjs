"use strict";
const { app, BrowserWindow } = require("electron"), assert = require("node:assert/strict"), fs = require("node:fs"), path = require("node:path");
const { installTestLifecycle, safeWrite } = require("./electron-test-lifecycle.cjs");
installTestLifecycle(app); app.disableHardwareAcceleration();
const output = path.join(__dirname, "../out/history-activity-qa"); fs.mkdirSync(output, { recursive: true });
app.whenReady().then(async () => {
  const win = new BrowserWindow({ show: false, width: 1280, height: 940, webPreferences: { sandbox: true, contextIsolation: true, nodeIntegration: false, backgroundThrottling: false, offscreen: true, partition: "history-activity-offline-" + process.pid } });
  win.webContents.session.webRequest.onBeforeRequest((details, done) => done({ cancel: !/^(file|data):/.test(details.url) }));
  const evaluate = (fn, arg) => win.webContents.executeJavaScript("(" + fn.toString() + ")(" + JSON.stringify(arg) + ")");
  try {
    await win.loadFile(path.join(__dirname, "../src/index.html"));
    await win.webContents.insertCSS("*,*::before,*::after{animation:none!important;transition:none!important;scroll-behavior:auto!important}");
    await evaluate(() => {
      document.querySelector("#introSplash")?.remove(); stopRealtimeSync(); scheduleRealtimePoll = () => {}; loadFirebaseData = async () => true;
      Object.assign(state, { screen: "app", role: "admin", page: "queue", subview: "list", filter: "history", firebase: null, search: "", formDirty: false, charts: [], chartMap: {}, historyActivityExpanded: {} });
      const queue = (id, patientName, extra = {}) => ({ id, queueNo: "A-" + id, patientName, status: "completed", serviceName: "ECG", floor: "1st Floor", room: "Room 101", ...extra });
      const form = (id, firstName, extra = {}) => ({ id, recordKey: id, medicalRecordId: id, userId: "synthetic-patient", patientSubmitted: true, recordType: "patient_medical_record", status: "Approved", revision: 1, submittedAt: "2026-10-24T03:00:00Z", personalBackground: { firstName, lastName: "" }, ...extra });
      const home = (id, patientName, extra = {}) => ({ id, ref: id, patientName, patientNo: "PAT-QA", bookingSource: "mobile", serviceName: "Vaccination Services", status: "completed", date: "2026-10-25", startTime: "09:00", endTime: "10:00", ...extra });
      const log = (id, actorName, extra = {}) => ({ id, actorName, actorRole: "patient", actorEmail: "synthetic@example.invalid", source: "mobile", action: "patient_login", summary: "Synthetic activity", status: "success", createdAt: "2026-10-25T03:00:00Z", ...extra });
      Object.assign(data, { patients: [], staff: [], notifications: [], auditLogs: [log("LOG-ONE", "Synthetic One"), log("LOG-TWO", "Synthetic Two", { source: "desktop", actorRole: "admin", action: "account_updated", createdAt: "2026-10-24T16:00:00Z" }), log("LOG-WEBSITE", "Synthetic Website", { source: "website", createdAt: "2026-10-26T03:00:00Z" }), log("LOG-UNDATED", "Synthetic Undated", { createdAt: "" })], inventory: [], transactions: [], schedules: [], services: [],
        queue: [queue("001", "Synthetic One", { queueDate: "2026-10-25" }), queue("002", "Synthetic Two", { status: "cancelled", checkedInAt: "2026-10-24T16:00:00Z" }), queue("003", "Synthetic Three", { createdAt: "2026-10-26T03:00:00Z", serviceName: "X-Ray" }), queue("004", "Synthetic Undated"), queue("005", "Synthetic Waiting", { status: "waiting", queueDate: "2026-10-25" })],
        medicalRecords: [form("SMPE-ONE", "Synthetic One", { status: "Pending Review", revision: 3, reviewHistory: [form("SMPE-ONE", "Synthetic One", { revision: 1, reviewedAt: "2026-10-25T03:00:00Z" }), form("SMPE-ONE", "Synthetic One", { revision: 2, reviewedAt: "2026-10-25T04:00:00Z" })] }), form("SMPE-THREE", "Synthetic Three", { reviewedAt: "2026-10-26T03:00:00Z" }), form("SMPE-UNDATED", "Synthetic Undated")],
        appointments: [home("HOME-ONE", "Synthetic One"), home("HOME-TWO", "Synthetic Two", { status: "cancelled" }), home("HOME-THREE", "Synthetic Three", { status: "expired", date: "2026-10-26" }), home("HOME-UNDATED", "Synthetic Undated", { date: "" }), home("HOME-PENDING", "Synthetic Pending", { status: "pending" }), home("HOME-WEBSITE", "Synthetic Website", { bookingSource: "website" })] });
      window.__historySource = JSON.stringify({ queue: data.queue, records: data.medicalRecords, appointments: data.appointments });
      window.__openHistoryKind = kind => {
        Object.assign(state, { page: kind === "logs" ? "logs" : kind === "queue" ? "queue" : kind === "smpe" ? "records" : "appointments", filter: "history", subview: "list", search: "", formDirty: false, medicalRecordsView: "history", queueHistoryDateFilter: "", queueHistoryStatusFilter: "all", queueHistoryServiceFilter: "all", smpeHistoryDateFilter: "", appointmentView: "mobile", appointmentListView: "history", appointmentDateMode: "all", appointmentDateFilter: "", appointmentDateFrom: "", appointmentDateTo: "", appointmentBookedFilter: "", appointmentServiceFilter: "all", appointmentStatusFilter: "all", appointmentDoctorFilter: "all", appointmentSourceFilter: "all", systemLogRoleFilter: "all", systemLogActionFilter: "all", systemLogSourceFilter: "all", systemLogDateFilter: "" });
        renderAtWorkspaceTop();
      };
    });
    await evaluate(async () => {
      const check = (okay, message) => { if (!okay) throw Error(message); };
      window.__openDashboard = () => {
        Object.assign(state, { page: "dashboard", subview: "list", formDirty: false, dashboardHistoryEnd: "2026-10-28",
          search: "stale history search", queueHistoryDateFilter: "2020-01-01", queueHistoryStatusFilter: "cancelled", queueHistoryServiceFilter: "missing",
          smpeHistoryDateFilter: "2020-01-01", appointmentDateMode: "custom_date", appointmentDateFrom: "2020-01-01", appointmentStatusFilter: "pending", appointmentServiceFilter: "missing" });
        renderAtWorkspaceTop();
      };
      for (const role of ["admin", "staff"]) for (const kind of ["queue", "smpe", "home"]) {
        state.role = role; window.__openDashboard();
        const panel = () => document.querySelector('[data-dashboard-history="' + kind + '"]');
        const selected = () => kind === "queue" ? state.queueHistoryDateFilter : kind === "smpe" ? state.smpeHistoryDateFilter : state.appointmentDateFrom;
        const rows = () => kind === "queue" ? queueHistoryExportPayload("pdf").rows : kind === "smpe" ? smpeHistoryExportPayload("pdf").rows : appointmentHistoryExportPayload("pdf").rows;
        check(document.querySelectorAll("[data-dashboard-history]").length === 3, role + " sees all three daily graphs");
        check(panel()?.dataset.historyTotal === "4" && panel().dataset.historyWeekTotal === "3" && panel().dataset.historyPeakCount === "2" && panel().dataset.historyPeakDate === "2026-10-25", role + " " + kind + " uses history only, independent of stale filters");
        check(panel().textContent.includes("1 undated") && !panel().textContent.includes("Synthetic"), "Unknown dates are disclosed without patient identities");
        const bars = [...panel().querySelectorAll(".dashboard-history-day")];
        check(bars.length === 7 && bars.map(bar => bar.dataset.count).join(",") === "0,0,0,2,1,0,0", "Chronological seven-day bars include honest zeros");
        panel().querySelector('[data-dashboard-history-date="2026-10-25"]').click();
        check(selected() === "2026-10-25" && rows().length === 2, role + " " + kind + " bar opens the matching filtered history and exports");
        check(!document.querySelector(".history-activity, .dashboard-history-section"), "Daily activity removed from the history page");
        window.__openDashboard(); panel().querySelector('[data-dashboard-history-date="2026-10-26"]').click();
        check(rows().length === 1, "Quieter-day drilldown has one actual record");
        window.__openDashboard(); panel().querySelector('[data-dashboard-history-date="2026-10-22"]').click();
        check(rows().length === 0, "Zero-day drilldown stays empty");
        window.__openDashboard(); panel().querySelector('[data-dashboard-history-date=""]').click();
        check(rows().length === 4, "View history clears stale filters and retains undated entries");
        check(!state.formDirty, "Tracking never edits records");
      }
      check(JSON.stringify({ queue: data.queue, records: data.medicalRecords, appointments: data.appointments }) === window.__historySource, "Sources and record order are unchanged");
      {
      state.role = "admin"; window.__openDashboard();
      const date = document.querySelector("[data-dashboard-history-end]"); date.focus();
      for (const value of ["0002-10-26", "0020-10-26", "0202-10-26", "2026-10-26"]) {
        date.value = value; date.dispatchEvent(new Event("input", { bubbles: true })); date.dispatchEvent(new Event("change", { bubbles: true }));
        check(date.isConnected && document.activeElement === date, "Dashboard native date field survives typing");
      }
      check(state.dashboardHistoryEnd === "2026-10-26", "Selected week end applied");
      date.value = ""; date.setCustomValidity("Incomplete"); date.dispatchEvent(new Event("input", { bubbles: true }));
      check(state.dashboardHistoryEnd === "2026-10-26", "Incomplete date does not reset the graph");
      date.setCustomValidity(""); date.value = "2026-10-26";
      document.querySelector('[aria-label="Previous 7 days"]').click();
      check(state.dashboardHistoryEnd === "2026-10-19" && date.value === "2026-10-19" && document.querySelector('[data-dashboard-history="queue"]').dataset.historyWeekTotal === "0", "Previous week updates date and graph");
      document.querySelector('[aria-label="Next 7 days"]').click(); check(state.dashboardHistoryEnd === "2026-10-26", "Next week is reversible");
      document.querySelector("[data-dashboard-history-today]").click(); check(state.dashboardHistoryEnd === AlphaHistoryActivity.today() && date.value === AlphaHistoryActivity.today(), "Today uses Philippine local date");
      window.__openDashboard();
      const liveDate = document.querySelector("[data-dashboard-history-end]"); liveDate.focus();
      const canvases = [...document.querySelectorAll("canvas")];
      data.queue.push({ ...data.queue[0], id: "TEMP-QA-LIVE", queueNo: "TEMP-QA-LIVE" });
      check(canRefreshDashboardInPlace(false), "Dashboard supports live refresh");
      refreshDashboardBlocksInPlace();
      check(document.querySelector('[data-dashboard-history="queue"]').dataset.historyTotal === "5" && document.querySelector('[data-dashboard-history="queue"]').dataset.historyWeekTotal === "4", "Graph refreshes with newly loaded history");
      check(liveDate.isConnected && document.activeElement === liveDate && canvases.every(canvas => canvas.isConnected), "Live refresh preserves calendar focus and inventory canvases");
      data.queue.pop(); refreshDashboardBlocksInPlace();
      window.__openHistoryKind("queue"); state.filter = "ongoing"; render(); check(!document.querySelector(".history-activity, .dashboard-history-section"), "No tracker on ongoing queue");
      window.__openHistoryKind("smpe"); state.medicalRecordsView = "approval"; render(); check(!document.querySelector(".history-activity, .dashboard-history-section"), "No reviewed-history tracker on Approval");
      window.__openHistoryKind("home"); state.appointmentListView = "ongoing"; render(); check(!document.querySelector(".history-activity, .dashboard-history-section"), "No tracker on ongoing appointments");
      }
      window.__openHistoryKind("logs");
      const before = JSON.stringify(data.auditLogs);
      const source = () => document.querySelector('[data-system-log-filter="source"]');
      const select = (name, value) => { const input = document.querySelector('[data-system-log-filter="' + name + '"]'); input.value = value; input.dispatchEvent(new Event("change", { bubbles: true })); };
      check([...source().options].map(option => option.value).join(",") === "all,mobile,desktop", "Website is absent from All sources choices");
      check(document.querySelector('[data-log-view="LOG-WEBSITE"]'), "Existing website audit records remain visible under All sources");
      state.systemLogSourceFilter = "website"; renderWorkspacePageInPlace(); check(state.systemLogSourceFilter === "all" && source().value === "all", "A stale Website choice resets to All");
      check(!document.querySelector(".history-activity") && !document.querySelector("#pageContent").textContent.includes("Daily system activity"), "Previous System Logs layout has no daily activity panel");
      select("date", "2026-10-25");
      check(systemLogExportPayload("pdf").rows.length === 2 && state.systemLogDateFilter === "2026-10-25" && document.querySelectorAll(".system-logs-table [data-log-view]").length === 2, "Date filter matches saved Philippine event dates in the table and exports");
      const date = document.querySelector('[data-system-log-filter="date"]'); date.focus();
      for (const value of ["0002-10-26", "0020-10-26", "0202-10-26", "2026-10-26"]) {
        date.value = value; date.dispatchEvent(new Event("input", { bubbles: true })); date.dispatchEvent(new Event("change", { bubbles: true }));
        check(date.isConnected && document.activeElement === date, "Log date typing preserves the native field and focus");
      }
      check(systemLogExportPayload("xlsx").rows.length === 1 && document.querySelectorAll(".system-logs-table [data-log-view]").length === 1 && !document.querySelector(".history-activity"), "A quieter log date updates the table and exports without adding a panel");
      date.value = ""; date.setCustomValidity("Incomplete date"); date.dispatchEvent(new Event("change", { bubbles: true })); check(state.systemLogDateFilter === "2026-10-26", "Incomplete log dates do not clear filters");
      date.setCustomValidity(""); date.dispatchEvent(new Event("input", { bubbles: true }));
      select("source", "desktop"); select("role", "admin"); select("action", "account_updated"); state.search = "Synthetic Two"; renderWorkspacePageInPlace();
      check(systemLogExportPayload("pdf").rows.length === 1 && systemLogExportPayload("pdf").rows[0]?.id === "LOG-TWO" && document.querySelectorAll(".system-logs-table [data-log-view]").length === 1, "Log search, source, role and action scope the table and exports together");
      window.__openHistoryKind("logs"); select("date", "2026-10-26"); select("date", "");
      check(systemLogExportPayload("pdf").rows.length === 4 && !state.formDirty && JSON.stringify(data.auditLogs) === before, "All dates restores logs without changing audit records");
      state.role = "staff"; render(); check(!document.querySelector('.history-activity, [data-system-log-export]'), "System tracking stays administrator-only");
      check(!selectHistoryActivityDate({ dataset: { historyActivityKind: "logs", historyActivityDate: "2026-10-25" } }), "A staff role cannot invoke log date drilldown");
      state.role = "admin";
    });
    for (const [view, role] of [["dashboard", "admin"], ["dashboard", "staff"], ["logs", "admin"]]) for (const width of [1280, 860, 390]) for (const theme of ["light", "dark"]) {
      win.setContentSize(width, 940);
      const result = await evaluate(async ({ view, role, theme }) => {
        state.role = role;
        if (view === "dashboard") window.__openDashboard(); else window.__openHistoryKind("logs");
        document.documentElement.dataset.theme = theme;
        const panel = document.querySelector(view === "dashboard" ? ".dashboard-history-section" : ".system-logs-card");
        await document.fonts.ready; await new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)));
        panel.scrollIntoView({ block: "start", behavior: "instant" });
        await new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)));
        const box = panel.getBoundingClientRect(), content = document.querySelector("#pageContent").getBoundingClientRect();
        const cards = [...panel.querySelectorAll(".dashboard-history-card")];
        return {
          fits: box.left >= content.left && box.right <= content.right && panel.scrollWidth <= panel.clientWidth,
          noOuterOverflow: document.documentElement.scrollWidth <= innerWidth,
          previousLogLayout: view !== "logs" || !document.querySelector(".history-activity"),
          cardsFit: cards.every(card => { const b = card.getBoundingClientRect(); return b.left >= box.left && b.right <= box.right && card.scrollWidth <= card.clientWidth; }),
          bars: [...panel.querySelectorAll(".dashboard-history-day, .history-activity-day")].every(button => { const b = button.getBoundingClientRect(); return b.width > 0 && b.height >= 36 && b.left >= box.left && b.right <= box.right; }),
          equalCardSizes: cards.length < 2 || cards[0].offsetTop !== cards[1].offsetTop || cards.every(card => Math.abs(card.getBoundingClientRect().height - cards[0].getBoundingClientRect().height) < 1),
          proportionalBars: view !== "dashboard" || cards.every(card => {
            const two = card.querySelector('[data-count="2"] .dashboard-history-bar'), one = card.querySelector('[data-count="1"] .dashboard-history-bar');
            return two && one && Math.abs(two.getBoundingClientRect().height - one.getBoundingClientRect().height * 2) < 2;
          }),
          readable: view === "logs" ? parseFloat(getComputedStyle(panel.querySelector("td")).fontSize) >= 10 : cards.every(card => getComputedStyle(card.querySelector("h3")).color === getComputedStyle(document.body).color),
        };
      }, { view, role, theme });
      for (const [key, okay] of Object.entries(result)) assert.equal(okay, true, view + " " + role + " " + key + " " + width + " " + theme);
      if (theme === "light") fs.writeFileSync(path.join(output, view + "-" + role + "-" + width + ".png"), (await win.webContents.capturePage()).toPNG());
    }
    await evaluate(() => { state.firebase = null; stopRealtimeSync(); clearTimeout(formDraftSaveTimer); });
    safeWrite(1, "PASS: Three dashboard history graphs for Admin and Staff, history-panel removal, real dates/units/totals, week navigation, date drilldown and exports, stable live refresh, no source mutations, previous System Logs layout with filters and exports preserved, and 18 responsive/theme layouts.\nQA output: " + output + "\n");
  } finally { if (!win.isDestroyed()) win.destroy(); }
}).then(() => app.quit()).catch(error => { safeWrite(2, String(error.stack || error) + "\n"); app.exit(1); });
