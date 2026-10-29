"use strict";
const test = require("node:test"), assert = require("node:assert/strict"), fs = require("node:fs"), path = require("node:path"), vm = require("node:vm");
const source = fs.readFileSync(path.join(__dirname, "../src/app.js"), "utf8");
const service = fs.readFileSync(path.join(__dirname, "../src/js/firebase-service.js"), "utf8");
function extract(text, name, indent = "") {
  const start = text.indexOf(indent + "async function " + name + "(") >= 0 ? text.indexOf(indent + "async function " + name + "(") : text.indexOf(indent + "function " + name + "(");
  assert.ok(start >= 0, name); const rest = text.slice(start);
  return rest.slice(0, rest.indexOf("\n" + indent + "}") + indent.length + 2);
}
const NOW = Date.parse("2027-02-10T00:30:00+08:00");
class Clock extends Date { constructor(...args) { super(...(args.length ? args : [NOW])); } static now() { return NOW; } }
function fixture() {
  const calls = [], saves = [];
  const c = vm.createContext({ Date: Clock, Intl, Set, state: { screen: "app", role: "admin", page: "appointments", appointmentView: "slots", firebase: { uid: "synthetic-admin", idToken: "synthetic-token" } },
    data: { patients: [], appointments: [] }, mobileHomeServiceOffers: [{ name: "Vaccination Services" }, { name: "Anti-Rabies Vaccine" }],
    ensureFirebaseSession: async () => true, repaintBookingSchedule() {}, toast() {}, document: { querySelector: () => null },
    AlphaFirebase: { friendlyError: error => error.message,
      loadBookingSlots: async (_token, serviceName, date) => {
        calls.push({ type: "slots", serviceName, date });
        return { serviceName, date, revision: 0, dailyBookedCount: 0, dailyRemaining: 3, slots: [["07:00","09:00"],["09:00","11:00"],["13:00","15:00"]].map(([startTime,endTime]) => ({ startTime,endTime,capacity:1,bookedCount:0,remaining:1,status:"available",closed:false,isBreak:false })) };
      },
      loadBookingCalendar: async (_token, serviceName, month) => { calls.push({ type: "calendar", serviceName, month }); return { serviceName, month, days: [] }; },
      saveBookingSchedule: async (_token, body) => { saves.push(body); throw Error("Synthetic conflict"); },
    } });
  for (const name of ["bookingScheduleToday","bookingScheduleState","bookingScheduleKey","bookingSlotState","loadBookingSchedule","saveBookingSchedule","validateBookingScheduleRows","handleBookingScheduleClick","handleBookingScheduleSelection","refreshBookingScheduleIfNeeded","appointmentPatientDisplay"]) vm.runInContext(extract(source, name), c);
  return { c, calls, saves };
}
const button = (kind, value) => ({ disabled: false, dataset: { [kind]: value }, matches(selector) {
  const attr = kind === "bookingCalendarDay" ? "data-booking-calendar-day" : kind === "bookingCalendarMonth" ? "data-booking-calendar-month" : "data-booking-slot-toggle";
  return selector.includes("[" + attr + "]");
} });
const settle = () => new Promise(resolve => setImmediate(resolve));

test("month navigation aligns selected date and slots, including leap-year month ends", async () => {
  const { c, calls } = fixture(), editor = c.bookingScheduleState();
  Object.assign(editor, { date: "2028-01-31", calendarMonth: "2028-01" });
  c.handleBookingScheduleClick(button("bookingCalendarMonth", "1")); await settle();
  assert.equal(editor.date, "2028-02-29"); assert.equal(editor.calendarMonth, "2028-02");
  assert.equal(calls.find(call => call.type === "slots").date, editor.date);
  c.handleBookingScheduleClick(button("bookingCalendarMonth", "1")); await settle();
  assert.equal(editor.date, "2028-03-29"); assert.equal(editor.calendar.month, "2028-03");
});

test("same-date selection is a no-op and a nearby date reuses its loaded month calendar", async () => {
  const { c, calls } = fixture(); await c.loadBookingSchedule();
  c.handleBookingScheduleClick(button("bookingCalendarDay", "2027-02-10")); await settle();
  assert.equal(calls.length, 2);
  c.handleBookingScheduleClick(button("bookingCalendarDay", "2027-02-11")); await settle();
  assert.equal(calls.filter(call => call.type === "calendar").length, 1);
  assert.equal(calls.at(-1).date, "2027-02-11");
});

