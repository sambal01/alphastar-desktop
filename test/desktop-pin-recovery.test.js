const assert = require("node:assert/strict");
const test = require("node:test");
const fs = require("node:fs"), path = require("node:path"), vm = require("node:vm");
const source = fs.readFileSync(path.join(__dirname, "../src/js/desktop-pin-recovery.js"), "utf8");

// Minimal DOM fixture: native dialog behavior is covered separately in Electron.
class Element {
  constructor(document, tag, attributes = {}) {
    this.document = document; this.tagName = tag; this.attributes = { ...attributes };
    this.listeners = new Map(); this.children = []; this.parent = null; this.open = false;
    this.value = attributes.value || ""; this.disabled = false; this.textContent = "";
  }
  get id() { return this.attributes.id || ""; }
  get isConnected() { return this.root || Boolean(this.parent?.isConnected); }
  setAttribute(name, value) { this.attributes[name] = value; }
  getAttribute(name) { return this.attributes[name]; }
  hasAttribute(name) { return Object.hasOwn(this.attributes, name); }
  removeAttribute(name) { delete this.attributes[name]; }
  appendChild(child) { child.parent = this; this.children.push(child); return child; }
  remove() { if (this.parent) this.parent.children = this.parent.children.filter(node => node !== this); this.parent = null; }
  matches(selector) {
    return selector.split(",").some(part => {
      const value = part.trim();
      if (value.startsWith("#")) return this.id === value.slice(1);
      if (value.startsWith(".")) return String(this.attributes.class || this.className || "").split(/\s+/).includes(value.slice(1));
      const attribute = /^\[([^=\]]+)(?:="([^"]*)")?\]$/.exec(value);
      return attribute ? this.hasAttribute(attribute[1]) && (attribute[2] === undefined || this.getAttribute(attribute[1]) === attribute[2]) : this.tagName === value;
    });
  }
  closest(selector) { return this.matches(selector) ? this : this.parent?.closest(selector); }
  querySelectorAll(selector) { return this.children.flatMap(node => [...(node.matches(selector) ? [node] : []), ...node.querySelectorAll(selector)]); }
  querySelector(selector) { return this.querySelectorAll(selector)[0] || null; }
  contains(target) { return this === target || this.children.some(node => node.contains(target)); }
  set innerHTML(html) {
    this.html = html; this.children.forEach(node => { node.parent = null; }); this.children = [];
    for (const match of html.matchAll(/<([a-z][a-z0-9-]*)\b([^>]*)>/g)) {
      const attributes = {};
      for (const attribute of match[2].matchAll(/([a-zA-Z][a-zA-Z0-9-]*)(?:="([^"]*)")?/g)) attributes[attribute[1]] = attribute[2] ?? "";
      this.appendChild(new Element(this.document, match[1], attributes));
    }
  }
  get innerHTML() { return this.html || ""; }
  addEventListener(name, callback) { if (!this.listeners.has(name)) this.listeners.set(name, new Set()); this.listeners.get(name).add(callback); }
  removeEventListener(name, callback) { this.listeners.get(name)?.delete(callback); }
  dispatch(name, target = this) {
    const event = { target, prevented: false, preventDefault() { this.prevented = true; }, stopPropagation() {} };
    for (const callback of this.listeners.get(name) || []) callback(event);
    return event;
  }
  showModal() { this.open = true; this.document.modal = this; }
  close() { this.open = false; this.dispatch("close"); }
  focus() { if (!this.disabled) this.document.activeElement = this; }
}
function deferred() { let resolve, reject; const promise = new Promise((yes, no) => { resolve = yes; reject = no; }); return { promise, resolve, reject }; }
const flush = () => new Promise(resolve => setImmediate(resolve));
function fixture(handler) {
  let time = 1800000000000, nextTimer = 0, account = { uid: "fictional-staff", email: "Staff@Example.invalid" };
  const timers = new Map(), calls = [], resets = [], closes = [];
  const document = new Element(null, "document"); document.document = document;
  document.createElement = tag => new Element(document, tag);
  const surface = new Element(document, "main"); surface.root = true;
  const help = surface.appendChild(new Element(document, "div", { "data-pin-help-content": "" }));
  const module = { exports: {} };
  vm.runInNewContext(source, { module, globalThis: { AlphaDesktopCodeEntry: require("../src/js/desktop-code-entry") }, Date, setInterval: callback => { timers.set(++nextTimer, callback); return nextTimer; }, clearInterval: id => timers.delete(id) });
  const result = (step) => step === "send" ? { challengeToken: "fictional-challenge", expiresAt: time + 300000, resendAfterSeconds: 60 } : step === "verify" ? { resetToken: "fictional-reset-grant", expiresAt: time + 300000 } : { ok: true, configured: true };
  const controller = module.exports.create({ document, icon: () => "<svg></svg>", getAccount: () => account,
    request: async (step, payload) => { calls.push({ step, payload: JSON.parse(JSON.stringify(payload)) }); return handler ? handler(step, payload, result(step)) : result(step); },
    onReset: () => resets.push(true), onClose: () => closes.push(true), now: () => time });
  return { document, surface, help, controller, timers, calls, resets, closes, result,
    get dialog() { return help.querySelector(".pin-recovery-dialog"); },
    get(selector) { return this.dialog?.querySelector(selector) || null; },
    async submit() { this.dialog.dispatch("submit", this.get("#pinRecoveryForm")); await flush(); },
    async click(selector) { this.dialog.dispatch("click", this.get(selector)); await flush(); },
    input(selector, value) { const input = this.get(selector); input.value = value; this.dialog.dispatch("input", input); },
    advance(ms, run = true) { time += ms; if (run) for (const callback of [...timers.values()]) callback(); },
    switchAccount() { account = { uid: "other-fictional-staff", email: "other@example.invalid" }; }
  };
}
async function confirmStage(f) {
  f.controller.open(f.surface); await f.submit(); f.input("#pinRecoveryOtp", "123456"); await f.submit();
}
test("Step 1 displays the registered email in a read-only field and sending OTP stays account-bound", async () => {
  const f = fixture(); assert.equal(f.controller.open(f.surface), true);
  assert.equal(f.dialog.getAttribute("data-reset-stage"), "send");
  for (const part of ["pin-recovery-header", "pin-recovery-content", "pin-recovery-actions"]) assert.ok(f.dialog.innerHTML.includes(`class="${part}"`));
  assert.equal(f.dialog.open, true); assert.equal(f.calls.length, 0);
  const email = f.get("#pinRecoveryEmail");
  assert.equal(email.getAttribute("type"), "email"); assert.equal(email.value, "staff@example.invalid");
  assert.equal(email.hasAttribute("readonly"), true); assert.equal(email.getAttribute("aria-describedby"), "pinRecoveryInstructions");
  assert.doesNotMatch(f.dialog.innerHTML, /Account email|reset-info-card/);
  assert.match(f.dialog.innerHTML, /clinic account email to receive a one-time code/);
  for (const label of ["Email Address", "Verify OTP", "New PIN"]) assert.ok(f.dialog.innerHTML.includes(label));
  assert.equal(f.dialog.getAttribute("aria-labelledby"), "pinRecoveryTitle");
  assert.equal(f.document.activeElement, f.get('[type="submit"]'));
  email.value = "another@example.invalid";
  await f.submit(); assert.deepEqual(f.calls[0], { step: "send", payload: { email: "staff@example.invalid" } });
  assert.equal(f.get("#pinRecoveryEmail"), null);
  assert.equal(f.dialog.getAttribute("data-reset-stage"), "verify");
  assert.equal(f.get("#pinRecoveryOtp").getAttribute("autocomplete"), "one-time-code");
  assert.equal(f.document.activeElement, f.get("#pinRecoveryOtp"));
  assert.equal(f.get("[data-pin-recovery-resend]").disabled, true);
  assert.equal(f.timers.size, 1); f.controller.close();
});
test("duplicate requests are blocked and closing ignores a late send result", async () => {
  const pending = deferred(), f = fixture(() => pending.promise); f.controller.open(f.surface);
  const first = f.submit(); await f.submit(); assert.equal(f.calls.length, 1);
  f.controller.close(); pending.resolve(f.result("send")); await first; await flush();
  assert.equal(f.dialog, null); assert.equal(f.timers.size, 0); assert.equal(f.resets.length, 0); assert.equal(f.closes.length, 1);
});
test("OTP sanitizes input, rejects incomplete/expired codes, and failed verification clears and refocuses", async () => {
  const f = fixture((step, payload, result) => { if (step === "verify") throw new Error("That OTP is incorrect."); return result; });
  f.controller.open(f.surface); await f.submit();
  f.input("#pinRecoveryOtp", "12a 3"); assert.equal(f.get("#pinRecoveryOtp").value, "123");
  await f.submit(); assert.equal(f.calls.length, 1); assert.match(f.get("#pinRecoveryError").textContent, /complete/);
  f.input("#pinRecoveryOtp", "123456"); await f.submit();
  assert.equal(f.calls.length, 2); assert.equal(f.get("#pinRecoveryOtp").value, "");
  assert.equal(f.document.activeElement, f.get("#pinRecoveryOtp"));
  assert.match(f.get("#pinRecoveryError").textContent, /incorrect/);
  f.advance(300000); f.input("#pinRecoveryOtp", "123456"); await f.submit();
  assert.equal(f.calls.length, 2); assert.equal(f.get('[type="submit"]').disabled, true);
  assert.match(f.get("#pinRecoveryExpiry").textContent, /expired/); f.controller.close();
});
test("failed resend honors server cooldown and preserves the usable original challenge", async () => {
  let sends = 0;
  const f = fixture((step, payload, result) => { if (step === "send" && ++sends > 1) throw Object.assign(new Error("Please wait before requesting another code."), { resendAfterSeconds: 90 }); return result; });
  f.controller.open(f.surface); await f.submit(); await f.click("[data-pin-recovery-resend]"); assert.equal(f.calls.length, 1);
  f.advance(60000); await f.click("[data-pin-recovery-resend]");
  assert.equal(f.calls.length, 2); assert.equal(f.get("[data-pin-recovery-resend]").disabled, true);
  assert.match(f.get("[data-pin-recovery-resend]").textContent, /1:30/);
  f.input("#pinRecoveryOtp", "123456"); await f.submit();
  assert.equal(f.calls[2].payload.challengeToken, "fictional-challenge");
  assert.ok(f.get("#pinRecoveryNewPin")); f.controller.close();
});
test("PIN validation preserves the new PIN on mismatch and success never unlocks the app", async () => {
  const f = fixture(); await confirmStage(f);
  assert.equal(f.timers.size, 0); assert.equal(f.get("#pinRecoveryOtp"), null);
  assert.equal(f.get("#pinRecoveryNewPin").getAttribute("type"), "password");
  f.input("#pinRecoveryNewPin", "456789"); f.input("#pinRecoveryConfirmPin", "456780"); await f.submit();
  assert.equal(f.calls.length, 2); assert.match(f.get("#pinRecoveryError").textContent, /do not match/);
  assert.equal(f.get("#pinRecoveryNewPin").value, "456789");
  assert.equal(f.document.activeElement, f.get("#pinRecoveryConfirmPin"));
  f.input("#pinRecoveryConfirmPin", "456789"); await f.submit();
  assert.deepEqual(f.calls[2], { step: "confirm", payload: { email: "staff@example.invalid", resetToken: "fictional-reset-grant", pin: "456789", confirmPin: "456789" } });
  assert.equal(f.resets.length, 1); assert.equal(f.closes.length, 0);
  assert.ok(f.dialog.querySelectorAll("input").every(input => !input.value && input.disabled));
  assert.match(f.get(".pin-recovery-result-overlay").innerHTML, /Your PIN has been reset\. Enter your new PIN to continue\./);
  assert.equal(f.dialog.open, true); await f.click("[data-pin-recovery-continue]"); assert.equal(f.closes.length, 1);
});
test("dismiss, reopen, and owner switch cannot apply an old confirmation or retain grants", async () => {
  const pending = deferred(), f = fixture((step, payload, result) => step === "confirm" ? pending.promise : result);
  await confirmStage(f); f.input("#pinRecoveryNewPin", "456789"); f.input("#pinRecoveryConfirmPin", "456789");
  const saving = f.submit(); f.controller.close({ restoreFocus: false }); assert.equal(f.closes.length, 0);
  f.controller.open(f.surface); pending.resolve({ ok: true, configured: true }); await saving; await flush();
  assert.equal(f.resets.length, 0); assert.equal(f.get("#pinRecoveryOtp"), null); assert.equal(f.get("#pinRecoveryNewPin"), null);
  assert.equal(f.get("input")?.id, "pinRecoveryEmail"); assert.equal(f.get("#pinRecoveryEmail").hasAttribute("readonly"), true);
  f.controller.close({ restoreFocus: false });
  const ownerPending = deferred(), g = fixture((step, payload, result) => step === "verify" ? ownerPending.promise : result);
  g.controller.open(g.surface); await g.submit(); g.input("#pinRecoveryOtp", "123456"); const verifying = g.submit();
  g.switchAccount(); ownerPending.resolve(g.result("verify")); await verifying; await flush();
  assert.equal(g.get("#pinRecoveryNewPin"), null); assert.equal(g.resets.length, 0);
  g.advance(1000); assert.equal(g.dialog, null); assert.equal(g.timers.size, 0); assert.equal(g.closes.length, 0);
});
test("Escape and native close clean listeners, fields, timers and callbacks exactly once", async () => {
  const f = fixture(); f.controller.open(f.surface); await f.submit(); const dialog = f.dialog;
  f.input("#pinRecoveryOtp", "123456"); const field = f.get("#pinRecoveryOtp");
  assert.equal(dialog.dispatch("cancel").prevented, true); assert.equal(field.value, "");
  assert.equal(f.dialog, null); assert.equal(f.timers.size, 0); assert.equal(f.closes.length, 1);
  for (const callbacks of dialog.listeners.values()) assert.equal(callbacks.size, 0);
  assert.equal(f.document.listeners.get("visibilitychange").size, 0);
  f.controller.open(f.surface); f.dialog.close(); assert.equal(f.closes.length, 2); f.controller.close(); assert.equal(f.closes.length, 2);
});
test("invalid response grants and expired reset authorization cannot complete recovery", async () => {
  const bad = fixture(() => ({ challengeToken: "missing-expiry" })); bad.controller.open(bad.surface); await bad.submit();
  assert.equal(bad.get("#pinRecoveryOtp"), null); assert.match(bad.get("#pinRecoveryError").textContent, /could not/); bad.controller.close();
  const f = fixture(); await confirmStage(f); f.advance(300000);
  f.input("#pinRecoveryNewPin", "456789"); f.input("#pinRecoveryConfirmPin", "456789"); await f.submit();
  assert.equal(f.calls.length, 2); assert.equal(f.resets.length, 0); assert.match(f.get("#pinRecoveryError").textContent, /expired/); f.controller.close();
});
test("module never accesses browser credential storage or unlocks through a side effect", () => {
  assert.doesNotMatch(source, /localStorage|sessionStorage|indexedDB|startSession|desktopTwoFactor\s*=/);
  assert.match(source, /activeDialog\.isConnected && currentOwner\(\)/);
});
test("an initial send rate limit is honored before another request and cleared on close", async () => {
  let sends = 0;
  const f = fixture((step, payload, result) => { if (++sends === 1) throw Object.assign(new Error("Please wait before sending another code."), { resendAfterSeconds: 30 }); return result; });
  f.controller.open(f.surface); await f.submit();
  assert.equal(f.calls.length, 1); assert.equal(f.get('[type="submit"]').disabled, true);
  assert.match(f.get('[type="submit"]').textContent, /0:30/); assert.equal(f.timers.size, 1);
  await f.submit(); assert.equal(f.calls.length, 1); f.advance(30000); assert.equal(f.timers.size, 0);
  await f.submit(); assert.equal(f.calls.length, 2); assert.ok(f.get("#pinRecoveryOtp")); f.controller.close();
});
test("closing immediately clears sensitive request objects even if transport is still pending", async () => {
  let pendingPayload;
  const pending = deferred(), f = fixture((step, payload, result) => { if (step === "confirm") { pendingPayload = payload; return pending.promise; } return result; });
  await confirmStage(f); f.input("#pinRecoveryNewPin", "456789"); f.input("#pinRecoveryConfirmPin", "456789");
  const saving = f.submit(); assert.equal(pendingPayload.pin, "456789");
  f.controller.close({ restoreFocus: false });
  assert.deepEqual(Object.keys(pendingPayload), ["email"]);
  pending.resolve({ ok: true, configured: true }); await saving; assert.equal(f.resets.length, 0);
});

