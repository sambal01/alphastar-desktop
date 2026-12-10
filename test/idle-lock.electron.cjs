// Full renderer/handlers with a fake wall clock, synthetic identity and no network.
const { app, BrowserWindow } = require("electron");
const assert = require("node:assert/strict"), fs = require("node:fs"), path = require("node:path");
app.disableHardwareAcceleration();
app.whenReady().then(async () => {
  const win = new BrowserWindow({ show: false, width: 1024, height: 900,
    webPreferences: { sandbox: true, contextIsolation: true, nodeIntegration: false, backgroundThrottling: false, offscreen: true, partition: "idle-lock-ui-test" } });
  win.webContents.session.webRequest.onBeforeRequest((details, cb) => cb({ cancel: !/^(file|data):/.test(details.url) }));
  try {
    await win.loadFile(path.join(__dirname, "../src/index.html"));
    const result = await win.webContents.executeJavaScript("(" + (async function () {
      const check = (value, message) => { if (!value) throw new Error(message); };
      const pause = () => new Promise(resolve => setTimeout(resolve, 40));
      document.querySelector("#introSplash")?.remove();
      const errors = []; window.addEventListener("error", event => errors.push(event.message));
      let now = Date.now(), calls = 0, liveStarts = 0, networkFailure = false;
      Date.now = () => now;
      state.rememberMe = true;
      persistFirebaseSession({ uid: "idle-synthetic-admin", email: "admin@example.invalid", name: "Synthetic Admin", role: "admin",
        idToken: "synthetic-token", refreshToken: "synthetic-refresh", expiresAt: now + 3600000,
        desktopTwoFactor: true, desktopDeviceId: "synthetic-device", desktopSessionId: "synthetic-session" });
      Object.assign(state, { screen: "app", page: "inventory", role: "admin", subview: "form", selectedId: null, filter: "all", formDirty: false });
      Object.assign(data.adminProfile, { name: "Synthetic Admin", email: "admin@example.invalid" });
      ensureFirebaseSession = async () => true;
      startRealtimeSync = () => { liveStarts++; };
      AlphaFirebase.verifyStaffTwoFactor = async (_, __, pin) => {
        calls++;
        if (networkFailure) throw new Error("Network unavailable. Please try again.");
        if (pin !== "012346") throw new Error("Incorrect PIN. Please try again.");
        return { deviceId: "synthetic-device", sessionId: "synthetic-session" };
      };
      render(); await pause(); persistAppSession("admin"); startDesktopIdleTimer({ verified: true });
      const medicine = document.querySelector("#medicineName");
      medicine.value = "Unfinished synthetic medicine"; state.formDirty = true;
      showModal({ title: "Synthetic draft", body: '<form id="patientForm"><textarea name="notes" id="draftNote">Keep this draft</textarea><input name="currentPassword" type="password" value="not-a-real-secret"></form>' });
      await pause();
      const note = document.querySelector("#draftNote"); note.focus();
      now += 10000; window.dispatchEvent(new Event("focus")); document.dispatchEvent(new Event("visibilitychange"));
      check(state.screen === "app" && document.querySelector("#medicineName") === medicine, "Ten-second minimize/resume retains current page");
      now += AlphaDesktopPinLock.IDLE_MS - 10000;
      // No timer is allowed to reset activity before the expired click is checked.
      const blockedClick = new MouseEvent("click", { bubbles: true, cancelable: true });
      medicine.dispatchEvent(blockedClick);
      check(blockedClick.defaultPrevented && state.screen === "pin-lock", "An expired click locks before acting");
      check(getComputedStyle(app).display === "none" && app.inert && modalRoot.inert, "Workspace and modal are hidden/inert");
      check(document.activeElement.id === "staffLoginPin", "PIN is immediately ready to type");
      check(document.querySelector("#desktopPinLockRoot .auth-card.pin-card .pin-footer"), "Idle lock uses the same compact login card");
      check(medicine.isConnected && note.isConnected && note.value === "Keep this draft", "Original unfinished DOM is retained");
      check(document.querySelector('[name="currentPassword"]').value === "", "Secret fields are cleared");
      const originalModal = modalRoot.innerHTML;
      render(); closeModal(); showModal({ title: "Background response", body: "Not exposed" });
      check(document.querySelector("#medicineName") === medicine && modalRoot.innerHTML === originalModal, "Background render/modal calls cannot replace the retained form");
      const blockedSubmit = new Event("submit", { bubbles: true, cancelable: true });
      document.querySelector("#inventoryForm").dispatchEvent(blockedSubmit);
      check(blockedSubmit.defaultPrevented && data.inventory.length === 0, "Locked workspace cannot submit");
      const type = value => { const input = document.querySelector("#staffLoginPin"); input.value = value; input.dispatchEvent(new Event("input", { bubbles: true })); };
      type("012"); check(document.querySelectorAll(".pin-slot.filled").length === 3 && document.querySelector(".pin-slot.current")?.dataset.pinSlot === "3" && document.querySelector("#pinCount").textContent === "3 of 6 digits entered", "Masked boxes/counter follow typed digits");
      type("012345"); document.querySelector("#otpForm").requestSubmit(); await pause();
      check(calls === 1 && state.screen === "pin-lock", "Six digits auto-submit once; wrong PIN remains locked");
      check(document.activeElement.id === "staffLoginPin" && document.activeElement.value === "" && document.querySelectorAll(".pin-slot.filled").length === 0 && document.querySelector(".pin-slot.current")?.dataset.pinSlot === "0", "Wrong PIN clears/refocuses the first empty box without a click");
      networkFailure = true; type("012346"); await pause();
      check(state.screen === "pin-lock" && document.querySelector("#otpError").textContent.includes("Network"), "A network failure cannot unlock");
      networkFailure = false; type("012346"); await pause();
      check(state.screen === "app" && state.page === "dashboard" && state.subview === "list" && liveStarts === 1, "Verified inactivity unlock opens Dashboard and resumes live sync");
      check(!document.querySelector("#medicineName") && !document.querySelector("#draftNote") && !modalRoot.innerHTML && !app.inert && !modalRoot.inert, "Old forms and modals are not reopened over Dashboard");
      const welcome = [...toastRegion.querySelectorAll('.toast')].filter(node => node.textContent.includes('Welcome to Alpha Star Clinic, Synthetic!'));
      check(welcome.length === 1 && welcome[0].querySelector('strong').textContent === 'Success' && welcome[0].querySelector('.fa-circle-check'), "Unlock shows one matching Success welcome notification");
      check(Object.values(readFormDraftStore()).some(draft => draft.values.name === 'Unfinished synthetic medicine') && Object.values(readFormDraftStore()).some(draft => draft.values.notes === 'Keep this draft'), "Returning to Dashboard retains ordinary form drafts without saving patient or inventory records");
      state.page = 'inventory'; state.subview = 'form'; state.selectedId = null; render(); await pause();
      check(document.querySelector('#medicineName').value === 'Unfinished synthetic medicine', "The unfinished medicine is restored when its Add form is reopened");
      const stored = JSON.stringify({ local: { ...localStorage }, session: { ...sessionStorage } });
      check(!stored.includes("012345") && !stored.includes("012346") && !stored.includes("not-a-real-secret"), "Credentials never enter activity/draft storage");
      closeModal(); state.formDirty = false; state.page = "records"; state.subview = "list"; state.medicalRecordsView = "history"; render();
      // Expired saved session: F5 must show only the PIN surface before any data.
      persistViewState(); saveLocalData(); persistFirebaseSession(state.firebase); persistAppSession("admin");
      setAuthenticationValue(DESKTOP_ACTIVITY_KEY_BASE + ":" + state.firebase.uid, String(new Date().getTime() - AlphaDesktopPinLock.IDLE_MS), true);
      desktopIdleGuard.stop();
      check(errors.length === 0, errors.join("; "));
      return { calls, errors: errors.length };
    }).toString() + ")()");
    assert.equal(result.calls, 3); assert.equal(result.errors, 0);
    await new Promise(resolve => { win.webContents.once("did-finish-load", resolve); win.webContents.reload(); });
    const reloaded = await win.webContents.executeJavaScript("(" + (async function () {
      const check = (value, message) => { if (!value) throw new Error(message); };
      check(state.screen === "pin-lock" && state.page === "records", "Expired F5 keeps the destination and requires PIN");
      check(!app.querySelector(".app-shell") && app.inert && document.querySelector("#desktopPinLockRoot"), "No clinical workspace renders before PIN on expired F5");
      ensureFirebaseSession = async () => true; startRealtimeSync = () => {};
      AlphaFirebase.verifyStaffTwoFactor = async () => ({ deviceId: "synthetic-device", sessionId: "synthetic-session" });
      const input = document.querySelector("#staffLoginPin"); input.value = "012346";
      input.dispatchEvent(new Event("input", { bubbles: true }));
      await new Promise(resolve => setTimeout(resolve, 40));
      check(state.screen === "app" && state.page === "dashboard" && state.subview === "list", "Expired F5 unlock also returns to Dashboard");
      check([...toastRegion.querySelectorAll('.toast')].some(node => node.textContent.includes('Welcome to Alpha Star Clinic, Synthetic!')), "Expired F5 unlock shows the welcome notification");
      lockDesktopWorkspace();
      let finishWhileDialogOpen;
      AlphaFirebase.verifyStaffTwoFactor = () => new Promise(resolve => { finishWhileDialogOpen = resolve; });
      document.querySelector("#staffLoginPin").value = "012346";
      document.querySelector("#staffLoginPin").dispatchEvent(new Event("input", { bubbles: true }));
      await new Promise(resolve => setTimeout(resolve, 20));
      document.querySelector("[data-pin-logout]").click();
      finishWhileDialogOpen({ deviceId: "synthetic-device", sessionId: "synthetic-session" });
      await new Promise(resolve => setTimeout(resolve, 20));
      check(state.screen === "pin-lock" && document.querySelector("[data-pin-logout-confirm]"), "PIN reply cannot dismiss a pending logout choice");
      document.querySelector("[data-pin-logout-cancel]").click();
      check(document.querySelector("#staffLoginPin").value === "", "Cancel resets a completed interrupted PIN check for fresh typing");
      check(!document.querySelector("dialog[open]") && document.activeElement.id === "staffLoginPin", "No dismisses the popup and restores PIN focus");
      // A canceled old request must not unlock or re-enable a new PIN attempt.
      let finishOld, rejectNew;
      AlphaFirebase.verifyStaffTwoFactor = () => new Promise(resolve => { finishOld = resolve; });
      document.querySelector("#staffLoginPin").value = "012346";
      document.querySelector("#staffLoginPin").dispatchEvent(new Event("input", { bubbles: true }));
      await new Promise(resolve => setTimeout(resolve, 20));
      document.querySelector("[data-pin-logout]").click();
      const escapedDialog = document.querySelector("dialog[open]");
      escapedDialog.dispatchEvent(new Event("cancel", { cancelable: true }));
      check(!document.querySelector("dialog[open]") && document.activeElement.id === "staffLoginPin", "Escape follows the No path");
      AlphaFirebase.verifyStaffTwoFactor = () => new Promise((_, reject) => { rejectNew = reject; });
      document.querySelector("#staffLoginPin").value = "012345";
      document.querySelector("#staffLoginPin").dispatchEvent(new Event("input", { bubbles: true }));
      await new Promise(resolve => setTimeout(resolve, 20));
      finishOld({ deviceId: "synthetic-device", sessionId: "synthetic-session" });
      await new Promise(resolve => setTimeout(resolve, 20));
      check(state.screen === "pin-lock" && state.pinVerifying && document.querySelector("#staffLoginPin").disabled, "Old reply cannot unlock or disturb the new attempt");
      rejectNew(new Error("Incorrect PIN. Please try again."));
      await new Promise(resolve => setTimeout(resolve, 20));
      check(!state.pinVerifying && document.activeElement.id === "staffLoginPin", "New attempt still handles its own response");
      // Logout during an in-flight PIN verification cannot be undone by its late reply.
      lockDesktopWorkspace();
      let release; AlphaFirebase.verifyStaffTwoFactor = () => new Promise(resolve => { release = resolve; });
      const pending = document.querySelector("#staffLoginPin"); pending.value = "012346";
      pending.dispatchEvent(new Event("input", { bubbles: true }));
      await new Promise(resolve => setTimeout(resolve, 20));
      document.querySelector("[data-pin-logout]").click(); document.querySelector("[data-pin-logout-cancel]").click();
      check(state.screen === "pin-lock" && document.querySelector("#otpForm").inert === false, "Logout cancel retains the lock surface");
      document.querySelector("[data-pin-logout]").click();
      AlphaFirebase.logoutStaffSession = async () => {};
      document.querySelector("[data-pin-logout-confirm]").click();
      release({ deviceId: "synthetic-device", sessionId: "synthetic-session" });
      await new Promise(resolve => setTimeout(resolve, 30));
      check(state.screen === "login" && !state.firebase && !document.querySelector("#desktopPinLockRoot") && !app.inert, "Late PIN response cannot restore a logged-out account");
      // Final image uses a synthetic PIN-only account, never real patient data.
      state.screen = "otp"; state.pinConfigured = true; state.firebase = { email: "admin@example.invalid" }; renderOtp();
      await document.querySelector(".pin-logo").decode();
      return true;
    }).toString() + ")()");
    assert.equal(reloaded, true);
    const output = path.join(__dirname, "../out/idle-lock-qa"); fs.mkdirSync(output, { recursive: true });
    for (const size of [[1024, 900], [860, 620], [390, 844], [320, 640]]) {
      win.setContentSize(...size);
      await win.webContents.executeJavaScript("new Promise(resolve=>setTimeout(resolve,80))");
      const layout = await win.webContents.executeJavaScript("({fits:document.documentElement.scrollWidth<=innerWidth,footer:document.querySelector('.pin-footer').getBoundingClientRect().bottom<=innerHeight+1,slots:document.querySelectorAll('.pin-slot').length,square:[...document.querySelectorAll('.pin-slot')].every(slot=>Math.abs(slot.getBoundingClientRect().width-slot.getBoundingClientRect().height)<1),compact:document.querySelector('.pin-card').getBoundingClientRect().width<=438,inCard:Boolean(document.querySelector('.pin-card .pin-footer'))})");
      assert.deepEqual(layout, { fits: true, footer: true, slots: 6, square: true, compact: true, inCard: true });
      fs.writeFileSync(path.join(output, "pin-" + size[0] + ".png"), (await win.webContents.capturePage()).toPNG());
      await win.webContents.executeJavaScript("document.querySelector('[data-pin-logout]').click(); new Promise(resolve=>setTimeout(resolve,220))");
      const popup = await win.webContents.executeJavaScript("(() => { const dialog=document.querySelector('dialog.pin-logout-dialog'), rect=dialog.getBoundingClientRect(), buttons=[...dialog.querySelectorAll('button')].map(button=>button.getBoundingClientRect()); return {modal:dialog.matches(':modal'),centered:Math.abs(rect.left+rect.width/2-innerWidth/2)<2 && Math.abs(rect.top+rect.height/2-innerHeight/2)<2,fits:rect.left>=0&&rect.right<=innerWidth&&rect.top>=0&&rect.bottom<=innerHeight,equalButtons:Math.abs(buttons[0].width-buttons[1].width)<1,noFocused:document.activeElement.hasAttribute('data-pin-logout-cancel'),copy:dialog.querySelector('h2').textContent}; })()");
      assert.deepEqual(popup, { modal: true, centered: true, fits: true, equalButtons: true, noFocused: true, copy: "Confirm logout" });
      fs.writeFileSync(path.join(output, "logout-popup-" + size[0] + ".png"), (await win.webContents.capturePage()).toPNG());
      await win.webContents.executeJavaScript("document.querySelector('[data-pin-logout-cancel]').click();");
    }
    console.log("PASS: Exact ten-minute expiry, short resume, wrong-PIN/offline lock, Dashboard unlock with Success welcome, retained ordinary drafts, expired F5, logout races and responsive PIN UI. No live network/data.");
  } finally { if (!win.isDestroyed()) win.destroy(); }
}).then(() => app.quit()).catch(error => { console.error(error); app.exit(1); });
