// Render fake verification emails and the real PIN screen without sending mail or signing in.
const { app, BrowserWindow } = require("electron");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");
process.env.NODE_ENV = "test";
process.env.ALPHASTAR_DATA_FILE = path.join(os.tmpdir(), `alphastar-pin-email-ui-${process.pid}.json`);
const { securityCodeEmailHtml, staffAccountCreatedEmailHtml } = require("../backend/src/server").__test;
const logo = `data:image/png;base64,${fs.readFileSync(path.join(__dirname, "../src/assets/alphastarlogo.png")).toString("base64")}`;
const source = fs.readFileSync(path.join(__dirname, "../src/app.js"), "utf8");
const codeEntrySource = fs.readFileSync(path.join(__dirname, "../src/js/desktop-code-entry.js"), "utf8");
const css = fs.readFileSync(path.join(__dirname, "../src/styles.css"), "utf8");
const outputDirectory = path.join(__dirname, "../out/pin-email-qa");
function functionSource(name) {
  const start = source.search(new RegExp(`^function ${name}\\(`, "m"));
  assert.ok(start >= 0, `${name} exists`);
  const remaining = source.slice(start), end = remaining.indexOf("\n}");
  assert.ok(end >= 0, `${name} has a top-level closing brace`);
  return remaining.slice(0, end + 2);
}