test("Step 3 PIN visibility controls are independent and default to hidden", async () => {
  const f = fixture(); await confirmStage(f);
  assert.equal(f.get('#pinRecoveryForm').getAttribute('class'), 'pin-recovery-pin-form');
  assert.equal(f.get("[data-pin-recovery-eye=\"pinRecoveryNewPin\"]").getAttribute("aria-controls"), "pinRecoveryNewPin");
  f.input("#pinRecoveryNewPin", "012345"); f.input("#pinRecoveryConfirmPin", "012345");
  await f.click('[data-pin-recovery-eye="pinRecoveryNewPin"]');
  assert.equal(f.get("#pinRecoveryNewPin").getAttribute("type"), "text");
  assert.equal(f.get("#pinRecoveryConfirmPin").getAttribute("type"), "password");
  assert.equal(f.get('[data-pin-recovery-eye="pinRecoveryNewPin"]').getAttribute("aria-pressed"), "true");
  await f.click('[data-pin-recovery-eye="pinRecoveryConfirmPin"]');
  assert.equal(f.get("#pinRecoveryConfirmPin").getAttribute("type"), "text");
  await f.click('[data-pin-recovery-eye="pinRecoveryNewPin"]');
  assert.equal(f.get("#pinRecoveryNewPin").getAttribute("type"), "password");
  assert.equal(f.get("#pinRecoveryConfirmPin").getAttribute("type"), "text");
  assert.equal(f.get("#pinRecoveryNewPin").value, "012345");
  assert.equal(f.calls.length, 2); f.controller.close();
});

