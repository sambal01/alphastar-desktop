const test = require("node:test"), assert = require("node:assert/strict");
const fs = require("node:fs"), path = require("node:path"), vm = require("node:vm");
const source = fs.readFileSync(path.join(__dirname, "../src/app.js"), "utf8");
function functionSource(name) {
  const start = source.search(new RegExp("^(?:async )?function " + name + "\\(", "m"));
  assert.ok(start >= 0, name);
  const rest = source.slice(start); return rest.slice(0, rest.indexOf("\n}") + 2);
}
function fixture(options = {}) {
  const profile = { name: "Test Admin", email: "staff@example.invalid", contact: "09123456789", address: "Fictional clinic" };
  const initial = { ...profile, currentPassword: "", newPassword: "", confirmPassword: "", currentPin: "", pin: "", confirmPin: "" };
  const element = (extra = {}) => {
    const classes = new Set();
    return { disabled: false, attributes: {}, dataset: {}, classList: { add: (...names) => names.forEach(name => classes.add(name)), remove: (...names) => names.forEach(name => classes.delete(name)) },
      setAttribute(name, value) { this.attributes[name] = value; }, removeAttribute(name) { delete this.attributes[name]; }, focus() { this.focused = true; }, ...extra };
  };
  const fields = Object.fromEntries(Object.entries(initial).map(([name, value]) => [name, element({ value, invalid: false, checks: 0, reportValidity() { this.checks++; return !this.invalid; } })]));
  const buttons = Object.fromEntries(["password", "pin"].map(section => [section, element({ innerHTML: "Confirm" })]));
  const statuses = Object.fromEntries(["password", "pin"].map(section => [section, element({ textContent: "" })]));
  const panels = Object.fromEntries(["password", "pin"].map(section => [section, element({ querySelector: selector => selector === "[data-profile-action]" ? buttons[section] : statuses[section] })]));
  const save = element({ textContent: "Save Changes" }), cancel = element();
  const form = element({ dataset: { saveMode: "manual" }, isConnected: true, elements: { namedItem: name => fields[name] },
    querySelector(selector) { return selector === "[data-profile-save]" ? save : selector.includes("data-profile-section") ? panels[selector.match(/="([^"]+)"/)?.[1]] : buttons[selector.match(/="([^"]+)"/)?.[1]]; },
    querySelectorAll(selector) { return selector === "input, button" ? [...Object.values(fields), ...Object.values(buttons), save, cancel] : []; } });
  const calls = [], verifications = [], messages = [], saved = [], sessions = [], sessionChecks = [];
  const verify = operation => async (...args) => {
    verifications.push({ operation, args });
    if (options.verify) return options.verify(operation, args);
    if (operation === "pin" && options.configured === false && args[1]) throw new Error("No saved PIN");
    return { verified: true, configured: options.configured !== false };
  };
  const api = operation => async (...args) => {
    calls.push({ operation, args });
    if (options.api) return options.api(operation, args);
    if (operation === "status") return { configured: options.configured !== false };
    return { idToken: "synthetic-new-token", expiresIn: 3600 };
  };
  const context = vm.createContext({
    state: { screen: "app", pinConfigured: options.configured !== false, firebase: { uid: "synthetic-staff", email: profile.email, idToken: "synthetic-token" }, formDirty: true },
    document: { querySelector: selector => selector === "#profileForm" ? form : null }, profileAutoSaveTimer: null, formDraftSaveTimer: null, clearTimeout() {},
    profileFormValues: () => Object.fromEntries(Object.entries(fields).map(([name, input]) => [name, input.value])), activeProfile: () => profile,
    updateProfilePasswordRules() {}, desktopResetIcon: () => "eye", currentUser: () => ({ shortName: "Test", initials: "TA" }), profileInitials: () => "TA",
    normalizeEmail: email => String(email || "").trim().toLowerCase(), validEmail: email => /.+@.+\..+/.test(email), didEmailChange: (left, right) => left !== right,
    toast: (message, kind) => messages.push({ message, kind }), ensureFirebaseSession: async () => { sessionChecks.push(true); }, currentDesktopSession: () => ({ deviceId: "synthetic-device" }),
    persistFirebaseSession: session => { sessions.push(session); context.state.firebase = session; }, startRealtimeSync() {},
    applyProfileFormData: async (values, settings) => { saved.push({ values: { ...values }, settings: { ...settings } }); if (options.failDetails) return false; Object.assign(profile, values); return true; },
    saveFormDraft() {}, clearFormDraft() {},
    AlphaFirebase: { verifyStaffPassword: verify("password"), verifyStaffPin: verify("pin"), changePassword: api("password"), startStaffTwoFactor: api("status"), changeStaffPin: api("change-pin"), createStaffPin: api("create-pin"), friendlyError: error => error.message },
  });
  for (const name of ["profilePasswordError", "profileValuesAreComplete", "profileSaveSignature", "syncProfileSaveState", "profileSecurityNames", "profileSecurityError", "resetProfileConfirmation", "confirmProfileSection", "cancelProfileChanges", "submitProfileChanges", "saveDirtyProfileBeforeLogout", "autoSaveProfileForm", "scheduleProfileAutoSave"]) vm.runInContext(functionSource(name), context);
  context.syncProfileSaveState(form);
  return { context, profile, fields, buttons, statuses, panels, form, calls, verifications, messages, saved, sessions, sessionChecks, saveButton: save, cancelButton: cancel,
    fill(values) { for (const [name, value] of Object.entries(values)) fields[name].value = value; context.syncProfileSaveState(form); },
    confirm: section => context.confirmProfileSection(form, section), save: () => context.submitProfileChanges(form), cancel: () => context.cancelProfileChanges(form) };
}
const passwords = { currentPassword: "SyntheticOld123", newPassword: "SyntheticNew456!", confirmPassword: "SyntheticNew456!" };
const pins = { currentPin: "012345", pin: "054321", confirmPin: "054321" };

