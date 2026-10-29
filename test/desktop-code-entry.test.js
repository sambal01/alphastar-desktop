const test = require("node:test"), assert = require("node:assert/strict");
const fs = require("node:fs"), path = require("node:path");
const codeEntry = require("../src/js/desktop-code-entry");
function fixture(type = "text") {
  const handlers = new Map();
  const document = { activeElement: null, defaultView: { Event: class { constructor(type) { this.type = type; } } },
    addEventListener(name, callback) { if (!handlers.has(name)) handlers.set(name, []); handlers.get(name).push(callback); } };
  const slots = Array.from({ length: 6 }, (_, index) => {
    const classes = new Set();
    return { classes, textContent: "", classList: { toggle(name, value) { if (value) classes.add(name); else classes.delete(name); } },
      getBoundingClientRect: () => ({ left: index * 52, width: 44 }) };
  });
  const entry = { querySelectorAll: () => slots, querySelector: () => input };
  const input = { type, value: "", disabled: false, selectionStart: 0, selectionEnd: 0, ownerDocument: document,
    form: { inert: false, requestSubmit: () => assert.fail("Code entry must not submit recovery") },
    closest: selector => selector === "[data-code-entry]" ? entry : null,
    matches: selector => selector === ".recovery-code-input",
    focus() { document.activeElement = input; },
    setSelectionRange(start, end) { input.selectionStart = start; input.selectionEnd = end; },
    dispatchEvent(event) { for (const callback of handlers.get(event.type) || []) callback({ ...event, target: input }); } };
  document.querySelectorAll = () => [input];
  return { input, entry, slots, document, handlers };
}
test("recovery field has six boxes and one accessible input with no copied credential value", () => {
  const html = codeEntry.field({ id: "code", name: "code", label: '<Code "label">', describedBy: "error" });
  assert.equal((html.match(/<input /g) || []).length, 1);
  assert.equal((html.match(/data-code-slot=/g) || []).length, 6);
  assert.match(html, /for="code">&lt;Code &quot;label&quot;&gt;/);
  assert.match(html, /aria-hidden="true"/); assert.match(html, /aria-describedby="error"/);
  assert.match(html, /autocomplete="one-time-code"/); assert.doesNotMatch(html, /value=/);
});
test("OTP boxes preserve leading zeroes and track sanitized digits and caret without submitting", () => {
  const f = fixture(); f.input.value = "0a12b34567"; f.input.focus(); f.input.setSelectionRange(2, 2);
  codeEntry.sync(f.input);
  assert.equal(f.input.value, "012345");
  assert.equal(f.slots.map(slot => slot.textContent).join(""), "012345");
  assert.equal(f.slots.filter(slot => slot.classes.has("filled")).length, 6);
  assert.equal(f.slots.findIndex(slot => slot.classes.has("current")), 2);
  f.input.value = "01"; codeEntry.refresh(f.document);
  assert.equal(f.slots.filter(slot => slot.classes.has("filled")).length, 2);
  assert.equal(f.slots.map(slot => slot.textContent).join(""), "01");
});
test("PIN boxes never render PIN digits and remove stale filled/focus states", () => {
  const f = fixture("password"); f.input.value = "093182"; f.input.focus(); codeEntry.sync(f.input);
  assert.ok(f.slots.every(slot => slot.textContent === "" && slot.classes.has("filled")));
  f.input.disabled = true; codeEntry.sync(f.input); assert.ok(f.slots.every(slot => !slot.classes.has("current")));
  f.input.value = ""; f.input.disabled = false; f.input.form.inert = true; codeEntry.sync(f.input);
  assert.ok(f.slots.every(slot => !slot.classes.has("filled") && !slot.classes.has("current")));
});
test("listeners bind once, a box click selects its digit, and formatted paste fills all six", () => {
  const f = fixture(); codeEntry.bind(f.document); codeEntry.bind(f.document);
  assert.ok([...f.handlers.values()].every(callbacks => callbacks.length === 1));
  f.input.value = "01234";
  f.handlers.get("click")[0]({ target: f.input, detail: 1, clientX: 126 });
  assert.equal(f.document.activeElement, f.input);
  assert.deepEqual([f.input.selectionStart, f.input.selectionEnd], [2, 3]);
  f.input.setSelectionRange(0, 5);
  let prevented = false;
  f.handlers.get("paste")[0]({ target: f.input, clipboardData: { getData: () => "0a12 346" }, preventDefault: () => { prevented = true; } });
  assert.equal(prevented, true); assert.equal(f.input.value, "012346");
  assert.equal(f.slots.map(slot => slot.textContent).join(""), "012346");
  assert.deepEqual([f.input.selectionStart, f.input.selectionEnd], [6, 6]);
  f.handlers.get("focusout")[0]({ target: f.input });
  assert.ok(f.slots.every(slot => !slot.classes.has("current")));
});
test("code-entry display does not store, send or automatically submit codes", () => {
  const source = fs.readFileSync(path.join(__dirname, "../src/js/desktop-code-entry.js"), "utf8");
  assert.doesNotMatch(source, /\b(?:localStorage|sessionStorage|fetch)\b|\.requestSubmit\s*\(/);
});
