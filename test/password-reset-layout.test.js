const test = require("node:test"), assert = require("node:assert/strict"), vm = require("node:vm");
const fs = require("node:fs"), path = require("node:path");
const source = fs.readFileSync(path.join(__dirname, "../src/app.js"), "utf8");
const css = fs.readFileSync(path.join(__dirname, "../src/styles.css"), "utf8");
function functionSource(name) {
  const start = source.search(new RegExp("^(?:async )?function " + name + "\\(", "m"));
  assert.ok(start >= 0, name);
  const rest = source.slice(start), end = rest.indexOf("\n}");
  return rest.slice(0, end + 2);
}
function renderer(reset = {}) {
  const context = vm.createContext({ app: {}, state: {}, desktopPasswordReset: reset, AlphaDesktopCodeEntry: require("../src/js/desktop-code-entry"),
    esc: value => String(value).replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll('"', "&quot;") });
  for (const name of ["desktopResetStep", "desktopResetIcon", "desktopResetPasswordRules", "renderPasswordReset"]) vm.runInContext(functionSource(name), context);
  context.renderPasswordReset(); return context;
}
test("mobile-style recovery has three labeled numbers and the correct completed/current step", () => {
  for (const [reset, number, button] of [[{}, 1, "Send OTP"], [{ challengeToken: "test" }, 2, "Verify OTP"], [{ challengeToken: "test", resetToken: "verified" }, 3, "Save Password"]]) {
    const html = renderer(reset).app.innerHTML;
    assert.match(html, /ACCOUNT RECOVERY/);
    assert.ok(html.includes("STEP " + number + " OF 3"));
    assert.ok(html.includes('aria-valuenow="' + number + '"'));
    assert.equal((html.match(/data-reset-step=/g) || []).length, 3);
    assert.equal((html.match(/class="reset-step-circle active"/g) || []).length, number);
    for (const label of ["Email Address", "Verify OTP", "New Password"]) assert.ok(html.includes('class="reset-step-label">' + label));
    assert.ok(html.includes(button)); assert.match(html, /reset-subtitle/);
    assert.doesNotMatch(html, /reset-info-card|Account email|Secure email code/);
    assert.doesNotMatch(html, /PIN Code|one-time PIN|clinic-login/);
  }
});
test("a delivered Firebase reset link shows an inbox confirmation without an OTP field", () => {
  const html = renderer({ linkSent: true }).app.innerHTML;
  assert.match(html, /Check your email/);
  assert.match(html, /We sent a password reset link/);
  assert.match(html, /data-return-login/);
  assert.doesNotMatch(html, /id="resetOtp"|id="passwordResetForm"/);
});
test("each phase displays only its required fields; tokens and emails stay escaped", () => {
  const email = 'test+<script>"@example.invalid';
  const first = renderer({ email }).app.innerHTML;
  assert.match(first, /id="passwordResetEmail" name="email" type="email"/);
  assert.doesNotMatch(first, /id="resetOtp"|id="resetNewPassword"/);
  const second = renderer({ email, challengeToken: "private-challenge" }).app.innerHTML;
  assert.match(second, /id="passwordResetEmail" name="email" type="hidden"/);
  assert.match(second, /inputmode="numeric" autocomplete="one-time-code" pattern="\[0-9\]\{6\}"/);
  assert.match(second, /data-reset-resend/); assert.match(second, /Need to change your email\?/);
  assert.equal((second.match(/data-code-slot=/g) || []).length, 6);
  assert.match(second, /data-code-mask="false"/);
  const third = renderer({ email, resetToken: "private-token" }).app.innerHTML;
  assert.match(third, /name="password" type="password"/); assert.match(third, /name="confirmPassword" type="password"/);
  assert.match(third, /maxlength="128"/); assert.match(third, /Start over with another code/);
  assert.equal((third.match(/data-reset-password-rule=/g) || []).length, 5);
  assert.match(third, /data-reset-password-rule="match"[^>]*>.*Passwords match/);
  for (const html of [first, second, third]) assert.doesNotMatch(html, /<script>|private-token|private-challenge/);
});
test("the password checklist matches all four mobile requirements", () => {
  const c = renderer();
  assert.deepEqual(Array.from(c.desktopResetPasswordRules(), row => row.label), ["8 characters minimum", "At least one number", "Upper & lowercase letters", "At least one special character"]);
  assert.equal(c.desktopResetPasswordRules("Strong123!").every(rule => rule.met), true);
  for (const value of ["short", "longpassword!", "PASSWORD123!", "Password123", "Password!"]) assert.equal(c.desktopResetPasswordRules(value).every(rule => rule.met), false);
});
test("password recovery keeps compact widths and bounded frames for all three steps", () => {
  for (const reset of [{}, { challengeToken: "test" }, { resetToken: "verified" }]) {
    assert.match(renderer(reset).app.innerHTML, /<main class="auth-page reset-page"><section class="auth-card reset-card"/);
    assert.match(renderer(reset).app.innerHTML, /<header class="password-reset-header">/);
    assert.match(renderer(reset).app.innerHTML, /<div class="password-reset-content">/);
  }
  assert.match(css, /\.auth-card \{[^}]*width: min\(438px, 100%\)/);
  assert.match(css, /\.auth-card \{[^}]*padding: 38px 42px 34px/);
  assert.match(css, /\.auth-card \{[^}]*border-radius: 24px/);
  const recoveryCard = css.match(/\.auth-card\.reset-card \{([^}]*)\}/)?.[1];
  const pinRecoveryCard = css.match(/\.pin-recovery-dialog \{([^}]*)\}/)?.[1];
  assert.ok(recoveryCard && pinRecoveryCard, "Both recovery cards have scoped sizing");
  for (const card of [recoveryCard, pinRecoveryCard]) {
    assert.match(card, /max-height:\s*calc\(100dvh - 32px\)/);
  }
  assert.match(recoveryCard, /height:\s*fit-content/);
  assert.match(recoveryCard, /padding:\s*22px 24px/);
  assert.match(recoveryCard, /display:\s*flex/);
  assert.match(recoveryCard, /overflow:\s*hidden/);
  assert.match(pinRecoveryCard, /height:\s*fit-content/);
  assert.match(pinRecoveryCard, /padding:\s*22px 24px/);
  assert.match(pinRecoveryCard, /overflow:\s*hidden/);
  assert.match(css, /\.pin-recovery-content \{[^}]*min-height: 0;[^}]*overflow: auto/);
  assert.match(css, /\.password-reset-content \{[^}]*min-height: 0;[^}]*overflow: auto/);
  assert.match(css, /\.reset-page \.reset-password-rules \{[^}]*grid-template-columns: repeat\(2, minmax\(0, 1fr\)\)/);
  assert.doesNotMatch(recoveryCard, /(?:^|;)\s*(?:border|border-radius|background|box-shadow|backdrop-filter)\s*:/, "Password recovery keeps its existing card surface");
  const recoveryPage = css.match(/\.auth-page\.reset-page \{([^}]*)\}/)?.[1];
  assert.match(recoveryPage, /position:\s*fixed/);
  assert.match(recoveryPage, /padding:\s*16px/);
  assert.doesNotMatch(css, /\.auth-page\.reset-page::(?:before|after)[^{]*\{[^}]*display:\s*none/, "Recovery keeps the same clinic-photo backdrop as login");
  assert.match(css, /\.reset-step-circle\.active \{ border-color: #0f8f82/);
  assert.match(css, /\.reset-step-line\.spacer \{ visibility: hidden/);
  assert.match(css, /\.reset-step-label \{[^}]*min-height: 30px/);
  assert.match(css, /\.reset-primary \{[^}]*background: var\(--teal-solid\)/);
  assert.match(css, /\.reset-field \.input-wrap \{[^}]*background: #e7f8f6/);
  assert.match(css, /\.auth-page::after \{[^}]*clinic-login\.jpg/);
});

test("all recovery steps fit their content without an email-summary panel", () => {
  for (const [reset, stage] of [[{}, "send"], [{ challengeToken: "test" }, "verify"], [{ resetToken: "verified" }, "confirm"]]) {
    assert.match(renderer(reset).app.innerHTML, new RegExp('class="auth-card reset-card" data-reset-stage="' + stage + '"'));
  }
  assert.match(css, /\.password-reset-content \{ flex: 0 1 auto;/);
  assert.match(css, /\.pin-recovery-content \{ flex: 0 1 auto;/);
  assert.doesNotMatch(css, /\.reset-info-card|\.reset-info-icon/);
  assert.match(css, /\.reset-page \.reset-login-link \{ margin: 8px 0 0; line-height: 1\.5; \}/);
});

test("recovery primary buttons share Sign In's color in normal and hover states", () => {
  assert.match(css, /\.btn-teal \{[^}]*background: var\(--teal-solid\)/);
  assert.match(css, /\.reset-card \.reset-primary \{[^}]*background: var\(--teal-solid\); color: #fff/);
  assert.match(css, /\.reset-card \.reset-primary:hover:not\(:disabled\) \{ background: var\(--teal-solid\); \}/);
});

test("recovery password eyes do not rely on transforms removed by the saving state", () => {
  const eye = css.match(/\.reset-card \.reset-field \.eye-btn \{([^}]*)\}/)?.[1];
  assert.ok(eye);
  assert.match(eye, /height: 42px/);
  assert.match(eye, /top: 0;/);
  assert.match(eye, /bottom: 0;/);
  assert.match(eye, /margin-block: auto;/);
  assert.match(eye, /transform: none;/);
  assert.doesNotMatch(eye, /translate/);
  const submit = functionSource("submitDesktopPasswordReset");
  assert.match(submit, /buttons\.forEach\(button => button\.disabled = true\)/);
  assert.match(submit, /buttons\.forEach\(button => button\.disabled = false\)/);
});

test("recovery connectors stay distinct after removing the email-summary panel", () => {
  assert.match(css, /\.reset-step-line \{[^}]*height: 4px;[^}]*background: #63887e/);
  assert.match(css, /\.reset-step-line \{[^}]*border-radius: 0;/, "Flat connector ends meet without rounded notches");
  assert.match(css, /\.reset-step-line\.complete \{ background: #0f8f82/);
  assert.match(css, /\.reset-step-line\.spacer \{ visibility: hidden/);
});