test("untouched and reverted profiles cannot submit or refresh the session", async () => {
  const f = fixture();
  assert.equal(f.saveButton.disabled, true); assert.equal(f.saveButton.attributes["aria-disabled"], "true");
  assert.equal(await f.save(), false);
  for (const name of ["name", "contact", "address"]) {
    f.fill({ [name]: f.profile[name] + " edited" });
    assert.equal(f.saveButton.disabled, false, name); assert.equal(f.context.state.formDirty, true);
    f.fill({ [name]: f.profile[name] }); assert.equal(f.saveButton.disabled, true, name);
  }
  f.fill({ name: " Test Admin ", contact: " 09123456789 ", address: " Fictional clinic ", email: "STAFF@EXAMPLE.INVALID" });
  assert.equal(f.saveButton.disabled, true, "Formatting alone is not a saved change");
  assert.equal(f.context.state.formDirty, false); assert.equal(await f.save(), false);
  assert.equal(f.sessionChecks.length, 0); assert.equal(f.calls.length, 0); assert.equal(f.saved.length, 0);
});

test("each password and PIN input enables Save only while it contains an edit", () => {
  const f = fixture();
  for (const name of [...Object.keys(passwords), ...Object.keys(pins)]) {
    f.fill({ [name]: ({ ...passwords, ...pins })[name] });
    assert.equal(f.saveButton.disabled, false, name); assert.equal(f.saveButton.attributes["aria-disabled"], "false");
    f.fill({ [name]: "" }); assert.equal(f.saveButton.disabled, true, name); assert.equal(f.context.state.formDirty, false);
  }
});

test("personal-only saves disable Save again; failed saves remain available for retry", async () => {
  const f = fixture(); f.fill({ address: "Updated clinic address" });
  assert.equal(await f.save(), true); assert.equal(f.saved.length, 1); assert.equal(f.calls.length, 0);
  assert.equal(f.saveButton.disabled, true); assert.equal(await f.save(), false); assert.equal(f.sessionChecks.length, 1);
  const failed = fixture({ failDetails: true }); failed.fill({ address: "Pending clinic address" });
  assert.equal(await failed.save(), false); assert.equal(failed.saveButton.disabled, false);
  assert.equal(failed.context.state.formDirty, true); assert.equal(failed.fields.address.value, "Pending clinic address");
});

