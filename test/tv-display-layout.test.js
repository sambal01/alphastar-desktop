"use strict";
const test = require("node:test"), assert = require("node:assert/strict"), fs = require("node:fs"), path = require("node:path"), vm = require("node:vm");
const source = fs.readFileSync(path.join(__dirname, "../src/app.js"), "utf8");
function fixture(queue = []) {
  const c = vm.createContext({ data: { queue }, appLogoSrc: () => "synthetic.png",
    esc: value => String(value).replace(/[&<>"']/g, char => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[char]),
    statusBadge: status => `<span class="badge">${status}</span>` });
  for (const name of ["isQueueEntryServing", "isQueueEntryCalled", "queueDestinationLabel", "queueDestinationKey", "isQueueDestinationOccupied", "tvQueueGroups", "renderTvDisplayMarkup"]) {
    const last = [...source.matchAll(new RegExp("^function " + name + "\\(", "gm"))].at(-1);
    const rest = source.slice(last.index); vm.runInContext(rest.slice(0, rest.indexOf("\n}") + 2), c);
  }
  return c;
}
const entry = (id, status = "waiting", extras = {}) => ({ id, status, queueNo: id, patientName: "Synthetic " + id, serviceName: "ECG", floor: "1st Floor", room: id, ...extras });
const ids = list => Array.from(list, row => row.id);

test("Next Patient preserves called-first ordering and available-destination waiting order without changing records", () => {
  const queue = [entry("W1"), entry("C1", "called"), entry("S1", "in_service"), entry("W2"), entry("C2", "called"), entry("busy", "waiting", { room: "S1" })];
  const before = JSON.stringify(queue), c = fixture(queue), groups = c.tvQueueGroups();
  assert.deepEqual(ids(groups.next), ["C1", "C2", "W1", "W2"]);
  assert.deepEqual(ids(groups.serving), ["S1"]);
  assert.deepEqual(ids(groups.waiting), ["W1", "W2", "busy"]);
  assert.equal(JSON.stringify(queue), before);
});

test("Now Serving uses only supported in-service statuses; terminal/deleted/duplicate records cannot become next", () => {
  const queue = [entry("S1", "in_consultation"), entry("S2", "in_service"), entry("S3", "serving"),
    ...["completed", "cancelled", "skipped", "no_show", "expired"].map(status => entry(status, status)),
    entry("gone", "called", { deleted: true }), entry("gone2", "waiting", { deletedAt: "synthetic-date" }), null,
    entry("C", "called"), entry("C", "called")];
  const groups = fixture(queue).tvQueueGroups();
  assert.deepEqual(ids(groups.serving), ["S1", "S2", "S3"]);
  assert.deepEqual(ids(groups.next), ["C"]);
  assert.equal(groups.waiting.length, 0);
});

test("TV has three independent floor boards, circular serving tickets and no silently truncated waiting records", () => {
  const queue = Array.from({ length: 7 }, (_, i) => entry("S" + i, "in_service"))
    .concat(Array.from({ length: 8 }, (_, i) => entry("W" + i)));
  const c = fixture(queue), html = c.renderTvDisplayMarkup();
  assert.equal((html.match(/class="tv-serving-item"/g) || []).length, 7);
  assert.equal((html.match(/class="tv-serving-number"/g) || []).length, 7);
  assert.equal((html.match(/data-tv-floor=/g) || []).length, 3);
  assert.equal((html.match(/class="waiting-item"/g) || []).length, 8);
  assert.match(html, /Now Serving &middot; 7/);
  assert.doesNotMatch(html, /tv-patient-card|tv-panel-count|Showing 5 of/);
  assert.match(html, /Synthetic S6/); assert.match(html, /Synthetic W7/);
  assert.equal(queue.length, 15); assert.equal(c.tvQueueGroups().serving.length, 7);
});

test("zero, one and exactly five patients do not invent empty numbered patients or overflow counts", () => {
  for (const count of [0, 1, 5]) {
    const c = fixture(Array.from({ length: count }, (_, i) => entry("W" + i))), html = c.renderTvDisplayMarkup();
    assert.equal((html.match(/data-tv-floor=/g) || []).length, 3);
    assert.equal((html.match(/class="waiting-item"/g) || []).length, count);
    assert.doesNotMatch(html, /Showing 5 of/);
    assert.match(html, /No patients being served/);
    if (!count) assert.match(html, /No patient called/);
  }
});

test("live status updates move a called patient into Now Serving and remove completed visits from both panels", () => {
  const row = entry("C1", "called"), c = fixture([row, entry("W1")]);
  assert.deepEqual(ids(c.tvQueueGroups().next), ["C1", "W1"]);
  row.status = "in_consultation";
  assert.deepEqual(ids(c.tvQueueGroups().serving), ["C1"]); assert.deepEqual(ids(c.tvQueueGroups().next), ["W1"]);
  row.status = "completed";
  assert.equal(c.tvQueueGroups().serving.length, 0); assert.doesNotMatch(c.renderTvDisplayMarkup(), /Synthetic C1/);
});

test("deleted serving rows do not occupy destinations and unassigned entries are not advertised as ready", () => {
  const c = fixture([entry("S", "in_service", { deleted: true, room: "R1" }), entry("W", "waiting", { room: "R1" }),
    entry("S2", "in_service", { room: "R2" }), entry("C", "called", { room: "R2" }), entry("U", "waiting", { floor: "", room: "" })]);
  assert.deepEqual(ids(c.tvQueueGroups().next), ["C", "W"]);
  assert.match(c.renderTvDisplayMarkup(), /Destination pending/);
});

test("patient names, ticket identifiers, destinations and services remain escaped after UI restoration", () => {
  const html = fixture([entry('bad"<id>', "in_service", { queueNo: '<img src=x onerror="alert(1)">', patientName: '<script>bad</script>"', floor: '<svg>', room: '"room', serviceName: '<b>unsafe</b>' })]).renderTvDisplayMarkup();
  assert.doesNotMatch(html, /<script>|<svg>|<b>unsafe|<img src=x/);
  assert.match(html, /&lt;script&gt;bad/); assert.match(html, /data-tv-floor="&lt;svg&gt;"/);
});

test("each floor shows its actual serving/called/waiting patients and only the first ready patient per room", () => {
  const queue = [entry("S", "in_service", { room: "Clinic", floor: "1st Floor" }),
    entry("W1", "waiting", { room: "Clinic", floor: "1st Floor", doctor: "Clinic team" }),
    entry("C", "called", { room: "Lab", floor: "2nd Floor" }),
    entry("W2", "waiting", { room: "Lab", floor: "2nd Floor" }),
    entry("W3", "waiting", { room: "X-Ray", floor: "3rd Floor" }),
    entry("W4", "waiting", { room: "X-Ray", floor: "3rd Floor" })];
  const c = fixture(queue), groups = c.tvQueueGroups();
  assert.deepEqual(Array.from(groups.floors, floor => [floor.floor, ...ids(floor.next)]), [["1st Floor"], ["2nd Floor"], ["3rd Floor", "W3"]]);
  assert.deepEqual(ids(groups.floors[0].serving), ["S"]);
  assert.deepEqual(ids(groups.floors[1].called), ["C"]);
  assert.deepEqual(ids(groups.floors[2].waiting), ["W3", "W4"]);
  assert.equal((c.renderTvDisplayMarkup().match(/Please proceed/g) || []).length, 1);
  assert.equal((c.renderTvDisplayMarkup().match(/Next in line/g) || []).length, 1);
});

test("Proceed to Floor retains its call reservation and completion/transfer moves the same ticket to its saved next floor", () => {
  const row = entry("T", "called", { room: "R1" }), wait = entry("W", "waiting", { room: "R1" }), c = fixture([row, wait]);
  assert.equal(c.isQueueDestinationOccupied(wait), true);
  row.status = "waiting"; row.journeyStatus = "proceed_to_floor";
  assert.deepEqual(ids(c.tvQueueGroups().called), ["T"]);
  assert.equal(c.isQueueDestinationOccupied(wait), true);
  row.status = "in_service";
  assert.deepEqual(ids(c.tvQueueGroups().floors[0].serving), ["T"]);
  Object.assign(row, { status: "waiting", journeyStatus: "transferred_to_next_service", floor: "3rd Floor", room: "R3" });
  const groups = c.tvQueueGroups();
  assert.deepEqual(ids(groups.floors[2].waiting), ["T"]);
  assert.deepEqual(ids(groups.floors[0].waiting), ["W"]);
  assert.equal(c.isQueueDestinationOccupied(wait), false);
  row.status = "done";
  assert.doesNotMatch(c.renderTvDisplayMarkup(), /Synthetic T/);
});

test("next-in-line follows saved destination arrival time, not queue number or RTDB object order", () => {
  const queue = [entry("A-001", "waiting", { room: "Lab", checkedInAt: "2026-10-29T09:20:00+08:00", sequence: 12 }),
    entry("A-009", "waiting", { room: "Lab", checkedInAt: "2026-10-29T09:00:00+08:00", sequence: 9 })];
  const before = JSON.stringify(queue), c = fixture(queue);
  assert.deepEqual(ids(c.tvQueueGroups().waiting), ["A-009", "A-001"]);
  assert.deepEqual(ids(c.tvQueueGroups().floors[0].next), ["A-009"]);
  assert.equal(JSON.stringify(queue), before);
});
