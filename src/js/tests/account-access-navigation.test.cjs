const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const test = require("node:test");
const vm = require("node:vm");

const source = fs.readFileSync(path.join(__dirname, "../../app.js"), "utf8");
const reportsSource = fs.readFileSync(path.join(__dirname, "../clinic-reports-page.js"), "utf8");
const navigation = source.match(/const navByRole = \{[\s\S]*?\n\};/)[0];

function functionSource(name) {
  const matches = [...source.matchAll(new RegExp(`^(?:async )?function ${name}\\(`, "gm"))];
  assert.ok(matches.length, `${name} exists`);
  const remaining = source.slice(matches.at(-1).index);
  const end = remaining.slice(1).search(/\n(?:async )?function /);
  return end < 0 ? remaining : remaining.slice(0, end + 1);
}

function renderer() {
  const profile = { accountRole: "staff", accountType: "Staff" };
  const calls = { render: 0, clearDrafts: 0, closeModal: 0, confirm: [] };
  const context = vm.createContext({
    state: { role: "admin", page: "dashboard", filter: "all", search: "", subview: "list", selectedId: null, formDirty: false },
    modalRoot: { innerHTML: "" },
    activeProfile: () => profile,
    document: { querySelector: () => null, querySelectorAll: () => [] },
    confirmAction: (...args) => calls.confirm.push(args),
    renderWorkspacePageInPlace: () => calls.render++,
    renderAtWorkspaceTop: () => calls.render++,
    clearVisibleFormDrafts: () => calls.clearDrafts++,
    closeModal: () => { calls.closeModal++; context.modalRoot.innerHTML = ""; },
    syncTopbarProfileMenu: () => {},
    profileView: () => '<form id="profileForm">Update Profile</form>',
    AlphaClinical: { month: () => "2026-11" },
    ...Object.fromEntries(["Dashboard", "Accounts", "Queue", "Records", "Schedule", "Appointments", "Patients", "Inventory", "SystemLogs"].map((name) => [`render${name}`, () => `${name} page`])),
  });
  vm.runInContext(`${navigation}\nthis.navByRole = navByRole;`, context);
  vm.runInContext(reportsSource, context);
  context.renderClinicReports = () => "Reports page";
  for (const name of ["clinicAccountTypeLabel", "desktopWorkspaceRole", "medicalRecordsViewOptions", "inventoryViewOptions", "openMedicalRecordsView", "defaultFilterForPage", "isAccountAccessPage", "canAccessDesktopPage", "currentAccountAccessView", "accessViewOptions", "openAccountAccess", "openAppointmentsView", "openQueueView", "openScheduleView", "scheduleViewOptions", "queueViewOptions", "sidebarNavItem", "syncWorkspaceSidebar", "renderAccess", "renderPage", "handleConfirm"]) {
    vm.runInContext(functionSource(name), context);
  }
  return { context, calls, profile };
}

function workspaceClick(context, destination) {
  let handler;
  context.document.addEventListener = (type, callback) => { if (type === "click") handler = callback; };
  const start = source.indexOf('document.addEventListener("click",');
  const end = source.indexOf('document.addEventListener("input",', start);
  vm.runInContext(source.slice(start, end), context);
  const button = { dataset: { nav: destination }, matches: () => false, closest: () => null, blur() {} };
  handler({ target: { matches: () => false, closest: selector => selector.startsWith("button,") ? button : null } });
}