test("only the Step 3 PIN form uses the shared box-and-button alignment", async () => {
  const f = fixture(); f.controller.open(f.surface);
  assert.notEqual(f.get('#pinRecoveryForm').getAttribute('class'), 'pin-recovery-pin-form');
  await f.submit();
  assert.notEqual(f.get('#pinRecoveryForm').getAttribute('class'), 'pin-recovery-pin-form');
  f.input('#pinRecoveryOtp', '123456'); await f.submit();
  assert.equal(f.get('#pinRecoveryForm').getAttribute('class'), 'pin-recovery-pin-form');
  const css = fs.readFileSync(path.join(__dirname, '../src/styles.css'), 'utf8');
  assert.match(css, /\.pin-recovery-pin-form \{[^}]*--pin-eye-size: 36px;[^}]*--pin-eye-gap: 6px;[^}]*width: min\(346px, 100%\)/);
  assert.match(css, /\.pin-recovery-secret-field \{[^}]*grid-template-columns: minmax\(0, 1fr\) var\(--pin-eye-size\)/);
  assert.match(css, /\.pin-recovery-eye \{[^}]*grid-column: 2; grid-row: 2; align-self: center/);
  assert.match(css, /\.pin-recovery-dialog \.pin-recovery-pin-form > \.reset-primary \{[^}]*width: calc\(100% - var\(--pin-eye-size\) - var\(--pin-eye-gap\)\)/);
  f.controller.close();
});

