const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const test = require("node:test");
const vm = require("node:vm");

const appSource = fs.readFileSync(path.join(__dirname, "../../app.js"), "utf8");
const serviceSource = fs.readFileSync(path.join(__dirname, "../firebase-service.js"), "utf8");

function appFunction(name) {
  const start = appSource.search(new RegExp(`^(?:async )?function ${name}\\(`, "m"));
  assert.notEqual(start, -1, `Missing function ${name}`);
  const remaining = appSource.slice(start);
  const end = remaining.slice(1).search(/\n(?:async )?function /);
  return end < 0 ? remaining : remaining.slice(0, end + 1);
}

function renderer(overrides = {}) {
  const admin = { userId: "admin-uid", id: "ADM-0001", accountId: "ADM-0001", accountRole: "admin", accountType: "admin", name: "Test Admin", email: "admin@example.test", status: "active" };
  const context = vm.createContext({
    state: { role: "admin", firebase: { uid: admin.userId, name: admin.name, email: admin.email, idToken: "test-token" }, subview: "list", filter: "all", accountTypeFilter: "all", search: "" },
    data: { staff: [admin] },
    activeProfile: () => admin,
    cleanDefaults: {},
    esc: (value = "") => String(value).replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll('"', "&quot;"),
    initials: (value = "") => value.split(" ").map((part) => part[0] || "").join(""),
    cap: (value) => value,
    normalizeEmail: (value = "") => String(value).trim().toLowerCase(),
    window: {},
    document: { querySelector: () => null },
    closeModal: () => {}, showClinicAccountCreatedModal: () => {},
    console,
    ...overrides,
  });
  for (const name of ["desktopResetIcon", "desktopResetPasswordRules", "desktopAccountPasswordRules", "clinicAccountPasswordError", "clinicAccountCreationSectionError", "clinicAccountTypeLabel", "clinicJobTitleForAccountType", "rememberCreatedClinicAccount", "cleanStaffFormData", "createClinicAccount", "currentUser", "statusBadge", "queueMetric", "openClinicAccountCreation", "profilePhotoSource", "canDeleteDesktopAccount", "desktopAccountPhoto", "desktopAdministratorNumbers", "desktopAccountRows", "renderAccounts", "renderStaffForm"]) {
    vm.runInContext(appFunction(name), context);
  }
  vm.runInContext(appFunction("profileInitials"), context);
  return context;
}

test("new administrators remain visible after a successful but stale refresh", async () => {
  const account = { publicId: "ADM-0002", userId: "new-admin", role: "admin", email: "new@example.test", confirmationEmailSent: true, staff: { accountType: "admin", name: "New Admin" } };
  const messages = [];
  const api = { createStaffAccount: async () => ({ account }), friendlyError: (error) => error.message };
  const context = renderer({
    AlphaFirebase: api,
    window: { AlphaFirebase: api },
    ensureFirebaseSession: async () => {},
    loadFirebaseData: async () => true,
    save: () => {},
    setSyncStatus: () => {},
    toast: (message) => messages.push(message),
    render: () => {},
  });
  context.state.filter = "inactive";
  context.state.accountTypeFilter = "Nurse";
  context.state.search = "different name";
  assert.equal(await context.createClinicAccount({ name: "New Admin", email: account.email, contact: "123", role: "Admin", password: "New-private-password-123", confirmPassword: "New-private-password-123", pin: "012345", confirmPin: "012345" }, "synthetic-verified-proof"), true);
  assert.equal(context.data.staff.length, 2);
  assert.equal(context.data.staff[1].accountRole, "admin");
  assert.equal(context.data.staff[1].id, "ADM-0002");
  assert.equal(context.state.filter, "all");
  assert.equal(context.state.accountTypeFilter, "all");
  assert.equal(context.state.search, "");
  assert.match(messages[0], /created successfully/);
  assert.match(messages[0], /confirmation email was sent/);
  context.rememberCreatedClinicAccount(account);
  assert.equal(context.data.staff.length, 2, "Repeated responses must not duplicate accounts");
});

