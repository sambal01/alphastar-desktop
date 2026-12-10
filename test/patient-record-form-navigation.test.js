"use strict";
const test = require("node:test"), assert = require("node:assert/strict"), fs = require("node:fs"), vm = require("node:vm");
const AlphaSmpe = require("../src/js/smpe");
const source = fs.readFileSync(require.resolve("../src/app.js"), "utf8");
function body(name) {
  const start = source.search(new RegExp("^function " + name + "\\(", "m")); assert.ok(start >= 0, name);
  const rest = source.slice(start); return rest.slice(0, rest.indexOf("\n}") + 2);
}
function fixture() {
  const record = (id, type, userId = "patient-one") => ({ id, recordKey: id, userId, examinationType: type, patientSubmitted: true, recordType: "patient_medical_record", revision: 1, status: "Approved", submittedAt: "2026-11-01T00:00:00Z", reviewedAt: "2026-11-02T00:00:00Z", personalBackground: { firstName: "Synthetic", lastName: "Patient" } });
  const data = { patients: [{ id: "PAT-926206", userId: "patient-one", name: "Synthetic Patient", email: "synthetic@example.test", status: "active" }, { id: "PAT-OTHER", userId: "patient-two", name: "Other Patient" }], medicalRecords: [record("student-form", "smape"), record("general-form", "mape"), record("other-form", "mape", "patient-two")] };
  const state = { page: "patient-records", role: "staff", subview: "detail", selectedId: "PAT-926206", filter: "medical_forms", search: "Synthetic", patientRecordsMonth: "2026-11", firebase: { idToken: "synthetic" } };
  const calls = { renders: 0, messages: [], confirm: [] };
  const c = vm.createContext({ AlphaSmpe, state, data, esc: AlphaSmpe.escape, initials: () => "SP", statusBadge: () => '<span>Active</span>', patientDetailTab: () => "", renderAtWorkspaceTop: () => calls.renders++, toast: message => calls.messages.push(message), confirmAction: (...args) => calls.confirm.push(args), renderRecords: () => "" });
  for (const name of ["smpeData", "smpeStatusBadge", "renderPatientDetail", "renderPatientSmpeCards", "openSmpeForm", "backFromSmpeForm", "renderSmpeDetail", "openPreviousSmpeForm"]) vm.runInContext(body(name), c);
  return { c, state, data, calls };
}
test("patient header uses Back, puts the patient ID below the name, and keeps its service action labeled", () => {
  const { c } = fixture(), html = c.renderPatientDetail();
  assert.match(html, /data-back-list>[^<]*<i[^>]*><\/i> Back<\/button>/);
  assert.match(html, /<h2>Synthetic Patient<\/h2><p class="patient-detail-id">PAT-926206<\/p>/);
  assert.match(html, /data-clinical-action>Select Services<\/button>/);
  assert.match(html, /data-detail-filter="clinical_history"[^>]*>Patient Visit History<\/button>/);
  assert.doesNotMatch(html, /Medical Records? History/);
  assert.doesNotMatch(html, /All Records|>Active<|fa-stethoscope|patient-detail-navigation[^]*?<\/button><span>/);
});

test("patient section tabs retain their labels and selection semantics with distinct decorative icons", () => {
  const { c, state } = fixture();
  const tabs={info:'Patient Information',medical_forms:'Medical Form',clinical_history:'Patient Visit History'};
  for(const selected of Object.keys(tabs)){
    state.filter=selected;
    const html=c.renderPatientDetail();
    for(const [id,label] of Object.entries(tabs))assert.match(html,new RegExp('data-detail-filter="'+id+'" aria-pressed="'+(id===selected)+'">'+label+'<\\/button>'));
  }
  const css=fs.readFileSync(require.resolve('../src/styles.css'),'utf8');
  assert.match(css,/\.patient-detail-tabs \[data-detail-filter\]::before\s*\{[^}]*content:"";[^}]*width:18px;[^}]*height:18px;[^}]*flex:0 0 18px;[^}]*background-color:currentColor;[^}]*mask:var\(--patient-tab-icon\)/);
  for(const id of Object.keys(tabs))assert.ok(css.includes('[data-detail-filter="'+id+'"] { --patient-tab-icon:'),id+' has its own icon mapping');
});
test("each submitted form has its own card, retaining full names and separate View Form buttons", () => {
  const { c, data } = fixture(), html = c.renderPatientSmpeCards(data.patients[0]);
  assert.match(html, /<h3>STUDENT MEDICAL &amp; PHYSICAL EXAMINATION<\/h3>/);
  assert.match(html, /<h3>MEDICAL &amp; PHYSICAL EXAMINATION<\/h3>/);
  assert.equal((html.match(/>View Form<\/button>/g) || []).length, 2);
  assert.equal((html.match(/<article class="card patient-medical-forms-card">/g) || []).length, 2);
  assert.equal((html.match(/<section class="card-body patient-medical-form-entry">/g) || []).length, 2);
  assert.doesNotMatch(html, /patient-form-type|SMAPE|MAPE|Other Patient|other-form/);
  assert.match(html, /data-smpe-add><span class="account-add-icon" aria-hidden="true">\+<\/span><span>Add New Form<\/span><\/button>/);
});

