"use strict";
const test = require("node:test"), assert = require("node:assert/strict"), fs = require("node:fs"), path = require("node:path"), vm = require("node:vm");
const source = fs.readFileSync(path.join(__dirname, "../src/app.js"), "utf8");
const AlphaTvQueueDisplay = require("../src/js/tv-queue-display");
function fixture(queue = []) {
  const c = vm.createContext({ data: { queue }, state: { firebase: { uid: "synthetic-staff" } }, AlphaTvQueueDisplay, tvCalledDisplay: AlphaTvQueueDisplay.create(), appLogoSrc: () => "synthetic.png",
    esc: value => String(value).replace(/[&<>"']/g, char => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[char]) });
  for (const name of ["dashboardLogoSrc", "isQueueEntryServing", "isQueueEntryCalled", "queueDestinationKey", "isQueueDestinationOccupied", "tvQueueGroups", "tvQueueDisplayModel", "tvQueueTicketMarkup", "renderTvDisplayMarkup"]) {
    const last = [...source.matchAll(new RegExp("^function " + name + "\\(", "gm"))].at(-1);
    const rest = source.slice(last.index); vm.runInContext(rest.slice(0, rest.indexOf("\n}") + 2), c);
  }
  return c;
}
const entry = (id, status = "waiting", extras = {}) => ({ id, status, queueNo: id, patientName: "Synthetic " + id, serviceName: "Private Service", floor: "1st Floor", room: id, ...extras });
const ids = list => Array.from(list, row => row.id);

test("TV has Called and Patients Waiting only, with the restored bottom instruction", () => {
  const html = fixture([entry("SERVING", "in_service"), entry("WAITING"), entry("CALLED", "called")]).renderTvDisplayMarkup();
  assert.equal((html.match(/class="tv-panel tv-queue-panel"/g) || []).length, 2);
  assert.match(html, /<h2>Called<\/h2>/); assert.match(html, /<h2>Patients Waiting<\/h2>/);
  assert.doesNotMatch(html, /SERVING|Now Serving|being served|tv-serving/);
  assert.match(html, /<footer class="tv-ticker">Wait for your number to be called\. Proceed to the floor and room shown\.<\/footer>/);
  assert.match(html, /WAITING/); assert.match(html, /CALLED/);
});

test("TV includes all three bundled offers, with only the first initially exposed", () => {
  const html = fixture().renderTvDisplayMarkup();
  assert.match(html, /class="tv-content"><div class="tv-grid tv-queue-grid"/);
  assert.match(html, /class="tv-offer-frame"><figure class="tv-offer-slide is-active"/);
  assert.equal((html.match(/data-tv-offer=/g) || []).length, 3);
  assert.match(html, /tv-offer-slide is-active" data-tv-offer="1" aria-hidden="false"/);
  for (const number of [1, 2, 3]) {
    assert.match(html, new RegExp('src="\\./assets/offers/offer' + number + '\\.jpg"'));
    assert.ok(fs.statSync(path.join(__dirname, '../src/assets/offers/offer' + number + '.jpg')).size > 0);
  }
  for (const number of [2, 3]) assert.match(html, new RegExp('data-tv-offer="' + number + '" aria-hidden="true"'));
});

test("offer timing cycles 1/2/3 at 10-second boundaries without mutating queue records", () => {
  const c = fixture(), active = new Set(), hidden = new Map();
  const slides = [1,2,3].map(number => ({ classList:{toggle(name, value) { if (value) active.add(number); else active.delete(number); }}, setAttribute(name,value) { hidden.set(number,value); } }));
  c.document = { querySelector: () => ({querySelectorAll: selector => selector === '.tv-queue-panel' ? [] : slides}) };
  c.tvQueuePageStartedAt = 1000;
  const rest = source.slice(source.indexOf('function updateTvQueuePages('));
  vm.runInContext(rest.slice(0, rest.indexOf('\n}') + 2), c);
  for (const [elapsed, expected] of [[0,1],[9999,1],[10000,2],[19999,2],[20000,3],[29999,3],[30000,1],[60000,1]]) {
    c.updateTvQueuePages(1000 + elapsed); assert.deepEqual([...active],[expected]);
    for (const n of [1,2,3]) assert.equal(hidden.get(n), String(n !== expected));
  }
  assert.equal(c.data.queue.length, 0);
});

test("public TV omits names, services, providers, private reasons and department fallbacks", () => {
  const queue = [entry("A", "called", { doctor: "Private Provider", reason: "Private Reason", room: "", department: "Private Department" }), entry("B")];
  const before = JSON.stringify(queue), html = fixture(queue).renderTvDisplayMarkup();
  assert.doesNotMatch(html, /Synthetic|Private|Patient name|data-patient/);
  assert.match(html, /1st Floor/); assert.match(html, /Check reception/);
  assert.equal(JSON.stringify(queue), before);
});

test("calling removes the same ticket from Waiting and puts it in Called; expiry never returns it to Waiting", () => {
  const row = entry("A"), c = fixture([row]);
  assert.deepEqual(ids(c.tvQueueDisplayModel(100000).waiting), ["A"]);
  row.status = "called";
  assert.deepEqual(ids(c.tvQueueDisplayModel(100000).called), ["A"]);
  assert.deepEqual(ids(c.tvQueueDisplayModel(159999).waiting), []);
  assert.deepEqual(ids(c.tvQueueDisplayModel(160000).called), []);
  assert.deepEqual(ids(c.tvQueueDisplayModel(160000).waiting), []);
  assert.equal(row.status, "called");
});

test("only staff completion makes a visit completed; serving and terminal statuses are absent from the TV", () => {
  const row = entry("A", "called"), c = fixture([row]); c.tvQueueDisplayModel(100000); c.tvQueueDisplayModel(160000);
  assert.equal(row.status, "called"); assert.equal(c.data.queue.length, 1);
  for (const status of ["in_consultation", "in_service", "serving", "completed", "done", "cancelled", "skipped", "expired"]) {
    row.status = status; assert.doesNotMatch(c.renderTvDisplayMarkup(), /data-tv-queue-id="A"/);
  }
});

test("15 waiting and 15 called fit the markup; additional tickets remain unchanged for subsequent pages", () => {
  const queue = Array.from({ length: 21 }, (_, i) => entry("W" + i)).concat(Array.from({ length: 18 }, (_, i) => entry("C" + i, "called")));
  const c = fixture(queue), before = JSON.stringify(queue), html = c.renderTvDisplayMarkup();
  assert.equal((html.match(/data-tv-queue-id=/g) || []).length, 30);
  assert.equal(c.tvQueueDisplayModel().waiting.length, 21); assert.equal(c.tvQueueDisplayModel().called.length, 18);
  assert.equal(JSON.stringify(queue), before);
});

test("waiting stays in saved arrival/sequence order; deleted and duplicate records cannot appear", () => {
  const queue = [entry("LATE", "waiting", { checkedInAt: "2026-11-01T09:20:00+08:00", sequence: 12 }), entry("EARLY", "waiting", { checkedInAt: "2026-11-01T09:00:00+08:00", sequence: 9 }),
    entry("GONE", "waiting", { deletedAt: "date" }), null, entry("EARLY")];
  assert.deepEqual(ids(fixture(queue).tvQueueDisplayModel().waiting), ["EARLY", "LATE"]);
});

test("Proceed to Floor stays called and does not reset its original announcement timeout", () => {
  const row = entry("A", "called"), c = fixture([row]); c.tvQueueDisplayModel(100000);
  Object.assign(row, { status: "waiting", journeyStatus: "proceed_to_floor", updatedAt: 150000 });
  assert.deepEqual(ids(c.tvQueueDisplayModel(159999).called), ["A"]);
  assert.deepEqual(ids(c.tvQueueDisplayModel(160000).called), []);
  assert.deepEqual(ids(c.tvQueueDisplayModel(160000).waiting), []);
  assert.equal(row.status, "waiting"); assert.equal(row.journeyStatus, "proceed_to_floor");
});

test("next-service transfer uses the same ticket's actual saved floor and room", () => {
  const row = entry("A", "in_service"), c = fixture([row]);
  Object.assign(row, { status: "waiting", journeyStatus: "transferred_to_next_service", floor: "3rd Floor", room: "Room 301" });
  const html = c.renderTvDisplayMarkup(); assert.match(html, /3rd Floor/); assert.match(html, /Room 301/); assert.match(html, /data-tv-queue-id="A"/);
});

test("ticket identifiers and public destinations remain escaped", () => {
  const html = fixture([entry('A"<id>', "called", { queueNo: '<img src=x onerror="alert(1)">', floor: '<svg>', room: '"room' })]).renderTvDisplayMarkup();
  assert.doesNotMatch(html, /<svg>|<img src=x/); assert.match(html, /&lt;svg&gt;/); assert.match(html, /&quot;room/);
});

test("destination reservations are unchanged even after the Called announcement expires", () => {
  const row = entry("A", "called", { room: "Room 1" }), waiting = entry("B", "waiting", { room: "Room 1" }), c = fixture([row, waiting]);
  c.tvQueueDisplayModel(100000); c.tvQueueDisplayModel(160000);
  assert.equal(c.isQueueDestinationOccupied(waiting), true);
  assert.equal(row.status, "called"); row.status = "completed";
  assert.equal(c.isQueueDestinationOccupied(waiting), false);
});