test("Medical Records toggles options without navigating, selecting a child, or discarding drafts", () => {
  for (const role of ["admin", "staff"]) for (const dirty of [false, true]) {
    const { context: c, calls } = renderer();
    Object.assign(c.state, { screen: "app", role, page: "access", subview: "form", selectedId: "saved-id", filter: "profile", search: "keep search", formDirty: dirty,
      medicalRecordsView: "history", recordsMenuOpen: false, accessMenuOpen: true, appointmentsMenuOpen: true, queueMenuOpen: true, scheduleMenuOpen: true });
    workspaceClick(c, "records");
    assert.equal(c.state.recordsMenuOpen, true);
    assert.equal(c.state.page, "access"); assert.equal(c.state.subview, "form");
    assert.equal(c.state.selectedId, "saved-id"); assert.equal(c.state.medicalRecordsView, "history");
    assert.equal(c.state.search, "keep search"); assert.equal(c.state.formDirty, dirty);
    assert.ok(!c.state.accessMenuOpen && !c.state.appointmentsMenuOpen && !c.state.queueMenuOpen && !c.state.scheduleMenuOpen);
    const html = c.sidebarNavItem(["records", "fa-file-waveform", "Medical Records"]);
    assert.match(html, /data-nav="records" aria-expanded="true"/);
    assert.match(html, /records-subnav open/);
    assert.doesNotMatch(html, /records-subnav-btn active/);
    assert.equal(calls.render, 0); assert.equal(calls.confirm.length, 0); assert.equal(calls.clearDrafts, 0);
    workspaceClick(c, "records");
    assert.equal(c.state.recordsMenuOpen, false); assert.equal(c.state.page, "access");
    if (dirty) {
      c.openMedicalRecordsView("approval");
      assert.equal(calls.confirm.at(-1)[2], "medicalRecordsViewDiscard");
      assert.equal(c.state.page, "access"); assert.equal(c.state.formDirty, true);
    } else {
      c.openMedicalRecordsView("approval");
      assert.equal(c.state.page, "records"); assert.equal(c.state.medicalRecordsView, "approval");
    }
  }
});

test("grouped menu parents stay neutral while their actual destination child is selected", () => {
  const { context: c } = renderer();
  const groups = [
    ["records", "records", { medicalRecordsView: "approval", recordsMenuOpen: true }, "data-medical-records-view", "approval"],
    ["appointments", "appointments", { appointmentView: "mobile", appointmentListView: "history", appointmentsMenuOpen: true }, "data-appointment-section", "history"],
    ["queue", "queue", { filter: "history", queueMenuOpen: true }, "data-queue-view", "history"],
    ["access", "accounts", { accessMenuOpen: true }, "data-access-view", "accounts"],
  ];
  for (const [id, page, setup, attribute, value] of groups) {
    Object.assign(c.state, { page, role: "admin", ...setup });
    const html = c.sidebarNavItem([id, "fa-test", "Menu"]);
    const parent = html.match(new RegExp(`class="([^"]*)" data-nav="${id}"`));
    assert.ok(parent && !parent[1].split(/\s+/).includes("active"), id + " parent stays neutral");
    assert.match(html, new RegExp(`class="[^"]*subnav-btn active" ${attribute}="${value}"`));
  }
  const toggles = ["records", "appointments", "queue", "access", "schedule"].map(nav => ({ dataset: { nav }, active: true, classList: { toggle(key, enabled) { if (key === "active") this.owner.active = enabled; } }, setAttribute() {} }));
  for (const toggle of toggles) toggle.classList.owner = toggle;
  c.document.querySelectorAll = selector => selector === ".nav-list [data-nav]" ? toggles : [];
  for (const page of ["records", "appointments", "queue", "accounts", "access"]) {
    c.state.page = page; c.syncWorkspaceSidebar();
    assert.ok(toggles.every(toggle => !toggle.active), page + " sync never reselects a parent");
  }
});

test("opening Appointments closes Account Access immediately, before selecting a child page", () => {
  for (const role of ["admin", "staff"]) {
    const { context: c } = renderer();
    Object.assign(c.state, { screen: "app", role, page: "access", accessMenuOpen: true, scheduleMenuOpen: true, appointmentsMenuOpen: false, queueMenuOpen: true, recordsMenuOpen: true });
    workspaceClick(c, "appointments");
    assert.equal(c.state.appointmentsMenuOpen, true);
    assert.equal(c.state.accessMenuOpen, false);
    assert.equal(c.state.scheduleMenuOpen, false);
    assert.equal(c.state.queueMenuOpen, false);
    assert.equal(c.state.recordsMenuOpen, false);
    assert.equal(c.state.page, "access", "Expanding options does not navigate away from the current page");
    workspaceClick(c, "appointments");
    assert.equal(c.state.appointmentsMenuOpen, false, "Appointments still toggles closed normally");
  }
});

test("an unsaved account form retains its menu until the appointments prompt is confirmed", async () => {
  const { context: c, calls } = renderer();
  c.render = () => { calls.render++; };
  Object.assign(c.state, { screen: "app", page: "access", accessMenuOpen: true, appointmentsMenuOpen: false, formDirty: true });
  workspaceClick(c, "appointments");
  assert.equal(c.state.accessMenuOpen, true); assert.equal(c.state.appointmentsMenuOpen, false);
  assert.equal(c.state.formDirty, true); assert.equal(calls.confirm[0][2], "appointmentsMenuDiscard");
  await c.handleConfirm("appointmentsMenuDiscard", "yes");
  assert.equal(c.state.accessMenuOpen, false); assert.equal(c.state.formDirty, false); assert.equal(c.state.page, "appointments");
});