test("a single submitted form uses one box like the Medical Form reference", () => {
  const { c, data } = fixture(); data.medicalRecords = [data.medicalRecords[0]];
  const html = c.renderPatientSmpeCards(data.patients[0]);
  assert.equal((html.match(/<article class="card /g) || []).length, 1);
  assert.equal((html.match(/patient-medical-form-entry/g) || []).length, 1);
  assert.match(html, /<dt>Submitted<\/dt>/); assert.match(html, /<dt>Reviewed<\/dt>/);
  assert.match(html, /data-smpe-open="student-form">View Form<\/button>/);
});

test("Medical Form cards omit Previous form links without deleting saved versions", () => {
  const { c, data } = fixture();
  data.medicalRecords[0].reviewHistory = [{ revision: 1, status: 'Approved', submittedAt: '2026-11-13T00:32:00Z' }];
  data.medicalRecords[0].revision = 2;
  const before = JSON.stringify(data), html = c.renderPatientSmpeCards(data.patients[0]);
  assert.doesNotMatch(html, /Previous form|data-smpe-version/);
  assert.equal((html.match(/>View Form<\/button>/g) || []).length, 2);
  assert.equal(JSON.stringify(data), before);
  assert.ok(c.smpeData().history.some(item => item.record.submittedAt === '2026-11-13T00:32:00Z'));
});

test("Add Form has the same left-side decorative plus for a patient without an existing form", () => {
  const { c, data } = fixture(); data.medicalRecords = [];
  assert.match(c.renderPatientSmpeCards(data.patients[0]), /data-smpe-add><span class="account-add-icon" aria-hidden="true">\+<\/span><span>Add Form<\/span><\/button>/);
});
for (const key of ["student-form", "general-form"]) test(key + " returns to the same patient's Medical Form tab and preserves the directory context", () => {
  const { c, state, data } = fixture(), before = JSON.stringify(data);
  c.openSmpeForm(key);
  assert.equal(state.subview, "smpe_detail"); assert.equal(state.page, "patient-records");
  assert.match(c.renderSmpeDetail(), /data-smpe-back><i[^>]*><\/i> Back<\/button>/);
  assert.match(c.renderSmpeDetail(), key === "student-form" ? /id="smpeRecordTitle">STUDENT MEDICAL &amp; PHYSICAL EXAMINATION<\/h2>/ : /id="smpeRecordTitle">MEDICAL &amp; PHYSICAL EXAMINATION<\/h2>/);
  assert.equal(state.smpeSelection.patientReturn.search, "Synthetic");
  c.openSmpeForm(key); // Opening the latest form must retain the original search.
  c.backFromSmpeForm();
  assert.equal(state.selectedId, "PAT-926206"); assert.equal(state.subview, "detail");
  assert.equal(state.filter, "medical_forms"); assert.equal(state.search, "Synthetic");
  assert.equal(state.patientRecordsMonth, "2026-11"); assert.equal(state.smpeSelection, null);
  assert.equal(JSON.stringify(data), before);
});
test("Back blocks saves, confirms unsaved form edits and cannot accidentally open a different patient", () => {
  const { c, state, data, calls } = fixture(); c.openSmpeForm("student-form");
  const selected = state.smpeSelection; state.smpeSaving = true; c.backFromSmpeForm();
  assert.equal(state.smpeSelection, selected); assert.equal(state.subview, "smpe_detail");
  state.smpeSaving = false; selected.editDraft = { physicalAssessment: { weight: "60" } }; c.backFromSmpeForm();
  assert.equal(state.smpeSelection, selected); assert.equal(calls.messages.length, 1);
  assert.equal(calls.confirm.length, 1); assert.equal(calls.confirm[0][0], 'Discard unsaved changes?'); assert.equal(calls.confirm[0][2], 'smpeBackDiscard');
  delete selected.editDraft; data.patients.shift(); c.backFromSmpeForm();
  assert.equal(state.subview, "list"); assert.equal(state.selectedId, null); assert.equal(state.smpeSelection, null);
});
test("Back from a previous form keeps its patient origin; approval/history entries return to their own lists", () => {
  const { c, state } = fixture(); c.openSmpeForm("student-form");
  const original = state.smpeSelection;
  state.smpeSelection = { record: original.record, previousFormReturn: original };
  c.backFromSmpeForm(); assert.equal(state.subview, "detail"); assert.equal(state.search, "Synthetic");
  for (const view of ["approval", "history", "mape", "mape_history"]) {
    state.page = "records"; state.medicalRecordsView = view; c.openSmpeForm("general-form");
    assert.equal(state.smpeSelection.patientReturn, undefined); c.backFromSmpeForm();
    assert.equal(state.page, "records"); assert.equal(state.subview, "list"); assert.equal(state.medicalRecordsView, view);
  }
});
