// Real page and event handlers. In-memory API responses; no mail/live accounts.
const { app, BrowserWindow } = require("electron");
const assert = require("node:assert/strict"), fs = require("node:fs"), path = require("node:path");
app.disableHardwareAcceleration();
app.whenReady().then(async () => {
  const win = new BrowserWindow({ show: false, width: 1024, height: 900,
    webPreferences: { sandbox: true, contextIsolation: true, nodeIntegration: false, backgroundThrottling: false, offscreen: true, partition: "password-reset-ui-test-" + process.pid } });
  win.webContents.session.webRequest.onBeforeRequest((details, cb) => cb({ cancel: !/^(file|data):/.test(details.url) }));
  try {
    await win.loadFile(path.join(__dirname, "../src/index.html"));
    const result = await win.webContents.executeJavaScript("(" + (async function () {
      const check = (value, message) => { if (!value) throw new Error(message); };
      const pause = () => new Promise(resolve => setTimeout(resolve, 40));
      document.querySelector("#introSplash")?.remove();
      let now = Date.now(); Date.now = () => now;
      const calls = [], errors = []; window.addEventListener("error", event => errors.push(event.message));
      let pendingSend, pendingConfirm, deferredSend = true, deferredConfirm = false, resendFailure = false;
      let linkFallback = false;
      AlphaFirebase.passwordResetOtp = async (step, payload) => {
        calls.push({ step, payload });
        if (step === "send") {
          if (linkFallback) return { ok: true, delivery: "firebase-reset-link" };
          if (resendFailure) {
            const error = new Error("Please wait 5 seconds before requesting another code.");
            error.code = "AUTH_CODE_COOLDOWN"; error.resendAfterSeconds = 5; throw error;
          }
          if (deferredSend) return new Promise(resolve => { pendingSend = resolve; });
          return { ok: true, challengeToken: "synthetic-challenge-" + calls.length, expiresAt: new Date(now + 300000).toISOString(), resendAfterSeconds: 2 };
        }
        if (step === "verify") {
          if (payload.code !== "012346") { const error = new Error("Incorrect code"); error.code = "AUTH_CODE_INCORRECT"; throw error; }
          return { ok: true, resetToken: "synthetic-reset-token" };
        }
        check(payload.resetToken === "synthetic-reset-token" && payload.password === payload.confirmPassword, "Confirm uses only the verified reset token");
        if (deferredConfirm) return new Promise((resolve, reject) => { pendingConfirm = { resolve, reject }; });
        return { ok: true };
      };
      const type = (id, value) => { const input = document.getElementById(id); input.value = value; input.dispatchEvent(new Event("input", { bubbles: true })); };
      const submit = () => document.querySelector("#passwordResetForm").requestSubmit();
      const step = number => check(document.querySelector(".reset-step-count").textContent === "STEP " + number + " OF 3" &&
        document.querySelectorAll(".reset-step-circle.active").length === number, "Correct progress for step " + number);
      type("loginEmail", "Staff@Example.invalid");
      document.querySelector("[data-forgot-password]").click(); step(1);
      check(document.querySelector("#passwordResetEmail").value === "staff@example.invalid" && calls.length === 0, "Recovery reuses the visible login email without sending anything automatically");
      check(document.activeElement.id === "passwordResetEmail", "Email is ready to type");
      check(getComputedStyle(document.querySelector(".reset-page"), "::before").display !== "none", "Recovery keeps the login backdrop");
      type("passwordResetEmail", "Staff@Example.invalid"); submit(); await pause();
      submit();
      check(calls.length === 1 && document.querySelector('button[type="submit"]').disabled && document.querySelector('button[type="submit"]').textContent === "Please wait...", "Duplicate submission is blocked while sending");
      pendingSend({ ok: true, challengeToken: "synthetic-first", expiresAt: new Date(now + 300000).toISOString(), resendAfterSeconds: 2 });
      deferredSend = false; await pause(); step(2);
      check(calls[0].payload.email === "staff@example.invalid" && Object.keys(calls[0].payload).join() === "email", "Send payload is normalized and minimal");
      check(!document.querySelector(".reset-info-card") && document.querySelector("#passwordResetEmail").type === "hidden" && document.querySelector("#passwordResetEmail").value === "staff@example.invalid", "Email stays in the recovery request without a visible summary panel");
      check(document.querySelector("#resetResendOtp").disabled && document.querySelector("#resetResendOtp").textContent.includes("00:02"), "Resend respects server cooldown");
      check(document.querySelector("#resetOtpExpiry").textContent.includes("05:00"), "OTP countdown uses backend expiry");
      type("resetOtp", "0a12b"); check(document.querySelector("#resetOtp").value === "012", "OTP input keeps digits and leading zero");
      const otpInput = document.querySelector("#resetOtp"), otpEntry = otpInput.closest("[data-code-entry]");
      check(otpEntry.querySelectorAll(".pin-slot").length === 6 && [...otpEntry.querySelectorAll(".pin-slot")].map(slot => slot.textContent).join("") === "012", "OTP digits appear in six login-style boxes");
      type("resetOtp", "01"); check(otpEntry.querySelectorAll(".filled").length === 2, "Deleting a digit clears its visual box");
      const secondBox = otpEntry.querySelectorAll(".pin-slot")[1].getBoundingClientRect();
      otpInput.dispatchEvent(new MouseEvent("click", { bubbles: true, detail: 1, clientX: secondBox.left + secondBox.width / 2 }));
      check(otpInput.selectionStart === 1 && otpEntry.querySelectorAll(".pin-slot")[1].classList.contains("current"), "Clicking a box selects the corresponding OTP digit");
      otpInput.setSelectionRange(0, otpInput.value.length);
      const pastedCode = new Event("paste", { bubbles: true, cancelable: true });
      Object.defineProperty(pastedCode, "clipboardData", { value: { getData: () => "0 1-2a346" } });
      const beforePaste = calls.length; otpInput.dispatchEvent(pastedCode);
      check(otpInput.value === "012346" && [...otpEntry.querySelectorAll(".pin-slot")].map(slot => slot.textContent).join("") === "012346" && calls.length === beforePaste, "Formatted paste fills six digits without automatically verifying the OTP");
      type("resetOtp", "654321"); submit(); await pause();
      check(desktopResetStep() === "verify" && document.querySelector("#passwordResetError").textContent.includes("Incorrect OTP"), "Wrong OTP stays on step 2 with a useful error");
      now += 2000; window.dispatchEvent(new Event("focus"));
      check(!document.querySelector("#resetResendOtp").disabled, "Resume immediately updates the resend clock");
      resendFailure = true; document.querySelector("[data-reset-resend]").click(); await pause();
      check(document.querySelector("#resetResendOtp").disabled && document.querySelector("#resetResendOtp").textContent.includes("00:05") && desktopPasswordReset.challengeToken === "synthetic-first", "Rate-limit response preserves the challenge and updates cooldown");
      resendFailure = false; now += 5000; document.dispatchEvent(new Event("visibilitychange"));
      document.querySelector("[data-reset-resend]").click(); await pause(); step(2);
      check(desktopPasswordReset.challengeToken !== "synthetic-first" && document.querySelector("#resetOtp").value === "", "Successful resend replaces the challenge and clears the old code");
      now += 300000; window.dispatchEvent(new Event("focus"));
      check(document.querySelector("#resetOtpExpiry").textContent.includes("expired") && document.querySelector('button[type="submit"]').disabled, "Expired OTP cannot advance on resume");
      const beforeExpired = calls.length;
      type("resetOtp", "012346"); submit(); await pause();
      check(calls.length === beforeExpired && desktopResetStep() === "verify", "Forced submit cannot bypass OTP expiry");
      document.querySelector("[data-reset-start-over]").click(); step(1);
      check(document.querySelector("#passwordResetEmail").value === "staff@example.invalid" && !desktopPasswordReset.challengeToken, "Change email preserves the address but clears the challenge");
      submit(); await pause(); type("resetOtp", "012346"); submit(); await pause(); step(3);
      check(document.querySelectorAll(".reset-password-rules li").length === 5 && document.querySelectorAll(".reset-password-rules .met").length === 0, "Step 3 has strength and matching requirements");
      type("resetNewPassword", "short"); type("resetConfirmPassword", "short");
      const beforeWeak = calls.length; submit(); await pause();
      check(calls.length === beforeWeak, "Weak password is rejected before requesting a reset");
      type("resetNewPassword", "DemoSecure123!"); type("resetConfirmPassword", "Different123!");
      check(document.querySelectorAll(".reset-password-rules .met").length === 4, "Password checklist updates live");
      submit(); await pause(); check(calls.length === beforeWeak && document.querySelector("#passwordResetError").textContent.includes("match"), "Mismatch cannot change the password");
      const eye = document.querySelector("#resetNewPassword").parentElement.querySelector("[data-toggle-password]");
      eye.click(); check(document.querySelector("#resetNewPassword").type === "text" && eye.querySelector("svg"), "Eye reveals only on demand with a local icon");
      eye.click(); check(document.querySelector("#resetNewPassword").type === "password", "Eye hides the password again");
      type("resetConfirmPassword", "DemoSecure123!");
      const matchRule = document.querySelector('[data-reset-password-rule="match"]');
      check(matchRule.classList.contains("met"), "Matching confirmation immediately checks the Passwords match rule");
      type("resetConfirmPassword", "");
      check(!matchRule.classList.contains("met"), "Clearing confirmation resets the Passwords match rule");
      type("resetConfirmPassword", "DemoSecure123!");
      eye.click();
      const eyePositions = () => [...document.querySelectorAll('#passwordResetForm [data-toggle-password]')].map(button => {
        const wrap = button.closest('.input-wrap').getBoundingClientRect();
        return [button, button.querySelector('svg')].map(node => {
          const rect = node.getBoundingClientRect();
          return { x: rect.left - wrap.left, y: rect.top - wrap.top, width: rect.width, height: rect.height,
            centerOffset: rect.top + rect.height / 2 - wrap.top - wrap.height / 2 };
        });
      });
      const eyesBeforeSave = eyePositions();
      const checkEyePositions = phase => {
        const positions = eyePositions();
        check(positions.length === 2, 'Both password visibility controls remain present');
        positions.forEach((nodes, index) => nodes.forEach((rect, node) => {
          check(Math.abs(rect.centerOffset) < 0.5, 'Eye button and icon remain vertically centered ' + phase);
          for (const key of ['x', 'y', 'width', 'height']) check(Math.abs(rect[key] - eyesBeforeSave[index][node][key]) < 0.5,
            'Password eye geometry must not shift ' + phase + ': ' + key);
        }));
      };
      checkEyePositions('before saving');
      deferredConfirm = true; const beforeSave = calls.length;
      submit(); await pause();
      check(calls.length === beforeSave + 1 && document.querySelector('#passwordResetForm').getAttribute('aria-busy') === 'true', 'Save remains pending while the synthetic response is delayed');
      check([...document.querySelectorAll('#passwordResetForm [data-toggle-password]')].every(button => button.disabled), 'Eye controls remain safely disabled while saving');
      checkEyePositions('while saving');
      submit(); eye.click(); await pause();
      check(calls.length === beforeSave + 1 && document.querySelector('#resetNewPassword').type === 'text' && document.querySelector('#resetConfirmPassword').type === 'password', 'Save cannot duplicate or change password visibility while busy');
      pendingConfirm.reject(new Error('Synthetic save failure')); await pause();
      check(!document.querySelector('#passwordResetForm').hasAttribute('aria-busy') && !eye.disabled, 'A failed save restores controls for retry');
      checkEyePositions('after a failed save');
      check(document.querySelector('#resetNewPassword').value === 'DemoSecure123!' && document.querySelector('#resetConfirmPassword').value === 'DemoSecure123!', 'A failed save preserves the typed passwords for retry');
      deferredConfirm = false; submit(); await pause();
      check(state.screen === "login" && !desktopPasswordReset.resetToken && !document.querySelector("#resetNewPassword"), "Successful reset returns to login and clears recovery secrets");
      const confirmed = calls.find(call => call.step === "confirm");
      check(Object.keys(confirmed.payload).sort().join() === "confirmPassword,email,password,resetToken", "Confirmation does not resend OTP or private metadata");
      const stored = JSON.stringify({ local: { ...localStorage }, session: { ...sessionStorage } });
      check(!stored.includes("DemoSecure123!") && !stored.includes("synthetic-reset-token") && !stored.includes("synthetic-challenge"), "Recovery credentials are never persisted");
      deferredSend = true;
      document.querySelector("[data-forgot-password]").click(); type("passwordResetEmail", "other@example.invalid"); submit(); await pause();
      document.querySelector("[data-return-login]").click();
      document.querySelector("[data-forgot-password]").click();
      pendingSend({ ok: true, challengeToken: "stale-response", expiresAt: new Date(now + 300000).toISOString() }); await pause(); step(1);
      check(!desktopPasswordReset.challengeToken && document.querySelector("#passwordResetEmail").value === "", "Late reply cannot replace a new recovery flow");
      linkFallback = true;
      type("passwordResetEmail", "other@example.invalid"); submit(); await pause();
      check(document.querySelector("#resetTitle").textContent === "Check your email" &&
        !document.querySelector("#resetOtp") && !desktopPasswordReset.challengeToken, "The reset link confirms delivery without asking for an OTP");
      document.querySelector("[data-return-login]").click();
      check(state.screen === "login" && !desktopPasswordReset.linkSent, "The reset link view returns to login and clears recovery state");
      check(errors.length === 0, errors.join("; "));
      clearDesktopPasswordReset();
      return { apiCalls: calls.length, errors: errors.length };
    }).toString() + ")()");
    assert.equal(result.errors, 0); assert.ok(result.apiCalls >= 7);
    const output = path.join(__dirname, "../out/password-reset-qa"); fs.mkdirSync(output, { recursive: true });
    for (const [width, height] of [[1024, 900], [1366, 700], [860, 620], [390, 844], [320, 844], [320, 640]]) {
      win.setContentSize(width, height);
      const reference = await win.webContents.executeJavaScript("(" + (async function () {
        const geometry = selector => {
          const element = document.querySelector(selector), rect = element.getBoundingClientRect(), style = getComputedStyle(element);
          return { width: rect.width, height: rect.height, top: rect.top, bottom: rect.bottom, left: rect.left, right: rect.right,
            padding: [style.paddingTop, style.paddingRight, style.paddingBottom, style.paddingLeft],
            maxHeight: style.maxHeight, radius: style.borderRadius, overflowY: style.overflowY };
        };
        const previousLoginMode = state.loginMode;
        try {
          for (const mode of ["staff", "admin"]) {
            state.loginMode = mode;
            renderFirebaseLogin(); await document.fonts.ready;
            await document.querySelector(".logo-mark").decode();
            const primary = document.querySelector('#loginForm button[type="submit"]');
            const footer = document.querySelector(".switch-mode"), error = document.querySelector("#loginError");
            const gap = footer.getBoundingClientRect().top - primary.getBoundingClientRect().bottom;
            if (gap < 8 || gap > 16 || error.getBoundingClientRect().height !== 0) throw new Error("Both login-switch links stay close to Sign In with a small gap: " + mode + ", " + gap);
            if (footer.scrollWidth > footer.clientWidth + 1) throw new Error("Login-switch text wraps inside the card at narrow sizes");
            if (footer.querySelector("[data-login-mode]").dataset.loginMode !== (mode === "admin" ? "staff" : "admin")) throw new Error("Each login link keeps the correct destination");
            error.textContent = "Unable to sign in. Please check your account details and try again.";
            const errorRect = error.getBoundingClientRect();
            if (errorRect.height < 20 || errorRect.top < primary.getBoundingClientRect().bottom || errorRect.bottom > footer.getBoundingClientRect().top) throw new Error("Real login errors remain readable without overlapping Sign In or the login-switch link");
            error.textContent = "";
            const restoredGap = footer.getBoundingClientRect().top - primary.getBoundingClientRect().bottom;
            if (Math.abs(restoredGap - gap) > 1) throw new Error("Clearing a login error restores the compact gap");
          }
        } finally {
          state.loginMode = previousLoginMode;
          renderFirebaseLogin();
        }
        const loginButton = getComputedStyle(document.querySelector('#loginForm button[type="submit"]'));
        const login = { ...geometry(".auth-card"), primaryBackground: loginButton.backgroundColor, primaryColor: loginButton.color };
        const previous = { firebase: state.firebase, screen: state.screen, pinConfigured: state.pinConfigured, pinVerifying: state.pinVerifying,
          activeAccountUid, ensureFirebaseSession, recoverStaffPin: AlphaFirebase.recoverStaffPin };
        const recoveries = [];
        let pinCalls = 0;
        try {
          activeAccountUid = "synthetic-layout-only";
          Object.assign(state, { screen: "otp", pinConfigured: true, pinVerifying: false,
            firebase: { uid: activeAccountUid, email: "synthetic.very.long.account.address.for.responsive.layout.testing@example.invalid", idToken: "synthetic-layout-token" } });
          ensureFirebaseSession = async () => true;
          AlphaFirebase.recoverStaffPin = async (token, operation, payload) => {
            pinCalls++;
            if (token !== "synthetic-layout-token" || payload.email !== state.firebase.email) throw new Error("PIN reference uses only its synthetic account");
            if (operation === "send") return { ok: true, challengeToken: "synthetic-layout-challenge", expiresAt: new Date(Date.now() + 300000).toISOString(), resendAfterSeconds: 60 };
            if (operation === "verify") return { ok: true, resetToken: "synthetic-layout-grant", expiresAt: new Date(Date.now() + 300000).toISOString() };
            throw new Error("Layout comparison must not save a PIN");
          };
          renderOtp(); await document.querySelector(".pin-logo").decode();
          const pin = geometry(".pin-card");
          if (Math.abs(login.width - pin.width) > 1 || JSON.stringify(login.padding) !== JSON.stringify(pin.padding)) throw new Error("PIN login uses the existing compact login card");
          if (!window.AlphaDesktopPinRecovery?.create) throw new Error("The actual PIN recovery module must be loaded");
          document.querySelector("[data-pin-help]").click();
          for (const number of [1, 2, 3]) {
            const dialog = document.querySelector(".pin-recovery-dialog");
            if (!dialog?.open || !dialog.matches(":modal")) throw new Error("Forgot PIN reference must use the actual native modal");
            await dialog.querySelector(".pin-recovery-logo").decode(); await document.fonts.ready;
            if (dialog.querySelector(".reset-step-count").textContent !== "STEP " + number + " OF 3") throw new Error("Correct PIN reference step");
            const recovery = geometry(".pin-recovery-dialog");
            if (recovery.top < 15 || recovery.bottom > innerHeight - 15 || recovery.height > innerHeight - 31) throw new Error("PIN reference stays within the viewport limit");
            recoveries.push(recovery);
            if (number < 3) {
              if (number === 2) dialog.querySelector("#pinRecoveryOtp").value = "012346";
              dialog.querySelector("#pinRecoveryForm").requestSubmit();
              await new Promise(resolve => setTimeout(resolve, 40));
            }
          }
          if (pinCalls !== 2) throw new Error("PIN reference uses only mocked send and verify calls");
          return { login, pin, recoveries };
        } finally {
          document.querySelector("[data-pin-recovery-back]")?.click();
          desktopPinRecoveryDialog?.close({ restoreFocus: false }); desktopPinRecoveryDialog = null;
          Object.assign(state, { firebase: previous.firebase, screen: previous.screen, pinConfigured: previous.pinConfigured, pinVerifying: previous.pinVerifying });
          activeAccountUid = previous.activeAccountUid; ensureFirebaseSession = previous.ensureFirebaseSession;
          AlphaFirebase.recoverStaffPin = previous.recoverStaffPin;
        }
      }).toString() + ")()");
      for (const number of [1, 2, 3]) {
        await win.webContents.executeJavaScript("(" + (async function (number, reference) {
          clearDesktopPasswordReset(); state.screen = "password-reset"; state.passwordResetEmail = "";
          toastRegion.innerHTML = "";
          desktopPasswordReset = { email: "synthetic.very.long.account.address.for.responsive.layout.testing@example.invalid",
            ...(number >= 2 ? { challengeToken: "synthetic-qa", expiresAt: new Date(Date.now() + 300000).toISOString(), resendAt: Date.now() + 60000 } : {}),
            ...(number === 3 ? { resetToken: "synthetic-qa-token" } : {}) };
          renderPasswordReset(); await document.querySelector(".password-reset-logo").decode();
          await document.fonts.ready;
          await new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(() => setTimeout(resolve, 80))));
          window.scrollTo({ top: 0, behavior: "instant" });
          const cardElement = document.querySelector(".reset-card"), card = cardElement.getBoundingClientRect(), step = document.querySelector(".reset-step-count");
          const content = cardElement.querySelector(".password-reset-content");
          content.scrollTop = 0;
          if (document.documentElement.scrollWidth > innerWidth || card.left < 15 || card.right > innerWidth - 15 || card.top < 15 || card.bottom > innerHeight - 15) throw new Error("Recovery must fit inside the same 16px viewport margins as Forgot PIN");
          const page = document.querySelector(".reset-page"), pageRect = page.getBoundingClientRect(), pageStyle = getComputedStyle(page);
          if (Math.abs(pageRect.top) > 1 || Math.abs(pageRect.height - innerHeight) > 1 || pageStyle.padding !== "16px") throw new Error("Recovery page fills the viewport with 16px padding");
          const cardStyle = getComputedStyle(cardElement);
          const padding = [cardStyle.paddingTop, cardStyle.paddingRight, cardStyle.paddingBottom, cardStyle.paddingLeft];
          const pinRecovery = reference.recoveries[number - 1];
          if (Math.abs(card.width - pinRecovery.width) > 1 || Math.abs(card.left - pinRecovery.left) > 1 || card.width > 438.5) throw new Error("Every password reset step matches actual Forgot PIN width and horizontal alignment: " + JSON.stringify({ viewport: [innerWidth, innerHeight], number, password: { width: card.width, left: card.left }, pinRecovery }));
          if (JSON.stringify(padding) !== JSON.stringify(["22px", "24px", "22px", "24px"]) || cardStyle.borderRadius !== pinRecovery.radius) throw new Error("Password recovery keeps compact consistent padding and its rounded card");
          if (cardStyle.maxHeight !== pinRecovery.maxHeight || cardStyle.overflowY !== "hidden" || getComputedStyle(content).overflowY !== "auto") throw new Error("All recovery steps fit their content and scroll only the form content when needed");
          const header = cardElement.querySelector(".password-reset-header").getBoundingClientRect();
          const footer = cardElement.querySelector(".reset-login-link").getBoundingClientRect();
          const bottomGap = card.bottom - footer.bottom;
          if (Math.abs(bottomGap - parseFloat(cardStyle.paddingBottom) - parseFloat(cardStyle.borderBottomWidth)) > 1) throw new Error("Every recovery step has only normal bottom padding without a blank panel area: " + bottomGap);
          if (number === 1) {
            const primaryRect = cardElement.querySelector(".reset-primary").getBoundingClientRect();
            const gap = footer.top - primaryRect.bottom;
            if (gap < 8 || gap > 16) throw new Error("Remembered your password stays just below Send OTP with a small gap: " + gap);
          }
          if (footer.top < card.top || footer.bottom > card.bottom || header.top < card.top || header.bottom > card.bottom) throw new Error("Recovery progress and Back to Login stay visible inside the shared frame");
          const photo = getComputedStyle(document.querySelector(".reset-page"), "::after");
          if (photo.display === "none" || !photo.backgroundImage.includes("clinic-login.jpg")) throw new Error("Reset retains the same clinic-photo backdrop as login");
          for (const element of document.querySelectorAll(".reset-subtitle, .reset-field, .reset-steps, .reset-primary")) {
            const rect = element.getBoundingClientRect();
            if (rect.left < card.left || rect.right > card.right) throw new Error("Reset controls stay inside the compact card");
          }
          const subtitle = cardElement.querySelector(".reset-subtitle");
          if (!subtitle?.textContent.trim() || subtitle.scrollWidth > subtitle.clientWidth + 1 || cardElement.querySelector(".reset-info-card, .reset-info-icon") || /Account email|Secure email code/.test(cardElement.innerText)) throw new Error("Clear instructions fit without an account-email heading or summary panel");
          if (number >= 2 && cardElement.innerText.includes(desktopPasswordReset.email)) throw new Error("The account email is not displayed in the recovery instructions");
          if (step.textContent !== "STEP " + number + " OF 3") throw new Error("Correct step shown");
          const tracks = [...document.querySelectorAll('.reset-step')].map(column => {
            const circle=column.querySelector('.reset-step-circle').getBoundingClientRect(), label=column.querySelector('.reset-step-label').getBoundingClientRect();
            return { x:circle.left+circle.width/2, y:circle.top+circle.height/2, labelX:label.left+label.width/2, labelY:label.top };
          });
          if (tracks.length!==3 || Math.abs((tracks[1].x-tracks[0].x)-(tracks[2].x-tracks[1].x))>1 || tracks.some(item=>Math.abs(item.x-item.labelX)>1 || Math.abs(item.y-tracks[0].y)>1 || Math.abs(item.labelY-tracks[0].labelY)>1)) throw new Error("Recovery numbers and labels must stay centered and evenly aligned");
          const connectors = [...cardElement.querySelectorAll(".reset-step-line:not(.spacer)")];
          if (connectors.length !== 4 || connectors.filter(line => line.classList.contains("complete")).length !== (number - 1) * 2) throw new Error("Visible connectors reflect completed recovery steps");
          for (const line of connectors) {
            const style = getComputedStyle(line), rect = line.getBoundingClientRect();
            if (style.visibility !== "visible" || rect.height < 4 || rect.width <= 0 || style.borderRadius !== "0px" || style.backgroundColor !== (line.classList.contains("complete") ? "rgb(15, 143, 130)" : "rgb(99, 136, 126)")) throw new Error("Each connector has flat, visible ends with distinct completed and pending colors");
          }
          const columns = [...cardElement.querySelectorAll(".reset-step")];
          for (let index = 0; index < columns.length - 1; index++) {
            const right = columns[index].querySelector(".reset-step-line:last-child").getBoundingClientRect();
            const left = columns[index + 1].querySelector(".reset-step-line:first-child").getBoundingClientRect();
            const from = columns[index].querySelector(".reset-step-circle").getBoundingClientRect();
            const to = columns[index + 1].querySelector(".reset-step-circle").getBoundingClientRect();
            if (Math.abs(right.right - left.left) > 0.1 || Math.abs(right.top - left.top) > 0.1 || Math.abs(right.height - left.height) > 0.1 || Math.abs(right.left - from.right) > 0.1 || Math.abs(left.right - to.left) > 0.1 || Math.abs(right.top + right.height / 2 - (from.top + from.height / 2)) > 0.1) throw new Error("Step connectors form a continuous straight line from circle to circle without a midpoint cut");
          }
          const spacers = [...cardElement.querySelectorAll(".reset-step-line.spacer")];
          if (spacers.length !== 2 || spacers.some(line => getComputedStyle(line).visibility !== "hidden")) throw new Error("Outer progress spacers stay hidden");
          const primary = getComputedStyle(document.querySelector(".reset-primary"));
          if (primary.backgroundColor !== reference.login.primaryBackground || primary.color !== reference.login.primaryColor || primary.boxShadow !== "none" || primary.minHeight !== "48px") throw new Error("Password recovery primary buttons match Sign In's colors and retain their compact size");
          for (const input of document.querySelectorAll('.reset-field input')) {
            const inputStyle = getComputedStyle(input), rect = input.getBoundingClientRect(), wrap = input.parentElement.getBoundingClientRect();
            if (input.matches(".recovery-code-input")) {
              const entry = input.closest("[data-code-entry]"), slots = [...entry.querySelectorAll(".pin-slot")];
              if (slots.length !== 6 || rect.width > 304.5 || rect.height < 28 || rect.height > 50 || Math.abs(rect.height - wrap.height) > 0.1 || inputStyle.opacity !== "0" || input.autocomplete !== "one-time-code" || entry.querySelector(".pin-slots").getAttribute("aria-hidden") !== "true") throw new Error("OTP uses six responsive login-style boxes with one accessible input");
              for (const slot of slots) {
                const box = slot.getBoundingClientRect(), style = getComputedStyle(slot);
                if (Math.abs(box.width - box.height) > 0.1 || box.left < card.left || box.right > card.right || style.backgroundColor !== "rgb(255, 255, 255)" || style.borderRadius !== "4px") throw new Error("OTP boxes stay square, evenly sized and inside the recovery card");
              }
              continue;
            }
            const usableWidth = rect.width - parseFloat(inputStyle.paddingLeft) - parseFloat(inputStyle.paddingRight) - parseFloat(inputStyle.borderLeftWidth) - parseFloat(inputStyle.borderRightWidth);
            if (inputStyle.backgroundColor !== "rgb(231, 248, 246)" || parseInt(inputStyle.paddingLeft) < 52 || Math.abs(rect.height - 50) > 1) throw new Error("All password recovery fields retain mint styling, icon spacing and a compact 50px height");
            if (rect.left < wrap.left - 1 || rect.right > wrap.right + 1 || rect.left < card.left || rect.right > card.right || usableWidth < 90) throw new Error("All recovery fields fit inside the card with usable text space, including narrow windows");
          }
          for (const control of content.querySelectorAll('input:not([type="hidden"]), button')) {
            if (control.matches('[data-toggle-password]')) {
              const wrap = control.closest('.input-wrap').getBoundingClientRect();
              const geometry = () => [control, control.querySelector('svg')].map(node => {
                const rect = node.getBoundingClientRect();
                return { x: rect.left - wrap.left, y: rect.top - wrap.top, width: rect.width, height: rect.height,
                  centerOffset: rect.top + rect.height / 2 - wrap.top - wrap.height / 2 };
              });
              const before = geometry(); control.disabled = true;
              const busy = geometry(); control.disabled = false;
              const after = geometry();
              for (const rects of [before, busy, after]) rects.forEach((rect, index) => {
                if (Math.abs(rect.centerOffset) > 0.5 || Object.keys(rect).some(key => Math.abs(rect[key] - before[index][key]) > 0.5)) throw new Error('Password eye buttons and icons remain centered without shifting when Save disables them at every viewport');
              });
            }
            control.scrollIntoView({ block: "nearest", behavior: "instant" });
            const rect = control.getBoundingClientRect(), viewport = content.getBoundingClientRect();
            if (rect.top < viewport.top - 1 || rect.bottom > viewport.bottom + 1 || rect.left < card.left || rect.right > card.right) throw new Error("Every recovery field and button stays reachable inside the content area");
          }
          const footerAfter = cardElement.querySelector(".reset-login-link").getBoundingClientRect();
          if (Math.abs(footerAfter.top - footer.top) > 1 || Math.abs(cardElement.querySelector(".password-reset-header").getBoundingClientRect().top - header.top) > 1) throw new Error("Scrolling form content must not move the step header or login footer");
          content.scrollTop = 0;
        }).toString() + ")(" + number + "," + JSON.stringify(reference) + ")");
        await win.webContents.executeJavaScript("new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(() => setTimeout(resolve, 80))))");
        fs.writeFileSync(path.join(output, "step-" + number + "-" + width + (width === 320 && height === 640 ? "-640" : "") + ".png"), (await win.webContents.capturePage()).toPNG());
        await win.webContents.executeJavaScript("document.querySelector('[data-return-login]').scrollIntoView({block:'end',behavior:'instant'}); new Promise(resolve=>setTimeout(resolve,30))");
        assert.equal(await win.webContents.executeJavaScript("(() => { const action = document.querySelector('[data-return-login]').getBoundingClientRect(), card = document.querySelector('.reset-card').getBoundingClientRect(); return action.top >= card.top - 1 && action.bottom <= card.bottom + 1 && action.bottom <= innerHeight - 15; })()"), true, "Bottom action must remain reachable inside the card by scrolling");
      }
    }
    await win.webContents.executeJavaScript("clearDesktopPasswordReset();");
    console.log("PASS: All password recovery steps fit their content without account-email panels at 320-1366px. Instructions, fields and buttons fit or scroll safely. Required email handling, OTP, resend, password checks, masking, success and stale-response protection remain unchanged. No live email/data.");
  } finally { if (!win.isDestroyed()) win.destroy(); }
}).then(() => app.quit()).catch(error => { console.error(error); app.exit(1); });