test("Confirm verifies credentials without calling any account update API", async () => {
  const f = fixture(); f.fill({ ...passwords, ...pins, address: "Uncommitted address" });
  for (const section of ["password", "pin"]) {
    assert.equal(await f.confirm(section), true); assert.equal(f.panels[section].dataset.confirmed, "true");
    assert.equal(f.buttons[section].attributes["aria-pressed"], "true"); assert.match(f.buttons[section].innerHTML, /profile-confirm-check.*Verified/);
    assert.match(f.buttons[section].attributes["aria-label"], /verified\. Not saved yet/);
    assert.match(f.statuses[section].textContent, /Save Changes/);
  }
  assert.equal(f.calls.length, 0); assert.equal(f.saved.length, 0); assert.equal(f.sessions.length, 0);
  assert.deepEqual(f.verifications.map(call => call.operation), ["password", "pin"]);
  assert.equal(f.fields.newPassword.value, passwords.newPassword); assert.equal(f.profile.address, "Fictional clinic");
});

test("Cancel discards checked passwords, PINs and personal details without saving", async () => {
  const f = fixture(); f.fill({ ...passwords, ...pins, name: "Uncommitted name" }); await f.confirm("password"); await f.confirm("pin");
  assert.equal(f.cancel(), true); assert.equal(f.fields.name.value, f.profile.name); assert.equal(f.context.state.formDirty, false);
  for (const section of ["password", "pin"]) {
    assert.equal(f.panels[section].dataset.confirmed, "false"); assert.match(f.buttons[section].innerHTML, /fa-check.*Confirm/);
    for (const name of f.context.profileSecurityNames(section)) assert.equal(f.fields[name].value, "");
  }
  assert.equal(f.calls.length, 0); assert.equal(f.saved.length, 0);
  assert.equal(f.saveButton.disabled, true); assert.equal(f.saveButton.attributes["aria-disabled"], "true");
});

test("Save Changes commits confirmed credentials and personal fields only once", async () => {
  const f = fixture(); f.fill({ ...passwords, ...pins, name: "Edited Admin" }); await f.confirm("password"); await f.confirm("pin");
  assert.equal(await f.save(), true);
  assert.deepEqual(f.calls.map(call => call.operation), ["status", "change-pin", "password"]);
  assert.deepEqual(f.calls[1].args, ["synthetic-token", pins.currentPin, pins.pin, pins.confirmPin]);
  assert.equal(f.sessions.length, 1); assert.equal(f.sessions[0].desktopTwoFactor, true);
  assert.deepEqual(Object.keys(f.saved[0].values).sort(), ["address", "contact", "email", "name"]);
  assert.equal(f.saved[0].settings.allowPasswordChange, false); assert.equal(f.profile.name, "Edited Admin"); assert.equal(f.context.state.formDirty, false);
  for (const name of [...Object.keys(passwords), ...Object.keys(pins)]) assert.equal(f.fields[name].value, "");
  assert.equal(f.saveButton.disabled, true); assert.equal(f.saveButton.attributes["aria-disabled"], "true");
  assert.equal(await f.save(), false); assert.equal(f.calls.length, 3); assert.equal(f.saved.length, 1);
});

test("unconfirmed changes and stale confirmations cannot save", async () => {
  const f = fixture(); f.fill(passwords);
  assert.equal(await f.save(), false); assert.equal(f.calls.length, 0);
  await f.confirm("password"); f.fill({ newPassword: "Different789!", confirmPassword: "Different789!" });
  assert.equal(await f.save(), false); assert.equal(f.calls.length, 0); assert.equal(f.panels.password.dataset.confirmed, "false");
  assert.equal(f.buttons.password.focused, true);
  await f.confirm("password"); f.context.state.firebase.uid = "another-account";
  assert.equal(await f.save(), false); assert.equal(f.calls.length, 0);
});

test("empty, weak, mismatched passwords and invalid PINs cannot be confirmed", async () => {
  for (const values of [{}, { currentPassword: "old" }, { ...passwords, confirmPassword: "Different123!" }, { ...passwords, newPassword: "weak", confirmPassword: "weak" }, { ...passwords, newPassword: "MissingSpecial123", confirmPassword: "MissingSpecial123" }]) {
    const f = fixture(); f.fill(values); assert.equal(await f.confirm("password"), false); assert.equal(f.calls.length, 0); assert.equal(f.verifications.length, 0);
  }
  for (const values of [{}, { pin: "012" }, { ...pins, confirmPin: "999999" }, { ...pins, currentPin: "" }]) {
    const f = fixture(); f.fill(values); assert.equal(await f.confirm("pin"), false); assert.equal(f.calls.length, 0); assert.equal(f.verifications.length, 0);
  }
});

