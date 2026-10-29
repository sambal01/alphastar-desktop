const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const test = require("node:test");
const vm = require("node:vm");
const source = fs.readFileSync(path.join(__dirname, "../src/app.js"), "utf8");
const css = fs.readFileSync(path.join(__dirname, "../src/styles.css"), "utf8");

function functionSource(name) {
  const start = source.search(new RegExp(`^function ${name}\\(`, "m"));
  assert.ok(start >= 0, `${name} exists`);
  const remaining = source.slice(start), end = remaining.slice(1).search(/\n(?:async )?function /);
  return end < 0 ? remaining : remaining.slice(0, end + 1);
}

test("all Forgot Password steps use the transparent clinic icon without changing reset controls", () => {
  const context = vm.createContext({
    app: {}, state: {}, desktopPasswordReset: {}, esc: value => String(value),
    AlphaDesktopCodeEntry: require("../src/js/desktop-code-entry"),
    authLogoSrc() { throw new Error("Forgot Password must not use the wordmark"); },
  });
  for (const name of ["desktopResetStep", "desktopResetIcon", "desktopResetPasswordRules", "renderPasswordReset"]) vm.runInContext(functionSource(name), context);
  for (const [reset, button] of [[{}, "Send OTP"], [{ challengeToken: "test-challenge" }, "Verify OTP"], [{ resetToken: "test-reset" }, "Save Password"]]) {
    context.desktopPasswordReset = reset;
    context.renderPasswordReset();
    assert.match(context.app.innerHTML, /class="password-reset-logo" src="\.\/assets\/alphastarlogo\.png" alt="Alphastar"/);
    assert.match(context.app.innerHTML, /id="passwordResetForm"/);
    assert.match(context.app.innerHTML, /data-return-login/);
    assert.ok(context.app.innerHTML.includes(button));
    assert.doesNotMatch(context.app.innerHTML, /class="logo-mark"/);
  }
});

test("the Forgot Password icon is centered, square and free of added backgrounds or effects", () => {
  const style = css.match(/\.password-reset-logo\s*\{([^}]+)\}/)?.[1];
  assert.ok(style);
  for (const declaration of ["width: 92px", "height: 92px", "margin: 0 auto 16px", "object-fit: contain", "background: transparent", "box-shadow: none", "filter: none"]) assert.ok(style.includes(declaration), declaration);
  const png = fs.readFileSync(path.join(__dirname, "../src/assets/alphastarlogo.png"));
  assert.equal(png.readUInt32BE(0), 0x89504e47);
  assert.equal(png[25], 6, "Existing logo is an RGBA PNG");
});

test("theme and logo refresh cannot restore the wordmark on Forgot Password", () => {
  const refresh = functionSource("syncLogoImages");
  const selector = refresh.match(/querySelectorAll\("([^"]+)"\)/)?.[1];
  assert.ok(selector);
  assert.ok(!selector.includes(".password-reset-logo"));
  assert.match(selector, /\.logo-mark/);
  assert.match(functionSource("renderFirebaseLogin"), /class="logo-mark" src="\$\{authLogoSrc\(\)\}"/);
});
