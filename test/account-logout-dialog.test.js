const assert = require("node:assert/strict"), fs = require("node:fs"), path = require("node:path"), vm = require("node:vm"), test = require("node:test");
const source = fs.readFileSync(path.join(__dirname, "../src/app.js"), "utf8");
const css = fs.readFileSync(path.join(__dirname, "../src/styles.css"), "utf8");
const start = source.indexOf("function showWorkspaceLogoutConfirmation()"), end = source.indexOf("\nfunction ", start + 1);
assert.ok(start > 0 && end > start);
function fixture(screen = "app") {
  const document = { activeElement: { id: "logout-trigger" } }, listeners = new Map();
  const cancel = { focus() { document.activeElement = cancel; } }, confirm = { focus() { document.activeElement = confirm; } };
  const panel = { addEventListener(name, handler) { listeners.set(name, handler); } };
  const modalRoot = { innerHTML: "", querySelector: selector => selector === "[data-close-modal]" ? cancel : selector === '[data-confirm="logout"]' ? confirm : panel };
  const state = { screen }, context = vm.createContext({ state, document, modalRoot });
  vm.runInContext(source.slice(start, end), context);
  return { context, document, state, modalRoot, cancel, confirm, listeners };
}

test("account logout matches the PIN popup's title, copy and No/Yes without warning decorations", () => {
  const f = fixture(), trigger = f.document.activeElement; f.context.showWorkspaceLogoutConfirmation();
  assert.equal(f.state.lastFocused, trigger); assert.equal(f.document.activeElement, f.cancel);
  for (const part of ['class="modal-backdrop"', 'class="modal account-logout-modal"', 'role="dialog"', 'aria-modal="true"', 'aria-describedby="accountLogoutDescription"',
    'Confirm logout', 'Are you sure you want to log out of your Alphastar account?', 'aria-label="No, stay logged in">No', 'data-confirm="logout"', 'aria-label="Yes, log out">Yes']) assert.ok(f.modalRoot.innerHTML.includes(part), part);
  assert.equal((f.modalRoot.innerHTML.match(/<button /g) || []).length, 2);
  assert.doesNotMatch(f.modalRoot.innerHTML, /confirm-icon|btn-danger|modal-close|clinic-login|auth-page/);
  assert.match(source, /if \(t\.matches\("\[data-logout\]"\)\) return showWorkspaceLogoutConfirmation\(\);/);
});

test("account logout traps keyboard focus on No and Yes without changing session state", () => {
  const f = fixture(); f.context.showWorkspaceLogoutConfirmation();
  for (const [active, shiftKey, expected] of [[f.confirm, false, f.cancel], [f.cancel, true, f.confirm]]) {
    f.document.activeElement = active; let prevented = false;
    f.listeners.get("keydown")({ key: "Tab", shiftKey, preventDefault() { prevented = true; } });
    assert.equal(prevented, true); assert.equal(f.document.activeElement, expected);
  }
  assert.equal(f.state.screen, "app");
});

test("account logout is unavailable outside the authenticated workspace", () => {
  for (const screen of ["login", "otp", "pin-lock"]) {
    const f = fixture(screen); f.context.showWorkspaceLogoutConfirmation(); assert.equal(f.modalRoot.innerHTML, "");
  }
});

test("account logout inherits existing light/dark surfaces and the unchanged blurred workspace overlay", () => {
  const rule = css.match(/\.modal\.account-logout-modal \{([^}]*)\}/)?.[1]; assert.ok(rule);
  assert.match(rule, /width: min\(390px, 100%\)/); assert.match(rule, /padding: 26px 24px/); assert.match(rule, /border-radius: 18px/);
  assert.doesNotMatch(rule, /background|color:|filter|box-shadow/);
  assert.match(css, /\.modal-backdrop \{[^}]*background: rgba\(4, 42, 42, 0\.46\);[^}]*backdrop-filter: blur\(8px\)/);
  assert.match(css, /html\[data-theme="dark"\] \.modal-backdrop \{\s*background: rgba\(0, 11, 10, 0\.66\)/);
});
