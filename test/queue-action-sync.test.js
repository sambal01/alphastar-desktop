"use strict";
const test = require("node:test"), assert = require("node:assert/strict"), fs = require("node:fs"), path = require("node:path"), vm = require("node:vm");
const source = fs.readFileSync(path.join(__dirname, "../src/app.js"), "utf8");
const service = fs.readFileSync(path.join(__dirname, "../src/js/firebase-service.js"), "utf8");
function extract(text, name, indent = "") {
  const start = text.indexOf(indent + "function " + name + "(") >= 0 ? text.indexOf(indent + "function " + name + "(") : text.indexOf(indent + "async function " + name + "(");
  assert.ok(start >= 0, name);
  const rest = text.slice(start);
  return rest.slice(0, rest.indexOf("\n" + indent + "}") + indent.length + 2);
}
test("queue display uses saved canonical status, not an obsolete journey label", () => {
  const c = vm.createContext({}); vm.runInContext(extract(source, "queueDisplayStatus"), c);
  for (const [status, expected] of [["called", "called"], ["in_service", "in_consultation"], ["in_consultation", "in_consultation"], ["done", "completed"], ["canceled", "cancelled"]]) {
    assert.equal(c.queueDisplayStatus({ status, journeyStatus: "called" }), expected);
  }
  assert.equal(c.queueDisplayStatus({ status: "in_service", journeyStatus: "proceed_to_floor" }), "in_consultation");
  assert.equal(c.queueDisplayStatus({ status: "waiting", journeyStatus: "transferred_to_next_service" }), "transferred_to_next_service");
  assert.equal(c.queueDisplayStatus({ status: "waiting", journeyStatus: "proceed_to_floor" }), "proceed_to_floor");
});
test("successful queue PATCH invalidates related cached collections only after the server responds", async () => {
  const invalidations = [], requests = []; let finish;
  const c = vm.createContext({ encodeURIComponent, invalidateClinicData: names => invalidations.push(Array.from(names)), apiRequest: (...args) => { requests.push(args); return new Promise(resolve => { finish = resolve; }); } });
  vm.runInContext(extract(service, "updateQueueEntry", "  "), c);
  const pending = c.updateQueueEntry("synthetic-token", "queue/legacy", { status: "in_service" });
  assert.equal(invalidations.length, 0);
  assert.equal(requests[0][0], "/staff/queue/queue%2Flegacy"); assert.equal(requests[0][1], "synthetic-token");
  assert.equal(requests[0][2].method, "PATCH"); assert.deepEqual(JSON.parse(requests[0][2].body), { status: "in_service" });
  const saved = { ok: true, queueEntry: { status: "in_service" } }; finish(saved);
  assert.equal(await pending, saved);
  assert.deepEqual(invalidations, [["queueEntries", "appointments", "appointmentServices", "notifications", "auditLogs"]]);
});
test("failed queue PATCH does not invalidate or masquerade as a saved response", async () => {
  let invalidations = 0;
  const c = vm.createContext({ encodeURIComponent, invalidateClinicData: () => invalidations++, apiRequest: async () => { throw Error("Synthetic save failure"); } });
  vm.runInContext(extract(service, "updateQueueEntry", "  "), c);
  await assert.rejects(c.updateQueueEntry("synthetic", "queue", { status: "called" }), /Synthetic save failure/);
  assert.equal(invalidations, 0);
});