test("a new PIN can be staged without a current PIN, but the server status is checked at Save", async () => {
  const f = fixture({ configured: false }); f.fill({ pin: pins.pin, confirmPin: pins.confirmPin }); await f.confirm("pin");
  assert.equal(await f.save(), true); assert.deepEqual(f.calls.map(call => call.operation), ["status", "create-pin"]);
  const stale = fixture({ configured: false, api: async () => ({ configured: true }) }); stale.fill({ pin: pins.pin, confirmPin: pins.confirmPin }); await stale.confirm("pin");
  assert.equal(await stale.save(), false); assert.deepEqual(stale.calls.map(call => call.operation), ["status"]); assert.equal(stale.saved.length, 0);
});

test("personal fields require valid values and immutable account email", async () => {
  const invalid = fixture(); invalid.fill({ contact: "" }); invalid.fields.contact.invalid = true; assert.equal(await invalid.save(), false);
  const tampered = fixture(); tampered.fill({ email: "another@example.invalid" }); assert.equal(await tampered.save(), false);
  for (const f of [invalid, tampered]) { assert.equal(f.calls.length, 0); assert.equal(f.saved.length, 0); }
});

test("edits invalidate the checked state independently", async () => {
  const f = fixture(); f.fill({ ...passwords, ...pins }); await f.confirm("password"); await f.confirm("pin");
  f.context.resetProfileConfirmation(f.form, "pin");
  assert.equal(f.buttons.pin.disabled, false); assert.equal(f.panels.pin.dataset.confirmed, "false");
  assert.equal(f.panels.password.dataset.confirmed, "true"); assert.ok(f.form.profileConfirmations.password);
});

test("Save loading blocks duplicates and Cancel while writes are in progress", async () => {
  let finish;
  const f = fixture({ api: () => new Promise(resolve => { finish = resolve; }) }); f.fill(passwords); await f.confirm("password");
  const pending = f.save(); await new Promise(resolve => setImmediate(resolve));
  assert.equal(f.saveButton.textContent, "Saving..."); assert.equal(f.cancelButton.disabled, true); assert.equal(f.form.attributes["aria-busy"], "true");
  assert.equal(await f.save(), false); assert.equal(f.cancel(), false); assert.equal(await f.confirm("password"), false);
  f.context.syncProfileSaveState(f.form);
  assert.equal(f.context.state.formDirty, true); assert.equal(f.saveButton.disabled, true); assert.equal(f.saveButton.attributes["aria-disabled"], "true");
  finish({ idToken: "synthetic-new-token", expiresIn: 3600 }); assert.equal(await pending, true);
  assert.equal(f.calls.length, 1); assert.match(f.saveButton.innerHTML, /fa-floppy-disk.*Save Changes/); assert.equal(f.cancelButton.disabled, false); assert.equal(f.form.attributes["aria-busy"], undefined);
  assert.equal(f.saveButton.disabled, true);
});

test("a failed update keeps unsaved values ready for retry and reports partial saves accurately", async () => {
  let fail = true;
  const f = fixture({ api: async operation => { if (operation === "status") return { configured: true }; if (operation === "password" && fail) throw new Error("Synthetic password failure"); return { idToken: "synthetic-new-token", expiresIn: 3600 }; } });
  f.fill({ ...passwords, ...pins, address: "Pending address" }); await f.confirm("password"); await f.confirm("pin");
  assert.equal(await f.save(), false); assert.equal(f.fields.pin.value, ""); assert.equal(f.fields.newPassword.value, passwords.newPassword);
  assert.match(f.messages.at(-1).message, /Account PIN saved\. Remaining changes were not saved: Synthetic password failure/);
  assert.equal(f.saved.length, 0); assert.equal(f.context.state.formDirty, true);
  assert.equal(f.saveButton.disabled, false); assert.equal(f.saveButton.attributes["aria-disabled"], "false");
  assert.equal(f.panels.password.dataset.confirmed, "false", "Failed credentials lose Verified state");
  fail = false; await f.confirm("password"); assert.equal(await f.save(), true);
  assert.equal(f.calls.filter(call => call.operation === "change-pin").length, 1); assert.equal(f.profile.address, "Pending address");
});