test("a failed save leaves the account list and unfinished form intact", async () => {
  const api = { createStaffAccount: async () => { throw new Error("Database unavailable"); }, friendlyError: (error) => error.message };
  const context = renderer({ AlphaFirebase: api, window: { AlphaFirebase: api }, console: { warn() {} }, ensureFirebaseSession: async () => {}, toast: () => {} });
  context.state.subview = "form";
  context.state.formDirty = true;
  assert.equal(await context.createClinicAccount({ name: "New Admin", email: "new@example.test", role: "Admin", password: "New-private-password-123", confirmPassword: "New-private-password-123", pin: "012345", confirmPin: "012345" }, "test-verification"), false);
  assert.equal(context.data.staff.length, 1);
  assert.equal(context.state.subview, "form");
  assert.equal(context.state.formDirty, true);
});

test("account creation cannot skip email OTP or lose its verification proof in the request", async () => {
  const calls = [], api = { createStaffAccount: async (...args) => { calls.push(args); throw new Error("Synthetic stop"); }, friendlyError: error => error.message };
  const context = renderer({ AlphaFirebase: api, window: { AlphaFirebase: api }, console: { warn() {} }, ensureFirebaseSession: async () => {}, toast: () => {} });
  const input = { name: "New Staff", role: "Staff", email: "new@example.test", contact: "123", password: "Strong-password123!", confirmPassword: "Strong-password123!", pin: "012345", confirmPin: "012345" };
  assert.equal(await context.createClinicAccount(input), false); assert.equal(calls.length, 0);
  assert.equal(await context.createClinicAccount(input, "synthetic-proof"), false);
  assert.equal(calls.length, 1); assert.equal(calls[0][1].registrationToken, "synthetic-proof");
  assert.match(appSource, /await beginAccountCreationVerification\(\{ formData: fd, email: fd.email, name: fd.name \}\)/);
});

