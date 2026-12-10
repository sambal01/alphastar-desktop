// Real renderer and confirmation handlers; synthetic session, isolated storage, no network.
const { app, BrowserWindow } = require("electron");
const assert = require("node:assert/strict"), fs = require("node:fs"), path = require("node:path");
app.disableHardwareAcceleration();
app.whenReady().then(async () => {
  const win = new BrowserWindow({ show: false, width: 1280, height: 900,
    webPreferences: { sandbox: true, contextIsolation: true, nodeIntegration: false, backgroundThrottling: false, offscreen: true, partition: "logout-transition-regression" } });
  win.webContents.session.webRequest.onBeforeRequest((details, callback) => callback({ cancel: !/^(file|data):/.test(details.url) }));
  try {
    await win.loadFile(path.join(__dirname, "../src/index.html"));
    const result = await win.webContents.executeJavaScript("(" + (async function () {
      const check = (value, message) => { if (!value) throw new Error(message); };
      document.querySelector("#introSplash")?.remove();
      const errors = []; window.addEventListener("error", event => errors.push(event.message));
      startRealtimeSync = () => {}; scheduleRealtimePoll = () => {};
      const seedWorkspace = () => {
        persistFirebaseSession({ uid: "logout-synthetic-admin", email: "admin@example.invalid", name: "Synthetic Admin", role: "admin",
          idToken: "synthetic-token", refreshToken: "synthetic-refresh", expiresAt: Date.now() + 3600000,
          desktopTwoFactor: true, desktopDeviceId: "synthetic-device", desktopSessionId: "synthetic-session" });
        Object.assign(state, { screen: "app", role: "admin", page: "inventory", subview: "list", filter: "all", formDirty: false, screenTransition: "" });
        Object.assign(data.adminProfile, { name: "Synthetic Admin", email: "admin@example.invalid" });
        lastRemoteSignature = dataSignature(); render(); persistAppSession("admin"); startDesktopIdleTimer({ verified: true });
      };
      const addOldCover = () => {
        state.screenTransition = "workspace-enter";
        const cover = document.createElement("div"); cover.className = "workspace-transition-cover"; document.body.append(cover);
      };
      const checkLogin = label => {
        check(state.screen === "login" && !state.firebase, label + ": local session cleared immediately");
        check(!storedValue(APP_SESSION_KEY) && !storedValue(APP_ROLE_KEY) && !storedValue(FIREBASE_SESSION_KEY), label + ": persisted session cleared");
        check(!app.inert && !document.body.classList.contains("desktop-pin-locked"), label + ": login is interactive");
        check(!document.querySelector(".app-shell, #desktopPinLockRoot, .workspace-transition-cover"), label + ": no old workspace or cover");
        check(state.screenTransition === "", label + ": no transition state");
        for (const key of ["profileOpen", "tvDisplayOpen", "sidebarOpen", "accessMenuOpen", "scheduleMenuOpen", "appointmentsMenuOpen", "recordsMenuOpen", "queueMenuOpen"]) check(state[key] === false, label + ": " + key + " closed");
        check(state.page === "dashboard" && state.subview === "list" && state.selectedId === null && state.smpeSelection === null, label + ": record navigation reset");
        const login = document.querySelector(".auth-page"), card = login?.querySelector(".auth-card");
        check(login && card && document.querySelector("#loginForm"), label + ": login form exists in the same turn");
        for (const node of [app, login, card]) {
          const style = getComputedStyle(node);
          check(style.animationName === "none" && style.opacity === "1" && style.transform === "none" && style.filter === "none", label + ": login has no fade, scale or blur");
        }
        check(login.getAnimations({ subtree: true }).length === 0, label + ": no login entrance animation");
      };
      seedWorkspace();
      const workspace = app.firstElementChild, sessionBefore = storedValue(FIREBASE_SESSION_KEY);
      document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
      check(modalRoot.querySelector('[data-confirm="logout"]'), 'Escape on the workspace opens logout confirmation');
      document.activeElement.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true, repeat: true }));
      check(modalRoot.querySelector('[data-confirm="logout"]'), 'Holding Escape leaves confirmation in place');
      document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
      check(!modalRoot.innerHTML && state.screen === 'app', 'A second Escape dismisses the confirmation');
      const workspaceBackground = getComputedStyle(document.querySelector('.app-main')).backgroundColor;
      const logoutButton = document.querySelector('.sidebar-logout'); logoutButton.focus(); logoutButton.click();
      check(Boolean(modalRoot.querySelector('[data-confirm="logout"]')), "Workspace logout opens confirmation");
      const popup = modalRoot.querySelector('.account-logout-modal');
      check(popup && popup.querySelector('h2').textContent === 'Confirm logout' && popup.querySelectorAll('button').length === 2, 'Account popup uses the reference title and exactly two actions');
      check(popup.querySelector('[data-close-modal]').textContent === 'No' && popup.querySelector('[data-confirm="logout"]').textContent === 'Yes', 'Account logout has No and Yes rather than Cancel and red Logout');
      check(!popup.querySelector('.confirm-icon, .modal-close, .btn-danger') && document.activeElement === popup.querySelector('[data-close-modal]'), 'Warning decorations are removed and No is focused by default');
      check(getComputedStyle(modalRoot.firstElementChild).backdropFilter === 'blur(8px)', 'Workspace background retains its existing blur');
      check(app.firstElementChild === workspace && getComputedStyle(document.querySelector('.app-main')).backgroundColor === workspaceBackground && !document.querySelector('.auth-page'), 'Opening logout does not replace or recolor the account workspace');
      popup.querySelector('[data-confirm="logout"]').focus();
      document.activeElement.dispatchEvent(new KeyboardEvent('keydown', { key: 'Tab', bubbles: true, cancelable: true }));
      check(document.activeElement === popup.querySelector('[data-close-modal]'), 'Tab wraps to No');
      document.activeElement.dispatchEvent(new KeyboardEvent('keydown', { key: 'Tab', shiftKey: true, bubbles: true, cancelable: true }));
      check(document.activeElement === popup.querySelector('[data-confirm="logout"]'), 'Shift+Tab wraps to Yes');
      modalRoot.querySelector("[data-close-modal]").click();
      check(state.screen === "app" && state.firebase && app.firstElementChild === workspace && storedValue(FIREBASE_SESSION_KEY) === sessionBefore && document.activeElement === logoutButton, "No retains the exact workspace/session and restores focus");
      const profileToggle = document.querySelector('[data-profile-toggle]');
      profileToggle.click();
      check(profileToggle.getAttribute('aria-expanded') === 'true' && document.querySelector('.profile-menu'), 'Profile toggle opens its menu');
      document.querySelector('.page-heading').click();
      check(profileToggle.getAttribute('aria-expanded') === 'false' && !document.querySelector('.profile-menu') && app.firstElementChild === workspace, 'Clicking outside the profile menu closes it without rebuilding the workspace');
      profileToggle.click();
      document.querySelector('[data-notifications]').click();
      check(!document.querySelector('.profile-menu') && modalRoot.querySelector('.notification-modal'), 'An outside button closes the profile menu and still opens Notifications');
      closeModal();
      profileToggle.click();
      document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true, cancelable: true }));
      check(!document.querySelector('.profile-menu') && !modalRoot.innerHTML && document.activeElement === profileToggle, 'Escape dismisses the menu and returns focus to the profile toggle');
      profileToggle.click();
      const profileLogout = document.querySelector('.profile-menu [data-logout]'); profileLogout.focus(); profileLogout.click();
      check(!document.querySelector('.profile-menu') && modalRoot.querySelector('.account-logout-modal'), 'Profile-menu logout closes the menu and opens the same account popup');
      document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
      check(!modalRoot.innerHTML && app.firstElementChild === workspace && state.firebase && document.activeElement === profileToggle, 'Escape preserves the workspace and restores focus to the profile toggle');
      document.querySelector('.sidebar-logout').click(); modalRoot.querySelector('[data-modal-backdrop]').click();
      check(!modalRoot.innerHTML && state.screen === 'app' && app.firstElementChild === workspace, 'Clicking the blurred backdrop cancels without changing the account');
      let release, apiStarted, calls = 0;
      const started = new Promise(resolve => { apiStarted = resolve; });
      const pending = new Promise(resolve => { release = resolve; });
      AlphaFirebase.logoutStaffSession = (token, session) => {
        check(token === "synthetic-token" && session.sessionId === "synthetic-session", "Session API receives captured synthetic identity");
        calls++; apiStarted(); return pending;
      };
      document.querySelector(".sidebar-logout").click();
      modalRoot.querySelector('[data-confirm="logout"]').click();
      await started;
      check(state.screen === "app" && document.querySelector(".app-shell"), "Existing session safeguard finishes before local logout");
      Object.assign(state, { profileOpen: true, tvDisplayOpen: true, sidebarOpen: true, accessMenuOpen: true, scheduleMenuOpen: true, appointmentsMenuOpen: true, recordsMenuOpen: true, queueMenuOpen: true });
      addOldCover(); release();
      // Resume after the handler's await, without waiting for a timer or paint.
      await pending; await Promise.resolve(); await Promise.resolve();
      checkLogin("Workspace confirmation");
      document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
      check(modalRoot.querySelector('[data-confirm="exitApp"]'), 'Escape on login opens the exit confirmation');
      document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
      check(!modalRoot.innerHTML && state.screen === 'login', 'Dismissing exit returns focus to login');
      seedWorkspace(); lockDesktopWorkspace();
      const retainedWorkspace = app.firstElementChild;
      document.querySelector("[data-pin-logout]").click();
      let dialog = document.querySelector("dialog.pin-logout-dialog");
      check(dialog?.open && getComputedStyle(dialog).animationName === "none" && getComputedStyle(dialog, "::backdrop").animationName === "none", "PIN logout popup has no appearance animation");
      document.querySelector("[data-pin-logout-cancel]").click();
      check(state.screen === "pin-lock" && state.firebase && app.inert && retainedWorkspace === app.firstElementChild && !document.querySelector("dialog[open]"), "No retains the locked workspace");
      document.querySelector("[data-pin-logout]").click();
      dialog = document.querySelector("dialog.pin-logout-dialog");
      dialog.dispatchEvent(new Event("cancel", { cancelable: true }));
      check(state.screen === "pin-lock" && app.inert && !document.querySelector("dialog[open]") && document.activeElement.id === "staffLoginPin", "Escape retains the lock and restores PIN focus");
      document.querySelector("[data-pin-logout]").click();
      let finishBackground;
      AlphaFirebase.logoutStaffSession = () => { calls++; return new Promise(resolve => { finishBackground = resolve; }); };
      Object.assign(state, { profileOpen: true, tvDisplayOpen: true, sidebarOpen: true, accessMenuOpen: true, scheduleMenuOpen: true, appointmentsMenuOpen: true, recordsMenuOpen: true, queueMenuOpen: true });
      addOldCover(); document.querySelector("[data-pin-logout-confirm]").click();
      checkLogin("PIN Yes");
      check(typeof finishBackground === "function", "PIN logout starts its background request without delaying login");
      finishBackground();
      check(errors.length === 0, errors.join("; "));
      window.__workspaceLogoutQa = (role, theme) => {
        seedWorkspace();
        state.role = role; state.theme = theme; state.page = 'dashboard'; state.profileOpen = false;
        state.firebase.role = role; setTheme(theme); render();
        // Production deliberately uses light mode; also check the existing dark CSS without enabling a product setting.
        document.documentElement.dataset.theme = theme;
        document.documentElement.style.colorScheme = theme;
        check(document.documentElement.dataset.theme === theme, 'Test covers the requested CSS theme');
        const original = app.firstElementChild, originalColor = getComputedStyle(document.querySelector('.app-main')).backgroundColor;
        const probe = document.createElement('div'); probe.className = 'modal'; probe.hidden = true; document.body.append(probe);
        const expectedSurface = getComputedStyle(probe).backgroundColor; probe.remove();
        const overlayProbe = document.createElement('div'); overlayProbe.className = 'modal-backdrop'; overlayProbe.hidden = true; document.body.append(overlayProbe);
        const expectedBackdrop = getComputedStyle(overlayProbe).backgroundColor; overlayProbe.remove();
        document.querySelector('.sidebar-logout').click();
        const popup = modalRoot.querySelector('.account-logout-modal'), rect = popup.getBoundingClientRect(), style = getComputedStyle(popup);
        const overlay = getComputedStyle(modalRoot.firstElementChild), buttons = [...popup.querySelectorAll('button')].map(button => button.getBoundingClientRect());
        check(rect.width <= 390 && rect.left >= 20 && rect.right <= innerWidth - 20 && rect.top >= 20 && rect.bottom <= innerHeight - 20, 'Account popup fits the desktop and narrow viewport');
        check(Math.abs(buttons[0].width - buttons[1].width) < 0.5 && Math.abs(buttons[0].top - buttons[1].top) < 0.5 && buttons.every(button => button.height >= 46 && button.left >= rect.left && button.right <= rect.right), 'No/Yes actions are equal, aligned and inside the popup');
        check(style.backgroundColor === expectedSurface && overlay.backgroundColor === expectedBackdrop && overlay.backdropFilter === 'blur(8px)', 'Existing account theme surface, backdrop color and blur are unchanged');
        check(style.borderRadius === '18px' && style.padding === '26px 24px' && getComputedStyle(popup.querySelector('h2')).fontSize === '22px', 'Popup uses the reference corner radius, spacing and heading size');
        check(popup.scrollWidth <= popup.clientWidth && style.animationName === 'none' && overlay.animationName === 'none', 'Popup fits without overflow or a fade animation');
        check(app.firstElementChild === original && getComputedStyle(document.querySelector('.app-main')).backgroundColor === originalColor && !document.querySelector('.auth-page'), 'The same account workspace stays behind the blurred modal');
        return { role, theme };
      };
      return { calls, errors: errors.length };
    }).toString() + ")()");
    assert.deepEqual(result, { calls: 2, errors: 0 });
    const output = path.join(__dirname, '../out/logout-qa'); fs.mkdirSync(output, { recursive: true });
    for (const width of [1280, 390, 320]) {
      win.setContentSize(width, 900);
      for (const theme of ['light', 'dark']) {
        for (const role of ['admin', 'staff']) {
          await win.webContents.executeJavaScript(`window.__workspaceLogoutQa(${JSON.stringify(role)}, ${JSON.stringify(theme)})`);
          await win.webContents.executeJavaScript('document.fonts.ready.then(() => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve))))');
          fs.writeFileSync(path.join(output, `account-logout-${role}-${theme}-${width}.png`), (await win.webContents.capturePage()).toPNG());
          await win.webContents.executeJavaScript("modalRoot.querySelector('[data-close-modal]').click(); desktopIdleGuard.stop();");
        }
      }
    }
    console.log("PASS: Workspace and PIN logout return immediately to an opaque, unscaled, unblurred login; Cancel/No/Escape preserve the session. No live accounts, clinic data or network used.");
  } finally { if (!win.isDestroyed()) win.destroy(); }
}).then(() => app.quit()).catch(error => { console.error(error); app.exit(1); });
