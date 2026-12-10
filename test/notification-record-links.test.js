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
    notificationSourceMeta: () => null, notificationTimeLabel: () => "Nov 18, 2026",
    openInventoryView: view => calls.push(["inventory", view]), openAccountAccess: view => calls.push(["access", view]),
    defaultFilterForPage: () => "all", renderAtWorkspaceTop: () => calls.push(["render", state.page]),
  });
  for (const name of ["notificationStorageId", "notificationTypeMeta", "notificationDestinationPage", "relatedAppointmentForNotification", "notificationFooterMarkup", "notificationDetailMarkup", "openNotificationRecord"]) {
    const start = source.indexOf("function " + name + "("), end = source.indexOf("\nfunction ", start + 1);
    vm.runInContext(source.slice(start, end), ctx);
  }
  return { ctx, state, data, notices, calls, select(notice) { notices.push(notice); state.notificationDetailId = notice.id; } };
}
test("notification details offer Open and Close and canonical references win over message words", () => {
  const f = runtime();
  f.select({ id: "notice", referenceType: "medical_record", referenceId: "smpe", title: "Appointment queue reminder" });
  assert.match(f.ctx.notificationFooterMarkup(), />Open</); assert.match(f.ctx.notificationFooterMarkup(), />Close</); assert.doesNotMatch(f.ctx.notificationFooterMarkup(), /Back to notifications/);
  f.select({ id: "visit", referenceType: "appointment", referenceId: "apt", message: "Medical record contact" });
  assert.match(f.ctx.notificationFooterMarkup(), />Open</);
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

test("all notification categories explain the update and open only their relevant workspace", () => {
  const cases = [
    [{ title: "Medicine stock low", referenceType: "inventory" }, "inventory", ["inventory", "medicine"]],
    [{ title: "Supply stock low", referenceType: "supplies" }, "inventory", ["inventory", "supplies"]],
    [{ title: "Mobile patient account updated" }, "patients", ["access", "patients"]],
    [{ title: "Clinic staff account updated" }, "accounts", ["access", "accounts"]],
    [{ title: "General clinic update" }, "dashboard", ["render", "dashboard"]],
    [{ title: "Medical record available", referenceType: "clinicalVisits", referenceId: "visit-1" }, "patient-records", ["render", "patient-records"]],
  ];
  for (const [input, page, lastCall] of cases) {
    const f = runtime(); f.state.role = "admin"; f.select({ ...input, id: "notice", message: "An update from the clinic." });
    const snapshot = JSON.stringify(f.notices);
    assert.equal(f.ctx.notificationDestinationPage(f.notices[0]), page);
    assert.match(f.ctx.notificationDetailMarkup(f.notices[0]), /About this update/);
    assert.match(f.ctx.notificationFooterMarkup(), />Open</);
    assert.match(f.ctx.notificationFooterMarkup(), />Close</);
    assert.equal(f.ctx.openNotificationRecord("notice"), true);
    assert.deepEqual(f.calls.at(-1), lastCall);
    assert.equal(JSON.stringify(f.notices), snapshot);
  }
});

test("denied destinations show an explanation and disabled Open; saving inventory cannot be interrupted", () => {
  const f = runtime(); f.select({ id: "notice", title: "Supply inventory update", message: "Stock changed." });
  f.ctx.canAccessDesktopPage = () => false;
  assert.match(f.ctx.notificationDetailMarkup(f.notices[0]), /not available for your account/);
  assert.match(f.ctx.notificationFooterMarkup(), /disabled[^>]*>Open</);
  assert.equal(f.ctx.openNotificationRecord("notice"), false);
  assert.deepEqual(f.calls, []);
  f.ctx.canAccessDesktopPage = () => true; f.state.supplySaving = true;
  assert.equal(f.ctx.openNotificationRecord("notice"), false);
  assert.equal(f.calls[0][0], "toast");
  assert.equal(f.calls.some(call => call[0] === "close"), false);
});
