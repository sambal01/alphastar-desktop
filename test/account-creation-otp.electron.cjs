"use strict";
// Real enrollment form and handlers, fake accounts/delivery, all external requests blocked.
const { app, BrowserWindow } = require("electron");
require("./electron-test-lifecycle.cjs").installTestLifecycle(app);
const fs = require("node:fs"), path = require("node:path");
app.disableHardwareAcceleration();
app.whenReady().then(async () => {
  const win = new BrowserWindow({ show: false, width: 1280, height: 900, webPreferences: { sandbox: true, contextIsolation: true, nodeIntegration: false, backgroundThrottling: false, offscreen: true, partition: "account-create-otp-" + process.pid } });
  win.webContents.session.webRequest.onBeforeRequest((details, callback) => callback({ cancel: !/^(file|data):/.test(details.url) }));
  const evaluate = (fn, arg) => win.webContents.executeJavaScript("Promise.resolve().then(() => (" + fn.toString() + ")(" + JSON.stringify(arg) + ")).catch(error => { throw new Error(error.stack); })");
  const output = path.join(__dirname, "../out/account-creation-otp-qa"); fs.mkdirSync(output, { recursive: true });
  try {
    await win.loadFile(path.join(__dirname, "../src/index.html"));
    await evaluate(() => {
      document.querySelector("#introSplash")?.remove();
      activeAccountUid = "synthetic-admin";
      Object.assign(state, { screen: "app", role: "admin", page: "accounts", subview: "form", selectedId: null, filter: "all", formDirty: false, pendingRemoteData: null,
        firebase: { uid: activeAccountUid, role: "admin", email: "admin@example.invalid", idToken: "synthetic-token", refreshToken: "synthetic-refresh", expiresAt: Date.now() + 3600000, desktopTwoFactor: true } });
      data.staff = []; Object.assign(data.adminProfile, { name: "Synthetic Admin", email: state.firebase.email, contact: "09990000000", address: "Synthetic clinic" });
      ensureFirebaseSession = async () => true; loadFirebaseData = async () => true;
      const calls = [], q = { calls, failDelivery: false, holdVerify: false, holdCreate: false, failCreate: false };
      AlphaFirebase.startStaffAccountVerification = async (token, input) => {
        calls.push({ kind: "send", input });
        if (q.failDelivery) throw new Error("Synthetic delivery unavailable");
        return { challengeToken: "synthetic-challenge-" + calls.length, expiresAt: new Date(Date.now() + 600000).toISOString(), resendAfterSeconds: 60, senderEmail: "clinic@example.invalid", message: "OTP sent. Check your inbox or spam folder." };
      };
      AlphaFirebase.verifyStaffAccountVerification = async (token, input) => {
        calls.push({ kind: "verify", input });
        if (q.holdVerify) await new Promise(resolve => { q.finishVerify = resolve; });
        if (input.code !== "123456") throw Object.assign(new Error("Incorrect OTP. Try the latest email code."), { code: "AUTH_CODE_INCORRECT" });
        return { registrationToken: "synthetic-proof" };
      };
      AlphaFirebase.createStaffAccount = async (token, input) => {
        calls.push({ kind: "create", input });
        if (q.holdCreate) await new Promise(resolve => { q.finishCreate = resolve; });
        if (q.failCreate) throw new Error("Synthetic save failed");
        if (input.registrationToken !== "synthetic-proof") throw new Error("Missing verification proof");
        const accountType = input.accountType.toLowerCase(), publicId = ({ staff: "STF", doctor: "DOC", admin: "ADM" })[accountType] + "-TEST";
        return { account: { userId: "synthetic-created-" + accountType, publicId, fullName: input.name, email: input.email, accountType, role: accountType === "admin" ? "admin" : "staff", confirmationEmailSent: true, staff: { name: input.name, accountType } } };
      };
      q.check = (value, message) => { if (!value) throw new Error(message); };
      q.wait = async predicate => { for (let i = 0; i < 150 && !predicate(); i++) await new Promise(resolve => setTimeout(resolve, 10)); q.check(predicate(), "Timed out waiting for enrollment state"); };
      q.fill = (name, value) => { const input = document.querySelector("#staffForm").elements.namedItem(name); input.value = value; input.dispatchEvent(new Event(input.tagName === "SELECT" ? "change" : "input", { bubbles: true })); };
      q.code = code => { [...document.querySelectorAll(".account-verification-otp-input")].forEach((input, i) => { input.value = code[i] || ""; input.dispatchEvent(new Event("input", { bubbles: true })); }); };
      q.open = async type => {
        state.page = "accounts"; state.subview = "form"; state.selectedId = null; state.formDirty = false; render();
        await new Promise(resolve => setTimeout(resolve, 30));
        for (const [name, value] of Object.entries({ name: "Synthetic " + type, email: type.toLowerCase() + "@example.invalid", contact: "09990000000", role: type, password: "Synthetic-password123!", confirmPassword: "Synthetic-password123!", pin: "012345", confirmPin: "012345" })) q.fill(name, value);
        for (const section of ["password", "pin"]) document.querySelector('[data-account-create-confirm="' + section + '"]').click();
        document.querySelector("[data-account-create-submit]").click();
        await q.wait(() => state.pendingAccountVerification && !state.pendingAccountVerification.busy);
      };
      window.__createQa = q; render();
    });
    await evaluate(async () => {
      const q = window.__createQa; await q.open("Staff");
      q.check(q.calls.map(call => call.kind).join(",") === "send", "Add Account sends OTP without creating the account");
      q.check(document.querySelectorAll(".account-verification-otp-input").length === 6, "Six mobile-style OTP boxes render");
      q.check(document.querySelector('[form="accountVerificationOtpForm"]').disabled && document.querySelector("#resendAccountVerificationOtp").disabled, "Incomplete OTP and resend cooldown are disabled");
      q.code("999999"); document.querySelector('[form="accountVerificationOtpForm"]').click();
      await q.wait(() => !state.pendingAccountVerification.busy);
      q.check(document.querySelector("#accountVerificationError").textContent.includes("Incorrect OTP") && !q.calls.some(call => call.kind === "create"), "Incorrect OTP preserves the popup without creating an account");
      state.pendingAccountVerification.expiresAt = Date.now() - 1; updateAccountVerificationCountdown();
      q.check(document.querySelector('[form="accountVerificationOtpForm"]').disabled && document.querySelector("#accountVerificationCountdown").textContent.includes("expired"), "Expired OTP cannot be submitted");
      state.pendingAccountVerification.resendAt = Date.now() - 1; updateAccountVerificationCountdown();
      document.querySelector("#resendAccountVerificationOtp").click(); await q.wait(() => !state.pendingAccountVerification.busy);
      q.check([...document.querySelectorAll(".account-verification-otp-input")].every(input => !input.value), "Resend clears the old code");
      const clipboardData = new DataTransfer(); clipboardData.setData("text/plain", "123 456");
      document.querySelector(".account-verification-otp-input").dispatchEvent(new ClipboardEvent("paste", { bubbles: true, cancelable: true, clipboardData }));
      q.check([...document.querySelectorAll(".account-verification-otp-input")].map(input => input.value).join("") === "123456" && !document.querySelector('[form="accountVerificationOtpForm"]').disabled, "Pasted code is visible, evenly split and ready to verify");
      await document.fonts.ready;
      document.querySelector("#toastRegion").replaceChildren();
      await new Promise(resolve => setTimeout(resolve, 250));
    });
    for (const [width, height] of [[1280, 900], [900, 700], [480, 720]]) {
      win.setSize(width, height);
      await evaluate(async () => {
        await new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)));
        const q = window.__createQa, modal = document.querySelector(".account-verification-modal"), frame = modal.getBoundingClientRect();
        q.check(frame.left >= 0 && frame.right <= innerWidth && frame.top >= 0 && frame.bottom <= innerHeight, "OTP dialog fits the window");
        q.check(modal.scrollWidth <= modal.clientWidth + 1 && modal.scrollHeight <= modal.clientHeight + 1, "OTP card has no overflowing content");
        const boxes = [...modal.querySelectorAll(".otp-input")].map(input => input.getBoundingClientRect());
        q.check(boxes.every(box => Math.abs(box.width - boxes[0].width) < 1 && Math.abs(box.top - boxes[0].top) < 1), "OTP boxes have equal sizes and alignment");
        const verify = modal.querySelector('[form="accountVerificationOtpForm"]').getBoundingClientRect(), resend = modal.querySelector('#resendAccountVerificationOtp').getBoundingClientRect();
        q.check(Math.abs(verify.width - (frame.width - 58)) < 2 && Math.abs(verify.left - resend.left) < 1 && Math.abs(verify.width - resend.width) < 1, "OTP actions fill the card and align evenly");
        q.check(modal.querySelector("img").naturalWidth > 0, "Alphastar logo loads");
      });
      fs.writeFileSync(path.join(output, `otp-${width}.png`), (await win.webContents.capturePage()).toPNG());
    }
    win.setSize(1280, 900);
    await evaluate(async () => {
      const q = window.__createQa; q.holdVerify = true; q.holdCreate = true;
      const submit = document.querySelector('[form="accountVerificationOtpForm"]'); submit.click(); submit.click();
      await q.wait(() => Boolean(q.finishVerify));
      const before = q.calls.filter(call => call.kind === "verify").length;
      q.check(submit.disabled && [...document.querySelectorAll(".account-verification-otp-input")].every(input => input.disabled), "Verification prevents duplicate clicks and code edits");
      closeModal(); q.check(Boolean(document.querySelector("#accountVerificationOtpForm")), "Verification cannot be dismissed mid-save");
      q.finishVerify(); await q.wait(() => Boolean(q.finishCreate));
      q.check(submit.textContent === "Creating account..." && q.calls.filter(call => call.kind === "verify").length === before, "Verified OTP creates the account exactly once");
      q.finishCreate(); await q.wait(() => Boolean(document.querySelector(".account-created-modal")));
      q.check(!state.pendingAccountVerification && document.querySelector(".account-created-copy strong").textContent === "Staff", "Success clears sensitive enrollment state and displays Staff");
    });
    fs.writeFileSync(path.join(output, "success-1280.png"), (await win.webContents.capturePage()).toPNG());
    await evaluate(async () => {
      const q = window.__createQa;
      document.querySelector(".account-created-modal [data-close-modal]").click();
      q.holdVerify = q.holdCreate = false;
      for (const type of ["Doctor", "Admin"]) {
        await q.open(type); q.code("123456"); document.querySelector('[form="accountVerificationOtpForm"]').click();
        await q.wait(() => Boolean(document.querySelector(".account-created-modal")));
        q.check(document.querySelector(".account-created-copy strong").textContent === type, "Success displays the server-confirmed " + type + " account type");
        document.querySelector(".account-created-modal [data-close-modal]").click();
      }
      const count = q.calls.filter(call => call.kind === "create").length;
      await q.open("Staff"); document.querySelector(".account-verification-cancel").click();
      q.check(!state.pendingAccountVerification && document.querySelector("#staffForm").elements.name.value === "Synthetic Staff", "Cancel keeps the underlying account details without creating an account");
      q.failDelivery = true; await q.open("Staff");
      q.check(document.querySelector("#accountVerificationStatus").textContent.includes("unavailable") && document.querySelector('[form="accountVerificationOtpForm"]').disabled, "Delivery failure is visible and cannot enable verification");
      document.querySelector(".account-verification-cancel").click(); q.failDelivery = false;
      q.failCreate = true; await q.open("Staff"); q.code("123456"); document.querySelector('[form="accountVerificationOtpForm"]').click();
      await q.wait(() => state.pendingAccountVerification && !state.pendingAccountVerification.busy);
      q.check(document.querySelector("#accountVerificationError").textContent.includes("Request a new OTP") && !document.querySelector(".account-created-modal") && !state.pendingAccountVerification.challengeToken, "Failed create cannot show success or replay a consumed proof");
      q.check(q.calls.filter(call => call.kind === "create").length === count + 1, "Cancel and delivery failure never create accounts");
      document.querySelector(".account-verification-cancel").click();
    });
    console.log("PASS: Add Account requires OTP before creation; Staff/Doctor/Admin success, invalid/expired codes, resend, paste, cancel, failures, duplicate clicks and responsive popup layout verified. External network blocked.");
  } finally { if (!win.isDestroyed()) win.destroy(); }
}).then(() => app.quit()).catch(error => { console.error(error); app.exit(1); });
