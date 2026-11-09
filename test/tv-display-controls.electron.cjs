"use strict";
// Actual TV overlay, timers, native input and click handlers; synthetic data only.
const { app, BrowserWindow } = require("electron"), assert = require("node:assert/strict"), fs = require("node:fs"), path = require("node:path");
const { installTestLifecycle, safeWrite } = require("./electron-test-lifecycle.cjs");
installTestLifecycle(app); app.disableHardwareAcceleration();
const output = path.join(__dirname, "../out/tv-display-controls-qa"); fs.mkdirSync(output, { recursive: true });
app.whenReady().then(async () => {
  const win = new BrowserWindow({ show: false, width: 1280, height: 900, webPreferences: { sandbox: true, contextIsolation: true, nodeIntegration: false, backgroundThrottling: false, offscreen: true, partition: "tv-exit-offline-" + process.pid } });
  win.webContents.session.webRequest.onBeforeRequest((details, done) => done({ cancel: !/^(file|data):/.test(details.url) }));
  const evaluate = fn => win.webContents.executeJavaScript("(" + fn.toString() + ")()");
  const wait = ms => new Promise(resolve => setTimeout(resolve, ms));
  const key = async keyCode => { win.webContents.sendInputEvent({ type: "keyDown", keyCode }); win.webContents.sendInputEvent({ type: "keyUp", keyCode }); await wait(80); };
  try {
    await win.loadFile(path.join(__dirname, "../src/index.html"));
    await evaluate(() => {
      document.querySelector("#introSplash")?.remove(); stopRealtimeSync(); scheduleRealtimePoll = () => {};
      const realNow = Date.now; window.__tvTimeShift = 0; Date.now = () => realNow() + window.__tvTimeShift;
      Object.assign(state, { screen: "app", role: "staff", page: "queue", queueView: "ongoing", subview: "list", filter: "ongoing", search: "", firebase: null, formDirty: false, pendingRemoteData: null, charts: [], chartMap: {}, tvDisplayOpen: false, rememberMe: false });
      persistFirebaseSession({ uid: "synthetic-tv-staff", email: "staff@example.invalid", name: "Synthetic Staff", role: "staff", idToken: "synthetic-token", refreshToken: "synthetic-refresh", expiresAt: Date.now() + 3600000,
        desktopTwoFactor: true, desktopDeviceId: "synthetic-device", desktopSessionId: "synthetic-session" });
      ensureFirebaseSession = async () => true; startRealtimeSync = () => {};
      AlphaFirebase.verifyStaffTwoFactor = async (_token, _challenge, pin) => {
        if (window.__tvPinNetworkFailure) throw Error("Network unavailable. Please try again.");
        if (pin !== "012346") throw Error("Incorrect PIN. Please try again.");
        return { deviceId: "synthetic-device", sessionId: "synthetic-session" };
      };
      window.__tvUnlock = async (pin = "012346") => {
        const input = document.querySelector("#staffLoginPin"); input.value = pin; input.dispatchEvent(new Event("input", { bubbles: true }));
        await new Promise(resolve => setTimeout(resolve, 80));
      };
      Object.assign(data, { queue: [
        { id: "synthetic_serving", queueNo: "A-001", patientName: "Synthetic Patient One", serviceName: "ECG", status: "in_consultation", floor: "1st Floor", room: "Room 101", doctor: "Synthetic Provider" },
        { id: "synthetic_waiting", queueNo: "A-002", patientName: "Synthetic Patient Two", serviceName: "X-Ray", status: "waiting", floor: "2nd Floor", room: "Room 201", doctor: "Synthetic Provider" },
      ], appointments: [], patients: [], medicalRecords: [], notifications: [], auditLogs: [], inventory: [], transactions: [], staff: [], schedules: [], profile: { name: "Synthetic Staff" } });
      render(); persistAppSession("staff"); startDesktopIdleTimer({ verified: true });
      window.__tvEntryActivity = desktopIdleGuard.lastActivity; document.querySelector("[data-tv-display]").click();
    });
    const initial = await evaluate(() => {
      const root = document.querySelector(".tv-display"), button = root.querySelector("[data-exit-tv]"), date = root.querySelector("#tvDate");
      window.__tvDateTop = date.getBoundingClientRect().top;
      return { text: button.textContent.trim(), label: button.getAttribute("aria-label"), visible: getComputedStyle(button).visibility, focused: document.activeElement === root, clock: !!document.querySelector("#tvClock").textContent };
    });
    assert.deepEqual(initial, { text: "×", label: "Exit TV display", visible: "visible", focused: true, clock: true });
    await wait(3450);
    const idle = await evaluate(() => {
      const button = document.querySelector("[data-exit-tv]"), date = document.querySelector("#tvDate");
      return { hidden: getComputedStyle(button).visibility === "hidden", pointerBlocked: getComputedStyle(button).pointerEvents === "none", tabindex: button.tabIndex,
        clockVisible: getComputedStyle(document.querySelector("#tvClock")).visibility === "visible", dateVisible: getComputedStyle(date).visibility === "visible", dateSteady: date.getBoundingClientRect().top === window.__tvDateTop };
    });
    assert.deepEqual(idle, { hidden: true, pointerBlocked: true, tabindex: -1, clockVisible: true, dateVisible: true, dateSteady: true });
    assert.equal(await evaluate(() => { data.queue[1].queueNo = "A-005"; render(); return document.querySelector("[data-exit-tv]").classList.contains("is-idle-hidden") && document.querySelector('[data-tv-kind="waiting"]').textContent.includes("A-005") && !document.querySelector('.tv-serving-list'); }), true, "Queue refresh updates waiting without revealing X or a serving panel");
    win.webContents.sendInputEvent({ type: "mouseMove", x: 90, y: 120 }); await wait(100);
    assert.equal(await evaluate(() => getComputedStyle(document.querySelector("[data-exit-tv]")).visibility), "visible", "Native mouse movement reveals X");
    await wait(3450);
    assert.equal(await evaluate(() => getComputedStyle(document.querySelector("[data-exit-tv]")).visibility), "hidden", "X hides again after mouse inactivity");
    await key("Return"); await key("Return");
    assert.equal(await evaluate(() => state.screen === "app" && !state.tvDisplayOpen && !document.querySelector(".tv-display") && !document.querySelector("#desktopPinLockRoot") && !app.inert && desktopIdleGuard.active && desktopIdleGuard.lastActivity === window.__tvEntryActivity && document.activeElement === document.querySelector("[data-tv-display]")), true,
      "Native keyboard short exit returns directly without PIN and preserves the original deadline");
    await evaluate(() => { document.querySelector("[data-tv-display]").click(); tvExitVisibleUntil = Date.now() - 1; syncTvExitControls(); });
    assert.equal(await evaluate(() => {
      window.__tvTimeShift += AlphaDesktopPinLock.IDLE_MS * 3;
      window.dispatchEvent(new Event("focus")); document.dispatchEvent(new Event("visibilitychange"));
      startDesktopIdleTimer(); startDesktopIdleTimer({ verified: true });
      document.querySelector(".tv-display").dispatchEvent(new MouseEvent("click", { bubbles: true, cancelable: true }));
      return state.screen === "app" && state.tvDisplayOpen && !desktopIdleGuard.active && !document.querySelector("#desktopPinLockRoot") && !storedValue(DESKTOP_ACTIVITY_KEY_BASE + ":" + state.firebase.uid);
    }), true, "Long inactivity, resume and timer restarts keep TV visible without leaving an unlocked reload timestamp");
    await key("Return");
    assert.equal(await evaluate(() => !!document.querySelector(".tv-display") && document.activeElement === document.querySelector("[data-exit-tv]") && getComputedStyle(document.querySelector("[data-exit-tv]")).visibility === "visible"), true, "First native Enter reveals and focuses X, not an accidental exit");
    await key("Return");
    assert.deepEqual(await evaluate(() => ({ open: state.tvDisplayOpen, overlay: !!document.querySelector(".tv-display"), locked: state.screen === "pin-lock", pinFocused: document.activeElement.id === "staffLoginPin", workspaceHidden: app.inert && getComputedStyle(app).display === "none" })),
      { open: false, overlay: false, locked: true, pinFocused: true, workspaceHidden: true }, "Second deliberate Enter exits directly to PIN with workspace hidden");
    assert.equal(await evaluate(() => document.querySelector(".pin-idle-note").textContent), "Locked after 10 minutes of inactivity.", "Expired TV exit accurately explains why PIN is required");
    await evaluate(() => window.__tvUnlock("000000"));
    assert.equal(await evaluate(() => state.screen === "pin-lock" && !!document.querySelector("#otpError").textContent && app.inert), true, "Wrong PIN cannot expose the workspace");
    await evaluate(async () => { window.__tvPinNetworkFailure = true; await window.__tvUnlock(); window.__tvPinNetworkFailure = false; });
    assert.equal(await evaluate(() => state.screen === "pin-lock" && document.querySelector("#otpError").textContent.includes("Network") && app.inert), true, "Offline PIN verification cannot expose workspace");
    await evaluate(() => window.__tvUnlock());
    assert.equal(await evaluate(() => state.screen === "app" && !state.tvDisplayOpen && !document.querySelector(".tv-display") && !app.inert && desktopIdleGuard.active && state.page === "queue" && document.activeElement === document.querySelector("[data-tv-display]")), true, "Verified PIN returns to queue launcher and restores normal inactivity locking");
    await evaluate(() => document.querySelector("[data-tv-display]").click()); await key("Tab");
    assert.equal(await evaluate(() => document.activeElement === document.querySelector("[data-exit-tv]")), true, "Tab focuses only the TV exit");
    await key("Escape");
    assert.equal(await evaluate(() => state.tvDisplayOpen && !!document.querySelector(".tv-display")), true, "Escape preserves the existing no-accidental-exit behavior");
    for (const theme of ["light", "dark"]) {
      await win.webContents.executeJavaScript("state.theme=" + JSON.stringify(theme) + "; document.documentElement.dataset.theme=state.theme; showTvDisplay(); document.documentElement.dataset.theme=state.theme;");
      await wait(120);
      const size = await evaluate(() => { const rect = document.querySelector("[data-exit-tv]").getBoundingClientRect(); return { width: rect.width, height: rect.height, withinViewport: rect.left >= 0 && rect.right <= innerWidth }; });
      assert.deepEqual(size, { width: 38, height: 38, withinViewport: true });
      fs.writeFileSync(path.join(output, "tv-x-visible-" + theme + ".png"), (await win.webContents.capturePage()).toPNG());
      await evaluate(() => { tvExitVisibleUntil = Date.now() - 1; syncTvExitControls(); });
      await wait(350); // Let the X-to-logo crossfade finish.
      assert.equal(await evaluate(() => getComputedStyle(document.querySelector("[data-exit-tv]")).visibility), "hidden");
      assert.deepEqual(await evaluate(() => {
        syncLogoImages();
        const logo = document.querySelector(".tv-idle-logo"), style = getComputedStyle(logo), rect = logo.getBoundingClientRect();
        const canvas = document.createElement("canvas"); canvas.width = logo.naturalWidth; canvas.height = logo.naturalHeight;
        const ctx = canvas.getContext("2d"); ctx.drawImage(logo, 0, 0);
        return { opacity: style.opacity, transparent: style.backgroundColor === "rgba(0, 0, 0, 0)", loaded: logo.complete && logo.naturalWidth > 0,
          circularIcon: logo.getAttribute("src") === "./assets/alphastarlogo.png" && logo.naturalWidth === 200 && logo.naturalHeight === 200 && rect.width === 56 && rect.height === 56,
          transparentPixels: ctx.getImageData(0, 0, 1, 1).data[3] === 0, originalColors: style.filter === "none",
          fades: style.transitionDuration.includes("0.28s"), fits: rect.left >= 0 && rect.right <= innerWidth, decorative: logo.getAttribute("aria-hidden") === "true" };
      }), { opacity: "0.8", transparent: true, loaded: true, circularIcon: true, transparentPixels: true, originalColors: true, fades: true, fits: true, decorative: true }, "Idle exit uses the circular Alphastar icon, genuine transparency and original colors even after logo refresh");
      fs.writeFileSync(path.join(output, "tv-x-hidden-" + theme + ".png"), (await win.webContents.capturePage()).toPNG());
    }
    win.webContents.sendInputEvent({ type: "mouseMove", x: 150, y: 140 }); await wait(60);
    const point = await evaluate(() => { const rect = document.querySelector("[data-exit-tv]").getBoundingClientRect(); return { x: Math.round(rect.left + rect.width / 2), y: Math.round(rect.top + rect.height / 2) }; });
    win.webContents.sendInputEvent({ type: "mouseDown", ...point, button: "left", clickCount: 1 });
    win.webContents.sendInputEvent({ type: "mouseUp", ...point, button: "left", clickCount: 1 }); await wait(80);
    assert.equal(await evaluate(() => !state.tvDisplayOpen && !document.querySelector(".tv-display") && tvExitHideTimer === null && state.screen === "app" && !app.inert && desktopIdleGuard.active && !document.querySelector("#desktopPinLockRoot")), true, "Native X click before expiry returns without PIN");
    await evaluate(() => {
      document.querySelector("[data-tv-display]").click(); window.__tvTimeShift += AlphaDesktopPinLock.IDLE_MS;
      window.dispatchEvent(new Event("focus")); document.dispatchEvent(new Event("visibilitychange"));
      tvExitVisibleUntil = Date.now() - 1; syncTvExitControls();
    });
    assert.equal(await evaluate(() => state.screen === "app" && !!document.querySelector(".tv-display") && !app.inert && !desktopIdleGuard.active), true, "Exact idle deadline does not lock the TV");
    // Public pointer movement and pointerdown only reveal X; they cannot reset
    // the expired staff deadline before its native click reaches the handler.
    win.webContents.sendInputEvent({ type: "mouseMove", x: 150, y: 140 }); await wait(60);
    win.webContents.sendInputEvent({ type: "mouseDown", ...point, button: "left", clickCount: 1 });
    win.webContents.sendInputEvent({ type: "mouseUp", ...point, button: "left", clickCount: 1 }); await wait(80);
    assert.equal(await evaluate(() => !state.tvDisplayOpen && !document.querySelector(".tv-display") && tvExitHideTimer === null && state.screen === "pin-lock" && app.inert && !desktopIdleGuard.active), true, "Native X click after expiry requires PIN without revealing the workspace");
    await new Promise(resolve => { win.webContents.once("paint", resolve); win.webContents.invalidate(); });
    fs.writeFileSync(path.join(output, "tv-exit-pin-lock.png"), (await win.webContents.capturePage(undefined, { stayHidden: true })).toPNG());
    await evaluate(async () => {
      await window.__tvUnlock(); showTvDisplay(); saveLocalData(); persistViewState(); persistFirebaseSession(state.firebase); persistAppSession("staff");
      if (storedValue(DESKTOP_ACTIVITY_KEY_BASE + ":" + state.firebase.uid)) throw Error("TV must not save an unlocked activity timestamp");
    });
    await win.webContents.reload(); await wait(250);
    assert.equal(await evaluate(() => state.screen === "pin-lock" && !state.tvDisplayOpen && !app.querySelector(".app-shell") && app.inert && !!document.querySelector("#desktopPinLockRoot")), true, "F5 in TV mode cannot bypass verification or render the workspace first");
    await evaluate(() => { resetDesktopPinLock(); state.firebase = null; stopRealtimeSync(); clearTimeout(formDraftSaveTimer); resetTvExitControls(); });
    safeWrite(1, "PASS: Short native keyboard/X exits return without PIN; 30-minute TV idle/resume stays visible, expired exits require PIN before exposing the workspace. Public input cannot reset expiry; wrong/offline PIN stays locked, verified PIN restores normal idle locking, F5 requires PIN. X auto-hide, clock/date, queue refresh and light/dark layout preserved. No live network or records.\nQA output: " + output + "\n");
  } finally { if (!win.isDestroyed()) win.destroy(); }
}).then(() => app.quit()).catch(error => { safeWrite(2, String(error.stack || error) + "\n"); app.exit(1); });
