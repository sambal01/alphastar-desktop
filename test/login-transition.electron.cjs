// Exercises real transition code/CSS with fake verified sessions and no network/storage writes.
const { app, BrowserWindow } = require("electron");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const source = fs.readFileSync(path.join(__dirname, "../src/app.js"), "utf8");
const font = fs.readFileSync(path.join(__dirname, "../src/assets/fonts/Poppins-Medium.ttf")).toString("base64");
const css = fs.readFileSync(path.join(__dirname, "../src/styles.css"), "utf8").replace("./assets/fonts/Poppins-Medium.ttf", `data:font/ttf;base64,${font}`);
function functionSource(name) {
  const start = source.search(new RegExp(`^function ${name}\\(`, "m"));
  assert.ok(start >= 0, `${name} exists`);
  const remaining = source.slice(start);
  const end = remaining.slice(1).search(/\n(?:async )?function /);
  return end < 0 ? remaining : remaining.slice(0, end + 1);
}

app.whenReady().then(async () => {
  const testWindow = new BrowserWindow({ show: false, width: 1280, height: 900, webPreferences: { sandbox: true, contextIsolation: true, backgroundThrottling: false, partition: "login-transition-regression" } });
  testWindow.webContents.session.webRequest.onBeforeRequest((details, callback) => callback({ cancel: !details.url.startsWith("data:") }));
  try {
    await testWindow.loadURL("data:text/html,<html><head><meta charset='UTF-8'></head><body><div id='app'></div></body></html>");
    const result = await testWindow.webContents.executeJavaScript(`(async () => {
      try {
        const style = document.createElement('style'); style.textContent = ${JSON.stringify(css)}; document.head.append(style);
        const app = document.querySelector('#app');
        const state = { screen: 'otp', role: 'admin', page: 'dashboard', screenTransition: '' }, calls = { sessions: [], live: 0, messages: [] };
        const persistAppSession = role => calls.sessions.push(role), startRealtimeSync = () => calls.live++;
        const startDesktopIdleTimer = () => {};
        const toast = message => calls.messages.push(message), welcomeUserName = () => 'Test';
        const render = () => {
          app.innerHTML = '<div class="app-shell' + screenTransitionClass() + '"><aside class="sidebar"><div class="sidebar-brand">Alphastar</div></aside><main class="app-main"><header class="topbar"><div class="page-heading"><h1>Dashboard</h1></div></header><section class="page-content"><div class="dashboard-page"><div class="welcome-banner"><div class="welcome-copy"><span class="portal-kicker">ALPHASTAR ' + state.role.toUpperCase() + ' PORTAL</span><h2>Welcome back, Test!</h2><p>Verified-session transition test</p></div></div><article class="card"><div class="card-body">The workspace is already rendered behind the login screen.</div></article></div></section></main></div>';
          clearRenderedScreenTransition();
        };
        const renderAtWorkspaceTop = render;
        ${["screenTransitionClass", "clearRenderedScreenTransition", "renderWithScreenTransition", "enterWorkspaceSmoothly", "transitionScreen", "resetWorkspaceNavigation", "startSession"].map(functionSource).join("\n")}
        const wait = milliseconds => new Promise(resolve => setTimeout(resolve, milliseconds));
        const check = (condition, message) => { if (!condition) throw new Error(message); };
        const originalMatchMedia = window.matchMedia.bind(window), originalRAF = window.requestAnimationFrame.bind(window);
        for (const role of ['admin', 'staff']) {
          state.screen = 'otp'; state.role = role; state.screenTransition = '';
          app.innerHTML = '<main class="auth-page screen-fade-in"><section class="auth-card"><h1 class="auth-title">Alphastar</h1><p class="auth-subtitle">Security code verified</p><button class="btn">Verified</button></section></main>';
          const oldScreen = app.firstElementChild;
          startSession();
          check(document.querySelector('.workspace-transition-cover .auth-page') === oldScreen, 'Existing auth screen must be moved, not cloned');
          check(document.querySelector('.workspace-transition-cover').inert, 'Old form must not remain interactive');
          check(state.screen === 'app' && document.querySelector('.portal-kicker').textContent.includes(role.toUpperCase()), 'Correct role enters its workspace');
          for (const delay of [0, 40, 120, 220]) {
            await wait(delay);
            const workspace = document.querySelector('.app-shell'), computed = getComputedStyle(workspace);
            check(computed.opacity === '1' && computed.transform === 'none' && computed.filter === 'none', 'Workspace must remain opaque, unscaled and unblurred throughout entry');
            check(!workspace.classList.contains('screen-fade-in') && !workspace.classList.contains('screen-fade-out'), 'No whole-workspace fade');
            check(document.querySelector('.dashboard-page').textContent.includes('Welcome back'), 'No blank intermediate workspace');
          }
          await wait(180);
          check(!document.querySelector('.workspace-transition-cover'), 'Cover must clean up automatically');
          check(!document.querySelector('.workspace-enter') && state.screenTransition === '', 'Entry animation class must be cleared');
        }
        check(calls.sessions.join(',') === 'admin,staff' && calls.live === 2 && calls.messages.length === 2, 'Session persistence and startup callbacks execute once per login');
        window.matchMedia = () => ({ matches: true });
        app.innerHTML = '<main class="auth-page">Reduced-motion auth screen</main>'; state.screen = 'otp';
        startSession();
        check(!document.querySelector('.workspace-transition-cover, .workspace-enter, .screen-fade-in'), 'Reduced-motion login is immediate');
        window.matchMedia = originalMatchMedia;
        const suspendedFrames = []; window.requestAnimationFrame = callback => { suspendedFrames.push(callback); return suspendedFrames.length; };
        app.innerHTML = '<main class="auth-page">Suspended-window auth screen</main>'; state.screen = 'otp';
        startSession(); await wait(600);
        check(!document.querySelector('.workspace-transition-cover'), 'Minimizing cannot leave a stuck cover even without paint callbacks');
        window.requestAnimationFrame = originalRAF;
        suspendedFrames.forEach(callback => callback());
        await wait(30);
        check(!document.querySelector('.workspace-transition-cover') && getComputedStyle(document.querySelector('.app-shell')).opacity === '1', 'Resuming remains on the opaque workspace');
        return { passed: true };
      } catch (error) { return { error: String(error.stack || error) }; }
    })()`);
    if (result.error) throw new Error(result.error);
    assert.equal(result.passed, true);
    console.log("PASS: Admin/Staff login keeps the workspace opaque, preserves session callbacks, respects reduced motion, and cleans up even with suspended animation frames. No clinic data, credentials or network access used.");
    app.exit(0);
  } catch (error) {
    console.error(error.stack || error.message);
    app.exit(1);
  }
});
