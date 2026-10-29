"use strict";
const test = require("node:test"), assert = require("node:assert/strict"), fs = require("node:fs"), vm = require("node:vm"), path = require("node:path");
const source = fs.readFileSync(path.join(__dirname, "../src/app.js"), "utf8"), AlphaSmpe = require("../src/js/smpe");
function runtime() {
  const notices = [], calls = [], state = { role: "staff" }, data = { appointments: [], medicalRecords: [] };
  const ctx = vm.createContext({ state, data, AlphaSmpe, String, Boolean,
    visibleNotifications: () => notices, notificationModalIsOpen: () => true, canAccessDesktopPage: () => true,
    esc: value => String(value).replaceAll('"', '&quot;'),
    toast: (...args) => calls.push(["toast", ...args]), closeModal: arg => calls.push(["close", arg]),
    openMedicalRecordsView: view => calls.push(["records", view]), openSmpeForm: key => calls.push(["smpe", key]),
    openAppointmentsView: view => calls.push(["appointments", view]), appointmentDetailsDialog: (key, options) => calls.push(["appointment", key, options]),
    isAppointmentHistoryEntry: row => ["cancelled", "completed"].includes(row.status),
  });
  for (const name of ["notificationStorageId", "notificationTypeMeta", "relatedAppointmentForNotification", "notificationFooterMarkup", "openNotificationRecord"]) {
    const start = source.indexOf("function " + name + "("), end = source.indexOf("\nfunction ", start + 1);
    vm.runInContext(source.slice(start, end), ctx);
  }
  return { ctx, state, data, notices, calls, select(notice) { notices.push(notice); state.notificationDetailId = notice.id; } };
}
test("SMPE and home-service detail buttons have the requested labels and canonical reference types win over message words", () => {
  const f = runtime();
  f.select({ id: "notice", referenceType: "medical_record", referenceId: "smpe", title: "Appointment queue reminder" });
  assert.match(f.ctx.notificationFooterMarkup(), />Open this Form</); assert.doesNotMatch(f.ctx.notificationFooterMarkup(), /Back to notifications/);
  f.select({ id: "visit", referenceType: "appointment", referenceId: "apt", message: "Medical record contact" });
  assert.match(f.ctx.notificationFooterMarkup(), />Open this Appointment</);
});
test("the exact pending SMPE opens Approval and the reviewed form opens read-only History, never another patient form", () => {
  for (const status of ["Pending Review", "Approved"]) {
    const f = runtime(); f.data.medicalRecords = [{ id: "unrelated", userId: "other", patientSubmitted: true, recordType: "patient_medical_record" },
      { id: "legacy", recordKey: "canonical", medicalRecordId: "SMPE-REFERENCE", userId: "patient", patientSubmitted: true, recordType: "patient_medical_record", status }];
    f.select({ id: "notice", type: "smpe", referenceId: "SMPE-REFERENCE" });
    assert.equal(f.ctx.openNotificationRecord("notice"), true);
    assert.deepEqual(JSON.parse(JSON.stringify(f.calls)), [["close", { notificationNavigate: true }], ["records", status === "Approved" ? "history" : "approval"], ["smpe", "canonical"]]);
  }
});
test("appointment links open the matching canonical record in Home Service Appointments or its saved History", () => {
  for (const status of ["pending", "cancelled", "completed"]) {
    const f = runtime(); f.data.appointments = [{ id: "canonical", recordKey: "key", appointmentNumber: "APT-REFERENCE", status }];
    f.select({ id: "notice", referenceType: "appointment", referenceId: "APT-REFERENCE" });
    assert.equal(f.ctx.openNotificationRecord("notice"), true);
    assert.deepEqual(JSON.parse(JSON.stringify(f.calls)), [["close", { notificationNavigate: true }], ["appointments", status === "pending" ? "mobile" : "history"], ["appointment", "canonical", { readOnly: status !== "pending" }]]);
  }
});
test("missing records, denied access, stale notices and unsaved staff work cannot be bypassed by a notification action", () => {
  const f = runtime(); f.select({ id: "notice", type: "smpe", referenceId: "removed" });
  assert.equal(f.ctx.openNotificationRecord("notice"), false); assert.equal(f.calls[0][0], "toast");
  assert.equal(f.calls.some(call => call[0] === "close"), false);
  f.calls.length = 0; f.state.formDirty = true; assert.equal(f.ctx.openNotificationRecord("notice"), false);
  assert.equal(f.calls.length, 1); f.state.formDirty = false;
  f.ctx.canAccessDesktopPage = () => false; assert.equal(f.ctx.openNotificationRecord("notice"), false);
  assert.doesNotMatch(f.ctx.notificationFooterMarkup(), /data-notification-open-record/);
  f.calls.length = 0; assert.equal(f.ctx.openNotificationRecord("another-notice"), false); assert.deepEqual(f.calls, []);
});