test("an account switch during a password write cannot replace the new account's session", async () => {
  let finish; const f = fixture({ api: () => new Promise(resolve => { finish = resolve; }) }); f.fill(passwords); await f.confirm("password");
  const pending = f.save(); await new Promise(resolve => setImmediate(resolve));
  f.context.state.firebase = { uid: "another-account", idToken: "another-token" }; finish({ idToken: "synthetic-new-token", expiresIn: 3600 });
  assert.equal(await pending, false); assert.equal(f.sessions.length, 0); assert.equal(f.saved.length, 0);
});

test("background timers and Logout never apply staged manual-save changes", async () => {
  const f = fixture(); f.fill({ ...passwords, name: "Pending name" }); await f.confirm("password");
  await f.context.autoSaveProfileForm(f.form); f.context.scheduleProfileAutoSave(f.form);
  assert.equal(f.saved.length, 0); assert.equal(f.calls.length, 0);
  assert.equal(await f.context.saveDirtyProfileBeforeLogout(), true); assert.equal(f.fields.name.value, f.profile.name); assert.equal(f.fields.newPassword.value, "");
  assert.equal(f.saved.length, 0); assert.equal(f.calls.length, 0);
});

test("the footer alone submits changes; Confirm and field edits use staged handlers", () => {
  assert.match(source, /if \(!e\.submitter\?\.matches\("\[data-profile-save\]"\)\) return;/);
  assert.match(source, /return submitProfileChanges\(e\.target\)/);
  assert.match(source, /return confirmProfileSection\(t\.closest\("#profileForm"\), t\.dataset\.profileAction\)/);
  assert.match(source, /return cancelProfileChanges\(t\.closest\("#profileForm"\)\)/);
  assert.match(source, /resetProfileConfirmation\(draftForm, e\.target\.closest/);
});

test("wrong credentials, lockouts, network errors and unverified responses never show Verified", async () => {
  for (const section of ["password", "pin"]) {
    for (const failure of [new Error(section === "password" ? "Invalid credentials" : "Incorrect PIN."), new Error("Too many attempts"), new Error("Network unavailable"), null]) {
      const f = fixture({ verify: async () => { if (failure) throw failure; return { verified: false }; } });
      f.fill(section === "password" ? passwords : pins);
      assert.equal(await f.confirm(section), false);
      assert.equal(f.panels[section].dataset.confirmed, "false");
      assert.equal(f.buttons[section].disabled, false);
      assert.equal(f.buttons[section].attributes["aria-pressed"], "false");
      assert.match(f.statuses[section].textContent, /Incorrect|attempts|Network|could not/);
      assert.equal(await f.save(), false); assert.equal(f.calls.length, 0);
    }
  }
});

test("pending checks block duplicates and Save; edits, Cancel, unmount and account changes discard responses", async () => {
  for (const action of ["edit", "cancel", "unmount", "account"]) {
    let finish;
    const f = fixture({ verify: () => new Promise(resolve => { finish = resolve; }) }); f.fill(passwords);
    const pending = f.confirm("password"); await new Promise(resolve => setImmediate(resolve));
    assert.equal(f.buttons.password.textContent, "Checking..."); assert.equal(f.saveButton.disabled, true);
    assert.equal(await f.confirm("password"), false); assert.equal(f.verifications.length, 1);
    assert.equal(await f.save(), false); assert.equal(f.calls.length, 0);
    if (action === "edit") { f.fill({ currentPassword: "ChangedWhileChecking" }); f.context.resetProfileConfirmation(f.form, "password"); }
    if (action === "cancel") f.cancel();
    if (action === "unmount") f.form.isConnected = false;
    if (action === "account") f.context.state.firebase.uid = "another-account";
    finish({ verified: true }); assert.equal(await pending, false);
    assert.equal(f.panels.password.dataset.confirmed, "false", action);
    assert.equal(f.form.profileConfirmations?.password, undefined);
  }
});
