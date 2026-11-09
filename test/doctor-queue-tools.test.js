"use strict";
const test = require("node:test"), assert = require("node:assert/strict"), fs = require("node:fs"), path = require("node:path"), vm = require("node:vm");
const source = fs.readFileSync(path.join(__dirname, "../src/app.js"), "utf8");
function functionSource(name) {
  const start = source.search(new RegExp("^function " + name + "\\(", "m"));
  assert.ok(start >= 0, name);
  const end = source.indexOf("\nfunction ", start + 1);
  return source.slice(start, end < 0 ? undefined : end);
}
function fixture(role = "staff", accountType = "Doctor") {
  const profile = { accountRole: role === "doctor" ? "staff" : role, accountType };
  const calls = { modal: 0, render: 0, idleStop: 0, formData: 0 };
  const entries = [{ id: "synthetic-queue", queueNo: "A-001", patientName: "Synthetic Patient", serviceName: "ECG", floor: "1st Floor", room: "Room 101", status: "waiting" }];
  const c = vm.createContext({
    state: { role, screen: "app", filter: "ongoing", firebase: { uid: "synthetic", idToken: "synthetic" }, tvDisplayOpen: false },
    data: { queue: entries, patients: [], services: [] }, activeProfile: () => profile,
    queueRowsForView: view => view === "ongoing" ? entries : [], isQueueEntryServing: () => false,
    queueCount: () => 0, queueMetric: () => '<article class="queue-stat">Queue metric</article>',
    queueActions: () => '<button data-queue-manage="synthetic-queue">Manage</button>', queueDisplayStatus: row => row.status,
    esc: value => String(value || ""), statusBadge: value => String(value), patientBookingServices: ["ECG"], createLocalDesktopId: () => "synthetic",
    showModal: () => { calls.modal++; }, render: () => { calls.render++; }, updateClock() {},
    desktopIdleGuard: { active: false, stop() { calls.idleStop++; } },
    document: { querySelector: () => null }, DESKTOP_ACTIVITY_KEY_BASE: "synthetic", TV_EXIT_IDLE_MS: 3000,
    tvQueuePageStartedAt: 0, tvExitVisibleUntil: 0, tvIdleResumeContext: null, storedValue: () => 0, removeStoredValue() {},
    FormData: function () { calls.formData++; throw Error("A blocked submission must not read or send the form"); },
  });
  for (const name of ["clinicAccountTypeLabel", "desktopWorkspaceRole", "renderQueue", "queueAddPatientDialog", "showTvDisplay"]) vm.runInContext(functionSource(name), c);
  const start = source.indexOf('  if (e.target.id === "queueAddForm") {');
  const end = source.indexOf('  if (e.target.id === "desktopAppointmentForm") {', start);
  assert.ok(start >= 0 && end > start);
  vm.runInContext("async function submitQueueForm(e) {" + source.slice(start, end) + "}", c);
  return { c, profile, calls };
}

for (const [role, accountType] of [["staff", "Doctor"], ["staff", "Physician"], ["doctor", "Doctor"]]) {
  test(role + "/" + accountType + " has queue monitoring without Add Patient/TV controls or stale entry points", async () => {
    const { c, calls } = fixture(role, accountType);
    assert.equal(c.desktopWorkspaceRole(), "doctor");
    const html = c.renderQueue();
    assert.doesNotMatch(html, /queue-page-actions|data-queue-add-patient|data-tv-display/);
    assert.match(html, /queue-stats/); assert.match(html, /Synthetic Patient/); assert.match(html, /data-queue-manage="synthetic-queue"/);
    assert.equal(c.queueAddPatientDialog(), false); assert.equal(c.showTvDisplay(), false);
    await c.submitQueueForm({ target: { id: "queueAddForm" } });
    assert.deepEqual(calls, { modal: 0, render: 0, idleStop: 0, formData: 0 });
    assert.equal(c.state.tvDisplayOpen, false); assert.equal(c.data.queue.length, 1);
  });
}

for (const [role, accountType] of [["admin", "Admin"], ["admin", "Doctor"], ["staff", "Staff"], ["staff", "Nurse"]]) {
  test(role + "/" + accountType + " retains the two queue tools", () => {
    const { c, calls } = fixture(role, accountType);
    const html = c.renderQueue();
    assert.equal((html.match(/data-queue-add-patient/g) || []).length, 1);
    assert.equal((html.match(/data-tv-display/g) || []).length, 1);
    c.queueAddPatientDialog(); assert.equal(calls.modal, 1);
    assert.equal(c.showTvDisplay(), true); assert.equal(c.state.tvDisplayOpen, true);
    assert.equal(calls.render, 1); assert.equal(calls.idleStop, 1);
  });
}

test("a previously opened Add Patient form cannot submit after the account becomes Doctor", async () => {
  const { c, profile, calls } = fixture("staff", "Staff");
  c.queueAddPatientDialog(); profile.accountType = "Doctor";
  await c.submitQueueForm({ target: { id: "queueAddForm" } });
  assert.equal(calls.modal, 1); assert.equal(calls.formData, 0); assert.equal(c.data.queue.length, 1);
});
