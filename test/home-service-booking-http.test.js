"use strict";
const test = require("node:test"), assert = require("node:assert/strict"), fs = require("node:fs"), path = require("node:path"), vm = require("node:vm");
const { DAY, startBookingHttpFixture } = require("../backend/test/helpers/booking-http-fixture.cjs");
function desktopClient(fixture) {
  const window = { alphaApiBaseUrl: fixture.base, alphaFirebaseConfig: { apiKey: "synthetic-key", projectId: "alpha-star-clinic-mobile", authDomain: "alpha-star-clinic-mobile.firebaseapp.com", databaseURL: "https://alpha-star-clinic-mobile-default-rtdb.firebaseio.com" } };
  const context = vm.createContext({ window, fetch: fixture.fetch, URLSearchParams, setTimeout, clearTimeout, Date });
  for (const name of ["live-sync.js", "firebase-service.js"]) vm.runInContext(fs.readFileSync(path.join(__dirname, "../src/js/", name), "utf8"), context);
  return window.AlphaFirebase;
}
test("desktop real HTTP client manages the same daily window, full calendar, truthful conflicts and home-only settings", async t => {
  const fixture = await startBookingHttpFixture(); t.after(() => fixture.close());
  const client = desktopClient(fixture), serviceName = "Anti-Rabies Vaccine";
  let slots = await client.loadBookingSlots("admin", serviceName, DAY, true);
  assert.equal(slots.dailyRemaining, 3); assert.equal(slots.slots[0].startTime, "07:00"); assert.equal(slots.slots[0].endTime, "09:00");
  const saved = await client.saveBookingSchedule("admin", { serviceName, date: DAY, revision: 0, mode: "home_service", slots: slots.slots });
  assert.equal(saved.revision, 1); assert.equal(fixture.read().serviceSlotSchedules, undefined);
  const request = (index, name) => ({ id: "a" + index, userId: "p" + index, serviceName: name, visitType: "home_service", scheduledAt: DAY + "T" + ["07:00", "09:00", "13:00"][index % 3] + ":00+08:00" });
  for (const [index, name] of [serviceName, "Vaccination Services", "Check-Up Bata-Matanda"].entries()) await client.createAppointment("admin", request(index, name));
  slots = await client.loadBookingSlots("admin", serviceName, DAY, true);
  assert.equal(slots.slots[0].status, "full"); assert.equal(slots.dailyBookedCount, 3);
  assert.equal((await client.loadBookingCalendar("admin", serviceName, DAY.slice(0, 7))).days.find(day => day.date === DAY).status, "full");
  await assert.rejects(client.createAppointment("admin", request(3, "ECG")), { status: 409, code: "HOME_SERVICE_DAY_FULL" });
  assert.equal((await client.loadBookingSlots("admin", serviceName, DAY, true, "a0")).dailyRemaining, 1);
  await assert.rejects(client.saveBookingSchedule("staff", { serviceName, date: DAY, revision: 1, mode: "home_service", slots: [] }), { status: 403 });
  await assert.rejects(client.saveBookingSchedule("admin", { serviceName, date: DAY, revision: 0, mode: "home_service", slots: [] }), { status: 409, code: "SCHEDULE_CONFLICT" });
  assert.equal(Object.keys(fixture.read().appointments).length, 3);
  assert.ok(fixture.traffic.some(row => row.path === "/api/booking/calendar" && row.status === 200));
  assert.ok(fixture.traffic.some(row => row.path === "/api/booking/schedule" && row.status === 403));
});
test("desktop real HTTP client refuses an old backend for home bookings but preserves clinic-only callers", async t => {
  const fixture = await startBookingHttpFixture(); t.after(() => fixture.close());
  const client = desktopClient(fixture); fixture.setFault("old-backend");
  await assert.rejects(client.loadBookingSlots("admin", "ECG", DAY, true), { code: "BOOKING_BACKEND_OUTDATED" });
  await assert.rejects(client.loadBookingCalendar("admin", "ECG", DAY.slice(0, 7)), { code: "BOOKING_BACKEND_OUTDATED" });
  assert.ok(await client.loadBookingSlots("admin", "ECG", DAY));
  fixture.setFault("json-error");
  await assert.rejects(client.loadBookingSlots("admin", "ECG", DAY, true), { status: 503, code: "BOOKING_UNAVAILABLE" });
  fixture.setFault("html-error");
  await assert.rejects(client.loadBookingSlots("admin", "ECG", DAY, true), { status: 502 });
  assert.equal(Object.keys(fixture.read().appointments).length, 0);
});

