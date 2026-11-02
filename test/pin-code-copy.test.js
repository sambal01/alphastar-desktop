const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const test = require("node:test");
const vm = require("node:vm");
const source = fs.readFileSync(path.join(__dirname, "../src/app.js"), "utf8").replace(/\r\n/g, "\n");
const firebaseSource = fs.readFileSync(path.join(__dirname, "../src/js/firebase-service.js"), "utf8").replace(/\r\n/g, "\n");

function functionSource(name, code = source) {
  const start = code.search(new RegExp(`^\\s*(?:async )?function ${name}\\(`, "m"));
  assert.ok(start >= 0, `${name} exists`);
  const remaining = code.slice(start), end = remaining.slice(1).search(/\n\s*(?:async )?function /);
  return end < 0 ? remaining : remaining.slice(0, end + 1);
}

function runtime() {
  const elements = new Map();
  const element = selector => {
    if (!elements.has(selector)) elements.set(selector, { classList: { toggle() {} }, focus() {} });
    return elements.get(selector);
  };
  const context = vm.createContext({
    state: { otpSeconds: 300, otpResendSeconds: 60, pendingEmailChange: { seconds: 120, resendSeconds: 15 }, pendingAccountVerification: { seconds: 180, resendSeconds: 30 } },
    app: {}, document: { querySelector: element, querySelectorAll: () => [] },
    OTP_SENDER_EMAIL: "test@example.test", authLogoSrc: () => "test.png", screenTransitionClass: () => "",
    esc: value => String(value).replaceAll("<", "&lt;"), verificationRecipientEmail: () => "patient@example.test",
    startOtpTimer() {},
    syncAccountVerificationControls() {},
  });
  for (const name of ["normalizeEmail", "validEmail", "verificationSenderEmail", "rememberVerificationSender", "pinCodeMessage", "formatTimer", "desktopPinMarkup", "syncDesktopPinSlots", "renderOtp", "updateOtpDeliveryStatus", "emailChangeStatus", "accountVerificationStatus", "updateOtpCountdown", "updateEmailChangeCountdown", "updateAccountVerificationCountdown"]) vm.runInContext(functionSource(name), context);
  vm.runInContext(functionSource("friendlyError", firebaseSource), context);
  return { context, element };
}

test("sign-in uses a saved masked PIN with no email delivery, resend or expiry timer", () => {
  const { context } = runtime(); context.renderOtp();
  const html = context.app.innerHTML;
  assert.match(html, /Login to Alphastar/);
  assert.match(html, /Enter your 6-digit PIN/);
  assert.equal((html.match(/class="pin-slot"/g) || []).length, 6);
  assert.deepEqual([...html.matchAll(/data-pin-slot="(\d)"/g)].map(match => Number(match[1])), [0, 1, 2, 3, 4, 5]);
  assert.doesNotMatch(html, /pin-dots|pin-dot"/);
  assert.match(html, /0 of 6 digits entered/);
  assert.match(html, /id="otpForm"/);
  assert.match(html, /name="pin" type="password" inputmode="numeric" pattern="\[0-9\]\{6\}" maxlength="6"/);
  assert.match(html, />Unlock<\/button>/);
  assert.doesNotMatch(html, /sent to|Resend|countdown|data-verification-sender|otpSendStatus/);
  context.state.pinConfigured = false; context.renderOtp();
  assert.match(context.app.innerHTML, /Create your PIN|Confirm PIN/);
});

test("older backend delivery text is displayed as PIN code without changing tokens or sender", () => {
  const { context, element } = runtime();
  for (const [fn, selector] of [["updateOtpDeliveryStatus", "#otpSendStatus"], ["emailChangeStatus", "#emailChangeStatus"]]) {
    context[fn]("Account verification OTP sent from test@example.test.");
    assert.equal(element(selector).textContent, "PIN code sent from test@example.test.");
  }
  context.accountVerificationStatus("OTP sent from test@example.test.");
  assert.equal(element("#accountVerificationStatus").textContent, "OTP sent from test@example.test.");
  assert.equal(context.pinCodeMessage("Verification code sent from test@example.test."), "PIN code sent from test@example.test.");
  assert.equal(context.pinCodeMessage("Secure sign-in session is unavailable."), "Secure sign-in session is unavailable.");
});

test("verification screens display the actual backend sender without assuming Gmail", () => {
  const { context } = runtime();
  context.rememberVerificationSender({ senderEmail: "noreply@alphastarkasiglahan.com" });
  assert.equal(context.verificationSenderEmail(), "noreply@alphastarkasiglahan.com");
  context.renderOtp();
  assert.doesNotMatch(context.app.innerHTML, /data-verification-sender|noreply@alphastarkasiglahan\.com/);
  context.rememberVerificationSender({ senderEmail: "invalid<script>" });
  assert.equal(context.verificationSenderEmail(), "noreply@alphastarkasiglahan.com");
});

test("PIN countdowns and resend cooldowns preserve remaining seconds and disabled states", () => {
  const { context, element } = runtime();
  for (const [fn, timer, resend] of [["updateOtpCountdown", "#countdown", "#resendOtp"], ["updateEmailChangeCountdown", "#emailChangeCountdown", "#resendEmailChangeOtp"]]) {
    context[fn]();
    assert.match(element(timer).innerHTML, /PIN code expires in/);
    assert.match(element(resend).textContent, /Resend PIN Code \(\d\d:\d\d\)/);
    assert.equal(element(resend).disabled, true);
  }
  context.updateAccountVerificationCountdown();
  assert.match(element("#accountVerificationCountdown").innerHTML, /OTP expires in/);
  assert.match(element("#resendAccountVerificationOtp").textContent, /Resend OTP \(\d\d:\d\d\)/);
  assert.equal(element("#resendAccountVerificationOtp").disabled, true);
  context.state.otpSeconds = 0; context.state.otpResendSeconds = 0; context.updateOtpCountdown();
  assert.match(element("#countdown").innerHTML, /Request a new PIN code/);
  assert.equal(element("#resendOtp").disabled, false);
});

test("incorrect, expired and reused emailed PINs retain helpful errors and cannot bypass verification", () => {
  const { context } = runtime();
  for (const code of ["AUTH_CODE_INCORRECT", "AUTH_CODE_EXPIRED", "AUTH_CODE_ALREADY_USED", "AUTH_CODE_REPLACED", "AUTH_CODE_RATE_LIMIT"]) assert.match(context.friendlyError({ code }), /PIN code/);
  assert.match(context.friendlyError({ message: "Please enter the complete 6-digit account verification OTP." }), /6-digit PIN code/);
  assert.match(source, /AlphaFirebase\.verifyStaffTwoFactor\(/);
  assert.match(source, /AlphaFirebase\.verifyStaffAccountVerification\(/);
  assert.match(source, /AlphaFirebase\.verifyStaffEmailChange\(/);
  assert.match(source, /\^\\d\{6\}\$/);
});