test("successful saving shows an in-Step-3 result with only Continue and no automatic unlock", async () => {
  const pending = deferred(), f = fixture((step, payload, result) => step === "confirm" ? pending.promise : result);
  await confirmStage(f);
  f.input("#pinRecoveryNewPin", "012345"); f.input("#pinRecoveryConfirmPin", "012345");
  await f.click('[data-pin-recovery-eye="pinRecoveryNewPin"]'); const saving = f.submit();
  assert.equal(f.get(".pin-recovery-result-overlay"), null); assert.equal(f.calls.length, 3);
  assert.equal(f.get("#pinRecoveryNewPin").getAttribute("type"), "password");
  assert.equal(f.get('[data-pin-recovery-eye="pinRecoveryNewPin"]').disabled, true);
  await f.submit(); assert.equal(f.calls.length, 3);
  pending.resolve({ ok: true, configured: true }); await saving; await flush();
  const popup = f.get(".pin-recovery-result-overlay"); assert.ok(popup);
  assert.equal(f.dialog.getAttribute("data-reset-stage"), "success");
  assert.match(f.dialog.innerHTML, /STEP 3 OF 3/);
  assert.equal(f.get(".pin-recovery-content").inert, true);
  assert.equal(popup.querySelectorAll("button").length, 1);
  assert.equal(f.document.activeElement, f.get("[data-pin-recovery-continue]"));
  assert.doesNotMatch(popup.innerHTML, /012345|confirm-no|confirm-yes/);
  assert.ok(f.dialog.querySelectorAll("input").every(input => !input.value && input.disabled));
  await f.submit(); assert.equal(f.calls.length, 3);
  await f.click("[data-pin-recovery-continue]"); assert.equal(f.dialog, null); assert.equal(f.closes.length, 1);
  assert.equal(f.calls.length, 3); assert.equal(f.calls[2].payload.pin, "012345");
  assert.equal(f.resets.length, 1); f.controller.close();
});