test("opening another workspace section clears the Medical Records submenu state", () => {
  for (const role of ["admin", "staff"]) {
    const { context } = renderer();
    const destinations = [["openAppointmentsView", "mobile", "appointments"], ["openAppointmentsView", "history", "appointments"], ["openQueueView", "ongoing", "queue"], ["openQueueView", "history", "queue"], ["openAccountAccess", "profile", "access"]];
    if (role === "admin") destinations.push(["openAccountAccess", "accounts", "accounts"], ["openAccountAccess", "patients", "patients"]);
    for (const [method, view, page] of destinations) {
      Object.assign(context.state, { role, page: "records", recordsMenuOpen: true, formDirty: false });
      context[method](view);
      assert.equal(context.state.page, page, role + " destination " + view);
      assert.equal(context.state.recordsMenuOpen, false, role + " closes Medical Records for " + view);
      assert.match(context.sidebarNavItem(["records", "fa-file-waveform", "Medical Records"]), /data-nav="records" aria-expanded="false"/);
    }
    context.openMedicalRecordsView("patients");
    assert.equal(context.state.recordsMenuOpen, true, "Medical Records can be reopened normally");
  }
});

test("an unsaved-change prompt preserves Medical Records until the destination is confirmed", async () => {
  const { context, calls } = renderer();
  Object.assign(context.state, { page: "records", recordsMenuOpen: true, formDirty: true });
  context.openAccountAccess("accounts");
  assert.equal(context.state.page, "records"); assert.equal(context.state.recordsMenuOpen, true);
  assert.equal(calls.confirm[0][2], "accessViewDiscard");
  await context.handleConfirm("accessViewDiscard", "accounts");
  assert.equal(context.state.page, "accounts"); assert.equal(context.state.recordsMenuOpen, false);
});

test("Admin account destinations are grouped under the collapsible User Accounts menu", () => {
  const { context } = renderer();
  assert.ok(context.navByRole.admin.some(([id]) => id === "access"));
  assert.ok(!context.navByRole.admin.some(([id]) => ["accounts", "patients"].includes(id)));
  assert.deepEqual(Array.from(context.accessViewOptions(), ([id]) => id), ["accounts", "patients"]);
  const html = context.navByRole.admin.map(context.sidebarNavItem).join("");
  assert.match(html, /data-access-view="accounts"/);
  assert.match(html, /data-access-view="patients"/);
  assert.match(html, /data-nav="access" aria-expanded="false"/);
  assert.match(html, /User Accounts/);
  assert.match(html, /Desktop Accounts/);
  assert.match(html, /Mobile Accounts/);
  assert.doesNotMatch(html, /data-access-view="profile"|Update Profile/);
  assert.doesNotMatch(html, /access-subnav-direct|Time In|Time Out|Print DTR|data-nav="(?:accounts|patients)"/);
});

test("Generate Reports follows Medicines & Supplies in the Admin and Staff workspaces", () => {
  const { context } = renderer();
  for (const role of ["admin", "staff"]) {
    context.state.role = role;
    const menu = context.navByRole[role];
    const reportIndex = menu.findIndex(([id]) => id === "reports");
    assert.equal(menu[reportIndex - 1][0], "inventory", role + " workspace order");
    assert.equal(menu[reportIndex][2], "Generate Reports", role + " report label");
    const html = menu.map(context.sidebarNavItem).join("");
    const renderedOrder = [...html.matchAll(/data-nav="([^"]+)"/g)].map(match => match[1]);
    assert.equal(renderedOrder[renderedOrder.indexOf("reports") - 1], "inventory", role + " rendered sidebar order");
  }
});

