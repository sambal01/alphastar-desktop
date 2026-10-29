const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const test = require("node:test");
const vm = require("node:vm");

const source = fs.readFileSync(path.join(__dirname, "../../app.js"), "utf8");
function functionSource(name) {
  const start = source.search(new RegExp(`^(?:async )?function ${name}\\(`, "m"));
  assert.notEqual(start, -1, `${name} must exist`);
  const remaining = source.slice(start);
  const end = remaining.slice(1).search(/\n(?:async )?function /);
  return end < 0 ? remaining : remaining.slice(0, end + 1);
}

function runtime(status = "in_progress") {
  const row = { id: "rtdb-key", recordKey: "rtdb-key", appointmentNumber: "APT-TEST", status, patientName: "Patient", appointmentDate: "2026-09-16", startTime: "10:00", endTime: "11:00" };
  const calls = { decisions: [], schedules: [], rendered: [], toasts: [], invalidated: [] };
  const data = { appointments: [row] };
  let failure;
  // The legacy stored id differs from its RTDB record key; live reads and
  // server responses are separate objects from the visible row.
  const api = {
    getLiveAppointment: async () => ({ ...row, id: "rtdb-key" }),
    updateAppointmentDecision: async (...args) => {
      calls.decisions.push(args);
      if (failure) throw failure;
      return { ok: true, appointment: { ...row, ...args[2], decisionReason: args[2].reason, id: "embedded-old-id", updatedAt: "2026-09-16T02:00:00.000Z" } };
    },
    rescheduleAppointment: async (...args) => {
      calls.schedules.push(args);
      if (failure) throw failure;
      const appointment = { ...row, ...args[2], id: "embedded-old-id", status: "scheduled", appointmentDate: "2026-09-17", startTime: "11:00", endTime: "12:00" };
      delete appointment.requestedScheduledAt;
      return { ok: true, appointment };
    },
    invalidateClinicData: (paths) => calls.invalidated.push(paths),
  };
  const context = vm.createContext({
    data, AlphaFirebase: api, window: { AlphaFirebase: api },
    ensureFirebaseSession: async () => true,
    loadFirebaseData: async () => true,
    state: { firebase: { idToken: "token" } },
    appointmentTimeSlotLabel: (appointment) => `${appointment.startTime} - ${appointment.endTime}`,
    document: { querySelector: (selector) => ({ value: {
      "#decisionReason": "Patient requested cancellation",
      "#appointmentDestinationFloor": "2nd Floor", "#appointmentDestinationRoom": "Room 201",
    }[selector] || "" }) },
    closeModal() {}, setSyncStatus() {}, save() {},
    render: () => calls.rendered.push(data.appointments.map((appointment) => ({ ...appointment }))),
    toast: (...args) => calls.toasts.push(args), cap: (value) => value,
    console: { warn() {} },
  });
  for (const name of ["isHomeServiceAppointment", "normalizeAppointmentStatus", "appointmentStatus", "appointmentScheduledAt", "appointmentReferences", "resolveLiveAppointment", "applyAppointmentResponse", "persistAppointmentDecision", "persistAppointmentReschedule", "approveRequestedAppointmentReschedule", "handleConfirm"]) {
    vm.runInContext(functionSource(name), context);
  }
  return { context, row, data, calls, fail(error) { failure = error; } };
}

test("completing an appointment updates the visible row immediately using the server response", async () => {
  const r = runtime();
  await r.context.handleConfirm("appointmentStatus", "rtdb-key|completed");
  assert.equal(r.calls.decisions.length, 1);
  assert.equal(r.calls.decisions[0][1], "rtdb-key");
  assert.equal(r.calls.rendered.at(-1)[0].status, "completed");
  assert.equal(r.row._canonicalStatus, "completed");
  assert.equal(r.row.updatedAt, "2026-09-16T02:00:00.000Z");
  assert.equal(r.row.id, "rtdb-key");
  assert.equal(r.data.appointments.length, 1);
});

test("approval preserves the canonical id so cancellation still addresses the same appointment", async () => {
  const r = runtime("pending");
  await r.context.handleConfirm("appointmentApprove", "rtdb-key|confirmed");
  assert.equal(r.row.id, "rtdb-key");
  assert.equal(r.row.status, "scheduled");
  assert.equal(r.row.destinationRoom, "Room 201");
  await r.context.handleConfirm("appointmentCancel", "rtdb-key");
  assert.equal(r.calls.decisions.length, 2);
  assert.equal(r.calls.decisions[1][1], "rtdb-key");
  assert.equal(r.calls.rendered.at(-1)[0].status, "cancelled");
  assert.equal(r.row.decisionReason, "Patient requested cancellation");
});

test("a failed decision keeps the visible appointment unchanged and propagates the error", async () => {
  const r = runtime();
  const missing = Object.assign(new Error("Appointment not found."), { code: "APPOINTMENT_NOT_FOUND", status: 404 });
  r.fail(missing);
  await assert.rejects(
    r.context.persistAppointmentDecision(r.row, "completed"),
    (error) => error.code === "APPOINTMENT_NOT_FOUND",
  );
  assert.equal(r.row.status, "in_progress");
  assert.equal(r.calls.invalidated.length, 0);
});

test("home-service approval succeeds without floor/room fields and keeps the canonical booking", async () => {
  const r = runtime("pending");
  r.row.bookingSource = "mobile";
  r.context.document.querySelector = () => null;
  await r.context.handleConfirm("appointmentApprove", "rtdb-key|confirmed");
  assert.equal(r.calls.decisions.length, 1);
  assert.equal(r.calls.decisions[0][1], "rtdb-key");
  assert.equal(r.row.status, "scheduled");
  assert.equal(r.row.id, "rtdb-key");
  assert.match(r.calls.toasts.at(-1)[0], /Home-service appointment approved/);
});

test("approved reschedule applies the returned schedule and clears the pending request", async () => {
  const r = runtime("reschedule_requested");
  r.row.requestedScheduledAt = "2026-09-17T03:00:00.000Z";
  await r.context.handleConfirm("appointmentApprove", "rtdb-key|scheduled");
  assert.equal(r.calls.schedules.length, 1);
  assert.equal(r.row.id, "rtdb-key");
  assert.equal(r.row.status, "scheduled");
  assert.equal(r.row.date, "2026-09-17");
  assert.equal(r.row.time, "11:00 - 12:00");
  assert.equal(r.row.requestedScheduledAt, undefined);
});

test("a row replaced by live sync during the decision is updated instead of a detached copy", async () => {
  const r = runtime();
  const original = r.row;
  const current = { ...original };
  r.data.appointments = [current];
  await r.context.persistAppointmentDecision(original, "completed");
  assert.equal(current.status, "completed");
  assert.equal(current.id, "rtdb-key");
  assert.equal(r.data.appointments.length, 1);
});
