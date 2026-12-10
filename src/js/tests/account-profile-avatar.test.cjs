const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const test = require("node:test");
const vm = require("node:vm");

const source = fs.readFileSync(path.join(__dirname, "../../app.js"), "utf8");
function functionSource(name) {
  const start = source.search(new RegExp(`^function ${name}\\(`, "m"));
  assert.ok(start >= 0, `${name} exists`);
  const remaining = source.slice(start);
  const end = remaining.slice(1).search(/\n(?:async )?function /);
  return end < 0 ? remaining : remaining.slice(0, end + 1);
}

function renderer() {
  const profile = { name: "Fredilito Sambal", email: "test@example.test", contact: "09123456789", address: "Test address", accountId: "ADM-0001", photo: "data:image/png;base64,stored-photo" };
  const context = vm.createContext({
    state: { role: "admin", firebase: {} },
    activeProfile: () => profile,
    esc: value => String(value ?? "").replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll('"', "&quot;"),
    clinicAccountTypeLabel: () => "Staff",
    clinicJobTitleForAccountType: () => "Staff",
  });
  for (const name of ["profilePhotoSource", "profileInitials", "currentUser", "desktopResetIcon", "desktopResetPasswordRules", "desktopAccountPasswordRules", "profileView"]) vm.runInContext(functionSource(name), context);
  return { context, profile };
}

test("profile initials use the first and last name, or one letter for a single name", () => {
  const { context } = renderer();
  for (const [name, expected] of [["Fredilito Sambal", "FS"], ["Fredilito Reyes Sambal", "FS"], ["Faye Ramos", "FR"], ["Sarah", "S"], ["  sarah  ", "S"], [" Fredilito\tReyes   Sambal ", "FS"], ["José Santos", "JS"], ["", ""], [null, ""]]) {
    assert.equal(context.profileInitials(name), expected);
  }
});

test("My Profile provides photo controls and safely falls back to initials for an invalid legacy photo", () => {
  const { context, profile } = renderer();
  const savedPhoto = profile.photo;
  const html = context.profileView();
  assert.match(html, /class="avatar"[^>]*>FS<\/div>/);
  assert.match(html, /data-change-photo/); assert.match(html, /id="profilePhotoInput" type="file"/); assert.doesNotMatch(html, /<img/);
  assert.equal(profile.photo, savedPhoto, "Changing the display must not delete stored photos");
});

test("profile initials follow a changed account name instead of being hardcoded", () => {
  const { context, profile } = renderer();
  profile.name = "Sarah";
  assert.match(context.profileView(), /class="avatar"[^>]*>S<\/div>/);
  assert.equal(context.currentUser().initials, "S");
  profile.name = "Faye Ramos";
  assert.match(context.profileView(), /class="avatar"[^>]*>FR<\/div>/);
  assert.equal(context.currentUser().initials, "FR");
});

test("profile edits, password masking and readonly email remain unchanged", () => {
  const { context } = renderer();
  const html = context.profileView();
  assert.match(html, /form id="profileForm"/);
  assert.match(html, /name="email"[^>]*readonly required/);
  assert.match(html, /name="name"[^>]*value="Fredilito Sambal" required/);
  for (const field of ["currentPassword", "newPassword", "confirmPassword"]) {
    assert.match(html, new RegExp(`name="${field}" type="password"`));
  }
  assert.match(html, />Save Changes<\/button>/);
});

test("Personal Information shares floating labels without asterisks or required password fields", () => {
  const { context } = renderer();
  const html = context.profileView();
  assert.equal((html.match(/account-floating-field/g) || []).length, 10);
  assert.doesNotMatch(html, /<label\b[^>]*>[^<]*\*/);
  for (const [id, name, label] of [["profileName", "name", "Full Name"], ["profileEmail", "email", "Email"], ["profileContact", "contact", "Contact"], ["profileAddress", "address", "Address"], ["profileCurrentPassword", "currentPassword", "Current Password"], ["profileNewPassword", "newPassword", "New Password"], ["profileConfirmPassword", "confirmPassword", "Confirm Password"]]) {
    assert.match(html, new RegExp(`<input id="${id}" name="${name}"[^>]*placeholder=" "[^>]*><label for="${id}">${label}</label>`));
  }
  for (const name of ["name", "email", "contact", "address"]) assert.match(html, new RegExp(`name="${name}"[^>]*required`));
  for (const name of ["currentPassword", "newPassword", "confirmPassword"]) assert.doesNotMatch(html, new RegExp(`name="${name}"[^>]*required`));
  assert.equal((html.match(/data-toggle-password/g) || []).length, 6);
  assert.doesNotMatch(html, /Leave all three password fields blank|Use a saved 6-digit PIN|Leave these fields blank|\(optional\)/);
  assert.equal((html.match(/data-profile-action=/g) || []).length, 2);
  for (const action of ["password", "pin"]) assert.ok(html.includes(`type="button" data-profile-action="${action}"`));
  assert.doesNotMatch(html, />Update Profile<\/button>|data-profile-action="details"/);
  assert.match(html, /data-save-mode="manual"/);
  assert.match(html, /class="account-security-title">Security Settings<\/h2>/);
  assert.match(html, /data-profile-cancel>Cancel<\/button><button[^>]*data-profile-save>Save Changes<\/button>/);
});

test("unusual names are escaped in avatar labels and displayed initials", () => {
  const { context, profile } = renderer();
  profile.name = '<script> Smith';
  const html = context.profileView();
  assert.doesNotMatch(html, /<script>/);
  assert.match(html, /&lt;S<\/div>/);
  profile.name = "";
  assert.match(context.profileView(), /class="avatar"[^>]*>\?<\/div>/);
});
