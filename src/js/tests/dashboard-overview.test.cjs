"use strict";
const test = require("node:test"), assert = require("node:assert/strict");
const overview = require("../dashboard-overview");
const today = "2026-10-28";
function fixture() {
  return {
    today,
    queue: [
      { id: "wait", queueNo: "A-2", status: "waiting" }, { id: "called", queueNo: "A-3", status: "called" },
      { id: "serve", queueNo: "A-4", status: "in_service" }, { id: "serve-two", queueNo: "A-5", status: "in_consultation" },
      { id: "done", status: "done", completedAt: "2026-10-27T16:00:00Z" },
      { id: "linked", status: "completed", appointmentInternalId: "clinic-record" },
      { id: "missing", status: "completed", createdAt: "2026-10-28T01:00:00Z", updatedAt: "2026-10-28T01:00:00Z" },
      { id: "cancelled", status: "cancelled", completedAt: "2026-10-28T01:00:00Z" },
      { id: "removed", status: "waiting", deletedAt: "2026-10-28T01:00:00Z" }, { id: "skip", status: "skipped" },
    ],
    appointments: [{ id: "APT-PUBLIC", recordKey: "clinic-record", completedAt: "2026-10-27T01:00:00Z" }],
    homeAppointments: [
      { id: "home-two", date: today, startTime: "09:00", patientName: "Synthetic Two", status: "scheduled" },
      { id: "home-one", date: today, startTime: "07:00", patientName: "Synthetic One", status: "pending" },
      { id: "home-other", date: "2026-10-29", status: "pending" }, { id: "home-no-date", status: "pending" },
    ],
    inventory: [
      { id: "in", name: "In stock", stock: "25", reorder: "10", unit: "Tablets", expiry: "2027-12-31" },
      { id: "low", name: "Low stock", stock: 5, reorder: 10, unit: "Bottles", expiry: "2027-12-31" },
      { id: "out", name: "Out of stock", stock: 0, reorder: 10, expiry: "2026-01-01" },
      { id: "expired", name: "Expired stock", stock: 20, reorder: 10, expiry: "2026-10-27" },
      { id: "expiring", name: "Expiring stock", stock: 20, reorder: 10, expiry: today },
      { id: "bad", name: "Unknown stock", stock: "", reorder: 10 },
      { id: "deleted", name: "Removed stock", stock: 0, reorder: 10, deleted: true },
    ],
    supplies: [
      { id: "s-in", name: "Cotton", stock: 20, reorder: 5 },
      { id: "s-low", name: "Gauze", stock: 5, reorder: 5 },
      { id: "s-out", name: "Gloves", stock: 0, reorder: 0 },
    ],
    forms: [
      { id: "smape-pending", status: "Pending Review" },
      { id: "smape-approved", status: "Approved" },
      { id: "mape-pending", examinationType: "mape", status: "Pending Review" },
      { id: "mape-approved", examinationType: "mape", status: "Reviewed" },
      { id: "mape-rejected", examinationType: "mape", status: "Rejected" },
      { id: "removed-form", status: "Pending Review", deleted: true },
    ],
    reviews: [
      { key: "SMPE", patientName: "Synthetic One", record: { revision: 1, status: "Approved", reviewedAt: "2026-10-27T16:00:00Z" } },
      { key: "SMPE", patientName: "Synthetic One", record: { revision: 2, status: "Approved", reviewedAt: "2026-10-28T03:00:00Z" } },
      { key: "old", record: { status: "Approved", reviewedAt: "2026-10-27T03:00:00Z" } },
      { key: "unknown", record: { status: "Approved", submittedAt: "2026-10-28T03:00:00Z" } },
      { key: "pending", record: { status: "Pending Review", reviewedAt: "2026-10-28T03:00:00Z" } },
    ],
  };
}
test("queue distribution counts only real active tickets, normalizes serving and orders serving/called/waiting", () => {
  const input = fixture(), before = JSON.stringify(input), result = overview.build(input);
  assert.deepEqual(result.queueCounts.map(row => row.count), [1, 1, 2]);
  assert.deepEqual(result.active.map(row => row.id), ["serve", "serve-two", "called", "wait"]);
  assert.equal(JSON.stringify(input), before);
});
test("daily consultations use recorded completion dates and linked internal appointment IDs, never updated/creation dates", () => {
  const result = overview.build(fixture());
  assert.equal(result.consultations.total, 2); assert.equal(result.consultations.all.undated, 1);
  assert.deepEqual(result.consultations.days.map(row => row.count), [0, 0, 0, 0, 0, 1, 1]);
  assert.equal(overview.dateKey("2026-10-27T16:00:00Z"), today);
  for (const value of [null, undefined, "", 0, "2026-02-30T01:00:00Z", "2026-10-28T01:00:00", "not-a-date"]) assert.equal(overview.dateKey(value), "");
});
test("medicine counts use item statuses, preserve units and unknown balances, and prioritize actual expiry/stock alerts", () => {
  const result = overview.build(fixture());
  assert.equal(result.stock.length, 6); assert.deepEqual(result.stockCounts.map(row => row.count), [3, 1, 1, 1]);
  assert.deepEqual(result.alerts.map(row => row.id), ["expired", "out", "low", "bad", "expiring"]);
  assert.equal(result.stock.find(row => row.id === "bad").stock, null);
  for (const value of ["", null, undefined, -1, Infinity, NaN, "bad", true]) assert.equal(overview.quantity(value), null);
  assert.equal(overview.quantity("0"), 0);
  const html = overview.renderInventory(result);
  assert.match(html, /25 <small>Tablets/); assert.match(html, /5 <small>Bottles/);
  assert.doesNotMatch(html, /Total Value|₱|Not recorded|stock looks okay|<p[\s>]/);
});
test("today's home services use the scheduled day; SMPE uses completed reviews and retains separate reviewed versions", () => {
  const result = overview.build(fixture());
  assert.deepEqual(result.homes.map(row => row.id), ["home-one", "home-two"]);
  assert.equal(result.pending, 3); assert.equal(result.reviewed.length, 2); assert.equal(result.reviewed[0].record.revision, 2);
});
test("duplicate records and newer tombstones do not inflate any total", () => {
  const input = fixture();
  input.queue.push({ ...input.queue[0] }); input.inventory.push({ ...input.inventory[0] }); input.homeAppointments.push({ ...input.homeAppointments[0] });
  let result = overview.build(input); assert.equal(result.active.length, 4); assert.equal(result.stock.length, 6); assert.equal(result.homes.length, 2);
  input.queue.push({ id: "wait", status: "waiting", deleted: true, updatedAt: "2026-10-28T03:00:00Z" });
  result = overview.build(input); assert.equal(result.active.length, 3);
});
test("current module charts show separate form/inventory totals and escape saved names", () => {
  const input = fixture(); input.inventory[0].name = '<img src=x onerror="bad">'; input.homeAppointments[0].patientName = "<script>bad</script>";
  const model = overview.build(input), html = overview.renderPerformance(model) + overview.renderInventory(model) + overview.renderToday(model);
  for (const label of ["Clinic performance", "STUDENT MEDICAL &amp; PHYSICAL EXAMINATION", "MEDICAL &amp; PHYSICAL EXAMINATION", "MEDICINE STOCK", "SUPPLY STOCK", "Inventory overview", "Today's form reviews", "Medicine items", "Unknown"]) assert.ok(html.includes(label));
  assert.doesNotMatch(html, /Daily Consultations|data-consult-date=|data-overview-card="consultations"|dashboard-consult-day/);
  assert.equal((html.match(/data-overview-card=/g) || []).length, 4);
  assert.equal((html.match(/class="dashboard-donut"/g) || []).length, 4);
  assert.match(html, /dashboard-donut-segment/); assert.match(html, /Supply Inventory/);
  assert.match(html, /STUDENT MEDICAL &amp; PHYSICAL EXAMINATION/); assert.match(html, /MEDICAL &amp; PHYSICAL EXAMINATION/);
  assert.doesNotMatch(html, /Queue Distribution|Home Service/);
  assert.doesNotMatch(html, /dashboard-classic-|Weekly Appointments|Stock Attention/);
  assert.doesNotMatch(html, /canvas|<script|<img|<!--|NaN|Infinity|Operational trends|Stock levels against/);
  assert.match(html, /&lt;img/);
});
test("empty data yields explicit zeros and accessible empty states, with no example or invented records", () => {
  const model = overview.build({ today }), html = overview.renderPerformance(model) + overview.renderInventory(model) + overview.renderToday(model);
  assert.equal(model.consultations.total, 0); assert.equal(model.active.length, 0); assert.equal(model.stock.length, 0);
  assert.equal((html.match(/data-count="0"/g) || []).length, 12);
  assert.match(html, /aria-label="No medicine records"/); assert.match(html, /aria-label="No supply records"/);
  assert.doesNotMatch(html, /NaN|Infinity|undefined|null/);
});