test("account directory keeps one Admin-only Add Account button and uniform account rows", () => {
  const context = renderer();
  context.data.staff.push({ id: "NUR-0001", userId: "nurse-uid", accountRole: "staff", accountType: "nurse", name: "Test Nurse", email: "nurse@example.test", status: "active" });
  const all = context.renderAccounts();
  for (const removedText of ["Clinic Account Management", "Manage registered administrators and clinic team members.", "Create Clinic Account", "Signed-in administrator"]) {
    assert.doesNotMatch(all, new RegExp(removedText.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")));
  }
  assert.equal((all.match(/data-staff-create/g) || []).length, 1);
  assert.match(all, /accounts-toolbar-main/);
  assert.match(all, /account-search-bar/);
  assert.equal((all.match(/data-account-status-filter/g) || []).length, 1);
  assert.doesNotMatch(all, /class="tabs"|data-filter="(?:all|active|inactive)"/);
  assert.match(all, /<select data-filter-select data-account-status-filter aria-label="Filter account status"><option value="all" selected>All statuses<\/option><option value="active" >Active<\/option><option value="inactive" >Inactive<\/option><\/select>/);
  assert.match(all, /<button type="button" class="btn account-create-button" data-staff-create>/);
  assert.match(all, /<span class="account-add-icon" aria-hidden="true">\+<\/span><span>Add Account<\/span>/);
  assert.doesNotMatch(all, /account-current-row|<span>Create Account<\/span>/);
  assert.match(all, /<th class="account-actions-heading">Actions<\/th>/);
  assert.match(all, /<td class="account-actions-cell"><div class="actions"><button[^>]*>Edit account<\/button>/);
  assert.match(all, /You · signed in/);
  assert.match(all, /Showing 2 of 2/);
  context.state.accountTypeFilter = "Admin";
  const filtered = context.renderAccounts();
  assert.match(filtered, /Showing 1 of 2/);
  assert.doesNotMatch(filtered, /nurse@example.test/);
});

test("the status dropdown, account type and search narrow the same account list", () => {
  const context = renderer();
  context.data.staff.push(
    { id: "STF-0001", userId: "active-staff", accountRole: "staff", accountType: "staff", name: "Maria Active", email: "active@example.test", status: "active" },
    { id: "STF-0002", userId: "inactive-staff", accountRole: "staff", accountType: "staff", name: "Maria Inactive", email: "inactive@example.test", status: "inactive" },
    { id: "DOC-0001", userId: "doctor", accountRole: "staff", accountType: "doctor", name: "Maria Doctor", email: "doctor@example.test", status: "inactive" },
  );
  context.state.search = "  MARIA  ";
  context.state.accountTypeFilter = "Staff";
  context.state.filter = "inactive";
  const inactive = context.renderAccounts();
  assert.match(inactive, /Showing 1 of 4/);
  assert.match(inactive, /inactive@example.test/);
  assert.doesNotMatch(inactive, /<td[^>]*>(?:active|doctor|admin)@example\.test<\/td>/);
  assert.match(inactive, /<option value="inactive" selected>Inactive<\/option>/);
  context.state.filter = "active";
  const active = context.renderAccounts();
  assert.match(active, /Showing 1 of 4/);
  assert.match(active, /active@example.test/);
  assert.doesNotMatch(active, /inactive@example.test/);
  context.state.filter = "all";
  assert.match(context.renderAccounts(), /Showing 2 of 4/);
  context.state.search = "no matching account";
  assert.match(context.renderAccounts(), /Showing 0 of 4/);
  assert.match(context.renderAccounts(), /No accounts match these filters/);
});

test("Edit Account shows the directory row label and targets the saved account", () => {
  const context = renderer();
  context.data.staff.push(
    { id: "STF-009", userId: "staff-uid", accountRole: "staff", name: "Test Staff", email: "staff@example.test", status: "active" },
    { id: "STF-004", userId: "other-uid", accountRole: "staff", name: "Earlier Staff", email: "other@example.test", status: "active" },
  );
  context.state.accountTypeFilter = "Staff";
  context.state.search = "staff@example.test";
  const list = context.renderAccounts();
  assert.match(list, /<strong title="STF-009">STF-001<\/strong>/);
  const [, savedId] = list.match(/data-staff-edit="([^"]+)"/);
  assert.equal(savedId, "STF-009");
  Object.assign(context.state, { subview: "form", selectedId: savedId });
  const form = context.renderAccounts();
  assert.match(form, /Staff &middot; STF-001<\/p>/);
  assert.match(form, /data-staff-delete="STF-009"/);
});

test("Admin creation starts a fresh form at the top and focuses Full Name without changing filters", () => {
  let renders = 0, focused = false;
  const context = renderer({
    renderAtWorkspaceTop: () => renders++,
    document: { querySelector: selector => {
      assert.equal(selector, "#clinicAccountName");
      return { focus: options => { focused = options.preventScroll === true; } };
    } },
  });
  context.state.selectedId = "STF-0002";
  context.state.filter = "inactive";
  context.state.accountTypeFilter = "Doctor";
  context.state.search = "saved search";
  assert.equal(context.openClinicAccountCreation(), true);
  assert.equal(context.state.subview, "form");
  assert.equal(context.state.selectedId, null);
  assert.equal(context.state.formDirty, false);
  assert.equal(context.state.filter, "inactive");
  assert.equal(context.state.accountTypeFilter, "Doctor");
  assert.equal(context.state.search, "saved search");
  assert.equal(renders, 1);
  assert.equal(focused, true);
  assert.match(context.renderAccounts(), /Add Account/);
  assert.match(context.renderAccounts(), /<h2[^>]*>Add Account<\/h2>/);
});

test("Staff cannot see or invoke account creation, even through a forged click", () => {
  const messages = [];
  const context = renderer({
    toast: (message, type) => messages.push([message, type]),
    renderAtWorkspaceTop: () => assert.fail("Staff cannot open the creation form"),
  });
  context.state.role = "staff";
  context.state.selectedId = "STF-0002";
  const before = JSON.stringify(context.state);
  assert.doesNotMatch(context.renderAccounts(), /data-staff-create|staffForm/);
  assert.equal(context.openClinicAccountCreation(), false);
  assert.equal(JSON.stringify(context.state), before);
  assert.deepEqual(messages, [["Only an administrator can create clinic accounts.", "error"]]);
});

test("creation offers Admin while editing protects sign-in email, role and own status", () => {
  const context = renderer();
  assert.match(context.renderStaffForm(), /<option >Admin<\/option>/);
  assert.match(context.renderStaffForm(), /name="password"[^>]*required/);
  assert.match(context.renderStaffForm(), /name="confirmPassword"[^>]*required/);
  assert.doesNotMatch(context.renderStaffForm(), /password setup link/);
  context.state.selectedId = "ADM-0001";
  const editing = context.renderStaffForm();
  assert.match(editing, /id="clinicAccountEmail"[^>]*readonly/);
  assert.match(editing, /id="clinicAccountType"[^>]*disabled/);
  assert.doesNotMatch(editing, /clinicAccountStatus|>Account Status<\/label>/);
  assert.match(editing, /<input type="hidden" name="status" value="active"/);
});

test("every Add Account field has an inside label without changing validation or role protection", () => {
  const context = renderer();
  const form = context.renderStaffForm();
  assert.equal((form.match(/account-floating-field/g) || []).length, 8);
  assert.doesNotMatch(form, /<label\b[^>]*>[^<]*\*/);
  for (const [id, name, label] of [["clinicAccountName", "name", "Full Name"], ["clinicAccountEmail", "email", "Email Address"], ["clinicAccountContact", "contact", "Contact Number"], ["clinicAccountPassword", "password", "Password"], ["clinicAccountConfirmPassword", "confirmPassword", "Confirm Password"]]) {
    assert.match(form, new RegExp(`<input id="${id}" name="${name}"[^>]*placeholder=" "[^>]*required[^>]*><label for="${id}">${label}</label>`));
  }
  assert.match(form, /id="clinicAccountEmail"[^>]*type="email"[^>]*autocomplete="email"/);
  assert.match(form, /id="clinicAccountName"[^>]*autocomplete="name"/);
  assert.match(form, /<select id="clinicAccountType"[\s\S]*?<\/select><label for="clinicAccountType">Account Type<\/label>/);
  assert.doesNotMatch(form, /clinicAccountStatus|>Account Status<\/label>|account-id-row/);
  assert.match(form, /<input type="hidden" name="status" value="active"/);
  assert.equal((form.match(/data-toggle-password/g) || []).length, 4);
  context.state.selectedId = "ADM-0001";
  const editing = context.renderStaffForm();
  assert.doesNotMatch(editing, /<label\b[^>]*>[^<]*\*/);
  assert.equal((editing.match(/account-floating-field/g) || []).length, 9);
  assert.doesNotMatch(editing, /clinicAccountId|account-id-row/);
  assert.match(editing, /id="clinicAccountType"[^>]*disabled/);
  assert.match(editing, /<input type="hidden" name="role" value="Admin"/);
  assert.match(editing, /id="clinicAccountEmail"[^>]*value="admin@example.test"[^>]*readonly/);
  assert.match(editing, /<label for="clinicAccountEmail">Email Address<\/label>/);
  assert.match(editing, /The sign-in email stays linked to this registered account/);
});

test("Add and Edit Account share Update Profile's three clearly labelled sections", () => {
  const context = renderer();
  const creating = context.renderStaffForm();
  assert.doesNotMatch(creating, /account-edit-layout/);
  assert.match(creating, /class="card account-edit-form account-create-form"/);
  assert.equal((creating.match(/data-account-section=/g) || []).length, 3);
  assert.match(creating, /id="clinicAccountDetailsTitle">Personal Information/);
  assert.match(creating, /id="clinicAccountPasswordTitle"[^>]*>Create Password/);
  assert.match(creating, /id="clinicAccountPinTitle"[^>]*>Account PIN/);
  for (const requirement of ["8 characters minimum", "At least one number", "Upper &amp; lowercase letters", "At least one special character", "Passwords match"]) {
    assert.ok(creating.includes(requirement), `${requirement} is shown`);
  }
  for (const removedText of ["Choose an account type", "Register a clinic team member", "This password is never included in the email", "Use a saved 6-digit PIN", "No email code is sent"]) {
    assert.doesNotMatch(creating, new RegExp(removedText));
  }
  assert.match(creating, /class="section-head account-create-heading"/);
  assert.match(creating, /^<div class="account-create-shell">/);
  assert.equal((creating.match(/data-account-create-confirm=/g) || []).length, 2);
  assert.match(creating, /data-account-create-confirm="password"[^>]*>Confirm<\/button>/);
  assert.match(creating, /data-account-create-confirm="pin"[^>]*>Confirm<\/button>/);
  assert.match(creating, /class="account-edit-save-actions"><button[^>]*data-back-list>Cancel<\/button><button type="submit" class="btn account-create-submit"[^>]*data-account-create-submit[^>]*disabled>Add Account<\/button>/);
  assert.match(creating, /id="clinicAccountPin"[\s\S]*?data-toggle-password[\s\S]*?id="clinicAccountConfirmPin"[\s\S]*?data-toggle-password/);
  context.state.selectedId = "ADM-0001";
  const editing = context.renderStaffForm();
  assert.match(editing, /class="profile-layout profile-update-layout account-edit-layout"/);
  assert.match(editing, /class="profile-inline-identity account-edit-summary"/);
  assert.doesNotMatch(editing, /class="card profile-photo account-edit-summary"/);
  assert.match(editing, /class="avatar"><i class="fa-solid fa-user"/);
  context.data.adminProfile = { photo: "data:image/png;base64,YWJj" };
  assert.match(context.renderStaffForm(), /class="avatar"><img[^>]+src="data:image\/png;base64,YWJj"/);
  assert.match(editing, /class="card account-edit-form"/);
  for (const html of [creating, editing]) assert.match(html, /class="account-security-title">Security Settings<\/h2>/);
  assert.equal((editing.match(/data-account-section=/g) || []).length, 3);
  for (const [section, title, fields] of [
    ["details", "clinicAccountDetailsTitle", ["name", "email", "contact", "role", "status"]],
    ["password", "clinicAccountPasswordTitle", ["password", "confirmPassword"]],
    ["pin", "clinicAccountPinTitle", ["currentPin", "pin", "confirmPin"]],
  ]) {
    const content = editing.match(new RegExp(`<section[^>]*data-account-section="${section}"[^>]*aria-labelledby="${title}"[^>]*>([\\s\\S]*?)<\\/section>`));
    assert.ok(content, `${section} has a semantic section and heading`);
    for (const name of fields) assert.ok(content[1].includes(`name="${name}"`), `${name} stays in ${section}`);
    assert.match(editing, new RegExp(`<h3 id="${title}"`));
  }
  assert.match(editing, /class="account-edit-save-actions"><button[^>]*data-back-list>Cancel<\/button><button type="submit" class="btn" data-account-edit-save formnovalidate>Save Changes<\/button>/);
  assert.equal((editing.match(/data-account-edit-confirm=/g) || []).length, 2);
  for (const section of ["password", "pin"]) assert.match(editing, new RegExp(`type="button" data-account-edit-confirm="${section}"`));
  assert.equal((editing.match(/type="submit"/g) || []).length, 1, "Only personal details use the form submit button");
  assert.match(editing, /name="currentPin"[\s\S]*?<label[^>]*>Your Admin PIN<\/label>/);
  assert.doesNotMatch(editing, /data-profile-action|<img|data-change-photo|data-remove-photo/);
});

test("Add Account confirmation validates password requirements and matching PINs", () => {
  const context = renderer();
  assert.equal(context.clinicAccountCreationSectionError("password", { password: "weak", confirmPassword: "weak" }), "The password must contain at least 8 characters.");
  assert.equal(context.clinicAccountCreationSectionError("password", { password: "Strong-pass-123", confirmPassword: "Different-pass-123" }), "Passwords do not match.");
  assert.equal(context.clinicAccountCreationSectionError("password", { password: "Strong-pass-123", confirmPassword: "Strong-pass-123" }), "");
  assert.equal(context.clinicAccountCreationSectionError("pin", { pin: "12345", confirmPin: "12345" }), "Create and confirm a 6-digit PIN.");
  assert.equal(context.clinicAccountCreationSectionError("pin", { pin: "123456", confirmPin: "654321" }), "PINs do not match.");
  assert.equal(context.clinicAccountCreationSectionError("pin", { pin: "123456", confirmPin: "123456" }), "");
});

test("Edit Account preserves an inactive staff status and escapes the identity summary", () => {
  const context = renderer();
  context.data.staff.push({ id: "STF-0002", userId: "staff-uid", accountRole: "staff", accountType: "staff", name: '<script> Smith', email: "staff@example.test", status: "inactive" });
  context.state.selectedId = "STF-0002";
  const editing = context.renderStaffForm();
  assert.doesNotMatch(editing, /<script>/);
  assert.match(editing, /&lt;script/);
  assert.match(editing, /<input type="hidden" name="status" value="inactive"/);
  assert.doesNotMatch(editing, /clinicAccountStatus|>Account Status<\/label>/);
  for (const name of ["password", "confirmPassword", "currentPin", "pin", "confirmPin"]) assert.doesNotMatch(editing, new RegExp(`name="${name}"[^>]*required`));
});

test("delete is available in the edit form, including for admins when another active admin remains", () => {
  const context = renderer();
  context.data.staff.push({ id: "STF-0002", userId: "staff-uid", accountRole: "staff", accountType: "staff", name: "Test Staff", email: "staff@example.test", status: "active" });
  const directory = context.renderAccounts();
  assert.doesNotMatch(directory, /data-staff-delete/);
  context.state.selectedId = "STF-0002";
  assert.match(context.renderStaffForm(), /data-staff-delete="STF-0002"/);
  context.state.selectedId = "ADM-0001";
  assert.match(context.renderStaffForm(), /data-staff-delete="ADM-0001" disabled/);
  assert.match(context.renderStaffForm(), /At least one active administrator must remain/);
  context.data.staff.push({ id: "ADM-0002", userId: "second-admin", accountRole: "admin", accountType: "admin", status: "active", name: "Second Admin" });
  assert.match(context.renderStaffForm(), /data-staff-delete="ADM-0001"/);
});

test("authoritative staff role cannot be displayed as Admin because of a job title", () => {
  const context = renderer();
  assert.equal(context.clinicAccountTypeLabel({ accountRole: "staff", accountType: "staff", jobTitle: "Administrator" }), "Staff");
  assert.equal(context.clinicAccountTypeLabel({ accountRole: "admin", accountType: "staff" }), "Admin");
});

test("Firebase mapping supports both saved status fields and preserves public admin IDs", () => {
  const context = vm.createContext({ window: {} });
  vm.runInContext(fs.readFileSync(path.join(__dirname, "../live-sync.js"), "utf8"), context);
  vm.runInContext(serviceSource.replace("window.AlphaFirebase = {", "window.AlphaFirebase = { mapAppointments, mapQueue, mapStaff, mapOwnProfile, clinicAccountStatus,"), context);
  const api = context.window.AlphaFirebase;
  const users = [{ id: "admin-uid", publicId: "ADM-0001", role: "admin", status: "active", fullName: "Test Admin" }, { id: "nurse-uid", role: "staff", accountType: "nurse", accountStatus: "active" }];
  const mapped = api.mapStaff(users, []);
  assert.equal(mapped[0].status, "active");
  assert.equal(mapped[0].accountRole, "admin");
  assert.equal(mapped[1].accountType, "nurse");
  assert.equal(api.clinicAccountStatus({ status: "active", active: false }), "inactive");
  assert.equal(api.clinicAccountStatus({}), "inactive");
  const queue = api.mapQueue(
    [{ id: "legacy-id", recordKey: "queue-rtdb-key", queueNo: "A-001", status: "waiting" }],
    new Map(),
    new Map(),
  );
  assert.equal(queue[0].id, "queue-rtdb-key");
  const appointments = api.mapAppointments(
    [{ id: "legacy-appointment-id", recordKey: "appointment-rtdb-key", status: "in_progress" }],
    new Map(),
  );
  assert.equal(appointments[0].id, "appointment-rtdb-key");
  const own = api.mapOwnProfile(users[0], { id: "admin-uid", accountId: "admin-uid", adminId: "ADM-0001" }, "admin-uid", "admin");
  assert.equal(own.accountId, "ADM-0001");
});


test("deletion OTP waits for delivery and keeps a failed request visible for retry", async () => {
  const button = { textContent: "Send OTP", isConnected: true, disabled: false };
  const error = { textContent: "" };
  const dialogs = [];
  let sent = 0;
  const api = {
    startStaffAccountDeletion: async () => {
      sent++;
      if (sent === 1) throw new Error("Email verification is temporarily unavailable.");
      return { challengeToken: "synthetic-proof", maskedEmail: "a***@example.test" };
    },
    friendlyError: error => error.message,
  };
  const context = renderer({
    modalRoot: { querySelector: selector => selector === "#accountDeleteRequestError" ? error : button },
    window: { AlphaFirebase: api },
    AlphaFirebase: api,
    ensureFirebaseSession: async () => {},
    showModal: dialog => dialogs.push(dialog),
    toast: () => {},
    console: { warn() {} },
  });
  context.data.staff.push({ id: "STF-0001", userId: "staff-uid", name: "Test Staff", role: "staff" });
  vm.runInContext(appFunction("beginStaffAccountDeletion"), context);
  const request = context.beginStaffAccountDeletion("STF-0001");
  assert.equal(button.textContent, "Sending OTP...");
  await context.beginStaffAccountDeletion("STF-0001");
  await request;
  assert.equal(sent, 1);
  assert.equal(dialogs.length, 0);
  assert.equal(error.textContent, "Email verification is temporarily unavailable.");
  assert.equal(button.disabled, false);

  await context.beginStaffAccountDeletion("STF-0001");
  assert.equal(sent, 2);
  assert.equal(error.textContent, "");
  assert.equal(context.state.pendingAccountDeletion.userId, "staff-uid");
  assert.match(dialogs[0].body, /a\*\*\*@example\.test/);
});
