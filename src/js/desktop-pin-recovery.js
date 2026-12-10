// Account-bound PIN recovery. Codes and short-lived grants exist only in this dialog.
(function (root, factory) {
  const api = factory(root.AlphaDesktopCodeEntry || (typeof require === "function" ? require("./desktop-code-entry") : null));
  if (typeof module === "object" && module.exports) module.exports = api;
  else root.AlphaDesktopPinRecovery = api;
})(typeof window === "object" ? window : globalThis, function (codeEntry) {
  const escape = value => String(value ?? "").replace(/[&<>"']/g, character => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[character]);
  const digits = value => String(value || "").replace(/\D/g, "").slice(0, 6);
  const sixDigits = value => /^\d{6}$/.test(value || "");
  const deadline = value => typeof value === "number" ? value : Date.parse(value);
  const secondsAfter = (value, fallback = 60) => Number.isFinite(Number(value)) && value !== null ? Math.max(0, Number(value)) : fallback;
  const clockText = seconds => `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, "0")}`;

  function create({ document = globalThis.document, icon = () => "", getAccount, request, onReset = () => {}, onClose = () => {}, friendlyError = error => error?.message || "Recovery could not continue. Please try again.", now = () => Date.now() }) {
    let dialog = null, owner = null, stage = "send", busy = false, version = 0, timer = null;
    let challengeToken = "", resetToken = "", expiresAt = 0, resendAt = 0, message = "";
    let successPopup = null;
    const pendingPayloads = new Set();
    const purge = payload => { for (const name of ["code", "pin", "confirmPin", "challengeToken", "resetToken"]) delete payload[name]; };
    const currentOwner = () => Boolean(owner && getAccount()?.uid === owner.uid && String(getAccount()?.email || "").trim().toLowerCase() === owner.email);
    const query = selector => selector ? dialog?.querySelector(selector) : null;
    function clearTimer() { if (timer !== null) clearInterval(timer); timer = null; }
    function clearFields() {
      dialog?.querySelectorAll("input").forEach(input => { input.value = ""; });
      hidePins();
      codeEntry.refresh(dialog);
    }
    function hidePins() {
      for (const id of ["pinRecoveryNewPin", "pinRecoveryConfirmPin"]) {
        const input = query(`#${id}`), button = query(`[data-pin-recovery-eye="${id}"]`);
        input?.setAttribute("type", "password");
        input?.closest?.("[data-code-entry]")?.setAttribute("data-code-mask", "true");
        if (button) {
          button.setAttribute("aria-label", id === "pinRecoveryNewPin" ? "Show new PIN" : "Show confirm PIN");
          button.setAttribute("aria-pressed", "false"); button.innerHTML = icon("eye");
        }
      }
      codeEntry.refresh(dialog);
    }
    function showSuccess() {
      if (!dialog || successPopup || stage !== "success" || !currentOwner()) return;
      successPopup = document.createElement("div");
      successPopup.className = "pin-recovery-result-overlay";
      successPopup.innerHTML = `<section class="pin-recovery-result-box" role="alertdialog" aria-modal="true" aria-labelledby="pinRecoverySuccessTitle" aria-describedby="pinRecoverySuccessDescription">
        <h2 id="pinRecoverySuccessTitle">PIN updated</h2>
        <p id="pinRecoverySuccessDescription">Your PIN has been reset. Enter your new PIN to continue.</p>
        <div class="pin-logout-actions"><button class="pin-logout-yes" type="button" data-pin-recovery-continue aria-label="Continue to PIN login">Continue</button></div>
      </section>`;
      dialog.setAttribute("data-reset-stage", "success");
      dialog.querySelectorAll(".pin-recovery-header, .pin-recovery-content, .pin-recovery-actions").forEach(section => { section.inert = true; });
      dialog.appendChild(successPopup);
      query("[data-pin-recovery-continue]")?.focus({ preventScroll: true });
    }
    function close({ restoreFocus = true } = {}) {
      const previous = dialog;
      successPopup = null;
      version++; clearTimer(); clearFields();
      pendingPayloads.forEach(purge); pendingPayloads.clear();
      challengeToken = ""; resetToken = ""; expiresAt = 0; resendAt = 0; message = "";
      busy = false; owner = null; dialog = null; stage = "send";
      document.removeEventListener("visibilitychange", updateCountdown);
      if (previous) {
        previous.removeEventListener("submit", handleSubmit);
        previous.removeEventListener("click", handleClick);
        previous.removeEventListener("input", handleInput);
        previous.removeEventListener("keydown", handleKeyDown);
        previous.removeEventListener("cancel", handleCancel);
        previous.removeEventListener("close", handleNativeClose);
        if (previous.open) previous.close();
        previous.remove();
        if (restoreFocus) onClose();
      }
    }
    function error(text, focusSelector, { clear = false } = {}) {
      message = text;
      const output = query("#pinRecoveryError");
      if (output) output.textContent = text;
      const input = query(focusSelector);
      if (input) { if (clear) input.value = ""; input.focus({ preventScroll: true }); codeEntry.sync(input); }
    }
    function progress() {
      const active = stage === "send" ? 1 : stage === "verify" ? 2 : 3;
      return `<p class="reset-step-counter reset-step-count">STEP ${active} OF 3</p><div class="reset-steps" role="group" aria-label="PIN recovery steps">${["Email Address", "Verify OTP", "New PIN"].map((label, index) => `<div class="reset-step${index < active ? " current" : ""}"${index + 1 === active ? ' aria-current="step"' : ""}><div class="reset-step-track" aria-hidden="true"><span class="reset-step-line${index > 0 && index < active ? " complete" : ""}${index === 0 ? " spacer" : ""}"></span><span class="reset-step-circle${index < active ? " active" : ""}">${index + 1}</span><span class="reset-step-line${index + 1 < active ? " complete" : ""}${index === 2 ? " spacer" : ""}"></span></div><span class="reset-step-label">${label}</span></div>`).join("")}</div>`;
    }
    function field(id, label, type, autocomplete) {
      const markup = codeEntry.field({ id, label, type, autocomplete, describedBy: "pinRecoveryError" });
      if (type !== "password") return markup;
      return `<div class="pin-recovery-secret-field">${markup}<button class="pin-recovery-eye" type="button" data-pin-recovery-eye="${escape(id)}" aria-controls="${escape(id)}" aria-label="${id === "pinRecoveryNewPin" ? "Show new PIN" : "Show confirm PIN"}" aria-pressed="false">${icon("eye")}</button></div>`;
    }
    function render() {
      if (!dialog || !currentOwner()) return;
      dialog.setAttribute("data-reset-stage", stage);
      clearTimer();
      dialog.innerHTML = `<header class="pin-recovery-header">
        <img class="pin-recovery-logo" src="./assets/alphastarlogo.png" alt="Alphastar" />
        <p class="reset-eyebrow reset-kicker">ACCOUNT RECOVERY</p>
        <h1 id="pinRecoveryTitle" class="reset-title">Reset your PIN</h1>
        ${stage === "success" ? "" : progress()}
      </header>
      <div class="pin-recovery-content">
        ${stage === "success" ? '<p class="pin-recovery-success" role="status">Your PIN has been reset. Enter your new PIN to continue.</p>' : `
          <p id="pinRecoveryInstructions" class="reset-subtitle">${stage === "send" ? "Use your clinic account email to receive a one-time code." : stage === "verify" ? "Enter the 6-digit code from your email. If it expires, request a new one." : "Create a new 6-digit PIN, then confirm it below."}</p>
          <form id="pinRecoveryForm"${stage === "confirm" ? ' class="pin-recovery-pin-form"' : ""} autocomplete="off" novalidate>
            ${stage === "send" ? `<div class="reset-field"><label class="reset-sr-only" for="pinRecoveryEmail">Email Address</label><div class="input-wrap">${icon("mail")}<input id="pinRecoveryEmail" type="email" value="${escape(owner.email)}" autocomplete="off" aria-describedby="pinRecoveryInstructions" readonly /></div></div>` : ""}
            ${stage === "verify" ? field("pinRecoveryOtp", "6-digit verification code", "text", "one-time-code") + '<p id="pinRecoveryExpiry" class="reset-expiry" role="status"></p>' : stage === "confirm" ? field("pinRecoveryNewPin", "Create New PIN", "password", "new-password") + field("pinRecoveryConfirmPin", "Confirm New PIN", "password", "new-password") : ""}
            <div id="pinRecoveryError" class="auth-error" role="alert" aria-live="assertive">${escape(message)}</div>
            <button class="btn reset-primary full-width" type="submit">${stage === "send" ? "Send OTP" : stage === "verify" ? "Verify OTP" : "Save PIN"}</button>
            ${stage === "verify" ? '<button class="btn reset-resend full-width" type="button" data-pin-recovery-resend>Resend OTP</button>' : ""}
          </form>`}
      </div>
      <div class="pin-recovery-actions"><button class="clinic-back-button ${stage === "success" ? "btn reset-primary full-width" : "reset-back"}" type="button" data-pin-recovery-back>Back to PIN login</button></div>`;
      if (stage === "verify") timer = setInterval(updateCountdown, 1000);
      updateCountdown();
      query(stage === "verify" ? "#pinRecoveryOtp" : stage === "confirm" ? "#pinRecoveryNewPin" : '[type="submit"]')?.focus({ preventScroll: true });
      if (stage === "success") query("[data-pin-recovery-back]")?.focus({ preventScroll: true });
      codeEntry.refresh(dialog);
    }
    function updateCountdown() {
      if (!dialog) return;
      if (!currentOwner()) { close({ restoreFocus: false }); return; }
      const remaining = Math.max(0, Math.ceil((expiresAt - now()) / 1000));
      const cooldown = Math.max(0, Math.ceil((resendAt - now()) / 1000));
      if (stage === "send") {
        if (cooldown > 0 && timer === null) timer = setInterval(updateCountdown, 1000);
        else if (!cooldown) clearTimer();
      }
      const expiry = query("#pinRecoveryExpiry");
      if (expiry) expiry.textContent = remaining ? `OTP expires in ${clockText(remaining)}` : "OTP expired. Request a new code.";
      const resend = query("[data-pin-recovery-resend]");
      if (resend) { resend.disabled = busy || cooldown > 0; resend.textContent = busy ? "Please wait..." : cooldown ? `Resend OTP (${clockText(cooldown)})` : "Resend OTP"; }
      dialog.querySelectorAll("[data-pin-recovery-eye]").forEach(button => { button.disabled = busy || stage === "success"; });
      const submit = query('[type="submit"]');
      if (submit) {
        submit.disabled = busy || stage === "success" || (stage === "send" ? cooldown > 0 : expiresAt <= now());
        submit.textContent = busy ? "Please wait..." : stage === "send" ? cooldown > 0 ? `Send OTP (${clockText(cooldown)})` : "Send OTP" : stage === "verify" ? "Verify OTP" : "Save PIN";
      }
      codeEntry.refresh(dialog);
    }
    async function submit(resend = false) {
      if (!dialog || busy || !currentOwner() || stage === "success") return;
      if (stage === "send" && now() < resendAt) return;
      if (resend && (stage !== "verify" || now() < resendAt)) return;
      const operation = resend ? "send" : stage;
      let payload = { email: owner.email };
      message = ""; error("");
      if (operation === "verify") {
        if (expiresAt <= now()) { error("This OTP expired. Request a new code.", "#pinRecoveryOtp", { clear: true }); updateCountdown(); return; }
        const code = query("#pinRecoveryOtp")?.value || "";
        if (!sixDigits(code)) { error("Enter the complete 6-digit OTP.", "#pinRecoveryOtp"); return; }
        payload = { ...payload, challengeToken, code };
      } else if (operation === "confirm") {
        if (expiresAt <= now()) { error("This reset session expired. Close this window and request a new code."); updateCountdown(); return; }
        const pin = query("#pinRecoveryNewPin")?.value || "", confirmPin = query("#pinRecoveryConfirmPin")?.value || "";
        if (!sixDigits(pin)) { error("Enter a new 6-digit PIN.", "#pinRecoveryNewPin"); return; }
        if (!sixDigits(confirmPin)) { error("Confirm your complete 6-digit PIN.", "#pinRecoveryConfirmPin"); return; }
        if (pin !== confirmPin) { error("PINs do not match. Please try again.", "#pinRecoveryConfirmPin"); return; }
        payload = { ...payload, resetToken, pin, confirmPin };
      }
      const revision = version, activeDialog = dialog;
      const isCurrent = () => revision === version && dialog === activeDialog && activeDialog.isConnected && currentOwner();
      busy = true;
      hidePins();
      query("#pinRecoveryForm")?.setAttribute("aria-busy", "true");
      dialog.querySelectorAll("input").forEach(input => { input.disabled = true; });
      updateCountdown();
      pendingPayloads.add(payload);
      try {
        const result = await request(operation, payload);
        if (!isCurrent()) return;
        if (operation === "send") {
          if (!result?.challengeToken || typeof result.challengeToken !== "string" || !(deadline(result.expiresAt) > now())) throw new Error("A verification code could not be prepared. Please try again.");
          challengeToken = result.challengeToken; resetToken = ""; expiresAt = deadline(result.expiresAt);
          resendAt = now() + secondsAfter(result.resendAfterSeconds) * 1000; stage = "verify";
        } else if (operation === "verify") {
          if (!result?.resetToken || typeof result.resetToken !== "string" || !(deadline(result.expiresAt) > now())) throw new Error("Verification could not continue. Please request a new code.");
          resetToken = result.resetToken; challengeToken = ""; expiresAt = deadline(result.expiresAt); stage = "confirm";
        } else {
          if (result?.ok !== true || result.configured !== true) throw new Error("Your PIN could not be saved. Please try again.");
          clearFields(); challengeToken = ""; resetToken = ""; expiresAt = 0; resendAt = 0; stage = "success";
        }
        busy = false;
        if (operation === "confirm") showSuccess();
        else render();
        if (operation === "confirm" && isCurrent()) onReset();
      } catch (cause) {
        if (!isCurrent()) return;
        if (Number.isFinite(Number(cause?.resendAfterSeconds)) && cause.resendAfterSeconds !== undefined) resendAt = now() + secondsAfter(cause.resendAfterSeconds, 0) * 1000;
        const text = friendlyError(cause) || "Recovery could not continue. Please try again.";
        dialog.querySelectorAll("input").forEach(input => { input.disabled = false; });
        error(text, operation === "verify" ? "#pinRecoveryOtp" : operation === "confirm" ? "#pinRecoveryNewPin" : undefined, { clear: operation === "verify" });
        if (operation === "confirm") clearFields();
      } finally {
        // A dismissed/reopened dialog or a different account must never receive late results.
        purge(payload); pendingPayloads.delete(payload);
        if (revision === version && dialog === activeDialog && !currentOwner()) { close({ restoreFocus: false }); return; }
        if (isCurrent()) {
          busy = false; query("#pinRecoveryForm")?.removeAttribute("aria-busy");
          dialog.querySelectorAll("input").forEach(input => { input.disabled = stage === "success"; });
          updateCountdown();
        }
      }
    }
    function handleSubmit(event) {
      if (event.target !== query("#pinRecoveryForm")) return;
      event.preventDefault(); event.stopPropagation();
      const loading = globalThis.AlphaDesktopLoading;
      const control = event.submitter || query("#pinRecoveryForm button[type=submit]");
      return loading ? loading.run(control, () => submit(), event.target) : submit();
    }
    function handleClick(event) {
      const button = event.target.closest?.("[data-pin-recovery-back], [data-pin-recovery-resend], [data-pin-recovery-eye], [data-pin-recovery-continue]");
      if (!button || !dialog?.contains(button)) return;
      event.preventDefault(); event.stopPropagation();
      if (!currentOwner()) { close({ restoreFocus: false }); return; }
      if (button.hasAttribute("data-pin-recovery-continue")) { if (stage === "success") close(); return; }
      if (successPopup) return;
      if (button.hasAttribute("data-pin-recovery-eye")) {
        if (busy || stage !== "confirm") return;
        const id = button.getAttribute("data-pin-recovery-eye");
        if (!["pinRecoveryNewPin", "pinRecoveryConfirmPin"].includes(id)) return;
        const input = query(`#${id}`);
        if (!input || input.disabled) return;
        const visible = input.getAttribute("type") === "password";
        input.setAttribute("type", visible ? "text" : "password");
        input.closest?.("[data-code-entry]")?.setAttribute("data-code-mask", String(!visible));
        button.setAttribute("aria-pressed", String(visible));
        button.setAttribute("aria-label", `${visible ? "Hide" : "Show"} ${id === "pinRecoveryNewPin" ? "new PIN" : "confirm PIN"}`);
        button.innerHTML = icon(visible ? "eye-off" : "eye");
        codeEntry.sync(input); return;
      }
      if (button.hasAttribute("data-pin-recovery-back")) close();
      else if (globalThis.AlphaDesktopLoading) return globalThis.AlphaDesktopLoading.run(button, () => submit(true));
      else return submit(true);
    }
    function handleKeyDown(event) {
      if (!successPopup) return;
      if (event.key === "Escape") { event.preventDefault(); event.stopPropagation(); close(); return; }
      if (event.key === "Tab") { event.preventDefault(); query("[data-pin-recovery-continue]")?.focus(); }
    }
    function handleInput(event) {
      if (!/^pinRecovery(?:Otp|NewPin|ConfirmPin)$/.test(event.target.id || "")) return;
      event.target.value = digits(event.target.value);
      codeEntry.sync(event.target);
    }
    function handleCancel(event) { event.preventDefault(); event.stopPropagation(); close(); }
    function handleNativeClose() { close(); }
    function open(surface) {
      close({ restoreFocus: false });
      const account = getAccount();
      if (!account?.uid || !account?.email || !surface?.isConnected) return false;
      owner = { uid: account.uid, email: String(account.email).trim().toLowerCase() };
      dialog = document.createElement("dialog");
      dialog.className = "pin-recovery-dialog reset-card";
      dialog.setAttribute("aria-labelledby", "pinRecoveryTitle");
      dialog.addEventListener("submit", handleSubmit);
      dialog.addEventListener("click", handleClick);
      dialog.addEventListener("input", handleInput);
      dialog.addEventListener("keydown", handleKeyDown);
      dialog.addEventListener("cancel", handleCancel);
      dialog.addEventListener("close", handleNativeClose);
      (surface.querySelector("[data-pin-help-content]") || surface).appendChild(dialog);
      document.addEventListener("visibilitychange", updateCountdown);
      render();
      try { dialog.showModal(); }
      catch (_) { close({ restoreFocus: false }); return false; }
      query('[type="submit"]')?.focus({ preventScroll: true });
      return true;
    }
    return { open, close };
  }
  return { create };
});
