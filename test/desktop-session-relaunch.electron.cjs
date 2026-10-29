// Each phase is a separate Electron process. Real Windows encryption, synthetic auth only.
const { app, BrowserWindow, ipcMain, safeStorage } = require("electron");
const assert = require("node:assert/strict"), fs = require("node:fs"), path = require("node:path");
const { FILE_NAME, registerAccountSession, createAccountSessionStore } = require("../desktop-account-session");
const profile = process.argv[2], phase = process.argv[3];
if (!path.isAbsolute(profile) || !["signin", "unlock", "logout", "after-logout", "revoked", "workspace-logout"].includes(phase)) throw new Error("Use the isolated test runner.");
app.setPath("userData", profile); app.disableHardwareAcceleration();
ipcMain.on("desktop:runtime-config", event => { event.returnValue = {}; });
const filePath = path.join(profile, FILE_NAME);
app.whenReady().then(async () => {
  assert.equal(safeStorage.isEncryptionAvailable(), true, "OS encryption must be available; no plaintext fallback permitted");
  const win = new BrowserWindow({ show: false, width: 1024, height: 900, webPreferences: {
    preload: path.join(__dirname, "../preload.js"), sandbox: true, contextIsolation: true, nodeIntegration: false,
    backgroundThrottling: false, partition: "persist:encrypted-relaunch-test",
  } });
  registerAccountSession({ app, ipcMain, safeStorage }, win);
  win.webContents.session.webRequest.onBeforeRequest((details, callback) => callback({ cancel: !/^(file|data):/.test(details.url) }));
  try {
    await win.loadFile(path.join(__dirname, "../src/index.html"));
    await win.webContents.executeJavaScript(`(${async function (phase) {
      const check = (condition, message) => { if (!condition) throw new Error(message); };
      const until = async predicate => { for (let count = 0; count < 100 && !predicate(); count++) await new Promise(resolve => setTimeout(resolve, 20)); check(predicate(), "Synthetic UI operation completed"); };
      document.querySelector("#introSplash")?.remove();
      startRealtimeSync = () => {}; scheduleRealtimePoll = () => {};
      AlphaFirebase.friendlyError = error => error.message || String(error);
      if (phase === "signin") {
        check(state.screen === "login", "A fresh profile starts at email/password sign-in");
        AlphaFirebase.configured = () => true;
        AlphaFirebase.signIn = async () => ({ uid: "relaunch-synthetic-staff", email: "staff@example.invalid", idToken: "synthetic-live-id-token", refreshToken: "synthetic-relaunch-refresh-secret", expiresIn: 3600 });
        AlphaFirebase.getUserProfile = async () => ({ role: "staff", status: "active", email: "staff@example.invalid", name: "Synthetic Staff" });
        AlphaFirebase.startStaffTwoFactor = async () => ({ configured: true });
        document.querySelector("#loginEmail").value = "staff@example.invalid";
        document.querySelector("#loginPassword").value = "SyntheticPasswordNeverSaved!123";
        document.querySelector("#rememberLogin").checked = false;
        document.querySelector("#loginForm").requestSubmit(); await until(() => state.screen === "otp");
        check(state.pinConfigured === true && !state.rememberMe && window.desktopBridge.readPinAccount().account.uid === state.firebase.uid, "Validated account is saved securely before PIN, independent of Remember me");
      } else if (phase === "after-logout") {
        check(state.screen === "login" && document.querySelector("#loginForm") && !state.firebase && !document.querySelector("#staffLoginPin"), "After Logout, reopening returns to email/password sign-in");
        check(window.desktopBridge.readPinAccount().account === null, "Logout removed the protected session");
      } else {
        check(state.screen === "otp" && state.firebase.uid === "relaunch-synthetic-staff" && state.firebase.desktopTwoFactor === false && !state.firebase.idToken, "Full close/reopen restores the account only as locked PIN login");
        check(document.querySelector("#pinTitle").textContent === "Login to Alphastar" && document.querySelector("#staffLoginPin").value === "" && !document.querySelector(".app-shell, #loginForm"), "Saved account opens the empty six-box PIN screen without a password form or workspace");
        if (["unlock", "workspace-logout"].includes(phase)) {
          const type = pin => { const input = document.querySelector("#staffLoginPin"); input.value = pin; input.dispatchEvent(new Event("input", { bubbles: true })); };
          AlphaFirebase.refreshSession = async () => { throw new Error("Synthetic offline error"); };
          type("012345"); await until(() => !state.pinVerifying);
          check(state.screen === "otp" && window.desktopBridge.readPinAccount().account && document.querySelector("#otpError").textContent.includes("offline"), "Offline failure keeps the saved account locked, not logged out");
          AlphaFirebase.refreshSession = async token => { check(token === "synthetic-relaunch-refresh-secret", "Refresh uses the protected session"); return { uid: state.firebase.uid, email: state.firebase.email, idToken: "synthetic-refreshed-id-token", refreshToken: token, expiresIn: 3600 }; };
          AlphaFirebase.verifyStaffTwoFactor = async () => { throw new Error("Incorrect PIN. Please try again."); };
          type("654321"); await until(() => !state.pinVerifying);
          check(state.screen === "otp" && !document.querySelector(".app-shell") && document.querySelector("#staffLoginPin").value === "", "Wrong PIN cannot unlock or retain entered PIN digits");
          AlphaFirebase.verifyStaffTwoFactor = async (_, __, pin) => { check(pin === "012345", "Only correct synthetic PIN unlocks"); return { deviceId: "synthetic-device", sessionId: "synthetic-session" }; };
          refreshCanonicalOwnProfile = async () => true; loadFirebaseData = async () => true;
          type("012345"); await until(() => state.screen === "app");
          check(state.firebase.desktopTwoFactor === true && window.desktopBridge.readPinAccount().account.desktopTwoFactor === false, "Unlocking this window never saves an unlocked state for next launch");
          if (phase === "workspace-logout") {
            AlphaFirebase.logoutStaffSession = async () => ({});
            lastRemoteSignature = dataSignature();
            document.querySelector('.sidebar-logout').click();
            modalRoot.querySelector('[data-confirm="logout"]').click();
            await until(() => state.screen === 'login');
            check(!state.firebase && window.desktopBridge.readPinAccount().account === null, 'Workspace Logout also removes the encrypted session');
          }
        } else if (phase === "revoked") {
          AlphaFirebase.refreshSession = async () => { throw Object.assign(new Error('INVALID_REFRESH_TOKEN'), { status: 400 }); };
          const input = document.querySelector('#staffLoginPin'); input.value = '012345'; input.dispatchEvent(new Event('input', { bubbles: true }));
          await until(() => state.screen === 'login');
          check(!state.firebase && window.desktopBridge.readPinAccount().account === null && !document.querySelector('.app-shell'), 'Revoked authentication removes the saved account and never opens the workspace');
        } else {
          AlphaFirebase.logoutStaffSession = async () => ({});
          document.querySelector("[data-pin-logout]").click(); document.querySelector("[data-pin-logout-confirm]").click();
          check(state.screen === "login" && !state.firebase && window.desktopBridge.readPinAccount().account === null, "Explicit Logout clears the protected account immediately");
        }
      }
      const local = JSON.stringify({ ...localStorage });
      for (const secret of ["synthetic-relaunch-refresh-secret", "synthetic-live-id-token", "synthetic-refreshed-id-token", "SyntheticPasswordNeverSaved!123", "012345"]) check(!local.includes(secret), "Persistent browser storage never contains auth secrets");
      check(!localStorage.getItem(FIREBASE_SESSION_KEY), "Native auth session is not saved as browser plaintext");
      desktopIdleGuard.stop();
    }})(${JSON.stringify(phase)})`);
    if (["signin", "unlock"].includes(phase)) {
      assert.ok(fs.existsSync(filePath)); const bytes = fs.readFileSync(filePath);
      for (const secret of ["synthetic-relaunch-refresh-secret", "synthetic-live-id-token", "SyntheticPasswordNeverSaved!123", "012345"]) assert.equal(bytes.includes(Buffer.from(secret)), false);
      const saved = createAccountSessionStore({ filePath, safeStorage }).read();
      assert.equal(saved.desktopTwoFactor, false); assert.equal(saved.refreshToken, "synthetic-relaunch-refresh-secret");
      assert.equal("idToken" in saved, false); assert.equal("pin" in saved, false); assert.equal("password" in saved, false);
    } else assert.equal(fs.existsSync(filePath), false);
    if (phase === "signin") {
      await new Promise(resolve => { win.webContents.once('did-finish-load', resolve); win.webContents.reload(); });
      await win.webContents.executeJavaScript(`(() => {
        if (state.screen !== 'otp' || state.firebase.uid !== 'relaunch-synthetic-staff' || document.querySelector('#loginForm, .app-shell') || document.querySelector('#staffLoginPin').value !== '') throw new Error('F5 retains the encrypted account on its empty PIN screen');
        if (localStorage.getItem(FIREBASE_SESSION_KEY)) throw new Error('F5 must not reintroduce persistent plaintext tokens');
      })()`);
    }
    await win.webContents.session.flushStorageData();
    console.log(`PASS: encrypted full-process relaunch phase ${phase}; no live auth or network.`);
  } finally { if (!win.isDestroyed()) win.destroy(); }
}).then(() => app.quit()).catch(error => { console.error(error.stack || error.message); app.exit(1); });
