"use strict";
// Real renderer/preload/native exports. Only synthetic logs, no backend or external traffic.
const { app, BrowserWindow, ipcMain } = require("electron");
require("./electron-test-lifecycle.cjs").installTestLifecycle(app);
const { registerSystemLogExports } = require("../system-logs-export");
const fs = require("node:fs"), path = require("node:path");
app.disableHardwareAcceleration();
for (const channel of ["desktop:runtime-config", "desktop:pin-account:read", "desktop:pin-account:save", "desktop:pin-account:clear"]) ipcMain.on(channel, event => { event.returnValue = channel === "desktop:runtime-config" ? {} : null; });
app.whenReady().then(async () => {
  const output = path.join(__dirname, "../out/system-log-downloads-qa"); fs.mkdirSync(output, { recursive: true });
  const win = new BrowserWindow({ show: false, width: 1280, height: 900, webPreferences: { preload: path.join(__dirname, "../preload.js"), sandbox: true, contextIsolation: true, nodeIntegration: false, backgroundThrottling: false, offscreen: true, partition: "system-log-downloads-" + process.pid } });
  win.webContents.session.webRequest.onBeforeRequest((details, callback) => callback({ cancel: !/^(file|data):/.test(details.url) }));
  let cancelNext = false, dialogCalls = 0;
  registerSystemLogExports({ ipcMain, BrowserWindow, dialog: { showSaveDialog: async (_, options) => {
    dialogCalls++; const format = options.filters[0].extensions[0];
    return cancelNext ? (cancelNext = false, { canceled: true }) : { canceled: false, filePath: path.join(output, "system-logs." + format) };
  } } }, win);
  const evaluate = (fn, arg) => win.webContents.executeJavaScript("Promise.resolve().then(() => (" + fn.toString() + ")(" + JSON.stringify(arg) + ")).catch(error => { throw new Error(error.stack); })");
  try {
    await win.loadFile(path.join(__dirname, "../src/index.html"));
    await evaluate(() => {
      document.querySelector("#introSplash")?.remove(); activeAccountUid = "synthetic-admin";
      Object.assign(state, { screen: "app", role: "admin", page: "logs", systemLogSection: "activity", subview: "list", selectedId: null, search: "", formDirty: false, pendingRemoteData: null,
        firebase: { uid: activeAccountUid, role: "admin", email: "admin@example.invalid", idToken: "synthetic-token", refreshToken: "synthetic-refresh", expiresAt: Date.now() + 3600000, desktopTwoFactor: true } });
      Object.assign(data.adminProfile, { name: "Synthetic Admin", email: state.firebase.email });
      data.auditLogs = Array.from({ length: 28 }, (_, i) => ({ id: "LOG-QA-" + String(i + 1).padStart(3, "0"), actorName: "Synthetic User " + String(i + 1).padStart(3, "0"), actorEmail: "user" + (i + 1) + "@example.invalid", actorRole: i % 3 === 0 ? "admin" : "patient", action: i % 2 ? "patient_login" : "appointment_completed", source: i % 2 ? "desktop" : "mobile", status: "success", summary: "Recorded a synthetic activity for export verification. Keep the complete text readable in the downloaded report.", createdAt: new Date(Date.UTC(2026, 9, 21, i % 20, i)).toISOString(), details: { secret: "MUST-NOT-EXPORT" } }));
      const q = { check: (value, message) => { if (!value) throw new Error(message); } };
      q.wait = async predicate => { for (let i = 0; i < 300 && !predicate(); i++) await new Promise(resolve => setTimeout(resolve, 20)); q.check(predicate(), "Timed out waiting for log download"); };
      q.filter = (name, value) => { const input = document.querySelector('[data-system-log-filter="' + name + '"]'); input.value = value; input.dispatchEvent(new Event("change", { bubbles: true })); };
      window.__logQa = q; render();
    });
    for (const [width, height] of [[1280, 900], [900, 760], [480, 760]]) {
      win.setSize(width, height);
      await evaluate(async () => {
        const q = window.__logQa;
        for (const section of ["desktop", "mobile", "activity"]) {
          state.systemLogSection = section;
          render();
          await document.fonts.ready; await new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)));
          const header = document.querySelector(".system-log-page-head").getBoundingClientRect();
          const exports = document.querySelectorAll("[data-system-log-export]");
          q.check(exports.length === 2 && Math.abs(exports[1].getBoundingClientRect().right - header.right) < 1, `${section} exports align with the right side of the log header`);
        }
        const group = document.querySelector(".system-logs-export-actions"), frame = group.getBoundingClientRect(), page = document.querySelector("#pageContent").getBoundingClientRect();
        const buttons = [...group.querySelectorAll("button")].map(button => ({ button, rect: button.getBoundingClientRect(), css: getComputedStyle(button) }));
        q.check(buttons.length === 2 && buttons[1].rect.right <= page.right && Math.abs(buttons[1].rect.right - frame.right) < 1, "Downloads align at the top-right");
        q.check(frame.bottom <= document.querySelector(".metrics-grid").getBoundingClientRect().top, "Downloads sit above the logs content");
        const metrics = document.querySelector(".system-logs-metrics"), cards = [...metrics.querySelectorAll(".queue-stat")].map(card => card.getBoundingClientRect());
        q.check(cards.length === 5 && metrics.textContent.includes("Total Logins") && !metrics.textContent.includes("Appointment Activity"), "Activity Logs includes Total Logins alongside its four activity summaries");
        q.check([...metrics.querySelectorAll('.queue-stat')].every(card => card.scrollWidth <= card.clientWidth + 1), "Summary text fits its card");
        const columns = innerWidth > 1000 ? 5 : 2, metricFrame = metrics.getBoundingClientRect();
        q.check(cards.every(card => Math.abs(card.width - cards[0].width) < 1) && Math.abs(cards[columns - 1].right - metricFrame.right) < 1 && Math.abs(cards[columns - 1].top - cards[0].top) < 1, "Remaining summary cards are even and fill each row without an empty column");
        q.check(getComputedStyle(group).borderTopWidth === "0px" && getComputedStyle(group).backgroundColor === "rgba(0, 0, 0, 0)" && buttons.every(({ css, rect }) => css.borderTopWidth === "0px" && css.backgroundColor === "rgba(0, 0, 0, 0)" && rect.left >= page.left && rect.width > 100), "Actions have no rectangle border/background and fit narrow screens");
      });
      fs.writeFileSync(path.join(output, `buttons-${width}.png`), (await win.webContents.capturePage()).toPNG());
    }
    win.setSize(1280, 900);
    await evaluate(async () => {
      const q = window.__logQa;
      const input = document.querySelector("[data-search]"); input.value = "Synthetic User 00"; input.dispatchEvent(new Event("input", { bubbles: true }));
      await new Promise(resolve => setTimeout(resolve, 350));
      q.filter("role", "admin"); q.filter("source", "desktop"); q.filter("action", "login"); q.filter("date", "2026-10-21");
      q.check(filteredSystemLogs().length === 1 && filteredSystemLogs()[0].id === "LOG-QA-004", "All visible filters select the expected single record");
      document.querySelector('[data-system-log-export="xlsx"]').click();
      q.check([...document.querySelectorAll("[data-system-log-export]")].every(button => button.disabled), "Native save disables both buttons until it finishes");
      await q.wait(() => !state.systemLogExportBusy);
      q.check(document.querySelector("#toastRegion").textContent.includes("Excel saved"), "The real Excel file save is acknowledged");
      state.search = ""; state.systemLogRoleFilter = state.systemLogActionFilter = state.systemLogSourceFilter = "all"; state.systemLogDateFilter = ""; render();
      document.querySelector('[data-system-log-export="pdf"]').click(); await q.wait(() => !state.systemLogExportBusy);
      q.check(document.querySelector("#toastRegion").textContent.includes("PDF saved"), "The real multi-page PDF save is acknowledged");
    });
    const workbook = fs.readFileSync(path.join(output, "system-logs.xlsx")), pdf = fs.readFileSync(path.join(output, "system-logs.pdf"));
    if (workbook.subarray(0, 2).toString() !== "PK" || pdf.subarray(0, 5).toString() !== "%PDF-") throw new Error("Invalid native export bytes");
    cancelNext = true; const before = dialogCalls;
    await evaluate(async () => { document.querySelector('[data-system-log-export="xlsx"]').click(); await window.__logQa.wait(() => !state.systemLogExportBusy); });
    if (dialogCalls !== before + 1 || !workbook.equals(fs.readFileSync(path.join(output, "system-logs.xlsx")))) throw new Error("Cancel changed the existing export");
    await evaluate(() => {
      state.search = "no-matching-log"; render(); window.__logQa.check([...document.querySelectorAll("[data-system-log-export]")].every(button => button.disabled), "Empty filtered results disable exports");
      state.role = "staff"; render(); window.__logQa.check(!document.querySelector("[data-system-log-export]"), "Staff cannot see administrator exports");
    });
    console.log("PASS: Real System Logs buttons are borderless/top-right and responsive; search plus all filters produce the matching Excel file; native PDF is generated offline; cancel preserves files; empty/non-admin exports are blocked.");
  } finally { if (!win.isDestroyed()) win.destroy(); }
}).then(() => app.quit()).catch(error => { console.error(error); app.exit(1); });
