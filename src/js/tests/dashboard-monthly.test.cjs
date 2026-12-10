"use strict";
const test = require("node:test"), assert = require("node:assert/strict"), fs = require("node:fs"), vm = require("node:vm");
const monthly = require("../dashboard-monthly"), clinical = require("../clinical-records"), smpe = require("../smpe");
const source = fs.readFileSync(require.resolve("../../app.js"), "utf8");
function appFunction(name) { const start = source.search(new RegExp("^function " + name + "\\(", "m")); assert.ok(start >= 0, name); const rest = source.slice(start); return rest.slice(0, rest.indexOf("\n}") + 2); }
test("annual analytics group all twelve calendar months, show zero months and never mutate the source", () => {
  const dates = { patients: ["2026-11-01", "2026-11-30", "2026-12-01", "2025-11-30", ""], smape: ["2026-11-30", "2026-11-30", "2026-01-01"], mape: ["2026-12-01", "bad", "2026-02-30"] }, before = JSON.stringify(dates);
  const model = monthly.build(dates, "2026", "2026-11-15");
  assert.deepEqual(model.months.map(item => item.label), ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"]);
  assert.deepEqual(model.series.map(item => item.total), [3, 3, 1]);
  assert.equal(model.total, 7);
  assert.deepEqual(model.months.map(item => item.total), [1, 0, 0, 0, 0, 0, 0, 0, 0, 0, 4, 2]);
  assert.equal(model.months.reduce((sum, item) => sum + item.total, 0), model.total);
  assert.equal(model.series[0].counts[10], 2); assert.equal(model.series[0].counts[11], 1); assert.equal(model.series[0].counts[0], 0);
  assert.equal(model.undated, 3); assert.deepEqual(model.years, ["2026", "2025"]);
  assert.deepEqual(model.months.filter(item => item.current).map(item => item.month), ["2026-11"]);
  assert.equal(JSON.stringify(dates), before);
});
test("monthly graph has exact accessible totals, three named series, month drilldown and no fabricated values", () => {
  const html = monthly.render({ patients: Array(300).fill("2026-11-14"), smape: ["2026-10-05"], mape: ["2026-11-12"] }, "2026", "2026-11-15");
  assert.equal((html.match(/data-dashboard-month-kind=/g) || []).length, 36);
  assert.equal((html.match(/data-count="0"/g) || []).length, 33);
  assert.match(html, /View PATIENT RECORDS - November 2026: 300 new patients/);
  assert.match(html, /STUDENT MEDICAL &amp; PHYSICAL EXAMINATION/); assert.match(html, /MEDICAL &amp; PHYSICAL EXAMINATION/);
  assert.match(html, /data-dashboard-month-kind="patients" data-dashboard-month="2026-11" data-count="300"/);
  assert.doesNotMatch(html, /data-dashboard-this-year|This year|dashboard-monthly-note|Select a bar|Patients are counted once|they are not patient totals/);
  assert.match(html, /data-dashboard-analytics-year/);assert.equal((html.match(/data-dashboard-year-shift=/g)||[]).length,2);
  assert.match(html, /data-dashboard-monthly-total data-total-count="302"/);
  assert.match(html, /Total activity in 2026: new patient registrations plus completed form reviews/);
  assert.match(html, /data-dashboard-month-total="2026-11" data-total-count="301"/);
  assert.match(html, /data-dashboard-month-total="2026-10" data-total-count="1"/);
  assert.equal((html.match(/data-dashboard-month-total=/g) || []).length, 12);
  assert.doesNotMatch(html.replace(/data-[a-z-]+="[^"]*"/g, ""), /SMAPE|MAPE|Daily history|NaN|Infinity|<script|canvas/);
  const empty = monthly.render({}, "2027", "2026-11-15");
  assert.match(empty, /No registrations or completed form reviews recorded for 2027/); assert.equal((empty.match(/data-count="0"/g) || []).length, 36);
  assert.match(empty, /data-dashboard-monthly-total data-total-count="0"/);
  assert.equal((empty.match(/data-dashboard-month-total="2027-\d{2}" data-total-count="0"/g) || []).length, 12);
  assert.match(monthly.render({patients:[""]},"2026","2026-11-15"),/1 undated records excluded/);
});

test("combined totals are year-scoped activities rather than unique patient totals", () => {
  const dates = { patients: ["2026-11-01", "2025-11-01", "bad"], smape: ["2026-11-01", "2026-11-01", "2025-12-01"], mape: ["2026-11-01", "2027-01-01", "2026-02-30"] };
  const model = monthly.build(dates, "2026", "2026-11-16");
  assert.deepEqual(model.series.map(item => item.total), [1, 2, 1]);
  assert.equal(model.total, 4); assert.equal(model.months[10].total, 4);
  assert.equal(monthly.build(dates, "2025", "2026-11-16").total, 2);
  assert.equal(monthly.build(dates, "2027", "2026-11-16").total, 1);
  assert.equal(monthly.build(dates, "2028", "2026-11-16").total, 0);
  const undated = monthly.build({ patients: [""], smape: ["bad"], mape: ["2026-02-30"] }, "2026", "2026-11-16");
  assert.equal(undated.total, 0); assert.equal(undated.undated, 3);
  const large = monthly.render({ patients: Array(1200).fill("2026-11-16") }, "2026", "2026-11-16");
  assert.match(large, /data-dashboard-monthly-total data-total-count="1200"[^>]*><span>TOTAL ACTIVITY<\/span><strong>1,200<\/strong>/);
  assert.match(large, /data-dashboard-month-total="2026-11" data-total-count="1200" title="November 2026: 1,200 registrations and completed form reviews">Total <strong>1.2K<\/strong>/);
});
test("year and month controls reject invalid values and retain calendar boundaries", () => {
  for (const year of ["2026", "0001", "9999"]) assert.ok(monthly.validYear(year));
  for (const year of [null, 2026, "0000", "20260", "26", "2026<script>"]) assert.equal(monthly.validYear(year), false);
  assert.equal(monthly.yearStep("2026", -1), "2025"); assert.equal(monthly.yearStep("0001", -1), ""); assert.equal(monthly.yearStep("9999", 1), "");
  for (const value of ["2026-00", "2026-13", "0000-11", "2026-11-01", "bad"]) assert.equal(monthly.validMonth(value), false);
  const html = monthly.render({}, "0001", "2026-11-15"); assert.match(html, /aria-label="Previous year" disabled/);
});
test("registration graph matches Patient Records, counts dual forms once and uses the first approval month in Manila", () => {
  const form = (key, type, userId, reviewedAt) => ({ id: key, recordKey: key, userId, examinationType: type, status: "Approved", patientSubmitted: true, recordType: "patient_medical_record", revision: 1, submittedAt: "2026-11-01T00:00:00Z", reviewedAt });
  const c = vm.createContext({ AlphaClinical: { ...clinical, month: () => "2026-11" }, AlphaDashboardMonthly: monthly,
    AlphaDashboardOverview: require("../dashboard-overview"), AlphaSmpe: smpe, desktopWorkspaceRole: () => "admin",
    smpeDirectoryDateKey: value => require("../dashboard-overview").dateKey(value), state: { dashboardAnalyticsYear: "2026", patientRecordsMonth: "2026-12" },
    data: { patients: [{ id: "P1", userId: "one" }, { id: "P1-copy", userId: "one" }, { id: "P2", userId: "two" }, { id: "P3", userId: "pending" }, { id: "P4", clinicRecordId: "four", clinicRegisteredAt: "2026-11-12T00:00:00Z" }, { id: "old" }],
      medicalRecords: [form("S1", "smape", "one", "2026-11-30T15:59:59.999Z"), form("M1", "mape", "one", "2026-11-30T16:00:00Z"), form("M2", "mape", "two", "2026-11-30T16:00:00Z"), { ...form("pending", "smape", "pending", ""), status: "Pending Review" }] } });
  for (const name of ["smpeData", "monthlyPatientRecords", "renderDashboardMonthlyAnalytics"]) vm.runInContext(appFunction(name), c);
  const before = JSON.stringify(c.data), html = c.renderDashboardMonthlyAnalytics();
  assert.equal(c.monthlyPatientRecords("2026-11").length, 2); assert.equal(c.monthlyPatientRecords("2026-12").length, 1);
  assert.match(html, /data-dashboard-month-kind="patients" data-dashboard-month="2026-11" data-count="2"/);
  assert.match(html, /data-dashboard-month-kind="patients" data-dashboard-month="2026-12" data-count="1"/);
  assert.match(html, /data-dashboard-month-kind="mape" data-dashboard-month="2026-12" data-count="2"/);
  assert.equal(c.state.patientRecordsMonth, "2026-12"); assert.equal(JSON.stringify(c.data), before);
});
test("dashboard-only actions do not bypass permissions or accept invalid years/months", () => {
  const c = vm.createContext({ AlphaDashboardMonthly: monthly, AlphaClinical: clinical, state: { screen: "app", page: "dashboard", role: "staff" }, desktopWorkspaceRole: () => c.state.role });
  for (const name of ["changeDashboardAnalyticsYear", "openDashboardMonth"]) vm.runInContext(appFunction(name), c);
  for (const extra of [{ screen: "pin-lock", page: "dashboard", role: "admin" }, { screen: "app", page: "records", role: "admin" }, { screen: "app", page: "dashboard", role: "doctor" }, { screen: "app", page: "dashboard", role: "patient" }]) {
    Object.assign(c.state, extra); assert.equal(c.changeDashboardAnalyticsYear("2026"), false);
    assert.equal(c.openDashboardMonth({ dataset: { dashboardMonthKind: "patients", dashboardMonth: "2026-11" } }), false);
  }
  Object.assign(c.state, { screen: "app", page: "dashboard", role: "admin" });
  for (const year of ["0000", "2026-11", "26", null]) assert.equal(c.changeDashboardAnalyticsYear(year), false);
  for (const button of [null, { dataset: {} }, { dataset: { dashboardMonthKind: "queue", dashboardMonth: "2026-11" } }, { dataset: { dashboardMonthKind: "patients", dashboardMonth: "2026-13" } }]) assert.equal(c.openDashboardMonth(button), false);
});