test("saved Doctor accounts have Dashboard, Medical Forms, Patient Records and Medicines & Supplies", () => {
  const { context: c, profile } = renderer();
  Object.assign(c.state, { role: "staff", page: "dashboard" });
  Object.assign(profile, { accountRole: "staff", accountType: "Doctor" });
  assert.equal(c.desktopWorkspaceRole(), "doctor", "Doctor accounts keep the existing staff sign-in mode");
  const menu = c.navByRole[c.desktopWorkspaceRole()];
  assert.deepEqual(Array.from(menu, ([id, , label]) => [id, label]), [["dashboard", "Dashboard"], ["records", "Medical Forms"], ["patient-records", "Patient Records"], ["inventory", "Medicines & Supplies"]]);
  for (const page of ["dashboard", "patient-records", "records", "inventory"]) assert.equal(c.canAccessDesktopPage(page), true);
  for (const page of ["appointments", "human-chat", "reports", "accounts", "patients", "queue", "logs", "schedule"]) assert.equal(c.canAccessDesktopPage(page), false, page);
  assert.equal(c.canAccessDesktopPage("access"), true, "Own profile remains in the account menu, not the workspace");
  assert.deepEqual(Array.from(c.medicalRecordsViewOptions(), ([id]) => id), ['approval', 'history']);
  const sidebar = menu.map(c.sidebarNavItem).join('');
  assert.match(sidebar, /Patient Approval|Patient History/); assert.match(sidebar, /Medicine Inventory/); assert.match(sidebar, /Supply Inventory/);
  assert.doesNotMatch(sidebar, /Chat Support|Appointments|Generate Reports|User Accounts|System Logs/);
  workspaceClick(c, "patient-records");
  assert.equal(c.state.page, "patient-records");
  assert.match(c.sidebarNavItem(menu.find(([id]) => id === 'patient-records')), /nav-btn active/);
  c.openMedicalRecordsView("approval"); assert.equal(c.state.medicalRecordsView, "approval", "Doctors can open Medical Forms"); assert.equal(c.state.page, 'records');
  workspaceClick(c, "human-chat"); assert.equal(c.state.page, "records", "Unlisted routes remain blocked");
  c.state.role = 'doctor'; assert.equal(c.canAccessDesktopPage('records'), true); assert.equal(c.canAccessDesktopPage('inventory'), true);
  c.state.role = "admin"; assert.equal(c.desktopWorkspaceRole(), "admin", "Doctor job labels cannot override administrator access");
});

test("Update Profile is absent from both sidebars while My Profile remains available from the account menu", () => {
  const { context: c, calls } = renderer();
  vm.runInContext(functionSource("profileMenuMarkup"), c);
  for (const role of ["admin", "staff"]) {
    Object.assign(c.state, { role, page: "dashboard", formDirty: false });
    const sidebar = c.navByRole[role].map(c.sidebarNavItem).join("");
    assert.doesNotMatch(sidebar, /data-access-view="profile"|Update Profile/);
    assert.match(c.profileMenuMarkup(), /data-profile>.*My Profile/);
    c.openAccountAccess("profile");
    assert.equal(c.state.page, "access");
    assert.equal(c.state.accessMenuOpen, false);
    assert.match(c.renderPage(), /profileForm/);
    if (role === "admin") assert.doesNotMatch(c.sidebarNavItem(["access", "fa-users-gear", "Account Access"]), /access-subnav-btn active/);
  }
  assert.equal(calls.render, 2);
});

test("System Logs is the last Admin workspace entry, after the account destinations", () => {
  const { context } = renderer();
  assert.equal(context.navByRole.admin.at(-1)[0], "logs");
  const html = context.navByRole.admin.map(context.sidebarNavItem).join("");
  assert.ok(html.indexOf('data-nav="logs"') > html.indexOf('data-access-view="patients"'));
  assert.ok(!context.navByRole.staff.some(([id]) => id === "logs"));
});

test("Admin and Staff use the Medical Records submenu and no longer have Schedule Viewing", () => {
  const { context } = renderer();
  for (const role of ["admin", "staff"]) {
    Object.assign(context.state, { role, page: "dashboard", recordsMenuOpen: false });
    let html = context.navByRole[role].map(context.sidebarNavItem).join("");
    assert.doesNotMatch(html, /Schedule Viewing|Doctor Schedules|Manage Availability|data-nav="schedule"/);
    assert.equal(context.canAccessDesktopPage("schedule", role), false);
    for (const view of ["approval", "history", "mape", "mape_history"]) {
      context.openMedicalRecordsView(view);
      assert.equal(context.state.page, "records");
      assert.equal(context.state.medicalRecordsView, view);
      html = context.sidebarNavItem(["records", "fa-file-waveform", "Medical Records"]);
      assert.match(html, /records-subnav open/);
      const parentClasses = html.match(/class="([^"]*)" data-nav="records"/)[1].split(/\s+/);
      assert.ok(!parentClasses.includes("active"), "Only the selected child is highlighted");
      const section=["history", "mape_history"].includes(view)?"history":"approval";
      assert.match(html, new RegExp(`records-subnav-btn active" data-medical-records-view="${section}"`));
    }
  }
});

