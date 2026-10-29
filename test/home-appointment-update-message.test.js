"use strict";
const test = require("node:test"), assert = require("node:assert/strict"), fs = require("node:fs"), vm = require("node:vm");
const source = fs.readFileSync(require("node:path").join(__dirname, "../src/app.js"), "utf8");
const start = source.indexOf("function homeAppointmentUpdateMessage("), end = source.indexOf("\nfunction beginHomeAppointmentAction(", start);
assert.ok(start >= 0 && end > start);
const message = vm.runInNewContext(source.slice(start, end) + ";homeAppointmentUpdateMessage", { Date, Intl });
const appointment = { patientName: "Synthetic Patient", serviceName: "Vaccination Services", appointmentNumber: "APT-SYNTHETIC", status: "scheduled", scheduledAt: "2026-10-30T01:00:00Z" };
test("generated updates use the correct patient, public reference and latest saved Philippine schedule", () => {
  const draft = message({ ...appointment, date: "2020-01-01", startTime: "07:00" });
  assert.match(draft, /Synthetic Patient/); assert.match(draft, /Vaccination Services/); assert.match(draft, /APT-SYNTHETIC/);
  assert.match(draft, /Oct 30, 2026/); assert.match(draft, /9:00 AM/); assert.doesNotMatch(draft, /2020|7:00 AM|delayed|on the way/i);
  assert.match(message({ ...appointment, scheduledAt: "2026-11-01T05:00:00Z" }), /Nov 1, 2026.*1:00 PM/);
});
test("only an actual On the Way status generates a departure message; no delay or ETA is invented", () => {
  assert.match(message({ ...appointment, status: "on_the_way" }), /Our staff is on the way to your address/);
  for (const status of ["approved", "confirmed", "scheduled", "pending"]) assert.doesNotMatch(message({ ...appointment, status }), /on the way|delayed|minutes/i);
});
test("incomplete legacy details have a safe neutral draft, and long input stays within the saved update limit", () => {
  const minimal = message(); assert.match(minimal, /Hello\. This is an update about your home-service appointment/);
  assert.doesNotMatch(minimal, /undefined|null|Invalid Date|Not recorded/);
  assert.match(message({ appointmentDate: "2026-10-30", startTime: "13:00" }), /1:00 PM/);
  const long = message({ ...appointment, patientName: "Name ".repeat(100), serviceName: "Service ".repeat(100), ref: "reference".repeat(100), appointmentNumber: "" });
  assert.ok(long.length <= 500); assert.match(long, /Reference:/);
  assert.doesNotMatch(message({ patientName: "Synthetic\n<Patient>" }), /[<>\n]/);
});