test("expired authorization or an account change cannot save or show a success popup", async () => {
  for (const change of [f => f.advance(300000), f => f.switchAccount()]) {
    const f = fixture(); await confirmStage(f);
    f.input("#pinRecoveryNewPin", "012345"); f.input("#pinRecoveryConfirmPin", "012345");
    change(f); await f.submit();
    assert.equal(f.get(".pin-recovery-result-overlay"), null);
    assert.equal(f.calls.length, 2); assert.equal(f.resets.length, 0); f.controller.close();
  }
});

test("failed PIN saving restores controls, clears secrets and resets visibility", async () => {
  const f = fixture((step, payload, result) => { if (step === "confirm") throw new Error("Synthetic save failure"); return result; });
  await confirmStage(f); f.input("#pinRecoveryNewPin", "012345"); f.input("#pinRecoveryConfirmPin", "012345");
  await f.click('[data-pin-recovery-eye="pinRecoveryNewPin"]'); await f.submit();
  for (const id of ["pinRecoveryNewPin", "pinRecoveryConfirmPin"]) {
    assert.equal(f.get(`#${id}`).value, ""); assert.equal(f.get(`#${id}`).disabled, false);
    assert.equal(f.get(`#${id}`).getAttribute("type"), "password");
    assert.equal(f.get(`[data-pin-recovery-eye="${id}"]`).disabled, false);
    assert.equal(f.get(`[data-pin-recovery-eye="${id}"]`).getAttribute("aria-pressed"), "false");
  }
  assert.equal(f.get(".pin-recovery-result-overlay"), null);
  assert.match(f.get("#pinRecoveryError").textContent, /Synthetic save failure/);
  assert.equal(f.resets.length, 0); f.controller.close();
});