test("sidebar synchronization keeps Medical Records neutral without losing the selected child", () => {
  const { context } = renderer();
  const button = (dataset, classes = []) => ({
    dataset, classes: new Set(classes), attributes: {},
    classList: { toggle(name, enabled) { enabled ? this.owner.classes.add(name) : this.owner.classes.delete(name); } },
    setAttribute(name, value) { this.attributes[name] = value; },
  });
  const parent = button({ nav: "records" }, ["active"]);
  const otherPage = button({ nav: "dashboard" });
  const children = ["approval", "history"].map(view => button({ medicalRecordsView: view }));
  for (const element of [parent, otherPage, ...children]) element.classList.owner = element;
  context.document.querySelectorAll = selector => selector === ".nav-list [data-nav]" ? [parent, otherPage]
    : selector === ".nav-list [data-medical-records-view]" ? children : [];
  for (const role of ["admin", "staff"]) for (const view of ["approval", "history", "mape", "mape_history"]) {
    for (const expanded of [true, false]) {
      Object.assign(context.state, { role, page: "records", recordsMenuOpen: expanded, medicalRecordsView: view });
      context.syncWorkspaceSidebar();
      assert.equal(parent.classes.has("active"), false);
      assert.equal(parent.classes.has("expanded"), expanded);
      assert.equal(parent.attributes["aria-expanded"], String(expanded));
      assert.deepEqual(children.filter(child => child.classes.has("active")).map(child => child.dataset.medicalRecordsView), [["history", "mape_history"].includes(view)?"history":"approval"]);
    }
  }
  context.state.page = "dashboard";
  context.syncWorkspaceSidebar();
  assert.equal(parent.classes.has("active"), false);
  assert.equal(otherPage.classes.has("active"), true, "Other workspace destinations keep their existing highlight");
  assert.ok(children.every(child => !child.classes.has("active")));
});

test("Staff can access clinic reports and their own profile", () => {
  const { context } = renderer();
  for (const page of ["accounts", "patients", "access"]) {
    assert.equal(context.canAccessDesktopPage(page, "admin"), true);
  }
  assert.equal(context.canAccessDesktopPage("patients", "staff"), false);
  assert.equal(context.canAccessDesktopPage("reports", "staff"), true);
  assert.equal(context.canAccessDesktopPage("reports", "admin"), true);
  assert.equal(context.canAccessDesktopPage("reports", "patient"), false);
  assert.equal(context.canAccessDesktopPage("access", "staff"), true, "Staff may edit only their own profile");
  for (const page of ["accounts", "logs"]) {
    assert.equal(context.canAccessDesktopPage(page, "staff"), false);
  }
  assert.equal(context.canAccessDesktopPage("accounts", "unknown"), false);
  context.state.role = "staff";
  const html = context.navByRole.staff.map(context.sidebarNavItem).join("");
  assert.deepEqual(Array.from(context.navByRole.staff, ([id]) => id), ['dashboard', 'human-chat', 'patient-records', 'records', 'inventory', 'reports']);
  assert.match(html, /data-nav="reports"/);
  assert.doesNotMatch(html, /data-nav="patients"|Patient Accounts/);
  assert.doesNotMatch(html, /data-nav="access"|data-access-view/);
  context.openAccountAccess("accounts");
  assert.equal(context.state.page, "dashboard");
  context.openAccountAccess("profile");
  assert.equal(context.state.page, "access");
  assert.match(context.renderPage(), /profileForm/);
});

test("submenu destinations use existing pages and normal list filters, not submenu IDs", () => {
  const { context, calls } = renderer();
  for (const [view, page, filter] of [["accounts", "accounts", "all"], ["patients", "patients", "all"], ["profile", "access", "profile"]]) {
    Object.assign(context.state, { search: "old search", subview: "form", selectedId: "old-id", filter: "inactive", queueMenuOpen: true, scheduleMenuOpen: true, appointmentsMenuOpen: true });
    context.openAccountAccess(view);
    assert.equal(context.state.page, page);
    assert.equal(context.state.filter, filter);
    assert.equal(context.state.selectedId, null);
    assert.equal(context.state.subview, "list");
    assert.equal(context.state.search, "");
    assert.equal(context.state.accessMenuOpen, view !== "profile");
    assert.equal(context.state.queueMenuOpen || context.state.scheduleMenuOpen || context.state.appointmentsMenuOpen, false);
  }
  assert.equal(calls.render, 3);
});