test("live/fallback refresh reloads availability but never replaces a dirty draft", async () => {
  const { c, calls } = fixture(); await c.loadBookingSchedule();
  const editor = c.bookingScheduleState(); editor.dirty = true; editor.rows[0].closed = true; editor.refreshPending = true;
  c.refreshBookingScheduleIfNeeded(NOW + 60000); await settle();
  assert.equal(calls.length, 2); assert.equal(editor.rows[0].closed, true); assert.equal(editor.refreshPending, true);
  editor.dirty = false; c.refreshBookingScheduleIfNeeded(NOW + 60000); await settle();
  assert.equal(calls.length, 4); assert.equal(editor.refreshPending, false);
  c.state.page = "dashboard"; c.refreshBookingScheduleIfNeeded(NOW + 120000); await settle();
  assert.equal(calls.length, 4, "Hidden editors do not poll");
});

test("slot display distinguishes reservations, closures and passed Manila windows", () => {
  const { c } = fixture(), row = { startTime: "07:00", remaining: 1, status: "available" };
  assert.equal(c.bookingSlotState(row, "2027-02-10")[1], "Available");
  assert.equal(c.bookingSlotState(row, "2027-02-09")[1], "Passed");
  assert.equal(c.bookingSlotState({ ...row, closed: true }, "2027-02-10")[1], "Closed");
  assert.equal(c.bookingSlotState({ ...row, bookedCount: 1, closed: true }, "2027-02-10")[1], "Reserved", "Closing a window does not erase an existing patient reservation");
});

test("All services cannot save and a failed save preserves the exact service/date draft", async () => {
  const { c, saves } = fixture(); await c.loadBookingSchedule(); const editor = c.bookingScheduleState();
  editor.dirty = true; editor.rows[0].closed = true;
  await c.saveBookingSchedule(); assert.equal(saves.length, 1); assert.equal(editor.dirty, true); assert.equal(editor.rows[0].closed, true); assert.match(editor.error, /Synthetic conflict/);
  editor.serviceName = "all"; await c.saveBookingSchedule(); assert.equal(saves.length, 1);
});

test("late availability replies and session changes cannot apply another editor's data", async () => {
  const { c } = fixture(); let finish;
  c.AlphaFirebase.loadBookingSlots = () => new Promise(resolve => { finish = resolve; });
  const pending = c.loadBookingSchedule(); await settle();
  const editor = c.bookingScheduleState(); c.state.firebase = { uid: "different-admin", idToken: "another-token" };
  finish({ slots: [{ startTime: "07:00" }], revision: 12 }); await pending;
  assert.equal(editor.rows.length, 0); assert.equal(editor.loadedKey, "");
});

test("appointment date follows the latest saved instant in Manila without modifying its saved legacy fields", () => {
  const { c } = fixture(), row = { id: "synthetic", date: "2027-01-01", appointmentDate: "2027-01-02", scheduledAt: "2027-02-09T23:00:00Z" };
  assert.equal(c.appointmentPatientDisplay(row).date, "2027-02-10");
  assert.equal(row.date, "2027-01-01");
});

test("Today and Tomorrow filters use Manila dates even before 08:00 when UTC is still the previous day", () => {
  const { c } = fixture();
  Object.assign(c, { appointmentSourceMatchesView: () => true, appointmentQuickFilterMatch: () => true, normalizeClockInput: value => value, appointmentStartTime: () => "07:00", appointmentTimeSlotLabel: () => "7:00 AM – 9:00 AM", appointmentStatus: () => "pending" });
  Object.assign(c.state, { appointmentStatusFilter: "all", appointmentServiceFilter: "all", appointmentDoctorFilter: "all", appointmentDateMode: "today" });
  c.data.appointments = [{ id: "today", date: "2020-01-01", scheduledAt: "2027-02-09T23:00:00Z" }, { id: "tomorrow", date: "2020-01-01", scheduledAt: "2027-02-10T23:00:00Z" }];
  vm.runInContext(extract(source, "appointmentFilteredRows"), c);
  assert.deepEqual(Array.from(c.appointmentFilteredRows(), row => row.id), ["today"]);
  c.state.appointmentDateMode = "tomorrow";
  assert.deepEqual(Array.from(c.appointmentFilteredRows(), row => row.id), ["tomorrow"]);
});

test("saving home windows requires the matching server policy, date, service and next revision", async () => {
  const request = { mode: "home_service", serviceName: "Vaccination Services", date: "2027-02-10", revision: 2, slots: [] };
  let response = { mode: "home_service", homeServicePolicy: "two-hour-v1", dailyCapacity: 3, slotCapacity: 1, serviceName: request.serviceName, date: request.date, revision: 3, slots: [] };
  const c = vm.createContext({ apiRequest: async () => response });
  vm.runInContext(extract(service, "saveBookingSchedule", "  "), c);
  assert.equal((await c.saveBookingSchedule("synthetic", request)).revision, 3);
  for (const invalid of [null, {}, { ...response, date: "2027-02-11" }, { ...response, revision: 2 }, { ...response, dailyCapacity: 12 }]) {
    response = invalid; await assert.rejects(c.saveBookingSchedule("synthetic", request), { code: "BOOKING_SAVE_UNCONFIRMED" });
  }
});
