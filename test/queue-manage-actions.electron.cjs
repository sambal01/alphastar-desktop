"use strict";
const { app, BrowserWindow } = require("electron"), assert = require("node:assert/strict"), fs = require("node:fs"), path = require("node:path");
const { installTestLifecycle, safeWrite } = require("./electron-test-lifecycle.cjs");
installTestLifecycle(app); app.disableHardwareAcceleration();
const output = path.join(__dirname, "../out/queue-manage-actions-qa"); fs.mkdirSync(output, { recursive: true });
app.whenReady().then(async () => {
  const win = new BrowserWindow({ show: false, width: 1280, height: 900, webPreferences: { sandbox: true, contextIsolation: true, nodeIntegration: false, backgroundThrottling: false, offscreen: true, partition: "queue-actions-offline-" + process.pid } });
  win.webContents.session.webRequest.onBeforeRequest((details, done) => done({ cancel: !/^(file|data):/.test(details.url) }));
  const evaluate = (fn, value) => win.webContents.executeJavaScript("(" + fn.toString() + ")(" + JSON.stringify(value) + ")");
  try {
    await win.loadFile(path.join(__dirname, "../src/index.html"));
    await win.webContents.insertCSS("*,*::before,*::after{transition:none!important;animation:none!important}");
    await evaluate(() => {
      document.querySelector("#introSplash")?.remove(); stopRealtimeSync(); scheduleRealtimePoll = () => {};
      renewSecureDesktopSession = async () => {}; loadFirebaseData = async () => false;
      Object.assign(state, { screen: "app", page: "queue", role: "staff", filter: "ongoing", subview: "list", formDirty: false, search: "", charts: [], chartMap: {}, pendingRemoteData: null, syncGeneration: 1,
        firebase: { uid: "synthetic-staff", idToken: "synthetic-token", expiresAt: Date.now() + 3600000 } });
      Object.assign(data, { patients: [], queue: [], services: [], appointments: [], medicalRecords: [], inventory: [], staff: [], schedules: [], transactions: [], auditLogs: [], notifications: [], profile: { name: "Synthetic Staff" } });
      window.__writes = []; window.__notices = []; toast = (...args) => window.__notices.push(args);
      window.__prepareQueue = (status = "waiting", extras = {}) => {
        if (state.queueAction) cancelQueueActionConfirmation({ force: true }); closeModal();
        Object.assign(state, { screen: "app", page: "queue", role: "staff", filter: "ongoing", syncGeneration: 1, firebase: { uid: "synthetic-staff", idToken: "synthetic-token" } });
        data.queue = [{ id: "synthetic-ticket", queueNo: "A-015", patientName: "Synthetic Patient", serviceName: "School Package", status, floor: "1st Floor", room: "101", checkedInAt: "2026-10-24T01:05:00Z", updatedAt: "2026-10-24T01:05:00Z", ...extras }];
        window.__mode = "success"; window.__writes = []; window.__notices = []; render(); queueManagementDialog("synthetic-ticket");
        window.__originalModal = document.querySelector(".queue-detail-modal");
      };
      AlphaFirebase.updateQueueEntry = async (token, id, input) => {
        window.__writes.push({ token, id, input });
        if (window.__mode === "pending") await new Promise(resolve => { window.__finishSave = resolve; });
        if (window.__mode === "failure") throw Error("Synthetic update unavailable");
        if (window.__mode === "missing") return { ok: true };
        const status = input.status === "proceed_to_floor" ? "waiting" : input.status;
        return { ok: true, queueEntry: { ...data.queue[0], id: "legacy-embedded-id", status, journeyStatus: input.status, updatedAt: "2026-10-24T02:00:00Z", ...(window.__savedOverride || {}) } };
      };
      window.__prepareQueue();
    });
    const checks = await evaluate(async () => {
      let count = 0;
      const check = (value, message) => { if (!value) throw Error(message); count++; };
      const settle = () => new Promise(resolve => setTimeout(resolve, 90));
      const modal = () => document.querySelector(".queue-detail-modal");
      const action = status => modal().querySelector(`[data-status="${status}"]`).click();
      const cancel = () => document.querySelector("[data-queue-action-cancel]").click();
      const confirm = async () => { document.querySelector("[data-queue-action-confirm]").click(); await settle(); };
      const same = () => modal() === window.__originalModal;
      const status = () => state.queueDetailView.record.status;
      await settle();
      for (const next of ["called", "cancelled"]) {
        action(next);
        check(same() && !!modal().querySelector('[role="alertdialog"]') && modal().querySelector(".modal-body").inert, next + " confirmation is inside original Manage");
        check(document.activeElement.matches("[data-queue-action-cancel]"), "Cancel receives safe initial focus");
        cancel(); check(same() && !state.queueAction && status() === "Waiting" && window.__writes.length === 0, "Cancel leaves Manage and record unchanged");
      }
      action("called"); document.activeElement.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", bubbles: true }));
      check(same() && !state.queueAction && status() === "Waiting", "Escape cancels nested confirmation only");
      action("called"); modal().querySelector(".queue-action-layer").click();
      check(same() && !state.queueAction, "Clicking nested backdrop keeps Manage");
      action("called"); closeModal(); check(same() && !state.queueAction, "Generic close also cancels only nested confirmation");
      action("called"); await confirm();
      check(same() && !state.queueAction && status() === "Called" && modal().querySelector('[data-status="completed"]').textContent === "Complete Queue" && !modal().querySelector('[data-status="in_consultation"]'), "Call Patient exposes Complete Queue only in same Manage");
      check(document.querySelector(".queue-table tbody").textContent.includes("Called"), "Queue list also refreshes Called");
      check(data.queue.length === 1 && data.queue[0].id === "synthetic-ticket", "Legacy embedded ID does not create a duplicate ticket");
      action("completed"); cancel();
      check(same() && status() === "Called" && window.__writes.length === 1, "Cancel Complete Queue preserves Called");
      action("completed"); await confirm();
      check(same() && status() === "Completed" && !modal().querySelector("[data-queue-status]"), "Complete Queue refreshes same modal with no further actions");
      check(window.__writes.at(-1).input.status === "done" && window.__writes.at(-1).input.completeQueue === true && window.__writes.length === 2, "Complete Queue sends one terminal write without a hidden Start Service write");
      check(!document.querySelector('[data-queue-manage="synthetic-ticket"]'), "Completed visit leaves Ongoing list");
      check(queueRowsForView("history").some(row => row.id === "synthetic-ticket"), "Completed queue appears in History");
      window.__prepareQueue(); await settle(); action("cancelled"); await confirm();
      check(same() && status() === "Cancelled" && !modal().querySelector("[data-queue-status]"), "Cancel Queue saves terminal status without closing Manage");
      window.__prepareQueue(); await settle(); window.__mode = "failure"; action("called"); await confirm();
      check(same() && !!modal().querySelector(".queue-action-error") && status() === "Waiting" && data.queue[0].status === "waiting", "Failure keeps nested popup and original status");
      check(getComputedStyle(modal().querySelector(".queue-action-error")).color === "rgb(180, 35, 24)", "Save failure is a red inline error");
      window.__mode = "success"; await confirm(); check(same() && status() === "Called", "Failed save can be retried in place");
      window.__mode = "failure"; action("completed"); await confirm();
      check(same() && !!state.queueAction && data.queue[0].status === "called" && queueRowsForView("history").length === 0, "Failed Complete Queue stays called in Ongoing and never invents a History record");
      window.__mode = "success"; await confirm();
      check(same() && status() === "Completed" && queueRowsForView("history").length === 1, "Retrying Complete Queue moves the server-confirmed entry to History");
      window.__prepareQueue(); await settle(); window.__mode = "missing"; action("called"); await confirm();
      check(!!state.queueAction && status() === "Waiting" && !window.__notices.length, "Missing saved response never invents success"); cancel();
      action("called"); data.queue[0].status = "called"; const before = window.__writes.length; await confirm();
      check(window.__writes.length === before && /queue changed/i.test(modal().querySelector(".queue-action-error").textContent), "Changed live status prevents stale write");
      cancel(); check(same() && status() === "Called" && !!modal().querySelector('[data-status="completed"]'), "Cancel refreshes changed remote state and actions");
      window.__prepareQueue(); await settle(); window.__mode = "pending"; action("called");
      const first = submitQueueActionConfirmation(); await settle(); const second = await submitQueueActionConfirmation();
      check(second === false && window.__writes.length === 1 && [...modal().querySelectorAll(".queue-action-layer button")].every(button => button.disabled), "Pending save disables controls and duplicate submission");
      closeModal(); check(same() && !!state.queueAction, "Busy confirmation cannot be dismissed midway");
      window.__finishSave(); await first; check(same() && status() === "Called", "Pending save resolves in same dialog");
      window.__prepareQueue("called", { appointmentServiceId: "synthetic-step-one", nextService: "ECG" }); await settle();
      action("completed"); check(modal().querySelector("#queueActionDescription").textContent.includes("all remaining services"), "Whole-queue confirmation explicitly covers remaining planned services");
      await confirm();
      check(same() && status() === "Completed" && queueRowsForView("history").length === 1 && window.__writes.length === 1, "Linked queue completes in one write and goes to History");
      window.__prepareQueue("in_consultation", { appointmentServiceId: "synthetic-step-one", nextService: "ECG" }); await settle();
      window.__savedOverride = { status: "waiting", journeyStatus: "transferred_to_next_service", appointmentServiceId: "synthetic-step-two", serviceName: "ECG", floor: "2nd Floor", room: "202", nextService: "" };
      action("completed"); await confirm(); delete window.__savedOverride;
      check(same() && status() === "In Consultation" && !!state.queueAction && modal().querySelector('.queue-action-error').textContent.includes('did not complete'), "An outdated server transfer cannot masquerade as whole-queue completion");
      for (const kind of ["owner", "generation", "logout", "replacement"]) {
        window.__prepareQueue(); await settle(); window.__mode = "pending"; action("called"); const pending = submitQueueActionConfirmation(); await settle();
        if (kind === "owner") state.firebase.uid = "other-synthetic-staff";
        if (kind === "generation") state.syncGeneration++;
        if (kind === "logout") { state.screen = "login"; state.firebase = null; }
        if (kind === "replacement") queueManagementDialog("synthetic-ticket");
        window.__finishSave(); await pending;
        check(data.queue[0].status === "waiting" && !window.__notices.length, kind + " discards obsolete response");
      }
      window.__prepareQueue("called"); await settle(); loadFirebaseData = async () => { throw Error("Synthetic refresh unavailable"); };
      action("completed"); await confirm(); loadFirebaseData = async () => false;
      check(same() && status() === "Completed" && !state.queueAction, "Confirmed completion is retained even if subsequent reload fails");
      window.__prepareQueue("in_consultation"); await settle();
      action("completed"); document.querySelector("[data-queue-action-confirm]").focus();
      document.activeElement.dispatchEvent(new KeyboardEvent("keydown", { key: "Tab", bubbles: true, cancelable: true }));
      check(document.activeElement.matches("[data-queue-action-cancel]"), "Tab cycles inside nested confirmation");
      document.activeElement.dispatchEvent(new KeyboardEvent("keydown", { key: "Tab", shiftKey: true, bubbles: true, cancelable: true }));
      check(document.activeElement.matches("[data-queue-action-confirm]"), "Shift Tab cycles backward inside confirmation");
      cancel(); modal().querySelector(".queue-detail-cancel").click();
      check(!modal() && !state.queueDetailView, "Parent Cancel closes Manage once confirmation is gone");
      return count;
    });
    assert.ok(checks >= 35, "full workflow checks");
    for (const width of [1280, 860, 390]) for (const theme of ["light", "dark"]) {
      win.setContentSize(width, 900);
      const fits = await evaluate(async ({ theme }) => {
        window.__prepareQueue("called"); await new Promise(resolve => setTimeout(resolve, 80)); document.documentElement.dataset.theme = theme;
        document.querySelector('[data-status="completed"]').click(); await document.fonts.ready; await new Promise(resolve => setTimeout(resolve, 100));
        const modal = document.querySelector(".queue-detail-modal"), box = modal.querySelector(".queue-action-confirmation"), m = modal.getBoundingClientRect(), b = box.getBoundingClientRect();
        return m.left >= 0 && m.right <= innerWidth && b.left >= m.left && b.right <= m.right && b.top >= m.top && b.bottom <= m.bottom && box.scrollWidth <= box.clientWidth && !box.querySelector("i,svg");
      }, { theme });
      assert.equal(fits, true, "nested popup fits " + width + " " + theme);
      await new Promise(resolve => { win.webContents.once("paint", resolve); win.webContents.invalidate(); });
      fs.writeFileSync(path.join(output, "queue-confirm-complete-" + width + "-" + theme + ".png"), (await win.webContents.capturePage(undefined, { stayHidden: true, stayAwake: true })).toPNG());
    }
    await evaluate(() => { cancelQueueActionConfirmation({ force: true }); closeModal(); state.firebase = null; stopRealtimeSync(); clearTimeout(formDraftSaveTimer); resetTvExitControls(); });
    safeWrite(1, "PASS: " + checks + " inline queue confirmation checks and 6 responsive/theme checks. Complete Queue replaces Start Service and reaches History with one terminal write; cancellation, failures, stale sessions, outdated servers and duplicate clicks covered. No live network/data.\nQA output: " + output + "\n");
  } finally { if (!win.isDestroyed()) win.destroy(); }
}).then(() => app.quit()).catch(error => { safeWrite(2, String(error.stack || error) + "\n"); app.exit(1); });
