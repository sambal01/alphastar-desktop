const test = require("node:test"), assert = require("node:assert/strict");
const fs = require("node:fs"), path = require("node:path"), vm = require("node:vm");
const source = fs.readFileSync(path.join(__dirname, "../src/app.js"), "utf8");
const css = fs.readFileSync(path.join(__dirname, "../src/styles.css"), "utf8");

test("both login modes keep their switch links just after the Sign In form", () => {
  const start = source.indexOf("function renderFirebaseLogin() {"), rest = source.slice(start);
  assert.ok(start >= 0);
  const render = rest.slice(0, rest.indexOf("\n}") + 2);
  for (const [mode, target, message] of [["staff", "admin", "Authorized administrators can use"], ["admin", "staff", "Not an administrator?"]]) {
    const context = vm.createContext({ app: {}, state: { loginMode: mode, rememberMe: false },
      authLogoSrc: () => "./assets/alphastarlogo.png", screenTransitionClass: () => "", esc: value => String(value) });
    vm.runInContext(render + "\nrenderFirebaseLogin();", context);
    const html = context.app.innerHTML;
    assert.match(html, /type="submit">Sign In /);
    assert.ok(html.includes('</form><p class="switch-mode">' + message));
    assert.ok(html.includes('data-login-mode="' + target + '"'));
    assert.match(html, /id="loginError" class="auth-error"><\/div>/);
  }
});

test("only an empty login error collapses, leaving the small switch-link margin and real errors intact", () => {
  assert.match(css, /#loginForm \.auth-error:empty \{ min-height: 0; margin: 0; \}/);
  assert.match(css, /\.switch-mode \{\s*margin: 8px 0 0;/);
  assert.match(css, /\.auth-error \{\s*min-height: 20px;\s*margin: 9px 0;/);
});