test("doughnut slices use exact status counts and percentages with keyboard-accessible legends", () => {
  const html = overview.renderPerformance(overview.build(fixture()));
  assert.match(html, /data-chart-key="pending" data-chart-label="Pending Review" data-chart-value="1" data-chart-unit="forms" data-chart-percent="50"/);
  assert.match(html, /data-chart-key="in_stock" data-chart-label="In Stock" data-chart-value="3" data-chart-unit="medicine items" data-chart-percent="50"/);
  assert.match(html, /data-chart-key="low_stock" data-chart-label="Low Stock" data-chart-value="1" data-chart-unit="medicine items" data-chart-percent="16.7"/);
  assert.equal((html.match(/class="dashboard-donut-segment"/g) || []).length, 12);
  assert.equal((html.match(/class="dashboard-donut-legend-item"/g) || []).length, 13);
  assert.equal((html.match(/role="tooltip" hidden/g) || []).length, 4);
  assert.equal((html.match(/tabindex="0" role="img"/g) || []).length, 12);
  assert.doesNotMatch(html, /NaN|Infinity|onmouseover|onclick|javascript:/);
});

test("zero distributions have no invented slices and a single status forms a complete ring", () => {
  const empty = overview.renderPerformance(overview.build({ today }));
  assert.doesNotMatch(empty, /class="dashboard-donut-segment"/);
  assert.equal((empty.match(/class="dashboard-donut-track"/g) || []).length, 4);
  const full = overview.renderPerformance(overview.build({ today, queue: [{ id: "one", status: "waiting" }], inventory: [{ id: "one", stock: 1, reorder: 0 }] }));
  assert.equal((full.match(/class="dashboard-donut-segment"/g) || []).length, 1);
  assert.equal((full.match(/d="M100 24 A76 76 0 1 1 100 176 A76 76 0 1 1 100 24 L100 48 A52 52 0 1 0 100 152 A52 52 0 1 0 100 48 Z"/g) || []).length, 1);
  assert.equal((full.match(/data-chart-percent="100"/g) || []).length, 2);
  assert.equal(overview.installChartInteractions(null), false);
});

test("SMAPE/MAPE use current records while review history keeps distinct revisions; supplies honor stock thresholds", () => {
  const input = fixture(), model = overview.build(input);
  assert.equal(model.currentForms.length, 5); assert.equal(model.pendingForms, 2);
  assert.deepEqual(model.formGroups.map(group => group.counts.map(row => row.count)), [[1, 1, 0], [1, 1, 1]]);
  assert.deepEqual(model.supplyCounts.map(row => row.count), [1, 1, 1, 0]);
  assert.equal(model.supplyAlerts.length, 2);
  input.forms.push({ ...input.forms[0] }); input.supplies.push({ ...input.supplies[0] });
  const duplicate = overview.build(input);
  assert.equal(duplicate.pendingForms, 2); assert.equal(duplicate.supplyStock.length, 3);
});
