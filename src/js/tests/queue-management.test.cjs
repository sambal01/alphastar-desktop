const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const test = require("node:test");
const vm = require("node:vm");

const source = fs.readFileSync(path.join(__dirname, "../../app.js"), "utf8");
function appFunction(name) {
  const start = source.search(new RegExp(`^function ${name}\\(`, "m"));
  assert.notEqual(start, -1, `Missing ${name}`);
  const rest = source.slice(start);
  const end = rest.slice(1).search(/\nfunction /);
  return end < 0 ? rest : rest.slice(0, end + 1);
}

function runtime(entries = [], occupied = false) {
  let modal;
  const context = vm.createContext({
    AlphaHistoryActivity: require('../history-activity'),
    desktopWorkspaceRole: () => "staff",
    state: { screen: "app", role: "staff", firebase: { uid: "synthetic-staff", idToken: "fake" }, syncGeneration: 1 },
    data: { queue: entries },
    esc: (value = "") => String(value),
    cap: (value = "") => String(value).replaceAll("_", " "),
    statusBadge: (status) => `<span class="status">${status}</span>`,
    infoBlock: (title, rows) => `<section data-title="${title}">${rows.map(([label, value]) => `${label}:${value}`).join("|")}</section>`,
    isQueueDestinationOccupied: () => occupied,
    queueDestinationLabel: (entry) => `${entry.floor} – ${entry.room}`,
    showModal: (value) => { modal = value; },
    toast: (message) => { modal = { error: message }; },
  });
  for (const name of ["isQueueHistoryEntry", "queueRowsForView", "queueHistoryEntryStatus", "queueHistoryServiceName", "queueHistoryServiceOptions", "queueHistoryDateKey", "queueHistoryFilteredRows", "queueHistoryRows", "queueActions", "queueActionOptions", "queueDisplayStatus", "queueDetailData", "queueManagementDialog"]) {
    vm.runInContext(appFunction(name), context);
  }
  return { context, get modal() { return modal; } };
}

test("Queue Monitoring table exposes one Manage action instead of status buttons", () => {
  const entry = { id: "queue_1", status: "waiting", floor: "1st Floor", room: "Room 101" };
  const r = runtime([entry]);
  const markup = r.context.queueActions(entry);
  assert.match(markup, /data-queue-manage="queue_1"/);
  assert.match(markup, />Manage<\/button>/);
  assert.doesNotMatch(markup, /fa-list-check/);
  assert.doesNotMatch(markup, /data-queue-status/);
});

test("completed and cancelled queue entries are identified as history", () => {
  const r = runtime();
  assert.equal(r.context.isQueueHistoryEntry({ status: "completed" }), true);
  assert.equal(r.context.isQueueHistoryEntry({ status: "cancelled" }), true);
  assert.equal(r.context.isQueueHistoryEntry({ status: "waiting" }), false);
  assert.match(r.context.queueActions({ id: "queue_4", status: "completed" }), />View<\/button>/);
});

test("skipped entries disappear from Ongoing Queue without deleting records, offering Manage or relabeling history", () => {
  const entries = [
    { id: "active", queueNo: "A-001", status: "waiting" },
    { id: "skipped", queueNo: "A-017", status: "skipped" },
    { id: "legacy-skipped", status: " SKIPPED " },
    { id: "canonical-skipped", _canonicalStatus: "skipped" },
    { id: "done", status: "completed" },
    { id: "cancelled", status: "cancelled" },
  ];
  const before = JSON.stringify(entries), r = runtime(entries);
  assert.deepEqual(Array.from(r.context.queueRowsForView("ongoing"), row => row.id), ["active"]);
  assert.deepEqual(Array.from(r.context.queueRowsForView("history"), row => row.id), ["done", "cancelled"]);
  for (const row of entries.slice(1, 4)) assert.equal(r.context.queueActions(row), "");
  assert.equal(JSON.stringify(entries), before);
});

test("the selected queue view is the top-bar title for both Admin and Staff", () => {
  const { context: c } = runtime();
  c.state = { page: "queue", role: "admin", filter: "ongoing" };
  vm.runInContext(appFunction("queueViewOptions"), c);
  vm.runInContext(appFunction("workspacePageMeta"), c);
  for (const role of ["admin", "staff"]) {
    c.state.role = role;
    for (const [filter, title] of [["ongoing", "Ongoing Queue"], ["history", "Queue History"], ["all", "Ongoing Queue"]]) {
      c.state.filter = filter;
      assert.deepEqual(Array.from(c.workspacePageMeta()), [title, ""]);
    }
  }
});