app.whenReady().then(async () => {
  const testWindow = new BrowserWindow({ show: false, width: 1024, height: 1000, webPreferences: { sandbox: true, contextIsolation: true, backgroundThrottling: false, partition: "pin-email-regression" } });
  testWindow.webContents.session.webRequest.onBeforeRequest((details, callback) => callback({ cancel: !details.url.startsWith("data:") }));
  const evaluate = code => testWindow.webContents.executeJavaScript(`(async () => { try { ${code} return { passed: true }; } catch (error) { return { error: String(error.stack || error) }; } })()`);
  const checked = async code => {
    const result = await evaluate(code);
    if (result.error) throw new Error(result.error);
    assert.equal(result.passed, true);
  };
  try {
    fs.mkdirSync(outputDirectory, { recursive: true });
    for (const width of [1024, 390, 320]) {
      testWindow.setContentSize(width, 1100);
      const html = securityCodeEmailHtml({ code: "012345", recipientName: "Juan Dela Cruz", expiresLabel: "5 minutes" }).replace(/(<img[^>]*src=")[^"]+("[^>]*>)/, (_, before, after) => before + logo + after);
      await testWindow.loadURL(`data:text/html;charset=utf-8,${encodeURIComponent(html)}`);
      await checked(`
        const check = (condition, message) => { if (!condition) throw new Error(message); };
        await document.images[0].decode();
        await new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)));
        check(document.documentElement.scrollWidth <= innerWidth, 'Email must fit the phone viewport');
        check(document.querySelector('.email-title').textContent === 'Send PINCode', 'PIN heading is visible');
        check(getComputedStyle(document.body).backgroundColor === 'rgb(37, 37, 37)', 'Mobile email dark background is preserved');
        const image = document.images[0], rect = image.getBoundingClientRect();
        check(image.naturalWidth === 200 && rect.width === 86 && rect.height === 86, 'Transparent clinic emblem is not distorted');
        check(Math.abs(rect.left + rect.width / 2 - innerWidth / 2) < 2, 'Clinic logo is centered');
        const code = Array.from(document.querySelectorAll('td')).find(node => node.children.length === 0 && node.textContent.trim() === '012345');
        check(code && getComputedStyle(code).color === 'rgb(15, 143, 130)', 'All six PIN digits, including leading zero, use the mobile teal color');
        if (innerWidth <= 480) check(getComputedStyle(document.querySelector('.email-content')).paddingLeft === '24px', 'Phone padding stays compact');
      `);
      fs.writeFileSync(path.join(outputDirectory, `pin-email-${width}.png`), (await testWindow.webContents.capturePage()).toPNG());
      const recovery = securityCodeEmailHtml({
        code: "012345", codeType: "verification", recipientName: "Synthetic Staff",
        title: "Reset your password", expiresLabel: "5 minutes",
        description: "Use this one-time verification code to reset your Alphastar password.",
      }).replace(/(<img[^>]*src=")[^"]+("[^>]*>)/, (_, before, after) => before + logo + after);
      await testWindow.loadURL(`data:text/html;charset=utf-8,${encodeURIComponent(recovery)}`);
      await checked(`
        await document.images[0].decode();
        await new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)));
        if (document.documentElement.scrollWidth > innerWidth) throw new Error('Verification email must fit phone widths');
        if (document.querySelector('.email-title').textContent !== 'Send VerificationCode') throw new Error('Recovery uses the mobile verification heading');
        if (!document.body.textContent.includes('Verification Code')) throw new Error('Recovery labels the one-time code correctly');
        if (/\\bPIN\\b/.test(document.body.textContent)) throw new Error('Password recovery must not call the emailed code a PIN');
        const heading = document.querySelector('.email-title span').getBoundingClientRect();
        if (heading.left < 0 || heading.right > innerWidth) throw new Error('Verification heading must not be clipped');
      `);
      fs.writeFileSync(path.join(outputDirectory, `password-reset-email-${width}.png`), (await testWindow.webContents.capturePage()).toPNG());
      const welcome = staffAccountCreatedEmailHtml({ recipientName: "Juan Dela Cruz" }).replace(/(<img[^>]*src=")[^"]+("[^>]*>)/, (_, before, after) => before + logo + after);
      await testWindow.loadURL(`data:text/html;charset=utf-8,${encodeURIComponent(welcome)}`);
      await checked(`
        await document.images[0].decode(); await new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)));
        if (document.documentElement.scrollWidth > innerWidth) throw new Error('Staff welcome must fit phone widths');
        if (document.querySelector('.email-title').textContent !== 'Welcome to Alphastar') throw new Error('Staff welcome must use the mobile welcome heading');
        if (!document.body.textContent.includes('does not contain your password')) throw new Error('Staff welcome keeps its security notice');
      `);
      fs.writeFileSync(path.join(outputDirectory, `staff-welcome-${width}.png`), (await testWindow.webContents.capturePage()).toPNG());
    }
    testWindow.setContentSize(1024, 900);
    await testWindow.loadURL("data:text/html,<html><head></head><body><div id='app'></div></body></html>");
    await checked(`
      const app = document.querySelector('#app'), state = { otpSeconds: 300, otpResendSeconds: 60, otpDeliveryMessage: 'PIN code sent to your email.' };
      const OTP_SENDER_EMAIL = 'test@example.test', authLogoSrc = () => ${JSON.stringify(logo)}, esc = value => String(value);
      const verificationRecipientEmail = () => 'staff@example.test', verificationSenderEmail = () => OTP_SENDER_EMAIL, screenTransitionClass = () => '', startOtpTimer = () => {};
      const style = document.createElement('style'); style.textContent = ${JSON.stringify(css)}; document.head.append(style);
      ${["formatTimer", "desktopPinMarkup", "syncDesktopPinSlots", "renderOtp"].map(functionSource).join("\n")}
      renderOtp(); document.images[0].src = ${JSON.stringify(logo)}; await document.images[0].decode();
      await new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)));
      if (!document.querySelector('#staffLoginPin[type="password"]') || document.querySelector('.pin-title').textContent !== 'Login to Alphastar') throw new Error('Real sign-in uses a masked saved PIN');
      if (document.querySelector('#resendOtp') || document.querySelector('#countdown') || document.querySelector('#otpSendStatus')) throw new Error('Saved PIN must not show email delivery or resend controls');
      const card = document.querySelector('.pin-card').getBoundingClientRect();
      for (const input of document.querySelectorAll('#staffLoginPin')) { const rect = input.getBoundingClientRect(); if (rect.left < card.left || rect.right > card.right) throw new Error('PIN must stay inside the login card'); }
    `);
    fs.writeFileSync(path.join(outputDirectory, "pin-sign-in-1024.png"), (await testWindow.webContents.capturePage()).toPNG());
    await checked(`
      const app = document.querySelector('#app'), state = {};
      let desktopPasswordReset = {};
      const esc = value => String(value);
      ${codeEntrySource}
      ${["appLogoSrc", "syncLogoImages", "desktopResetStep", "desktopResetIcon", "desktopResetPasswordRules", "renderPasswordReset"].map(functionSource).join("\n")}
      for (const reset of [{}, { challengeToken: 'test-challenge' }, { resetToken: 'test-reset' }]) {
        desktopPasswordReset = reset; renderPasswordReset();
        const image = document.querySelector('.password-reset-logo');
        if (!image || image.getAttribute('src') !== './assets/alphastarlogo.png') throw new Error('Every reset step must use the transparent clinic icon');
        image.src = ${JSON.stringify(logo)}; await image.decode(); syncLogoImages();
        if (image.src !== ${JSON.stringify(logo)}) throw new Error('Logo refresh must not restore the wordmark');
        const rect = image.getBoundingClientRect(), card = document.querySelector('.auth-card').getBoundingClientRect(), style = getComputedStyle(image);
        if (rect.width !== 64 || rect.height !== 64 || Math.abs(rect.left + rect.width / 2 - card.left - card.width / 2) > 1) throw new Error('Transparent recovery icon must remain compact, square and centered');
        if (style.backgroundColor !== 'rgba(0, 0, 0, 0)' || style.boxShadow !== 'none' || style.filter !== 'none') throw new Error('Icon must have no background or effects');
      }
      desktopPasswordReset = {}; renderPasswordReset(); document.querySelector('.password-reset-logo').src = ${JSON.stringify(logo)};
      await document.images[0].decode(); await new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)));
    `);
    fs.writeFileSync(path.join(outputDirectory, "forgot-password-1024.png"), (await testWindow.webContents.capturePage()).toPNG());
    console.log("PASS: Recovery emails fit phone/desktop widths; saved PIN sign-in has no email controls. Forgot Password retains its transparent icon. No email, credentials or network used.");
    app.exit(0);
  } catch (error) {
    console.error(error.stack || error.message);
    app.exit(1);
  }
});
