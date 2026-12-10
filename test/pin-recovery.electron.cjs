// Actual renderer, owned synthetic identity and mocked API only. Never sends email.
const { app, BrowserWindow } = require("electron");
const assert = require("node:assert/strict"), fs = require("node:fs"), path = require("node:path");
app.disableHardwareAcceleration();
app.whenReady().then(async () => {
  const win = new BrowserWindow({ show: false, width: 1024, height: 900,
    webPreferences: { sandbox: true, contextIsolation: true, nodeIntegration: false, backgroundThrottling: false, offscreen: true, partition: "pin-recovery-ui-test-" + process.pid } });
  win.webContents.session.webRequest.onBeforeRequest((details, callback) => callback({ cancel: !/^(file|data):/.test(details.url) }));
  const evaluate = (fn, argument) => win.webContents.executeJavaScript("(" + fn.toString() + ")(" + JSON.stringify(argument) + ")");
  try {
    await win.loadFile(path.join(__dirname, "../src/index.html"));
    const result = await evaluate(async () => {
      const check = (condition, message) => { if (!condition) throw new Error(message); };
      const pause = () => new Promise(resolve => setTimeout(resolve, 40));
      document.querySelector("#introSplash")?.remove();
      const errors = []; window.addEventListener("error", event => errors.push(event.message));
      let now = Date.now(), unlocked = 0, deferredSend = true, pendingSend, deferredConfirm = false, pendingConfirm, resendFailure = false;
      Date.now = () => now;
      activeAccountUid = "recovery-synthetic-admin";
      Object.assign(state, { screen: "otp", role: "admin", pinConfigured: true, pinVerifying: false,
        firebase: { uid: activeAccountUid, email: "staff@example.invalid", name: "Synthetic Staff", idToken: "synthetic-id-token", refreshToken: "synthetic-refresh-token", expiresAt: now + 3600000 } });
      ensureFirebaseSession = async () => true;
      refreshCanonicalOwnProfile = async () => {}; loadFirebaseData = async () => true;
      startSession = () => { unlocked++; state.screen = "app"; };
      AlphaFirebase.friendlyError = error => error.message || String(error);
      const calls = [];
      AlphaFirebase.recoverStaffPin = async (idToken, step, payload) => {
        check(idToken === "synthetic-id-token", "Recovery uses the current authenticated account");
        calls.push({ step, payload: { ...payload } });
        check(payload.email === "staff@example.invalid", "Every recovery call is bound to the account email, not editable recipient input");
        if (step === "send") {
          if (resendFailure) { const error = new Error("Please wait 5 seconds before requesting another OTP."); error.code = "AUTH_CODE_COOLDOWN"; error.resendAfterSeconds = 5; throw error; }
          if (deferredSend) return new Promise(resolve => { pendingSend = resolve; });
          return { ok: true, challengeToken: "synthetic-recovery-challenge-" + calls.length, expiresAt: new Date(now + 300000).toISOString(), resendAfterSeconds: 2 };
        }
        if (step === "verify") {
          if (payload.code !== "012346") { const error = new Error("Incorrect OTP. Please try again."); error.code = "AUTH_CODE_INCORRECT"; throw error; }
          return { ok: true, resetToken: "synthetic-recovery-reset-grant", expiresAt: new Date(now + 300000).toISOString() };
        }
        check(step === "confirm" && payload.resetToken === "synthetic-recovery-reset-grant", "Only verified opaque reset grant authorizes replacement");
        check(payload.pin === "039182" && payload.confirmPin === payload.pin, "New six-digit PIN and confirmation are sent exactly");
        if (deferredConfirm) return new Promise(resolve => { pendingConfirm = resolve; });
        return { ok: true, configured: true };
      };
      const dialog = () => document.querySelector(".pin-recovery-dialog[open]");
      let normalPinTint;
      const checkPinBackground = () => check(getComputedStyle(document.querySelector(".pin-page"), "::before").backgroundColor === normalPinTint, "Normal PIN-page background tint is unchanged");
      const normalBackdrop = () => {
        const backdrop = getComputedStyle(dialog(), "::backdrop");
        const page = document.querySelector(".pin-page"), photo = getComputedStyle(page, "::after");
        check(backdrop.backgroundColor === getComputedStyle(page).backgroundColor && backdrop.backgroundColor === "rgb(12, 85, 76)", "Recovery uses the same opaque fallback as normal login and conceals the original PIN card");
        check(backdrop.backgroundImage.includes("linear-gradient(") && backdrop.backgroundImage.includes(normalPinTint) && /url\("[^"]*\/assets\/clinic-login\.jpg"\)/.test(backdrop.backgroundImage), "Recovery uses the normal authentication photo and single tint");
        check(!backdrop.backgroundImage.includes("rgba(212, 244, 237"), "Recovery has no added bright mint wash");
        check(backdrop.filter === photo.filter && backdrop.transform === photo.transform, "Recovery photo matches normal login blur and scale");
      };
      const type = (id, value) => { const input = document.getElementById(id); check(input, "Input exists: " + id); input.value = value; input.dispatchEvent(new Event("input", { bubbles: true })); };
      const submit = () => document.querySelector("#pinRecoveryForm").requestSubmit();
      const back = () => { dialog().querySelector("[data-pin-recovery-back]").click(); checkPinBackground(); };
      const step = number => {
        normalBackdrop();
        const circles = dialog().querySelectorAll(".reset-step-circle");
        check(circles.length === 3 && dialog().querySelector(".reset-step-counter").textContent.includes("STEP " + number + " OF 3"), "Recovery shows its numbered step " + number);
      };
      const advance = milliseconds => { now += milliseconds; window.dispatchEvent(new Event("focus")); document.dispatchEvent(new Event("visibilitychange")); };
      renderOtp();
      normalPinTint = getComputedStyle(document.querySelector(".pin-page"), "::before").backgroundColor;
      check(normalPinTint === "rgba(4, 42, 42, 0.56)", "Regular PIN login retains its original background tint");
      // Recovery must also invalidate a PIN verification already in flight.
      let finishOldPin;
      AlphaFirebase.verifyStaffTwoFactor = () => new Promise(resolve => { finishOldPin = resolve; });
      type("staffLoginPin", "012346"); await pause();
      check(state.pinVerifying && finishOldPin, "Synthetic old PIN verification is pending");
      document.querySelector("[data-pin-help]").click();
      check(dialog()?.matches(":modal") && document.querySelector("#otpForm").inert, "Forgot PIN opens a real modal and disables entry behind it");
      const originalTheme = document.documentElement.getAttribute("data-theme");
      document.documentElement.setAttribute("data-theme", "dark"); normalBackdrop(); checkPinBackground();
      if (originalTheme === null) document.documentElement.removeAttribute("data-theme"); else document.documentElement.setAttribute("data-theme", originalTheme);
      finishOldPin({ deviceId: "synthetic-device", sessionId: "synthetic-session" }); await pause();
      check(state.screen === "otp" && unlocked === 0 && dialog(), "Old successful PIN reply cannot bypass open recovery");
      check(!/ask your alphastar administrator/i.test(dialog().textContent), "Administrator-only advice is replaced by self-service recovery");
      check(!dialog().querySelector(".reset-info-card") && dialog().querySelector(".reset-subtitle").textContent.includes("clinic account email"), "PIN recovery keeps a simple instruction without the old account-email summary panel");
      const accountEmail = dialog().querySelector('#pinRecoveryEmail');
      check(accountEmail?.readOnly && accountEmail.type === "email" && accountEmail.value === "staff@example.invalid" && accountEmail.labels.length === 1 && calls.length === 0, "The signed-in email is shown read-only and opening never sends an OTP");
      accountEmail.value = "another@example.invalid";
      check(!dialog().querySelector("[data-code-entry]"), "Email-only Step 1 is not changed into a numeric field");
      step(1); submit(); await pause(); submit();
      check(calls.length === 1 && dialog().querySelector('button[type="submit"]').disabled, "Double Send OTP cannot issue duplicate requests");
      pendingSend({ ok: true, challengeToken: "synthetic-recovery-first", expiresAt: new Date(now + 300000).toISOString(), resendAfterSeconds: 2 });
      deferredSend = false; await pause(); step(2);
      check(Object.keys(calls[0].payload).join() === "email", "Send submits only canonical email, no password, old PIN or arbitrary account ID");
      check(dialog().querySelector("[data-pin-recovery-resend]").disabled, "Resend starts with the backend cooldown");
      type("pinRecoveryOtp", "0a12b"); check(document.getElementById("pinRecoveryOtp").value === "012", "OTP keeps leading zero and numeric characters only");
      const otpInput = document.getElementById("pinRecoveryOtp"), otpEntry = otpInput.closest("[data-code-entry]");
      check(otpEntry.querySelectorAll(".pin-slot").length === 6 && [...otpEntry.querySelectorAll(".pin-slot")].map(slot => slot.textContent).join("") === "012", "Recovery OTP digits appear in six login-style boxes");
      otpInput.setSelectionRange(0, otpInput.value.length);
      const pastedCode = new Event("paste", { bubbles: true, cancelable: true });
      Object.defineProperty(pastedCode, "clipboardData", { value: { getData: () => "0 1-2a346" } });
      const beforePaste = calls.length; otpInput.dispatchEvent(pastedCode);
      check(otpInput.value === "012346" && [...otpEntry.querySelectorAll(".pin-slot")].map(slot => slot.textContent).join("") === "012346" && calls.length === beforePaste, "Formatted OTP paste fills the boxes without submitting recovery");
      type("pinRecoveryOtp", "654321"); submit(); await pause(); step(2);
      check(otpEntry.querySelectorAll(".filled").length === 0 && [...otpEntry.querySelectorAll(".pin-slot")].every(slot => !slot.textContent), "Wrong OTP clears all visible digit boxes");
      check(/incorrect/i.test(document.getElementById("pinRecoveryError").textContent), "Wrong OTP stays in verification with a helpful error");
      check(calls.at(-1).payload.challengeToken === "synthetic-recovery-first", "Verification is bound to the issued challenge");
      advance(2000); check(!dialog().querySelector("[data-pin-recovery-resend]").disabled, "Resume updates resend availability from wall-clock time");
      resendFailure = true; dialog().querySelector("[data-pin-recovery-resend]").click(); await pause();
      check(dialog().querySelector("[data-pin-recovery-resend]").disabled, "Failed resend applies server retry cooldown");
      type("pinRecoveryOtp", "654321"); submit(); await pause();
      check(calls.at(-1).payload.challengeToken === "synthetic-recovery-first", "Failed resend does not discard the existing challenge");
      resendFailure = false; advance(5000); dialog().querySelector("[data-pin-recovery-resend]").click(); await pause();
      check(document.getElementById("pinRecoveryOtp").value === "", "Successful resend clears the superseded OTP");
      advance(300000); const beforeExpired = calls.length;
      check(/expired/i.test(document.getElementById("pinRecoveryExpiry").textContent), "Returning after OTP expiry displays the expired state");
      type("pinRecoveryOtp", "012346"); submit(); await pause();
      check(calls.length === beforeExpired && !document.getElementById("pinRecoveryNewPin"), "Forced submit cannot bypass expired OTP");
      dialog().querySelector("[data-pin-recovery-resend]").click(); await pause();
      type("pinRecoveryOtp", "012346"); submit(); await pause(); step(3);
      const verifiedCall = calls.findLast(call => call.step === "verify");
      check(Object.keys(verifiedCall.payload).sort().join() === "challengeToken,code,email", "OTP verification payload is minimal");
      check(document.getElementById("pinRecoveryNewPin").type === "password" && document.getElementById("pinRecoveryConfirmPin").type === "password", "Both new PIN entries are masked");
      type("pinRecoveryNewPin", "123"); type("pinRecoveryConfirmPin", "123");
      check(dialog().querySelectorAll("[data-code-entry]").length === 2 && [...dialog().querySelectorAll("[data-code-entry]")].every(entry => entry.querySelectorAll(".filled").length === 3 && [...entry.querySelectorAll(".pin-slot")].every(slot => !slot.textContent)), "Create and Confirm PIN each have six boxes that show masked dots, never PIN digits");
      const beforeInvalid = calls.length; submit(); await pause();
      check(calls.length === beforeInvalid, "Short PIN cannot call confirmation API");
      type("pinRecoveryNewPin", "039182"); type("pinRecoveryConfirmPin", "039183"); submit(); await pause();
      check(calls.length === beforeInvalid && /match/i.test(document.getElementById("pinRecoveryError").textContent), "Mismatched PIN cannot change the account");
      type("pinRecoveryConfirmPin", "039182");
      const newEye = dialog().querySelector('[data-pin-recovery-eye="pinRecoveryNewPin"]');
      const confirmEye = dialog().querySelector('[data-pin-recovery-eye="pinRecoveryConfirmPin"]');
      const shownDigits = id => [...document.getElementById(id).closest('[data-code-entry]').querySelectorAll('.pin-slot')].map(slot => slot.textContent).join('');
      check(newEye && confirmEye && newEye.querySelector('svg') && confirmEye.querySelector('svg'), 'Each Step 3 PIN has a locally rendered visibility icon');
      newEye.click();
      check(document.getElementById('pinRecoveryNewPin').type === 'text' && shownDigits('pinRecoveryNewPin') === '039182' && shownDigits('pinRecoveryConfirmPin') === '', 'New PIN can be shown independently without revealing confirmation');
      check(getComputedStyle(document.getElementById('pinRecoveryNewPin').closest('[data-code-entry]').querySelector('.filled'), '::before').display === 'none', 'Revealed PIN digits have no masked dots over them');
      confirmEye.click(); newEye.click();
      check(shownDigits('pinRecoveryNewPin') === '' && shownDigits('pinRecoveryConfirmPin') === '039182' && confirmEye.getAttribute('aria-pressed') === 'true', 'Confirmation has its own show/hide state');
      deferredConfirm = true; submit(); await pause();
      check(!dialog().querySelector('[role="alertdialog"]') && calls.length === beforeInvalid + 1, 'Save calls the API directly and shows no premature success or extra Yes/No confirmation');
      check(newEye.disabled && confirmEye.disabled && document.getElementById('pinRecoveryNewPin').disabled, 'Saving disables visibility controls and numeric inputs');
      const beforeDuplicate = calls.length; submit(); newEye.click(); await pause();
      check(calls.length === beforeDuplicate && shownDigits('pinRecoveryNewPin') === '', 'Busy Save cannot duplicate or reveal the masked PIN');
      pendingConfirm({ ok: true, configured: true }); deferredConfirm = false; await pause();
      const success = dialog().querySelector('[role="alertdialog"]'), continueButton = dialog().querySelector('[data-pin-recovery-continue]');
      check(success && success.querySelectorAll('button').length === 1 && continueButton.textContent === 'Continue' && document.activeElement === continueButton, 'Successful save opens the in-card result with one focused Continue button');
      check(dialog().querySelector('.pin-recovery-content').inert && dialog().querySelector('.pin-recovery-header').inert, 'Success popup prevents interaction with the cleared underlying step');
      continueButton.dispatchEvent(new KeyboardEvent('keydown', { key: 'Tab', bubbles: true, cancelable: true }));
      check(document.activeElement === continueButton, 'Tab stays on Continue inside the Step 3 popup');
      continueButton.dispatchEvent(new KeyboardEvent('keydown', { key: 'Tab', shiftKey: true, bubbles: true, cancelable: true }));
      check(document.activeElement === continueButton, 'Shift+Tab stays inside the popup');
      const confirmedCall = calls.find(call => call.step === "confirm");
      check(Object.keys(confirmedCall.payload).sort().join() === "confirmPin,email,pin,resetToken", "Confirmation uses the grant and new PIN, never resends an OTP or password");
      check(state.screen === "otp" && unlocked === 0 && state.pinConfigured === true && dialog(), "Successful reset remains locked until new PIN is entered");
      check([...dialog().querySelectorAll('input')].every(input => !input.value && input.disabled) && !document.getElementById('pinRecoveryOtp'), 'Success clears all PIN values and retains only disabled blank Step 3 fields behind the popup');
      normalBackdrop();
      continueButton.click(); check(!dialog() && !document.querySelector("#otpForm").inert && document.activeElement.id === "staffLoginPin", "Continue returns to PIN login and restores immediate typing");
      check(document.getElementById("staffLoginPin").value === "", "Returning does not prefill or expose the replacement PIN");
      // Native Escape cancels completely, and a late send reply cannot reopen a new flow.
      deferredSend = true; document.querySelector("[data-pin-help]").click(); submit(); await pause();
      dialog().dispatchEvent(new Event("cancel", { cancelable: true }));
      check(!dialog() && !document.querySelector("#otpForm").inert, "Escape closes recovery and re-enables the locked PIN form");
      checkPinBackground();
      document.querySelector("[data-pin-help]").click();
      pendingSend({ ok: true, challengeToken: "synthetic-recovery-stale", expiresAt: new Date(now + 300000).toISOString() }); await pause(); step(1);
      check(!document.getElementById("pinRecoveryOtp"), "Canceled send reply cannot advance a newly opened recovery flow");
      back();
      // Changing account during a request must discard its reply rather than mutate that account.
      document.querySelector("[data-pin-help]").click(); submit(); await pause();
      const configuredBefore = state.pinConfigured;
      state.firebase = { ...state.firebase, uid: "different-synthetic-owner", email: "other@example.invalid" };
      pendingSend({ ok: true, challengeToken: "synthetic-recovery-wrong-owner", expiresAt: new Date(now + 300000).toISOString() }); await pause();
      check(!document.getElementById("pinRecoveryOtp") && state.pinConfigured === configuredBefore, "Late recovery reply cannot target a changed account");
      if (dialog()) back();
      state.firebase = { ...state.firebase, uid: activeAccountUid, email: "staff@example.invalid" }; deferredSend = false;
      // Full logout also invalidates pending recovery callbacks.
      document.querySelector("[data-pin-help]").click(); deferredSend = true; submit(); await pause();
      clearAppSession(); clearFirebaseSession(); state.screen = "login"; render();
      pendingSend({ ok: true, challengeToken: "synthetic-recovery-after-logout", expiresAt: new Date(now + 300000).toISOString() }); await pause();
      check(state.screen === "login" && !dialog() && !document.getElementById("pinRecoveryOtp"), "Logout cannot be undone by a recovery callback");
      const stored = JSON.stringify({ local: { ...localStorage }, session: { ...sessionStorage } });
      for (const secret of ["039182", "synthetic-recovery-reset-grant", "synthetic-recovery-first", "synthetic-recovery-stale", "synthetic-recovery-after-logout"]) check(!stored.includes(secret), "Recovery secret never enters browser storage: " + secret);
      // Retained idle-lock workspace remains hidden and the exact form survives recovery.
      activeAccountUid = "recovery-synthetic-admin";
      Object.assign(state, { screen: "app", page: "inventory", role: "admin", subview: "form", selectedId: null, filter: "all", formDirty: false, pinConfigured: true,
        firebase: { uid: activeAccountUid, email: "staff@example.invalid", name: "Synthetic Staff", idToken: "synthetic-id-token", refreshToken: "synthetic-refresh-token", expiresAt: now + 3600000, desktopTwoFactor: true } });
      Object.assign(data.adminProfile, { name: "Synthetic Staff", email: "staff@example.invalid" });
      startRealtimeSync = () => {}; render(); await pause();
      const medicine = document.getElementById("medicineName"); check(medicine, "Synthetic retained form exists"); medicine.value = "Retain this synthetic draft"; medicine.dispatchEvent(new Event('input', { bubbles: true }));
      lockDesktopWorkspace(); document.querySelector("[data-pin-help]").click();
      check(state.screen === "pin-lock" && dialog() && app.inert && getComputedStyle(app).display === "none", "Recovery works above idle lock without exposing workspace");
      check(document.getElementById("medicineName") === medicine && medicine.value === "Retain this synthetic draft", "Opening recovery retains original draft DOM");
      back(); check(state.screen === "pin-lock" && document.getElementById("medicineName") === medicine, "Cancel recovery never unlocks or rebuilds the draft");
      AlphaFirebase.verifyStaffTwoFactor = async (_, __, pin) => { check(pin === "039182", "Only replacement PIN is used after recovery"); return { deviceId: "synthetic-device", sessionId: "synthetic-session" }; };
      type("staffLoginPin", "039182"); await pause();
      check(state.screen === "app" && state.page === "dashboard" && !document.getElementById("medicineName"), "Actual idle PIN verification returns to Dashboard after recovery");
      check(Object.values(readFormDraftStore()).some(draft => draft.values.name === "Retain this synthetic draft"), "Recovery and Dashboard return keep the ordinary medicine draft saved");
      check(errors.length === 0, errors.join("; "));
      // Helpers keep screenshots on the real flow without bypassing any modal handlers.
      window.__pinRecoveryQa = { check, pause, dialog, type, submit, back, step,
        open: async number => {
          document.querySelector("#desktopPinLockRoot")?.remove(); document.body.classList.remove("desktop-pin-locked");
          for (const root of [app, modalRoot, toastRegion]) { root.inert = false; root.classList.remove("pin-workspace-hidden"); root.removeAttribute("aria-hidden"); }
          desktopIdleGuard.stop(); deferredSend = false;
          state.screen = "otp"; state.firebase.email = "staff@example.invalid"; state.pinConfigured = true; renderOtp();
          document.querySelector("[data-pin-help]").click();
          if (number >= 2) { submit(); await pause(); }
          if (number === 3) { type("pinRecoveryOtp", "012346"); submit(); await pause(); }
          step(number); await document.fonts.ready; await pause();
        } };
      return { apiCalls: calls.length, errors: errors.length };
    });
    assert.ok(result.apiCalls >= 11); assert.equal(result.errors, 0);
    const output = path.join(__dirname, "../out/pin-recovery-qa"); fs.mkdirSync(output, { recursive: true });
    for (const [width, height] of [[1024, 900], [1366, 700], [860, 620], [390, 844], [320, 640]]) {
      win.setContentSize(width, height);
      for (const number of [1, 2, 3]) {
        await evaluate(async number => {
          const qa = window.__pinRecoveryQa; await qa.open(number);
          const dialog = qa.dialog(), rect = dialog.getBoundingClientRect();
          const content = dialog.querySelector(".pin-recovery-content"), header = dialog.querySelector(".pin-recovery-header").getBoundingClientRect(), footer = dialog.querySelector(".pin-recovery-actions").getBoundingClientRect();
          const signIn = document.createElement("button"); signIn.className = "btn btn-teal"; signIn.hidden = true; document.body.append(signIn);
          const signInStyle = getComputedStyle(signIn), primary = getComputedStyle(dialog.querySelector(".reset-primary"));
          qa.check(primary.backgroundColor === signInStyle.backgroundColor && primary.color === signInStyle.color, "PIN recovery primary buttons use the same background and text colors as Sign In");
          signIn.remove();
          content.scrollTop = 0;
          qa.check(dialog.matches(":modal") && rect.width <= 438.5 && rect.left >= 0 && rect.right <= innerWidth + 1 && rect.top >= 0 && rect.bottom <= innerHeight + 1, "Compact native dialog fits viewport " + innerWidth + " at step " + number);
          qa.check(getComputedStyle(dialog).overflowY === "hidden" && getComputedStyle(content).overflowY === "auto", "All PIN recovery steps fit content and only form content scrolls when necessary");
          const style = getComputedStyle(dialog), bottomGap = rect.bottom - footer.bottom;
          qa.check(Math.abs(bottomGap - parseFloat(style.paddingBottom) - parseFloat(style.borderBottomWidth)) <= 1, "All steps have only normal bottom padding without a blank panel area");
          if (number === 1) {
            const gap = footer.top - dialog.querySelector('.reset-primary').getBoundingClientRect().bottom;
            qa.check(gap >= 8 && gap <= 16, "Back to PIN login follows Send OTP with a small gap");
          }
          qa.check(document.documentElement.scrollWidth <= innerWidth && dialog.scrollWidth <= dialog.clientWidth + 1 && content.scrollWidth <= content.clientWidth + 1, "No document, dialog or form-content horizontal overflow");
          const tracks = [...dialog.querySelectorAll(".reset-step")].map(column => {
            const circle = column.querySelector(".reset-step-circle").getBoundingClientRect(), label = column.querySelector(".reset-step-label").getBoundingClientRect();
            return { x: circle.left + circle.width / 2, y: circle.top + circle.height / 2, labelX: label.left + label.width / 2, labelTop: label.top };
          });
          qa.check(tracks.length === 3 && Math.abs((tracks[1].x - tracks[0].x) - (tracks[2].x - tracks[1].x)) <= 1 && tracks.every(item => Math.abs(item.x - item.labelX) <= 1 && Math.abs(item.y - tracks[0].y) <= 1 && Math.abs(item.labelTop - tracks[0].labelTop) <= 1), "Step numbers and labels are evenly aligned");
          const connectors = [...dialog.querySelectorAll(".reset-step-line:not(.spacer)")];
          qa.check(connectors.length === 4 && connectors.filter(line => line.classList.contains("complete")).length === (number - 1) * 2, "Visible connectors reflect completed recovery steps");
          for (const line of connectors) {
            const style = getComputedStyle(line), rect = line.getBoundingClientRect();
            qa.check(style.visibility === "visible" && rect.height >= 4 && rect.width > 0 && style.borderRadius === "0px" && style.backgroundColor === (line.classList.contains("complete") ? "rgb(15, 143, 130)" : "rgb(99, 136, 126)"), "Each connector has flat, visible ends with distinct completed and pending colors");
          }
          const columns = [...dialog.querySelectorAll(".reset-step")];
          for (let index = 0; index < columns.length - 1; index++) {
            const right = columns[index].querySelector(".reset-step-line:last-child").getBoundingClientRect();
            const left = columns[index + 1].querySelector(".reset-step-line:first-child").getBoundingClientRect();
            const from = columns[index].querySelector(".reset-step-circle").getBoundingClientRect();
            const to = columns[index + 1].querySelector(".reset-step-circle").getBoundingClientRect();
            qa.check(Math.abs(right.right - left.left) <= 0.1 && Math.abs(right.top - left.top) <= 0.1 && Math.abs(right.height - left.height) <= 0.1 && Math.abs(right.left - from.right) <= 0.1 && Math.abs(left.right - to.left) <= 0.1 && Math.abs(right.top + right.height / 2 - (from.top + from.height / 2)) <= 0.1, "Step connectors form a continuous straight line from circle to circle without a midpoint cut");
          }
          const spacers = [...dialog.querySelectorAll(".reset-step-line.spacer")];
          qa.check(spacers.length === 2 && spacers.every(line => getComputedStyle(line).visibility === "hidden"), "Outer progress spacers stay hidden");
          const subtitle = dialog.querySelector(".reset-subtitle");
          qa.check(subtitle?.textContent.trim() && subtitle.scrollWidth <= subtitle.clientWidth + 1 && !dialog.querySelector(".reset-info-card, .reset-info-icon") && !/Account email|staff@example.invalid/.test(dialog.innerText), "Simple instructions fit without an account-email heading, address or summary panel");
          const accountEmail = dialog.querySelector("#pinRecoveryEmail");
          if (number === 1) {
            const style = getComputedStyle(accountEmail), emailRect = accountEmail.getBoundingClientRect(), icon = accountEmail.parentElement.querySelector("svg");
            qa.check(accountEmail.readOnly && accountEmail.value === "staff@example.invalid" && accountEmail.labels.length === 1 && Math.abs(emailRect.height - 50) <= 1 && style.backgroundColor === "rgb(231, 248, 246)" && style.borderRadius === "16px" && parseFloat(style.paddingLeft) >= 52 && icon?.getBoundingClientRect().width === 20, "Step 1's email field matches Forgot Password's mint field, envelope icon and compact sizing");
          } else qa.check(!accountEmail, "The email field appears only in Step 1, not beside OTP or new PIN fields");
          for (const element of dialog.querySelectorAll(".reset-subtitle, .reset-field, .reset-steps, .reset-primary")) {
            if (getComputedStyle(element).display === 'contents') continue;
            const child = element.getBoundingClientRect(); qa.check(child.left >= rect.left && child.right <= rect.right + 1, "Recovery controls stay within card");
          }
          const inputs = [...dialog.querySelectorAll(".reset-field input")].map(input => input.getBoundingClientRect());
          qa.check(inputs.every(input => Math.abs(input.left - inputs[0].left) <= 1 && Math.abs(input.width - inputs[0].width) <= 1 && input.height >= 28 && input.height <= 50), "OTP and PIN fields align consistently and fit the responsive square boxes");
          qa.check(dialog.querySelectorAll("[data-code-entry]").length === (number === 1 ? 0 : number === 2 ? 1 : 2), "Only OTP and new PIN fields use the six-box layout");
          for (const entry of dialog.querySelectorAll("[data-code-entry]")) {
            const input = entry.querySelector("input"), slots = [...entry.querySelectorAll(".pin-slot")], inputRect = input.getBoundingClientRect();
            qa.check(slots.length === 6 && inputRect.width <= 304.5 && getComputedStyle(input).opacity === "0" && entry.querySelector(".pin-slots").getAttribute("aria-hidden") === "true", "Six visual boxes retain one accessible responsive input");
            for (const slot of slots) {
              const box = slot.getBoundingClientRect(), style = getComputedStyle(slot);
              qa.check(Math.abs(box.width - box.height) <= 0.1 && box.left >= rect.left && box.right <= rect.right + 1 && style.backgroundColor === "rgb(255, 255, 255)" && style.borderRadius === "4px", "OTP and PIN boxes match login's square style and fit the recovery card");
            }
          }
          for (const control of content.querySelectorAll("input, button")) {
            control.scrollIntoView({ block: "nearest", behavior: "instant" });
            const controlRect = control.getBoundingClientRect(), contentRect = content.getBoundingClientRect();
            qa.check(controlRect.top >= contentRect.top - 1 && controlRect.bottom <= contentRect.bottom + 1 && controlRect.left >= rect.left && controlRect.right <= rect.right + 1, "Every OTP/PIN field and recovery button remains reachable inside the form content");
          }
          qa.check(Math.abs(dialog.querySelector(".pin-recovery-header").getBoundingClientRect().top - header.top) <= 1 && Math.abs(dialog.querySelector(".pin-recovery-actions").getBoundingClientRect().top - footer.top) <= 1, "Scrolling fields does not move the step header or Back button");
          const back = dialog.querySelector("[data-pin-recovery-back]"); back.scrollIntoView({ block: "center", behavior: "instant" });
          const close = back.getBoundingClientRect(); qa.check(close.top >= 0 && close.bottom <= innerHeight + 1, "Cancel is reachable by scrolling at every viewport");
          content.scrollTop = 0;
          await new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(() => setTimeout(resolve, 60))));
        }, number);
        fs.writeFileSync(path.join(output, "pin-recovery-step" + number + "-" + width + ".png"), (await win.webContents.capturePage()).toPNG());
        if (number === 3) {
          await evaluate(async () => {
            const qa = window.__pinRecoveryQa, dialog = qa.dialog();
            const eyes = [...dialog.querySelectorAll('[data-pin-recovery-eye]')];
            qa.check(eyes.length === 2, 'Step 3 has separate visibility controls at every viewport');
            for (const eye of eyes) {
              const before = eye.getBoundingClientRect(); eye.disabled = true;
              const busy = eye.getBoundingClientRect(); eye.disabled = false;
              qa.check(Math.abs(before.left - busy.left) < 0.1 && Math.abs(before.top - busy.top) < 0.1, 'PIN visibility icons do not move when saving disables them');
              const input = document.getElementById(eye.getAttribute('aria-controls')).getBoundingClientRect();
              const centerY = before.top + before.height / 2, icon = eye.querySelector('svg').getBoundingClientRect();
              qa.check(Math.abs(centerY - input.top - input.height / 2) < 0.5 && Math.abs(before.left - input.right - 6) < 0.5 && before.right <= dialog.getBoundingClientRect().right, 'Each eye sits centered beside the sixth PIN box with a small gap and no overlap');
              qa.check(Math.abs(icon.left + icon.width / 2 - before.left - before.width / 2) < 0.5 && Math.abs(icon.top + icon.height / 2 - centerY) < 0.5, 'The eye artwork is centered inside its click target');
            }
            const newPin = dialog.querySelector('#pinRecoveryNewPin').getBoundingClientRect(), confirmPin = dialog.querySelector('#pinRecoveryConfirmPin').getBoundingClientRect(), save = dialog.querySelector('#pinRecoveryForm > .reset-primary').getBoundingClientRect();
            qa.check(Math.abs(newPin.left - confirmPin.left) < 0.5 && Math.abs(newPin.right - confirmPin.right) < 0.5 && Math.abs(save.left - confirmPin.left) < 0.5 && Math.abs(save.right - confirmPin.right) < 0.5, 'Save PIN aligns exactly with the first and last boxes of both PIN rows');
            qa.type('pinRecoveryNewPin', '039182'); qa.type('pinRecoveryConfirmPin', '039182'); qa.submit(); await qa.pause();
            const savedButton = dialog.querySelector('#pinRecoveryForm > .reset-primary').getBoundingClientRect();
            qa.check(Math.abs(savedButton.left - save.left) < 0.5 && Math.abs(savedButton.width - save.width) < 0.5, 'Save keeps the same aligned width behind the success popup');
            const popup = dialog.querySelector('.pin-recovery-result-box'), overlay = popup.parentElement.getBoundingClientRect(), box = popup.getBoundingClientRect(), frame = dialog.getBoundingClientRect();
            qa.check(box.left >= frame.left && box.right <= frame.right && box.top >= frame.top && box.bottom <= frame.bottom, 'Success popup fits inside Step 3 at every viewport');
            qa.check(Math.abs((overlay.left + overlay.right) / 2 - (box.left + box.right) / 2) < 1 && Math.abs((overlay.top + overlay.bottom) / 2 - (box.top + box.bottom) / 2) < 1, 'Popup is centered within the recovery card');
            qa.check(getComputedStyle(popup).borderRadius === '18px' && getComputedStyle(popup.querySelector('.pin-logout-yes')).backgroundColor === 'rgb(24, 182, 168)' && popup.querySelectorAll('button').length === 1 && popup.querySelector('[data-pin-recovery-continue]'), 'Popup matches the rounded mint and teal reference style with Continue only');
            qa.check(!/039182/.test(popup.textContent), 'Popup never repeats the secret PIN');
          });
          fs.writeFileSync(path.join(output, "pin-recovery-success-" + width + ".png"), (await win.webContents.capturePage()).toPNG());
        }
        await evaluate(() => {
          const qa = window.__pinRecoveryQa, next = qa.dialog().querySelector('[data-pin-recovery-continue]');
          if (next) next.click(); else qa.back();
        });
      }
    }
    console.log("PASS: All PIN recovery steps fit their instructions and controls without account-email panels at 320-1366px. OTP/PIN fields fit or scroll safely; account-bound requests, cooldowns, validation, cancellation, stale replies, retained idle drafts and secret-storage checks pass. No live email, accounts or network used.");
  } finally { if (!win.isDestroyed()) win.destroy(); }
}).then(() => app.quit()).catch(error => { console.error(error); app.exit(1); });
