// Actual renderer and events; isolated preferences, synthetic identities, blocked network.
const { app, BrowserWindow } = require("electron");
const assert = require("node:assert/strict"), path = require("node:path");
app.disableHardwareAcceleration();
app.whenReady().then(async () => {
  const win = new BrowserWindow({ show: false, width: 1024, height: 900,
    webPreferences: { sandbox: true, contextIsolation: true, nodeIntegration: false, backgroundThrottling: false, offscreen: true, partition: "remembered-login-test-" + process.pid } });
  win.webContents.session.webRequest.onBeforeRequest((details, callback) => callback({ cancel: !/^(file|data):/.test(details.url) }));
  const evaluate = fn => win.webContents.executeJavaScript("(" + fn.toString() + ")()");
  const reload = () => new Promise(resolve => { win.webContents.once("did-finish-load", resolve); win.webContents.reload(); });
  try {
    await win.loadFile(path.join(__dirname, "../src/index.html"));
    await evaluate(() => {
      document.querySelector("#introSplash")?.remove();
      const check = (condition, message) => { if (!condition) throw new Error(message); };
      const type = (id, value) => { const input = document.getElementById(id); input.value = value; input.dispatchEvent(new Event("input", { bubbles: true })); };
      const remember = enabled => { const input = document.querySelector("#rememberLogin"); input.checked = enabled; input.dispatchEvent(new Event("change", { bubbles: true })); };
      const mode = role => document.querySelector('[data-login-mode="' + role + '"]').click();
      const shown = (role, email, enabled) => check(state.screen === "login" && state.loginMode === role && document.querySelector("#loginEmail").value === email && document.querySelector("#rememberLogin").checked === enabled, "Correct remembered email and checkbox for " + role);
      shown("staff", "", false);
      type("loginEmail", "Staff@Example.invalid"); remember(true); type("loginPassword", "SyntheticNeverPersist!123");
      mode("admin"); shown("admin", "", false);
      check(document.querySelector("#loginPassword").value === "", "Switching portals clears the password field");
      type("loginEmail", "Admin@Example.invalid"); remember(true);
      mode("staff"); shown("staff", "staff@example.invalid", true);
      remember(false); type("loginEmail", "unsaved@example.invalid");
      mode("admin"); shown("admin", "admin@example.invalid", true);
      const stored = JSON.stringify({ local: { ...localStorage }, session: { ...sessionStorage } });
      check(!stored.includes("SyntheticNeverPersist!123") && !localStorage.getItem(FIREBASE_SESSION_KEY) && !sessionStorage.getItem(FIREBASE_SESSION_KEY), "Preferences never persist passwords or create an authenticated session");
    });
    await reload();
    await evaluate(() => {
      document.querySelector("#introSplash")?.remove();
      const check = (condition, message) => { if (!condition) throw new Error(message); };
      check(state.screen === "login" && state.loginMode === "admin" && document.querySelector("#loginEmail").value === "admin@example.invalid" && document.querySelector("#rememberLogin").checked, "Reload keeps Admin Login with only the admin email");
      document.querySelector('[data-login-mode="staff"]').click();
      check(document.querySelector("#loginEmail").value === "" && !document.querySelector("#rememberLogin").checked, "Staff remains unremembered after reload");
      const email = document.querySelector("#loginEmail"); email.value = "staff-two@example.invalid"; email.dispatchEvent(new Event("input", { bubbles: true }));
      const staffRemember = document.querySelector("#rememberLogin"); staffRemember.checked = true; staffRemember.dispatchEvent(new Event("change", { bubbles: true }));
      document.querySelector('[data-login-mode="admin"]').click();
      const adminRemember = document.querySelector("#rememberLogin"); adminRemember.checked = false; adminRemember.dispatchEvent(new Event("change", { bubbles: true }));
    });
    await reload();
    await evaluate(async () => {
      document.querySelector("#introSplash")?.remove();
      const check = (condition, message) => { if (!condition) throw new Error(message); };
      const pause = () => new Promise(resolve => setTimeout(resolve, 30));
      check(state.loginMode === "admin" && document.querySelector("#loginEmail").value === "" && !document.querySelector("#rememberLogin").checked, "Unchecking Admin survives reload without affecting Staff");
      document.querySelector('[data-login-mode="staff"]').click();
      check(document.querySelector("#loginEmail").value === "staff-two@example.invalid" && document.querySelector("#rememberLogin").checked, "Staff's own remembered email remains intact");
      document.querySelector("[data-forgot-password]").click(); document.querySelector("[data-return-login]").click();
      check(document.querySelector("#loginEmail").value === "staff-two@example.invalid", "Returning from recovery keeps the same portal's email");
      let completeProfile;
      AlphaFirebase.configured = () => true;
      AlphaFirebase.signIn = async () => ({ uid: "synthetic-staff", idToken: "synthetic-id-token", refreshToken: "synthetic-refresh-token", expiresIn: 3600 });
      AlphaFirebase.getUserProfile = () => new Promise(resolve => { completeProfile = resolve; });
      document.querySelector("#loginPassword").value = "SyntheticNeverPersist!123";
      document.querySelector("#loginForm").requestSubmit();
      for (let count = 0; count < 50 && !completeProfile; count++) await pause();
      check(Boolean(completeProfile), "Synthetic sign-in reached its profile check");
      document.querySelector('[data-login-mode="admin"]').click();
      completeProfile({ role: "staff", status: "active", name: "Synthetic Staff", email: "staff-two@example.invalid" }); await pause();
      check(state.screen === "login" && state.loginMode === "admin" && document.querySelector("#loginEmail").value === "", "A late Staff sign-in cannot replace Admin Login or its preference");
      check(!storedValue(FIREBASE_SESSION_KEY) && !storedValue(APP_SESSION_KEY), "Switching portals cannot grant a session from an old request");
      document.querySelector('[data-login-mode="staff"]').click();
      AlphaFirebase.getUserProfile = async () => ({ role: "admin", status: "active", email: "admin@example.invalid" });
      document.querySelector("#loginPassword").value = "SyntheticNeverPersist!123";
      document.querySelector("#loginForm").requestSubmit(); await pause();
      check(state.screen === "login" && /staff accounts only/.test(document.querySelector("#loginError").textContent) && !storedValue(FIREBASE_SESSION_KEY), "Remembered email does not bypass canonical Admin/Staff role checks");
      check(!JSON.stringify({ local: { ...localStorage }, session: { ...sessionStorage } }).includes("SyntheticNeverPersist!123"), "Passwords remain absent from storage after sign-in attempts");
    });
    assert.ok(true);
    console.log("PASS: Staff and Admin remember only their own email/checkbox across portal switches, recovery and reloads. Unchecking one preserves the other; passwords are never stored and role/session protections stay enforced. Synthetic data only; external network blocked.");
  } finally { if (!win.isDestroyed()) win.destroy(); }
}).then(() => app.quit()).catch(error => { console.error(error); app.exit(1); });
