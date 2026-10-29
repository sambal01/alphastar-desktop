"use strict";
const test = require("node:test"), assert = require("node:assert/strict"), fs = require("node:fs"), path = require("node:path"), vm = require("node:vm");
const source = fs.readFileSync(path.join(__dirname, "../src/app.js"), "utf8");
function extract(text, name, indent = "") {
  const start = text.indexOf(indent + "async function " + name + "("), rest = text.slice(start);
  assert.ok(start >= 0); return rest.slice(0, rest.indexOf("\n" + indent + "}") + indent.length + 2);
}
test("staff rescheduling home requests uses home availability and excludes its own canonical reservation", async () => {
  const calls = [], select = { dataset: {}, innerHTML: "", disabled: false }, date = { value: "2027-02-10" };
  const c = vm.createContext({ state: { firebase: { idToken: "synthetic-token" } }, data: { appointments: [{ id: "canonical-ticket", serviceName: "ECG", source: "mobile" }] },
    document: { querySelector: id => id === "#date" ? date : id === "#slot" ? select : null }, ensureFirebaseSession: async () => {},
    isHomeServiceAppointment: item => item.source === "mobile", esc: String, formatClockTime: value => value === "07:00" ? "7:00 AM" : "9:00 AM", toast() {},
    AlphaFirebase: { loadBookingSlots: async (...args) => { calls.push(args); return { slots: [{ id: "0700-0900", startTime: "07:00", endTime: "09:00", status: "available", remaining: 1 }] }; } } });
  vm.runInContext(extract(source, "updateAppointmentSlotSelect"), c);
  await c.updateAppointmentSlotSelect("date", "slot", "canonical-ticket");
  assert.deepEqual(calls[0], ["synthetic-token", "ECG", "2027-02-10", true, "canonical-ticket"]);
  assert.match(select.innerHTML, /7:00 AM to 9:00 AM/); assert.equal(select.disabled, false);
});
test("desktop booking availability adds home mode and own-record exclusion without changing legacy clinic queries", async () => {
  const service = fs.readFileSync(path.join(__dirname, "../src/js/firebase-service.js"), "utf8"), calls = [];
  const c = vm.createContext({ URLSearchParams, apiRequest: async (...args) => { calls.push(args); return { mode: "home_service", homeServicePolicy: "two-hour-v1", slotCapacity: 1, serviceName: "ECG", date: "2027-02-10", dailyCapacity: 3, slots: [] }; } });
  vm.runInContext(extract(service, "loadBookingSlots", "  "), c);
  await c.loadBookingSlots("token", "ECG", "2027-02-10", true, "canonical-ticket");
  const query = new URL(calls[0][0], "https://synthetic.invalid").searchParams;
  assert.equal(query.get("mode"), "home_service"); assert.equal(query.get("exclude"), "canonical-ticket");
  await c.loadBookingSlots("token", "ECG", "2027-02-10");
  assert.doesNotMatch(calls[1][0], /mode=|exclude=/);
});

test("old or mismatched backend responses never enable home-service slot editing", async () => {
  const service = fs.readFileSync(path.join(__dirname, "../src/js/firebase-service.js"), "utf8");
  const c = vm.createContext({ URLSearchParams, apiRequest: async () => ({ slots: [], serviceName: "ECG", date: "2027-02-10" }) });
  for (const name of ["loadBookingSlots", "loadBookingCalendar"]) vm.runInContext(extract(service, name, "  "), c);
  await assert.rejects(c.loadBookingSlots("synthetic", "ECG", "2027-02-10", true), { code: "BOOKING_BACKEND_OUTDATED" });
  await assert.rejects(c.loadBookingCalendar("synthetic", "ECG", "2027-02"), { code: "BOOKING_BACKEND_OUTDATED" });
  // Clinic-only callers keep their separate legacy schedule contract.
  assert.ok(await c.loadBookingSlots("synthetic", "ECG", "2027-02-10"));
});
