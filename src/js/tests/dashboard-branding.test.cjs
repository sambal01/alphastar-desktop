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

function renderer(role) {
  const profile = { accountId: role === "admin" ? "ADM-0001" : "STF-0001", accountRole: role === "admin" ? "admin" : "staff", accountType: role, photo: "data:image/png;base64,stored-profile-photo" };
  const context = vm.createContext({
    state: { role: role === "doctor" ? "staff" : role, chartRange: "this_week" },
    data: { inventory: [], supplies: [], medicalRecords: [], appointments: [], queue: [], staff: [], patients: [], schedules: [] },
    todayISO: "2026-10-12",
    AlphaHistoryActivity: require("../history-activity"), AlphaDashboardMonthly: require("../dashboard-monthly"),
    AlphaDashboardOverview: require("../dashboard-overview"),
    AlphaSmpe: require("../smpe"),
    AlphaClinical: require("../clinical-records"),
    queueRowsForView: () => [], queueHistoryDateKey: () => "",
    smpeData: () => ({ history: [] }), smpeDirectoryDateKey: () => "",
    activeProfile: () => profile,
    currentUser: () => ({ name: "Test User", shortName: "Test", initials: "TU", subtitle: role === "admin" ? "Administrator" : "Staff" }),
    queueCount: () => 0,
    stockStatus: () => "in_stock",
    esc: value => String(value ?? "").replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll('"', "&quot;"),
    statusBadge: value => value,
    visibleNotifications: () => [], canAccessDesktopPage: () => true,
  });
  for (const name of ["clinicAccountTypeLabel", "desktopWorkspaceRole", "appLogoSrc", "dashboardLogoSrc", "metric", "dashboardList", "dashboardAccountCounts", "dashboardActivityIcon", "renderDashboardRecentActivity", "notificationTypeMeta", "notificationDestinationPage", "notificationStorageId", "notificationTimestampMs", "notificationTimeLabel", "notificationRelativeTimeLabel", "dashboardOverviewModel", "renderDashboardMonthlyAnalytics", "monthlyPatientRecords", "renderPatientMonthSelector", "renderDoctorDashboard", "renderDashboard"]) vm.runInContext(functionSource(name), context);
  return { context, profile };
}

test("Admin and Staff see their own Alphastar portal heading", () => {
  for (const role of ["admin", "staff"]) {
    const { context } = renderer(role);
    const html = context.renderDashboard();
    assert.match(html, new RegExp(`class="portal-kicker">ALPHASTAR ${role.toUpperCase()} PORTAL</span>`));
    assert.doesNotMatch(html, /ALPHA STAR CLINIC PORTAL/);
    assert.match(html, /Welcome back, Test!/);
    assert.match(html, new RegExp(`ACCOUNT: ${role === "admin" ? "ADM" : "STF"}-0001`));
  }
});