test("desktop home-service Approve and Complete Appointment persist through real HTTP without a clinic queue", async t => {
  const fixture = await startBookingHttpFixture(); t.after(() => fixture.close()); const client = desktopClient(fixture);
  await client.createAppointment('admin', {id:'home-manage',userId:'p0',serviceName:'Vaccination Services',visitType:'home_service',scheduledAt:DAY+'T07:00:00+08:00'});
  const approved = await client.updateAppointmentDecision('staff','home-manage',{status:'approved'});
  assert.equal(approved.ok,true); assert.equal(approved.appointment.status,'approved');
  assert.equal(fixture.read().appointments['home-manage'].status,'approved');
  const completed = await client.updateAppointmentDecision('admin','home-manage',{status:'completed'});
  assert.equal(completed.ok,true); assert.equal(completed.appointment.status,'completed');
  const root = fixture.read(); assert.equal(root.appointments['home-manage'].status,'completed');
  assert.ok(root.appointments['home-manage'].completedAt); assert.equal(Object.keys(root.queueEntries||{}).length,0);
  await assert.rejects(client.updateAppointmentDecision('p0','home-manage',{status:'approved'}),{status:403});
  assert.equal(fixture.read().appointments['home-manage'].status,'completed');
  assert.ok(fixture.traffic.some(row=>row.path==='/api/staff/appointments/home-manage/decision' && row.status===200));
});

test("desktop home-service reschedule and cancellation save the server-selected time and history without check-in", async t => {
  const fixture = await startBookingHttpFixture(); t.after(()=>fixture.close()); const client=desktopClient(fixture);
  await client.createAppointment('admin',{id:'reschedule-home',userId:'p0',serviceName:'Vaccination Services',visitType:'home_service',scheduledAt:DAY+'T07:00:00+08:00'});
  const scheduledAt = '2027-02-11T07:00:00+08:00';
  const changed=await client.rescheduleAppointment('staff','reschedule-home',{scheduledAt});
  assert.equal(changed.ok,true); assert.equal(new Date(changed.appointment.scheduledAt).getTime(),new Date(scheduledAt).getTime());
  const result=await client.updateAppointmentDecision('staff','reschedule-home',{status:'cancelled',reason:'Synthetic cancellation'});
  assert.equal(result.appointment.status,'cancelled'); assert.equal(fixture.read().appointments['reschedule-home'].status,'cancelled');
  assert.equal(Object.keys(fixture.read().queueEntries||{}).length,0);
});

test("a stale home-service reschedule cannot overwrite a newer staff decision or move its reservation", async t => {
  const fixture = await startBookingHttpFixture(); t.after(() => fixture.close()); const client = desktopClient(fixture);
  const created = await client.createAppointment("admin", { id: "stale-reschedule", userId: "p0", serviceName: "Vaccination Services", visitType: "home_service", scheduledAt: DAY + "T07:00:00+08:00" });
  const original = fixture.read().appointments["stale-reschedule"];
  const approved = await client.updateAppointmentDecision("staff", "stale-reschedule", { status: "approved" });
  // The deterministic fixture clock can share timestamps, so use an explicitly
  // older version to exercise the transaction's stale-version rejection.
  await assert.rejects(client.rescheduleAppointment("staff", "stale-reschedule", { scheduledAt: "2027-02-11T09:00:00+08:00", expectedUpdatedAt: "2020-01-01T00:00:00Z" }), { status: 409, code: "APPOINTMENT_CONFLICT" });
  assert.equal(fixture.read().appointments["stale-reschedule"].scheduledAt, original.scheduledAt);
  assert.equal(fixture.read().appointments["stale-reschedule"].status, approved.appointment.status);
  assert.equal(Object.keys(fixture.read().queueEntries || {}).length, 0);
});
