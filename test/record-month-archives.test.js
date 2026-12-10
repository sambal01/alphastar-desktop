"use strict";
const test = require("node:test"), assert = require("node:assert/strict"), vm = require("node:vm"), fs = require("node:fs");
const clinical = require("../src/js/clinical-records"), smpe = require("../src/js/smpe");
const source = fs.readFileSync(require.resolve("../src/app.js"), "utf8");
function fn(name) {
  const start = source.search(new RegExp("^function " + name + "\\(", "m"));
  assert.ok(start >= 0, name); const rest = source.slice(start); return rest.slice(0, rest.indexOf("\n}") + 2);
}
function fixture() {
  let now = "2026-11-30T15:59:59.999Z", renders = 0;
  const record = (type, id, extra = {}) => ({ id, recordKey: id, medicalRecordId: type.toUpperCase() + "-" + id,
    userId: "nov-patient", patientSubmitted: true, recordType: "patient_medical_record", examinationType: type,
    status: "Approved", revision: 1, submittedAt: "2026-11-01T03:00:00Z", reviewedAt: now, ...extra });
  const c = vm.createContext({ AlphaClinical: { ...clinical, month: value => clinical.month(value === undefined ? now : value) }, AlphaSmpe: smpe,
    state: { screen: "app", page: "patient-records", role: "staff", subview: "list", search: "", medicalRecordsView: "history", smpeFormTypeFilter: "all",
      patientRecordsMonth: "", patientFormHistoryMonth: "", clinicalCalendarMonth: "2026-11" },
    data: { patients: [{ id: "PAT-NOV", userId: "nov-patient", name: "Synthetic November Patient" }, { id: "PAT-OLD", name: "Legacy Patient" }],
      medicalRecords: [record("smape", "student"), record("mape", "general"), record("mape", "undated", { reviewedAt: "" }), record("smape", "pending", { status: "Pending Review" })] },
    modalRoot: { childElementCount: 0 }, render() { renders++; }, esc: smpe.escape });
  for (const name of ["monthlyPatientRecords", "filteredPatientRecords", "smpeData", "smpeDirectoryDateKey", "filteredSmpeDirectory", "smpeHistoryExportPayload", "renderRecordMonthFilter", "refreshClinicalRecordMonth"]) vm.runInContext(fn(name), c);
  return { c, advance: () => { now = "2026-11-30T16:00:00.000Z"; }, renders: () => renders };
}
test("both directories follow the Manila calendar live and retain November archives without deleting records", () => {
  const { c, advance, renders } = fixture(), snapshot = JSON.stringify(c.data);
  assert.equal(c.filteredPatientRecords().length, 1); assert.equal(c.filteredSmpeDirectory().length, 2);
  assert.match(c.renderRecordMonthFilter("patients"), /type="month"[\s\S]*value="2026-11"/);
  advance(); assert.equal(c.refreshClinicalRecordMonth(), true); assert.equal(renders(), 1);
  assert.equal(c.filteredPatientRecords().length, 0); assert.equal(c.filteredSmpeDirectory().length, 0);
  assert.equal(c.refreshClinicalRecordMonth(), false); assert.equal(renders(), 1);
  c.state.patientRecordsMonth = c.state.patientFormHistoryMonth = "2026-11";
  assert.equal(c.filteredPatientRecords().length, 1); assert.equal(c.filteredSmpeDirectory().length, 2);
  assert.equal(c.smpeHistoryExportPayload("pdf").filters.month, "2026-11");
  assert.equal(JSON.stringify(c.data), snapshot);
});
test("historical, all-month and undated views combine with type/search while ignoring obsolete history-day filters", () => {
  const { c } = fixture(); c.state.patientFormHistoryMonth = "undated";
  assert.deepEqual(Array.from(c.filteredSmpeDirectory(), row => row.key), ["undated"]);
  c.state.patientRecordsMonth = "undated";
  assert.deepEqual(Array.from(c.filteredPatientRecords(), row => row.id), ["PAT-OLD"]);
  c.state.patientFormHistoryMonth = c.state.patientRecordsMonth = "all";
  assert.equal(c.filteredSmpeDirectory().length, 3); assert.equal(c.filteredPatientRecords().length, 2);
  c.state.patientFormHistoryMonth = "2026-11"; c.state.smpeFormTypeFilter = "mape"; c.state.medicalRecordsView = "mape_history";
  assert.deepEqual(Array.from(c.filteredSmpeDirectory(), row => row.key), ["general"]);
  c.state.search = "STUDENT"; assert.equal(c.filteredSmpeDirectory().length, 0);
  c.state.search = "GENERAL"; assert.equal(c.smpeHistoryExportPayload("xlsx").rows.length, 1);
  c.state.mapeHistoryDateFilter = "2026-11-29"; assert.equal(c.smpeHistoryExportPayload("pdf").rows.length, 1);
  assert.equal(c.smpeHistoryExportPayload("pdf").filters.date, undefined);
});
test("pending approvals remain unfiltered by completion month and November archives stay selected after rollover", () => {
  const { c, advance } = fixture();
  c.state.patientFormHistoryMonth = c.state.patientRecordsMonth = "2026-10";
  advance(); c.refreshClinicalRecordMonth();
  assert.equal(c.state.patientFormHistoryMonth, "2026-10"); assert.equal(c.state.patientRecordsMonth, "2026-10");
  c.state.medicalRecordsView = "approval";
  assert.deepEqual(Array.from(c.filteredSmpeDirectory(), row => row.key), ["pending"]);
});
test("rollover defers while locked, editing, exporting or a dialog is open", () => {
  for (const extra of [{ screen: "pin-lock" }, { formDirty: true }, { smpeSaving: true }, { smpeSelection: { editDraft: {} } }, { patientRecordsExportBusy: "pdf" }, { smpeHistoryExportBusy: "xlsx" }]) {
    const { c, advance, renders } = fixture(); Object.assign(c.state, extra); advance();
    assert.equal(c.refreshClinicalRecordMonth(), false); assert.equal(renders(), 0); assert.equal(c.state.clinicalCalendarMonth, "2026-11");
  }
  const { c, advance } = fixture(); c.modalRoot.childElementCount = 1; advance();
  assert.equal(c.refreshClinicalRecordMonth(), false); c.modalRoot.childElementCount = 0;
  assert.equal(c.refreshClinicalRecordMonth(), true);
});
test("month matching handles Manila midnight and missing dates without inventing timestamps", () => {
  assert.ok(clinical.inMonth("2026-11-30T15:59:59.999Z", "2026-11"));
  assert.ok(clinical.inMonth("2026-11-30T16:00:00Z", "2026-12"));
  for (const date of ["", undefined, "invalid"]) { assert.ok(clinical.inMonth(date, "undated")); assert.ok(!clinical.inMonth(date, "2026-11")); }
});
test("new December submissions appear in December while older patients and review versions stay in November", () => {
  const { c, advance } = fixture(); advance(); c.refreshClinicalRecordMonth();
  c.data.patients.push({ id: "PAT-DEC", userId: "dec-patient", name: "Synthetic December Patient" });
  c.data.medicalRecords.push({ ...c.data.medicalRecords[0], id: "dec-form", recordKey: "dec-form", userId: "dec-patient", reviewedAt: "2026-12-01T00:00:00+08:00" });
  assert.deepEqual(Array.from(c.filteredPatientRecords(), row => row.id), ["PAT-DEC"]);
  assert.deepEqual(Array.from(c.filteredSmpeDirectory(), row => row.key), ["dec-form"]);
  const original = { ...c.data.medicalRecords[0] };
  Object.assign(c.data.medicalRecords[0], { revision: 2, submittedAt: "2026-12-02T00:00:00+08:00", reviewedAt: "2026-12-02T01:00:00+08:00", reviewHistory: [original] });
  assert.equal(c.filteredSmpeDirectory().length, 2);
  c.state.patientRecordsMonth = c.state.patientFormHistoryMonth = "2026-11";
  assert.deepEqual(Array.from(c.filteredPatientRecords(), row => row.id), ["PAT-NOV"]);
  assert.equal(c.filteredSmpeDirectory().length, 2);
  assert.equal(c.filteredSmpeDirectory().find(row => row.key === "student").record.revision, 1);
});
