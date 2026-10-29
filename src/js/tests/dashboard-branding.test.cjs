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
  const profile = { accountId: role === "admin" ? "ADM-0001" : "STF-0001", photo: "data:image/png;base64,stored-profile-photo" };
  const context = vm.createContext({
    state: { role, chartRange: "this_week" },
    data: { inventory: [], appointments: [], queue: [], staff: [], patients: [], schedules: [] },
    todayISO: "2026-10-12",
    AlphaHistoryActivity: require("../history-activity"),
    AlphaDashboardOverview: require("../dashboard-overview"),
    queueRowsForView: () => [], queueHistoryDateKey: () => "",
    smpeData: () => ({ history: [] }), smpeDirectoryDateKey: () => "",
    activeProfile: () => profile,
    currentUser: () => ({ name: "Test User", shortName: "Test", initials: "TU", subtitle: role === "admin" ? "Administrator" : "Staff" }),
    queueCount: () => 0,
    stockStatus: () => "in_stock",
    esc: value => String(value ?? "").replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll('"', "&quot;"),
    statusBadge: value => value,
  });
  for (const name of ["appLogoSrc", "dashboardLogoSrc", "metric", "dashboardList", "dashboardOverviewModel", "renderDashboardHistoryActivity", "renderDashboard"]) vm.runInContext(functionSource(name), context);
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

test("Dashboard uses the existing transparent clinic logo instead of profile photos or initials", () => {
  const { context, profile } = renderer("admin");
  const savedPhoto = profile.photo;
  const html = context.renderDashboard();
  assert.match(html, /class="welcome-brand"><img class="welcome-brand-logo" src="\.\/assets\/alphastarlogo\.png" alt="Alphastar logo"/);
  assert.doesNotMatch(html, /welcome-profile-circle|welcome-avatar-image|stored-profile-photo/);
  assert.equal(profile.photo, savedPhoto, "Dashboard branding must not delete account photos");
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

test("dashboard preserves Admin analytics and shared activity without Staff shortcut cards", () => {
  const admin = renderer("admin").context.renderDashboard();
  const staff = renderer("staff").context.renderDashboard();
  assert.match(admin, /Clinic performance/);
  assert.doesNotMatch(admin, /Daily Consultations|data-overview-card="consultations"/);
  assert.match(admin, /Inventory overview/);
  assert.doesNotMatch(admin, /Staff workspace/);
  assert.doesNotMatch(staff, /Staff workspace|Clear tasks for daily clinic operation/);
  assert.doesNotMatch(staff, /Keep the queue moving|Review appointments|Check medicine stock/);
  assert.doesNotMatch(staff, /class="card module-card"|class="metric-icon" style="--metric:/, "Staff shortcut cards and their background containers are removed");
  assert.doesNotMatch(staff, /Clinic performance|id="appointmentsChart"/);
  for (const html of [admin, staff]) {
    assert.match(html, /Daily history activity/);
    for (const kind of ["queue", "home", "smpe"]) assert.ok(html.includes('data-dashboard-history="' + kind + '"'));
    assert.doesNotMatch(html, /Weekly Appointments|data-history-activity=/, "No fabricated demo trends or duplicated history panels");
    assert.match(html, /Today's activity/);
    assert.match(html, /Patients in Queue/);
    assert.match(html, /Patient Records/);
  }
});
