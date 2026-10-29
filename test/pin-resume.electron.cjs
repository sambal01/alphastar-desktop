// Real renderer/sign-in handlers, synthetic identity, isolated storage and blocked network.
const { app, BrowserWindow } = require("electron");
const assert = require("node:assert/strict"), path = require("node:path");
app.disableHardwareAcceleration();
app.whenReady().then(async () => {
  const win = new BrowserWindow({ show: false, width: 1024, height: 900,
    webPreferences: { sandbox: true, contextIsolation: true, nodeIntegration: false,
      backgroundThrottling: false, offscreen: true, partition: "pin-resume-ui-test-" + process.pid } });
  win.webContents.session.webRequest.onBeforeRequest((details, callback) => callback({ cancel: !/^(file|data):/.test(details.url) }));
  const evaluate = (fn, argument) => win.webContents.executeJavaScript("(" + fn.toString() + ")(" + JSON.stringify(argument) + ")");
  const reload = () => new Promise(resolve => { win.webContents.once("did-finish-load", resolve); win.webContents.reload(); });
  try {
    await win.loadFile(path.join(__dirname, "../src/index.html"));
    // Interrupt the actual password sign-in after profile validation, before PIN status returns.
    await evaluate(async () => {
      const check = (condition, message) => { if (!condition) throw new Error(message); };
      check(state.screen === "login", "Clean isolated session starts at password sign-in");
      document.querySelector("#introSplash")?.remove();
      AlphaFirebase.configured = () => true;
      AlphaFirebase.friendlyError = cause => cause.message || String(cause);
      AlphaFirebase.signIn = async () => ({ uid: "resume-synthetic-staff", email: "staff@example.invalid",
        idToken: "synthetic-id-token", refreshToken: "synthetic-refresh-token", expiresIn: 3600 });
      AlphaFirebase.getUserProfile = async () => ({ role: "staff", status: "active", name: "Synthetic Staff", email: "staff@example.invalid" });
      AlphaFirebase.startStaffTwoFactor = () => new Promise(() => {});
      state.loginMode = "staff"; render();
      document.querySelector("#loginEmail").value = "staff@example.invalid";
      document.querySelector("#loginPassword").value = "NotARealPassword!89";
      document.querySelector("#rememberLogin").checked = false;
      document.querySelector("#loginForm").requestSubmit();
      for (let index = 0; index < 100 && !sessionStorage.getItem(FIREBASE_SESSION_KEY); index++) await new Promise(resolve => setTimeout(resolve, 20));
      check(JSON.parse(sessionStorage.getItem(FIREBASE_SESSION_KEY))?.uid === "resume-synthetic-staff", "Validated password sign-in has an in-window account session");
      check(!localStorage.getItem(FIREBASE_SESSION_KEY) && !storedValue(APP_SESSION_KEY), "Remember Me remains off and no workspace session is granted before PIN");
      check(!JSON.stringify({ local: { ...localStorage }, session: { ...sessionStorage } }).includes("NotARealPassword!89"), "Entered password is never stored");
      return true;
    });
    await reload();
    await evaluate(async () => {
      const check = (condition, message) => { if (!condition) throw new Error(message); };
      check(state.screen === "otp" && document.querySelector("#staffLoginPin"), "F5 during pending PIN lookup resumes PIN, not password sign-in");
      check(!app.querySelector(".app-shell") && !document.querySelector("#loginForm"), "Pending recovery never exposes the clinical workspace or password form");
      AlphaFirebase.startStaffTwoFactor = async () => ({ configured: true });
      await sendCurrentOtpEmail();
      check(state.pinConfigured === true, "Resolved PIN status is known");
      check(document.querySelector("#pinTitle").textContent === "Login to Alphastar", "Known account uses the six-digit login PIN design");
    });
    await reload();
    await evaluate(async () => {
      const check = (condition, message) => { if (!condition) throw new Error(message); };
      const pause = () => new Promise(resolve => setTimeout(resolve, 50));
      check(state.screen === "otp" && state.firebase.email === "staff@example.invalid" && state.pinConfigured === true, "F5 keeps the configured account on Login to Alphastar");
      check(!JSON.stringify({ ...localStorage }).includes("synthetic-refresh-token"), "Unchecked Remember Me does not create a persistent plaintext refresh token");
      check(document.querySelector("#staffLoginPin").value === "" && document.querySelector("#pinCount").textContent === "0 of 6 digits entered", "Reload starts with an empty masked PIN entry");
      check(document.querySelectorAll(".pin-slot").length === 6 && document.querySelectorAll(".pin-slot.filled").length === 0 && document.querySelector(".pin-slot.current")?.dataset.pinSlot === "0", "F5 restores six empty PIN boxes with the first ready for typing");
      check(!app.querySelector(".app-shell") && !document.querySelector("#loginForm"), "Resumed account remains locked before clinical rendering");
      AlphaFirebase.friendlyError = cause => cause.message || String(cause);
      const type = pin => { const input = document.querySelector("#staffLoginPin"); input.value = pin; input.dispatchEvent(new Event("input", { bubbles: true })); };
      let verifyCalls = 0, refreshCalls = 0;
      AlphaFirebase.verifyStaffTwoFactor = async () => { verifyCalls++; return { deviceId: "synthetic-device", sessionId: "synthetic-session" }; };
      AlphaFirebase.refreshSession = async () => { refreshCalls++; throw new Error("Network unavailable. Please try again."); };
      persistFirebaseSession({ ...state.firebase, expiresAt: Date.now() - 1000 });
      type("012346"); await pause();
      check(state.screen === "otp" && verifyCalls === 0 && refreshCalls === 1, "Expired offline credentials cannot verify PIN or enter the workspace");
      check(document.querySelector("#otpError").textContent.includes("Network"), "Offline expiry shows a recoverable error without forgetting the account");
      check(document.querySelector("#staffLoginPin").value === "" && document.activeElement.id === "staffLoginPin", "Failed renewal clears/refocuses PIN entry");
      check(document.querySelectorAll(".pin-slot.filled").length === 0 && document.querySelector(".pin-slot.current")?.dataset.pinSlot === "0", "Offline failure resets visual boxes without forgetting the account");
      check(sessionStorage.getItem(FIREBASE_SESSION_KEY), "Offline error does not log out the in-window account");
      AlphaFirebase.refreshSession = async () => { refreshCalls++; return { uid: "resume-synthetic-staff", idToken: "renewed-synthetic-token", refreshToken: "renewed-synthetic-refresh", expiresIn: 3600 }; };
      AlphaFirebase.verifyStaffTwoFactor = async (token, _, pin) => {
        verifyCalls++; check(token === "renewed-synthetic-token", "PIN verification uses the renewed token");
        if (pin !== "012346") throw new Error("Incorrect PIN. Please try again.");
        return { deviceId: "synthetic-device", sessionId: "synthetic-session" };
      };
      refreshCanonicalOwnProfile = async () => {}; loadFirebaseData = async () => true;
      let unlocked = 0; startSession = () => { unlocked++; state.screen = "app"; };
      type("012345"); await pause();
      check(state.screen === "otp" && unlocked === 0 && verifyCalls === 1 && refreshCalls === 2, "Token renewal alone cannot unlock; wrong PIN remains locked");
      type("012346"); await pause();
      check(unlocked === 1 && state.screen === "app" && state.firebase.desktopTwoFactor === true, "Correct PIN after renewal unlocks");
      const stored = JSON.stringify({ local: { ...localStorage }, session: { ...sessionStorage } });
      check(!stored.includes("012345") && !stored.includes("012346") && !stored.includes("NotARealPassword!89"), "PIN attempts/password are never persisted");
      state.screen = "otp"; state.pinConfigured = true; renderOtp();
      document.querySelector("[data-pin-logout]").click();
      check(document.querySelector("dialog[open]"), "Log out asks for confirmation");
      document.querySelector("[data-pin-logout-cancel]").click();
      check(state.screen === "otp" && sessionStorage.getItem(FIREBASE_SESSION_KEY), "No retains the PIN account");
      document.querySelector("[data-pin-logout]").click();
      document.querySelector("dialog[open]").dispatchEvent(new Event("cancel", { cancelable: true }));
      check(state.screen === "otp" && sessionStorage.getItem(FIREBASE_SESSION_KEY), "Escape also retains the PIN account");
      let release; AlphaFirebase.verifyStaffTwoFactor = () => new Promise(resolve => { release = resolve; });
      type("012346"); await pause();
      check(typeof release === "function", "A synthetic PIN check is in flight");
      AlphaFirebase.logoutStaffSession = async () => {};
      document.querySelector("[data-pin-logout]").click();
      document.querySelector("[data-pin-logout-confirm]").click();
      release({ deviceId: "synthetic-device", sessionId: "synthetic-session" }); await pause();
      check(state.screen === "login" && !state.firebase && !storedValue(FIREBASE_SESSION_KEY), "Yes forgets the account; late PIN reply cannot recreate it");
      check(!storedValue(APP_SESSION_KEY), "Logout removes the workspace-session marker");
      return true;
    });
    await reload();
    assert.equal(await evaluate(() => state.screen), "login", "Confirmed logout stays signed out after F5");
    // PIN creation must also survive a refresh without being mistaken for an existing PIN.
    await evaluate(async () => {
      AlphaFirebase.configured = () => true;
      AlphaFirebase.signIn = async () => ({ uid: "setup-synthetic-staff", email: "setup@example.invalid", idToken: "setup-token", refreshToken: "setup-refresh", expiresIn: 3600 });
      AlphaFirebase.getUserProfile = async () => ({ role: "staff", status: "active", name: "Synthetic Setup", email: "setup@example.invalid" });
      AlphaFirebase.startStaffTwoFactor = async () => ({ configured: false });
      state.loginMode = "staff"; render();
      document.querySelector("#loginEmail").value = "setup@example.invalid";
      document.querySelector("#loginPassword").value = "AnotherFakePassword!89";
      document.querySelector("#rememberLogin").checked = false;
      document.querySelector("#loginForm").requestSubmit();
      for (let index = 0; index < 100 && state.screen !== "otp"; index++) await new Promise(resolve => setTimeout(resolve, 20));
      if (state.pinConfigured !== false || !document.querySelector("#staffLoginConfirmPin")) throw new Error("Account without PIN starts at Create your PIN");
    });
    await reload();
    await evaluate(() => {
      if (state.screen !== "otp" || state.pinConfigured !== false || !document.querySelector("#staffLoginConfirmPin")) throw new Error("F5 preserves Create your PIN, rather than assuming an existing PIN");
      if (document.querySelector("#staffLoginPin").value || document.querySelector("#staffLoginConfirmPin").value) throw new Error("Creation/confirmation PIN values are not retained");
    });
    await evaluate(async () => {
      state.pinConfigured = true;
      persistFirebaseSession({ ...state.firebase, desktopPinConfigured: true, expiresAt: Date.now() - 1000 }); renderOtp();
      AlphaFirebase.refreshSession = async () => { const error = new Error("INVALID_REFRESH_TOKEN"); error.code = "INVALID_REFRESH_TOKEN"; throw error; };
      let verifications = 0; AlphaFirebase.verifyStaffTwoFactor = async () => { verifications++; return {}; };
      const input = document.querySelector("#staffLoginPin"); input.value = "012346"; input.dispatchEvent(new Event("input", { bubbles: true }));
      await new Promise(resolve => setTimeout(resolve, 50));
      if (state.screen !== "login" || state.firebase || storedValue(FIREBASE_SESSION_KEY) || verifications) throw new Error("Actually revoked authentication fails closed and clears the account, unlike temporary offline errors");
    });
    await reload();
    assert.equal(await evaluate(() => state.screen), "login", "Revoked account cannot return on F5");
    const base = { uid: "invalid-synthetic", email: "invalid@example.invalid", role: "staff", refreshToken: "synthetic-refresh", idToken: "synthetic-token", expiresAt: Date.now() + 3600000, desktopPinConfigured: true };
    for (const invalid of [{ ...base, uid: "" }, { ...base, email: "" }, { ...base, role: "patient" }, { ...base, refreshToken: "" }]) {
      await evaluate(value => { desktopIdleGuard.stop(); sessionStorage.clear(); localStorage.clear(); sessionStorage.setItem(FIREBASE_SESSION_KEY, JSON.stringify(value)); }, invalid);
      await reload();
      assert.equal(await evaluate(() => state.screen), "login", "Incomplete/unauthorized saved account must fail closed");
    }
    console.log("PASS: Actual password sign-in interruption, F5 without Remember Me, empty masked PIN, setup state, offline expiry, renewed-token verification, correct-PIN-only unlock, logout No/Escape/Yes, late reply, revoked session and malformed-account guards. No live network/accounts.");
  } finally { if (!win.isDestroyed()) win.destroy(); }
}).then(() => app.quit()).catch(error => { console.error(error); app.exit(1); });
