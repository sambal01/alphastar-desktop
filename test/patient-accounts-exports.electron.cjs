"use strict";
// Real app/navigation/buttons, isolated synthetic records, all network blocked.
const { app, BrowserWindow } = require("electron"), fs = require("node:fs"), path = require("node:path"), assert = require("node:assert/strict");
const { installTestLifecycle, safeWrite } = require("./electron-test-lifecycle.cjs");
const { buildPatientAccountsWorkbook, createPatientAccountsPdf } = require("../patient-accounts-export");
installTestLifecycle(app); app.disableHardwareAcceleration();
const output = path.join(__dirname, "../out/patient-accounts-export-qa"); fs.mkdirSync(output, { recursive: true });
app.whenReady().then(async () => {
  const win = new BrowserWindow({ show: false, width: 1280, height: 940, webPreferences: { sandbox: true, contextIsolation: true, nodeIntegration: false, backgroundThrottling: false, offscreen: true, partition: "patient-accounts-offline-" + process.pid } });
  win.webContents.session.webRequest.onBeforeRequest((details, done) => done({ cancel: !details.url.startsWith("file:") && !details.url.startsWith("data:") }));
  const evaluate = (fn, arg) => win.webContents.executeJavaScript("(" + fn.toString() + ")(" + JSON.stringify(arg) + ")");
  try {
    await win.loadFile(path.join(__dirname, "../src/index.html"));
    await win.webContents.insertCSS("*,*::before,*::after{transition:none!important;animation:none!important}");
    await evaluate(() => {
      document.querySelector("#introSplash")?.remove(); stopRealtimeSync(); scheduleRealtimePoll = () => {};
      loadFirebaseData = async () => { state.lastRemoteRead = Date.now(); return true; };
      Object.assign(state, { screen: "app", page: "inventory", role: "admin", subview: "list", search: "", filter: "all", formDirty: false, charts: [], chartMap: {}, pendingRemoteData: null, accessMenuOpen: false, syncGeneration: 1,
        firebase: { uid: "synthetic-admin", idToken: "fake", expiresAt: Date.now() + 3600000 } });
      Object.assign(data, { patients: [
        { id: "PAT-002", userId: "synthetic-two", name: "Zelda Synthetic", contact: "09000000002", email: "zelda@example.test", lastActivityAt: new Date().toISOString(), accessStatus: "active", password: "NEVER-EXPORT" },
        { id: "PAT-001", userId: "synthetic-one", name: "Alpha Synthetic", contact: "09000000001", email: "alpha@example.test", lastActivityAt: "2020-01-01T00:00:00.000Z", accessStatus: "active", medicalHistory: "NEVER-EXPORT" },
        { id: "PAT-003", userId: "synthetic-three", name: "Middle Synthetic", accessStatus: "disabled" },
        { id: "PAT-C-QA", clinicRecordId: "clinic_synthetic", name: "Clinic-only Synthetic" },
      ], medicalRecords: [], appointments: [], queue: [], staff: [], notifications: [], auditLogs: [], inventory: [], transactions: [], schedules: [], adminProfile: { name: "Synthetic Admin" } });
      window.__accountPayloads = []; window.__accountNotices = []; toast = (...args) => window.__accountNotices.push(args);
      window.desktopBridge = { exportPatientAccounts: async payload => { window.__accountPayloads.push(payload); return { canceled: true }; } };
      render();
    });
    await evaluate(async () => {
      const check = (value, message) => { if (!value) throw Error(message); };
      const wait = async () => { for (let i = 0; i < 100 && state.patientAccountsExportBusy; i++) await new Promise(resolve => setTimeout(resolve, 10)); check(!state.patientAccountsExportBusy, "Export completes"); };
      document.querySelector('.nav-list [data-nav="access"]').click();
      document.querySelector('[data-access-view="patients"]').click();
      check(state.page === "patients", "Admin navigates to Patient Accounts");
      check(document.querySelectorAll("[data-patient-accounts-export]").length === 2, "Exactly two account exports");
      check(document.querySelectorAll("[data-patient-account]").length === 3, "Mobile account rows remain; clinic-only records are excluded");
      check(document.querySelector('.mobile-account-stats .metric-value').textContent === '3', 'Summary counts mobile accounts only');
      check(document.querySelector('.mobile-account-stats .metric-label').textContent === 'Mobile Accounts', 'Summary uses the mobile account label');
      check(document.querySelector('.mobile-account-stats').parentElement === document.querySelector('.patient-accounts-export-actions').parentElement, 'Summary and exports share one row');
      check(!document.querySelector("[data-patient-access]") && document.querySelectorAll(".patients-scroll th").length === 6, "Mobile Accounts has six columns and no account access actions");
      for (const format of ["xlsx", "pdf"]) {
        document.querySelector('[data-patient-accounts-export="' + format + '"]').click(); await wait();
        const payload = window.__accountPayloads.at(-1);
        check(payload.format === format && payload.rows.map(row => row.patientId).join(",") === "PAT-001,PAT-003,PAT-002", "Export matches A-Z directory");
        check(payload.rows.every(row => Object.keys(row).length === 6) && !JSON.stringify(payload).includes("NEVER-EXPORT"), "Only six safe fields leave the renderer");
        check(payload.rows.map(row => row.status).join(",") === "inactive,disabled,active", "Export statuses match current directory statuses");
      }
      check(window.__accountNotices.length === 0, "Cancellation has no success notice");
      const selectStatus = status => { const select = document.querySelector('.patient-accounts-toolbar [data-filter-select]'); select.value = status; select.dispatchEvent(new Event('change', { bubbles: true })); };
      check([...document.querySelector('.patient-accounts-toolbar select').options].map(option => option.value).join('|') === 'all|active|inactive|disabled' && !document.querySelector('.patient-accounts-toolbar .tabs'), 'Status tabs are replaced with one dropdown inside the search toolbar');
      selectStatus('disabled');
      check(document.querySelector('.mobile-account-stats .metric-value').textContent === '3', 'The total does not change with a status filter');
      document.querySelector('[data-patient-accounts-export="xlsx"]').click(); await wait();
      check(window.__accountPayloads.at(-1).rows.length === 1 && window.__accountPayloads.at(-1).rows[0].patientId === "PAT-003", "Status filter controls export rows");
      selectStatus('all');
      const input = document.querySelector('#pageContent [data-search]'); input.value = "zelda"; input.dispatchEvent(new Event("input", { bubbles: true }));
      await new Promise(resolve => setTimeout(resolve, 350));
      check(document.querySelector('.mobile-account-stats .metric-value').textContent === '3', 'The total does not change with a search');
      document.querySelector('[data-patient-accounts-export="pdf"]').click(); await wait();
      check(window.__accountPayloads.at(-1).rows.length === 1 && window.__accountPayloads.at(-1).filters.search === "zelda", "Search controls export rows and metadata");
      state.search = "no match"; render(); check([...document.querySelectorAll("[data-patient-accounts-export]")].every(button => button.disabled), "Empty results disable exports");
      state.search = ""; render();
      window.desktopBridge.exportPatientAccounts = async () => ({ ok: true, filename: "accounts.xlsx" });
      document.querySelector('[data-patient-accounts-export="xlsx"]').click(); await wait(); check(window.__accountNotices.at(-1)[0] === "Excel saved: accounts.xlsx", "Only confirmed save reports success");
      window.desktopBridge.exportPatientAccounts = async () => { throw Error("Synthetic disk failure"); };
      document.querySelector('[data-patient-accounts-export="pdf"]').click(); await wait(); check(window.__accountNotices.at(-1)[1] === "error", "Failed saves report failure");
      let finish; window.desktopBridge.exportPatientAccounts = () => new Promise(resolve => { finish = resolve; });
      document.querySelector('[data-patient-accounts-export="pdf"]').click(); check([...document.querySelectorAll("[data-patient-accounts-export]")].every(button => button.disabled), "Both buttons locked during native Save");
      check(await exportPatientAccounts("xlsx") === false, "Duplicate export is blocked");
      const notices = window.__accountNotices.length; state.syncGeneration++; finish({ ok: true, filename: "stale.pdf" }); await wait();
      check(window.__accountNotices.length === notices, "Old session cannot announce export success");
      state.role = "staff"; render(); check(!document.querySelector("[data-patient-accounts-export]"), "Staff cannot access account exports");
      check(await exportPatientAccounts("pdf") === false, "Forged staff request is blocked"); state.role = "admin"; state.page = "patients"; render();
    });
    for (const width of [1280, 1042, 860, 640, 390, 320]) for (const theme of ["light", "dark"]) {
      win.setContentSize(width, 940);
      const layout = await evaluate(async theme => {
        document.documentElement.dataset.theme = theme; renderAtWorkspaceTop(); document.documentElement.dataset.theme = theme;
        await document.fonts.ready; await new Promise(resolve => setTimeout(resolve, 100));
        const buttons = [...document.querySelectorAll("[data-patient-accounts-export]")];
        const summary = document.querySelector('.mobile-account-stats');
        const card = summary.querySelector('.queue-stat').getBoundingClientRect();
        const icon = summary.querySelector('.metric-icon').getBoundingClientRect();
        const symbol = summary.querySelector('.metric-icon svg').getBoundingClientRect();
        const value = summary.querySelector('.metric-value').getBoundingClientRect();
        const label = summary.querySelector('.metric-label').getBoundingClientRect();
        const content = document.querySelector('#pageContent').getBoundingClientRect();
        const toolbar = document.querySelector('.patient-accounts-toolbar').getBoundingClientRect();
        const row = document.querySelector('.mobile-accounts-summary-row').getBoundingClientRect();
        const exports = document.querySelector('.patient-accounts-export-actions').getBoundingClientRect();
        const exportWidth = buttons.reduce((total, button) => total + button.getBoundingClientRect().width, 18);
        const sameRow = row.width >= card.width + exportWidth + 24 - 1;
        return { count: buttons.length, noPageOverflow: document.documentElement.scrollWidth <= innerWidth,
          summaryFits: card.left >= content.left && card.right <= Math.min(content.right, innerWidth) + 1 && card.width <= 334 && card.height >= 78 && card.height <= 100,
          summaryIconFits: symbol.width === 39 && symbol.height === 39 && symbol.left >= icon.left - 1 && symbol.right <= icon.right + 1 && symbol.top >= card.top && symbol.bottom <= card.bottom,
          iconGeometry: { symbol: symbol.toJSON(), icon: icon.toJSON() },
          summaryLeft: Math.abs(card.left - toolbar.left) < 1,
          exportsAligned: Math.abs(exports.right - toolbar.right) < 1 && (sameRow ? Math.abs((exports.top + exports.bottom - card.top - card.bottom) / 2) < 1 && exports.left >= card.right + 23 : exports.top >= card.bottom + 11),
          filtersFit: [...document.querySelectorAll('.patient-accounts-toolbar input, .patient-accounts-toolbar select')].every(control => { const box = control.getBoundingClientRect(); return box.left >= toolbar.left && box.right <= toolbar.right && box.top >= toolbar.top && box.bottom <= toolbar.bottom && box.height >= 38; }),
          summaryAligned: icon.right <= value.left && value.right <= card.right && label.right <= card.right && value.bottom <= label.top + 1 && toolbar.top >= Math.max(card.bottom, exports.bottom) + 12,
          fits: buttons.every(button => { const box = button.getBoundingClientRect(); return box.left >= 0 && box.right <= innerWidth && box.width > 80 && box.height >= 36; }),
          readable: buttons.every(button => parseFloat(getComputedStyle(button).fontSize) >= 13), borderless: buttons.every(button => getComputedStyle(button).borderTopWidth === "0px") };
      }, theme);
      assert.equal(layout.count, 2); for (const key of ["noPageOverflow", "summaryFits", "summaryIconFits", "summaryLeft", "exportsAligned", "filtersFit", "summaryAligned", "fits", "readable", "borderless"]) assert.equal(layout[key], true, key + " " + width + " " + theme + (key === "summaryIconFits" ? " " + JSON.stringify(layout.iconGeometry) : ""));
      fs.writeFileSync(path.join(output, "patient-accounts-" + width + "-" + theme + ".png"), (await win.webContents.capturePage()).toPNG());
    }
    const rows = Array.from({ length: 45 }, (_, i) => ({ patientId: "PAT-QA-" + String(i + 1).padStart(3, "0"),
      fullName: i === 0 ? "Synthetic Patient With A Long Name To Verify Readable Export Wrapping" : "Synthetic Patient " + String(i + 1).padStart(3, "0"),
      email: i === 0 ? "synthetic.patient.with.a.long.email.address@example.test" : "patient" + (i + 1) + "@example.test",
      contact: i === 1 ? "" : "09" + String(i + 1).padStart(9, "0"), lastActivityAt: i === 1 ? "" : "2026-10-23T17:00:00.000Z", status: ["active", "inactive", "disabled"][i % 3] }));
    const payload = { format: "xlsx", rows, filters: { search: "", status: "all" } }, now = new Date("2026-10-24T08:00:00Z");
    fs.writeFileSync(path.join(output, "synthetic-patient-accounts.xlsx"), buildPatientAccountsWorkbook(payload, now));
    fs.writeFileSync(path.join(output, "synthetic-patient-accounts.pdf"), await createPatientAccountsPdf(BrowserWindow, { ...payload, format: "pdf" }, now));
    await evaluate(() => { state.firebase = null; stopRealtimeSync(); clearTimeout(formDraftSaveTimer); });
    safeWrite(1, "PASS: Aligned mobile account summary/export row, account exports, six-field/no-Action boundary, search/status/A-Z parity, Admin restriction, cancel/save/failure/duplicate/stale-session checks, twelve responsive/theme layouts, and actual synthetic PDF/XLSX.\nQA output: " + output + "\n");
  } finally { if (!win.isDestroyed()) win.destroy(); }
}).then(() => app.quit()).catch(error => { safeWrite(2, String(error.stack || error) + "\n"); app.exit(1); });