test("Admin and Staff dashboards omit the registration-month box and use the current month's patient count", () => {
  for (const role of ["admin", "staff"]) {
    const { context: c } = renderer(role);
    c.AlphaClinical = { ...c.AlphaClinical, month: () => "2026-11" };
    c.state.patientRecordsMonth = "2026-12";
    c.data.patients = [
      { id: "november", clinicRecordId: "clinic-nov", clinicRegisteredAt: "2026-11-02T00:00:00Z" },
      { id: "december-one", clinicRecordId: "clinic-dec-1", clinicRegisteredAt: "2026-12-02T00:00:00Z" },
      { id: "december-two", clinicRecordId: "clinic-dec-2", clinicRegisteredAt: "2026-12-03T00:00:00Z" },
    ];
    const before = JSON.stringify(c.data.patients), html = c.renderDashboard();
    assert.doesNotMatch(html, /patient-month-toolbar|data-patient-archive-month|Registration month/);
    assert.match(html, /dashboard-scroll-content"><div class="metrics-grid">/);
    assert.match(html, /class="metric-value">1<\/strong><span class="metric-label">Patient Records<\/span>/);
    assert.doesNotMatch(html, /class="metric-label">PATIENT RECORDS<\/span>/);
    assert.equal(c.monthlyPatientRecords().length, 2, "The Patient Records archive keeps its selected month");
    assert.equal(c.state.patientRecordsMonth, "2026-12");
    assert.equal(JSON.stringify(c.data.patients), before);
    c.AlphaClinical.month = () => "2026-12";
    assert.match(c.renderDashboard(), /class="metric-value">2<\/strong><span class="metric-label">Patient Records<\/span>/);
  }
});

test("Dashboard uses the existing transparent clinic logo instead of profile photos or initials", () => {
  const { context, profile } = renderer("admin");
  const savedPhoto = profile.photo;
  const html = context.renderDashboard();
  assert.match(html, /class="welcome-brand"><img class="welcome-brand-logo" src="\.\/assets\/alphastarlogo\.png" alt="Alphastar logo"/);
  assert.doesNotMatch(html, /welcome-profile-circle|welcome-avatar-image|stored-profile-photo/);
  assert.equal(profile.photo, savedPhoto, "Dashboard branding must not delete account photos");
});

test("Registered Clinic Accounts includes mobile patients, not desktop-only records, independent of directory filters", () => {
  const { context: c } = renderer("admin");
  c.data.staff = [{ id: "ADM-1" }, { id: "STF-1" }, { id: "DR-1" }];
  c.data.patients = [{ id: "PAT-1", userId: "patient-1" }, { id: "PAT-2", userId: "patient-2", status: "disabled" }, { id: "PAT-C-1", clinicRecordId: "clinic-only" }];
  c.state.filter = "inactive"; c.state.search = "does not match";
  const before = JSON.stringify(c.data), html = c.renderDashboard();
  assert.deepEqual(JSON.parse(JSON.stringify(c.dashboardAccountCounts())), { clinic: 3, patients: 2, total: 5 });
  assert.match(html, /metric-value">5<\/strong><span class="metric-label">Registered Clinic Accounts/);
  assert.match(html, /3 clinic · 2 patients/);
  assert.equal(JSON.stringify(c.data), before);
  c.data.patients = []; c.data.staff = [];
  assert.equal(c.dashboardAccountCounts().total, 0);
});

test("Recent Activities is last and shows up to six accessible dated updates across days", () => {
  for (const role of ["admin", "staff", "doctor"]) {
    const { context: c } = renderer(role);
    const now = Date.now(), day = 86400000;
    const notices = [
      { id: "future", title: "Future update", createdAt: now + day },
      { id: "denied", type: "queue", title: "Restricted queue", createdAt: now },
      { id: "latest", title: "<img src=x onerror=bad>", message: "Clinic update", createdAt: now },
      { id: "yesterday", title: "Yesterday update", createdAt: now - day, read: true },
      ...Array.from({ length: 7 }, (_, i) => ({ id: "earlier-" + i, title: "Update " + i, createdAt: now - (i + 2) * day })),
      { id: "undated", title: "Undated update" },
    ];
    c.visibleNotifications = () => notices;
    c.canAccessDesktopPage = page => page !== "queue";
    c.data.auditLogs = [{ message: "PRIVATE-AUDIT-LOG" }];
    const before = JSON.stringify(notices), html = c.renderDashboard();
    assert.match(html, /Recent Activities/);
    assert.equal((html.match(/data-dashboard-notice=/g) || []).length, 6);
    assert.match(html, /Yesterday update/);
    assert.ok(html.indexOf('data-dashboard-notice="latest"') < html.indexOf('data-dashboard-notice="yesterday"'));
    assert.doesNotMatch(html, /Restricted queue|Future update|Undated update|PRIVATE-AUDIT-LOG|<img src=x|earlier-4/);
    assert.doesNotMatch(html, /Today's activity|Today's updates|data-today-count|data-dashboard-pending-forms|All notifications/);
    assert.match(html, /&lt;img src=x onerror=bad>/);
    assert.equal((html.match(/data-dashboard-activity-icon/g) || []).length, 6);
    assert.equal(c.dashboardActivityIcon("constructor"), c.dashboardActivityIcon("general"));
    assert.ok(html.indexOf("data-dashboard-recent-activity") > html.indexOf(role === "doctor" ? "data-dashboard-performance" : "data-dashboard-monthly"));
    assert.equal(JSON.stringify(notices), before);
    c.visibleNotifications = () => [];
    assert.match(c.renderDashboardRecentActivity(), /No recent clinic activity/);
  }
});

test("Admin and Staff share the Doctor welcome layout without description paragraphs", () => {
  for (const role of ["admin", "staff", "doctor"]) {
    const html = renderer(role).context.renderDashboard();
    const welcome = html.match(/<div class="welcome-copy">([\s\S]*?)<div class="welcome-brand">/);
    assert.ok(welcome, `${role} welcome content is present`);
    assert.match(welcome[1], /^<span class="portal-kicker">[^<]+<\/span><h2>Welcome back, Test!<\/h2><div class="portal-pills">/);
    assert.match(welcome[1], /ACCOUNT: (?:ADM|STF)-0001/);
    assert.match(welcome[1], new RegExp(`ROLE: ${role === "admin" ? "Administrator" : role === "doctor" ? "Doctor" : "Staff"}`));
    assert.doesNotMatch(welcome[1], /<p\b/);
    assert.doesNotMatch(html, /Oversee clinic activity, staff accounts, and daily performance from one place\.|Manage patient appointments, queue updates, and daily clinic tasks with ease\./);
  }
});

test("dashboard icon stays separate from sidebar and login wordmarks during logo refresh", () => {
  const { context } = renderer("admin");
  assert.notEqual(context.dashboardLogoSrc(), context.appLogoSrc());
  assert.doesNotMatch(functionSource("syncLogoImages"), /welcome-brand-logo/);
  const logo = fs.readFileSync(path.join(__dirname, "../../assets/alphastarlogo.png"));
  assert.equal(logo.subarray(1, 4).toString(), "PNG");
  assert.equal(logo.readUInt32BE(16), 200);
  assert.equal(logo.readUInt32BE(20), 200);
  assert.equal(logo[25], 6, "RGBA PNG preserves the transparent background");
});

test("Admin and Staff dashboards reflect medical forms and both inventories", () => {
  const admin = renderer("admin").context.renderDashboard();
  const staff = renderer("staff").context.renderDashboard();
  assert.match(admin, /Clinic performance/);
  assert.doesNotMatch(admin, /Daily Consultations|data-overview-card="consultations"/);
  assert.doesNotMatch(admin, /Inventory overview|data-dashboard-inventory|dashboard-shortcuts/);
  assert.doesNotMatch(admin, /Staff workspace/);
  assert.doesNotMatch(staff, /Staff workspace|Clear tasks for daily clinic operation/);
  assert.doesNotMatch(staff, /Keep the queue moving|Review appointments|Check medicine stock/);
  assert.doesNotMatch(staff, /class="card module-card"|class="metric-icon" style="--metric:/, "Staff shortcut cards and their background containers are removed");
  assert.match(staff, /Clinic performance/);
  for (const html of [admin, staff]) {
    assert.match(html, /Monthly clinic activity/);
    for (const kind of ["patients", "smape", "mape"]) assert.ok(html.includes('data-dashboard-month-kind="' + kind + '"'));
    assert.doesNotMatch(html, /Weekly Appointments|data-history-activity=/, "No fabricated demo trends or duplicated history panels");
    assert.doesNotMatch(html, /Today's form reviews|data-dashboard-today/);
    assert.match(html, /SUPPLY STOCK/);
    assert.match(html, /MEDICINE STOCK/);
    assert.ok(html.indexOf('data-dashboard-performance') < html.indexOf('data-dashboard-monthly'), "Clinic performance appears before monthly activity");
    assert.doesNotMatch(html, /data-dashboard-this-year|Select a bar to open/);
    assert.doesNotMatch(html, /Staff Chat|Inventory overview|data-dashboard-inventory|dashboard-shortcuts/);
    assert.doesNotMatch(html, /Patients in Queue|Queue Distribution|Home Service/);
    assert.match(html, /PATIENT RECORDS/);
  }
});

test("Doctor dashboard retains Clinic performance and adds activity without unrelated metrics or reviews", () => {
  for (const role of ["admin", "staff", "doctor"]) assert.doesNotMatch(renderer(role).context.renderDashboard(), /Available Doctors/);
  const { context: c } = renderer("doctor");
  const today = c.AlphaHistoryActivity.today();
  c.data.queue = [{ id: "waiting", status: "waiting" }, { id: "called", status: "called" }, { id: "done", status: "done", completedAt: today + "T01:00:00Z" }];
  const html = c.renderDashboard();
  assert.match(html, /ALPHASTAR DOCTOR PORTAL|data-dashboard-role="doctor"/);
  assert.match(html, /Clinic performance|data-dashboard-performance/);
  assert.doesNotMatch(html, /metrics-grid|metric-card|data-dashboard-monthly|Monthly clinic activity|Today's form reviews|data-dashboard-today/);
  assert.doesNotMatch(html, /Queue analytics|Queue Distribution|data-dashboard-chart="queue"|Completed Today/);
  assert.equal((html.match(/data-dashboard-history="queue"/g) || []).length, 0);
  assert.doesNotMatch(html, /Available Doctors|Home Service|Inventory overview|Registered Clinic Accounts|Appointments Today|Pending Requests|data-dashboard-history="(?:home|smpe)"/);
  const model = c.dashboardOverviewModel();
  assert.equal(model.active.length, 0); assert.equal(model.stock.length, 0); assert.equal(model.supplyStock.length, 0);
  c.data.inventory = [{ id: 'medicine', name: 'Synthetic Medicine', stock: 8, reorder: 2 }];
  c.data.supplies = [{ id: 'supply', name: 'Synthetic Supply', stock: 0, reorder: 3 }];
  const updated = c.dashboardOverviewModel(); assert.equal(updated.stock.length, 1); assert.equal(updated.supplyStock.length, 1);
  const refreshed = c.renderDashboard(); assert.match(refreshed, /data-overview-card="stock"|data-overview-card="supplies"/);
  for (const role of ['admin', 'staff', 'doctor']) assert.doesNotMatch(renderer(role).context.renderDashboard(), /Today's form reviews|data-dashboard-today/);
});
