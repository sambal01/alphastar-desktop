const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const test = require("node:test");
const vm = require("node:vm");
const source = fs.readFileSync(path.join(__dirname, "../../app.js"), "utf8");
const backendMode = require("../../../backend/src/appointment-mode");
function appFunction(name) {
  const match = source.match(new RegExp("^(?:async )?function " + name + "\\([\\s\\S]*?\\n}", "m"));
  assert.ok(match, name); return match[0];
}
function runtime(appointments = []) {
  const calls = [];
  const context = vm.createContext({
    data: { appointments, queue: [] }, state: { firebase: { idToken: "synthetic" } },
    appointmentStatus: row => row.status, renewSecureDesktopSession: async () => {},
    loadFirebaseData: async () => {}, window: { AlphaFirebase: {} },
    AlphaFirebase: { createQueueEntry: async (_, input) => { calls.push(input); return { duplicate: false }; } },
  });
  context.window.AlphaFirebase = context.AlphaFirebase;
  for (const name of ["isHomeServiceAppointment", "availableQueueAppointments", "addCheckedInAppointmentToQueue"]) vm.runInContext(appFunction(name), context);
  return { context, calls };
}
test("desktop and both backends classify home bookings consistently", () => {
  const r = runtime();
  for (const row of [{ source: "mobile" }, { booking_source: "mobile" }, { id: "mobile_legacy" },
    { visitType: "home_service", source: "desktop" }, { serviceName: "Home Service Available" },
    { serviceName: "ECG", source: "desktop" }, { source: "walk_in" }]) {
    assert.equal(r.context.isHomeServiceAppointment(row), backendMode.isHomeServiceAppointment(row));
  }
});
test("queue appointment choices exclude mobile and explicit home-service bookings only", () => {
  const r = runtime([
    { id: "clinic", status: "scheduled", bookingSource: "desktop", serviceName: "ECG" },
    { id: "mobile", status: "scheduled", source: "mobile", serviceName: "ECG" },
    { id: "home", status: "scheduled", visitType: "home_service", source: "desktop" },
  ]);
  assert.deepEqual(Array.from(r.context.availableQueueAppointments(), row => row.id), ["clinic"]);
});
test("checking in a home service skips the queue API; clinic check-in still submits", async () => {
  const r = runtime();
  assert.equal(await r.context.addCheckedInAppointmentToQueue({ id: "home", source: "mobile" }), false);
  assert.equal(r.calls.length, 0);
  assert.equal(await r.context.addCheckedInAppointmentToQueue({ id: "clinic", source: "desktop", serviceName: "ECG" }), true);
  assert.equal(r.calls.length, 1);
  assert.equal(r.calls[0].appointmentId, "clinic");
});