test("account and patient filters do not change which submenu entry is selected", () => {
  const { context } = renderer();
  for (const [page, view] of [["accounts", "accounts"], ["patients", "patients"]]) {
    Object.assign(context.state, { page, filter: "active", accessMenuOpen: true });
    const html = context.sidebarNavItem(["access", "fa-id-card", "Account Access"]);
    assert.match(html, /data-nav="access" aria-expanded="true"/);
    assert.match(html, /class="access-subnav open"/);
    assert.match(html, new RegExp(`class="access-subnav-btn active" data-access-view="${view}"`));
    assert.equal((html.match(/access-subnav-btn active/g) || []).length, 1);
  }
});

test("in-place sidebar updates preserve the selected account page and allow collapsing the submenu", () => {
  const { context } = renderer();
  const button = (dataset) => ({ dataset, classes: new Set(), attributes: {}, classList: { toggle(name, active) { active ? this.owner.classes.add(name) : this.owner.classes.delete(name); } }, setAttribute(name, value) { this.attributes[name] = value; } });
  const children = ["accounts", "patients"].map((view) => button({ accessView: view }));
  for (const item of children) item.classList.owner = item;
  const directSubnav = { classes: new Set(), classList: { toggle(name, active) { active ? this.owner.classes.add(name) : this.owner.classes.delete(name); } } };
  directSubnav.classList.owner = directSubnav;
  context.document.querySelector = (selector) => selector === ".access-subnav" ? directSubnav : null;
  context.document.querySelectorAll = (selector) => selector === "[data-access-view]" ? children : [];
  Object.assign(context.state, { page: "patients", filter: "inactive", accessMenuOpen: true });
  context.syncWorkspaceSidebar();
  assert.ok(directSubnav.classes.has("open"));
  assert.deepEqual(children.map((item) => item.classes.has("active")), [false, true]);
  context.state.page = "dashboard";
  context.state.accessMenuOpen = false;
  context.syncWorkspaceSidebar();
  assert.ok(!directSubnav.classes.has("open"));
  assert.ok(children.every((item) => !item.classes.has("active")));
});

test("renderPage allows nested routes without granting Staff admin pages", () => {
  const { context } = renderer();
  for (const [page, expected] of [["accounts", "Accounts page"], ["patients", "Patients page"]]) {
    context.state.page = page;
    assert.equal(context.renderPage(), expected);
  }
  context.state.role = "staff";
  context.state.page = "accounts";
  assert.match(context.renderPage(), /restricted/);
  context.state.page = "patients";
  assert.match(context.renderPage(), /restricted/);
  context.state.page = "reports";
  assert.equal(context.renderPage(), "Reports page");
});

test("old attendance or DTR selections cannot restore removed screens", () => {
  const { context } = renderer();
  context.state.page = "access";
  for (const filter of ["attendance", "dtr", "all", "profile"]) {
    context.state.filter = filter;
    assert.match(context.renderPage(), /profileForm/);
    assert.equal(context.currentAccountAccessView(), "profile");
  }
  assert.equal(context.defaultFilterForPage("access"), "profile");
  context.openAccountAccess("attendance");
  assert.equal(context.state.filter, "profile");
  assert.doesNotMatch(source, /function (?:attendanceView|dtrView)\(/);
});

test("unsaved edits stay in place until the requested submenu destination is confirmed", async () => {
  const { context, calls } = renderer();
  Object.assign(context.state, { page: "accounts", subview: "form", selectedId: "STF-0001", formDirty: true });
  context.openAccountAccess("patients");
  assert.equal(context.state.page, "accounts");
  assert.equal(context.state.selectedId, "STF-0001");
  assert.equal(context.state.formDirty, true);
  assert.equal(calls.render, 0);
  assert.equal(calls.clearDrafts, 0);
  assert.equal(calls.confirm[0][2], "accessViewDiscard");
  assert.equal(calls.confirm[0][3], "patients");
  context.modalRoot.innerHTML = "confirmation";
  await context.handleConfirm("accessViewDiscard", "patients");
  assert.equal(context.state.page, "patients");
  assert.equal(context.state.formDirty, false);
  assert.equal(calls.clearDrafts, 1);
  assert.equal(calls.closeModal, 1);
  assert.equal(calls.render, 1);
});
