const test = require("node:test"), assert = require("node:assert/strict");
const fs = require("node:fs"), path = require("node:path"), vm = require("node:vm");
const source = fs.readFileSync(path.join(__dirname, "../src/app.js"), "utf8");
function functionSource(name) {
  const start = source.search(new RegExp("^function " + name + "\\(", "m"));
  assert.ok(start >= 0, name);
  const rest = source.slice(start); return rest.slice(0, rest.indexOf("\n}") + 2);
}
function fixture() {
  const input = { value: "" };
  const rows = Object.fromEntries(["length", "number", "mixed-case", "special"].map(id => {
    const classes = new Set(), attributes = {}, dot = { textContent: "" };
    return [id, { classes, attributes, dot, classList: { toggle(name, met) { if (met) classes.add(name); else classes.delete(name); } },
      setAttribute(name, value) { attributes[name] = value; }, querySelector: () => dot }];
  }));
  const form = { querySelector(selector) { return selector === "#profileNewPassword" ? input : rows[selector.match(/data-profile-password-rule="([^"]+)"/)?.[1]] || null; } };
  const context = vm.createContext({ document: { querySelector: () => form } });
  for (const name of ["desktopResetPasswordRules", "desktopAccountPasswordRules", "profilePasswordError", "updateProfilePasswordRules"]) vm.runInContext(functionSource(name), context);
  return { context, input, rows, update(value) { input.value = value; context.updateProfilePasswordRules(form); } };
}

test("Account Access uses the four requested password requirements", () => {
  const f = fixture();
  assert.deepEqual(Array.from(f.context.desktopResetPasswordRules(), row => row.label), ["8 characters minimum", "At least one number", "Upper & lowercase letters", "At least one special character"]);
});

test("requirements update independently while typing and clear when the password is erased", () => {
  const f = fixture();
  for (const [value, expected] of [["", []], ["abcdefgh", ["length"]], ["Abcdefgh", ["length", "mixed-case"]], ["Abcd1234", ["length", "number", "mixed-case"]], ["Abcd123!", ["length", "number", "mixed-case", "special"]], ["", []]]) {
    f.update(value);
    for (const [id, row] of Object.entries(f.rows)) {
      const met = expected.includes(id);
      assert.equal(row.classes.has("met"), met, id + " for " + value);
      assert.equal(row.dot.textContent, met ? "✓" : "");
      assert.ok(row.attributes["aria-label"].endsWith(met ? ": met" : ": not met"));
    }
  }
});

test("password confirmation enforces the same four requirements displayed in the checklist", () => {
  const f = fixture();
  for (const password of ["Short1!", "MissingNumber!", "lowercase123!", "UPPERCASE123!", "MissingSpecial123", "AllRules123!"]) {
    const shown = f.context.desktopResetPasswordRules(password).every(rule => rule.met);
    const error = f.context.profilePasswordError({ currentPassword: "SyntheticOld123!", newPassword: password, confirmPassword: password });
    assert.equal(!error, shown, password);
  }
  assert.match(f.context.profilePasswordError({ currentPassword: "SyntheticOld123!", newPassword: "MissingSpecial123", confirmPassword: "MissingSpecial123" }), /special character/);
  assert.equal(f.context.profilePasswordError({}), "", "Other profile sections still do not require a password change");
});

test("the live checklist is wired to the new-password input and refreshed after a successful save", () => {
  assert.match(source, /if \(\["profileNewPassword", "profileConfirmPassword"\]\.includes\(e\.target\.id\)\) updateProfilePasswordRules\(e\.target\.form\)/);
  assert.match(source, /resetProfileConfirmation\(formElement, "password"\);\s+updateProfilePasswordRules\(formElement\)/);
  assert.match(source, /aria-describedby="profilePasswordRules"/);
});