test("queue action buttons use one unboxed group without duplicate in-page headings", () => {
  const { context: c } = runtime([{ id: "waiting", queueNo: "A-001", status: "waiting" }, { id: "done", queueNo: "A-002", status: "completed" }]);
  Object.assign(c, { state: { filter: "ongoing" }, isQueueEntryServing: () => false, nextAvailableQueueEntry: () => null, queueCount: () => 0, queueMetric: () => "" });
  vm.runInContext(appFunction("renderQueue"), c);
  for (const filter of ["ongoing", "history"]) {
    c.state.filter = filter;
    const html = c.renderQueue();
    if (filter === "ongoing") {
      assert.match(html, /class="queue-page-actions" role="group" aria-label="Queue actions"/);
      assert.equal((html.match(/data-queue-add-patient/g) || []).length, 1);
      assert.equal((html.match(/data-tv-display/g) || []).length, 1);
      assert.match(html, /data-queue-add-patient>Add Patient<\/button>/);
      assert.match(html, /data-tv-display>TV Display<\/button>/);
      assert.doesNotMatch(html.match(/class="queue-page-actions"[^>]*>(.*?)<\/div>/)[1], /<i|<svg/);
      assert.match(html, /queue-stats/);
      assert.doesNotMatch(html, /queue-history-toolbar/);
    } else {
      assert.doesNotMatch(html, /queue-page-actions|data-queue-add-patient|data-tv-display|queue-stats/);
      assert.match(html, /queue-history-toolbar/);
      assert.match(html, /id="queueHistorySearch" data-search/);
      assert.match(html, /<label for="queueHistoryStatus">Status<\/label>/);
      const select = html.match(/<select id="queueHistoryStatus"[^>]*>([\s\S]*?)<\/select>/)[1];
      assert.deepEqual([...select.matchAll(/value="([^"]+)"/g)].map(match => match[1]), ["all", "completed", "cancelled"]);
    }
    assert.doesNotMatch(html, /toolbar-spacer|queue-section-head|queue-view-tabs|<h2/);
    assert.match(html, /queue-table-card/);
    assert.match(html, filter === "history" ? /data-queue-manage="done"/ : /data-queue-manage="waiting"/);
  }
});

test("history lists each service once and retains services from older completed or cancelled rows", () => {
  const { context: c } = runtime([
    { id: "old", queueNo: "A-001", status: "done", serviceName: "Older Clinic Service" },
    { id: "done", queueNo: "A-003", status: "completed", serviceName: "ECG" },
    { id: "cancel", queueNo: "A-002", status: "canceled", serviceName: " ecg " },
    { id: "waiting", queueNo: "A-004", status: "waiting", serviceName: "Not in history" },
    { id: "missing", queueNo: "A-005", status: "cancelled" },
  ]);
  assert.deepEqual(Array.from(c.queueHistoryServiceOptions()), ["Clinic visit", "ECG", "Older Clinic Service"]);
});

test("queue history combines search, final-status aliases and individual service filters without changing records", () => {
  const entries = [
    { id: "done-ecg", queueNo: "A-001", patientName: "Synthetic One", serviceName: "ECG", status: "done", floor: "1st Floor" },
    { id: "done-xray", queueNo: "A-002", patientName: "Synthetic Two", serviceName: "X-Ray", status: "completed" },
    { id: "cancel-xray", queueNo: "A-003", patientName: "Synthetic Three", serviceName: "X-Ray", status: "canceled" },
    { id: "waiting", queueNo: "A-004", patientName: "Synthetic Four", serviceName: "ECG", status: "waiting" },
  ];
  const { context: c } = runtime(entries), original = JSON.stringify(entries);
  c.state = { search: "", queueHistoryStatusFilter: "completed", queueHistoryServiceFilter: "all" };
  const ids = () => Array.from(c.queueHistoryFilteredRows(), row => row.id);
  assert.deepEqual(ids(), ["done-xray", "done-ecg"]);
  c.state.queueHistoryServiceFilter = "ECG"; assert.deepEqual(ids(), ["done-ecg"]);
  c.state.search = " SYNTHETIC ONE "; assert.deepEqual(ids(), ["done-ecg"]);
  c.state.search = "A-001"; assert.deepEqual(ids(), ["done-ecg"]);
  c.state.search = "1st floor"; assert.deepEqual(ids(), ["done-ecg"]);
  c.state.search = "missing"; assert.deepEqual(ids(), []);
  Object.assign(c.state, { search: "", queueHistoryStatusFilter: "cancelled", queueHistoryServiceFilter: "X-Ray" });
  assert.deepEqual(ids(), ["cancel-xray"]);
  assert.equal(JSON.stringify(entries), original);
  assert.deepEqual(Array.from(c.queueRowsForView("ongoing"), row => row.id), ["waiting"], "History filters cannot change the ongoing queue or TV source");
});

test("stale history filters reset to All before rendering and an empty result keeps its filter controls", () => {
  const { context: c } = runtime([{ id: "done", queueNo: "A-001", status: "completed", serviceName: "ECG" }]);
  Object.assign(c, { state: { filter: "history", search: "", queueHistoryStatusFilter: "waiting", queueHistoryServiceFilter: "Removed service" }, isQueueEntryServing: () => false, nextAvailableQueueEntry: () => null });
  vm.runInContext(appFunction("renderQueue"), c);
  assert.match(c.renderQueue(), /data-queue-manage="done"/);
  assert.equal(c.state.queueHistoryStatusFilter, "all"); assert.equal(c.state.queueHistoryServiceFilter, "all");
  c.state.search = "no matching patient";
  const html = c.renderQueue(); assert.match(html, /No matching completed or cancelled queue entries/); assert.match(html, /queueHistoryStatus/); assert.match(html, /value="ECG"/);
});

test("ongoing queue is ascending while history shows the latest queue number first", () => {
  const r = runtime([
    { id: "queue_3", queueNo: "A-002", status: "waiting" },
    { id: "queue_1", queueNo: "A-001", status: "called" },
    { id: "queue_2", queueNo: "A-001", status: "waiting" },
    { id: "queue_6", queueNo: "A-006", status: "completed" },
    { id: "queue_4", queueNo: "A-003", status: "cancelled" },
    { id: "queue_5", queueNo: "A-002", status: "completed" },
  ]);
  assert.deepEqual(
    [...r.context.queueRowsForView("ongoing")].map((entry) => entry.queueNo),
    ["A-001", "A-001", "A-002"],
  );
  assert.deepEqual(
    [...r.context.queueRowsForView("history")].map((entry) => entry.queueNo),
    ["A-006", "A-003", "A-002"],
  );
});

test("Manage panel organizes the valid waiting actions in its footer", () => {
  const entry = { id: "queue_1", queueNo: "A-001", patientName: "Patient", serviceName: "ECG", status: "waiting", floor: "1st Floor", room: "Room 101", estimatedWaitMinutes: 0 };
  const r = runtime([entry]);
  r.context.queueManagementDialog(entry.id);
  assert.match(r.modal.body, /QUEUE MONITORING/);
  assert.match(r.modal.body, /Destination/);
  assert.match(r.modal.footer, /Call Patient/);
  assert.doesNotMatch(r.modal.footer, /Skip|data-status="skipped"/);
  assert.match(r.modal.footer, /Cancel/);
  assert.match(r.modal.footer, /data-queue-status="queue_1"/);
});

test("Manage panel completes service visits and blocks new actions for occupied rooms", () => {
  const serving = { id: "queue_2", queueNo: "A-002", patientName: "Patient", serviceName: "ECG", status: "in_consultation", appointmentServiceId: "step_1", nextService: "", floor: "2nd Floor", room: "Room 201" };
  const r = runtime([serving]);
  r.context.queueManagementDialog(serving.id);
  assert.match(r.modal.footer, /Complete Queue/);
  assert.doesNotMatch(r.modal.footer, /Start Service|Proceed to Floor|Complete Visit/);

  const waiting = { ...serving, id: "queue_3", status: "waiting", appointmentServiceId: "" };
  const blocked = runtime([waiting], true);
  blocked.context.queueManagementDialog(waiting.id);
  assert.doesNotMatch(blocked.modal.footer, /Call Patient/);
  assert.match(blocked.modal.body, /currently in use/);
});
