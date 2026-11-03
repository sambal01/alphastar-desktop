const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");
const test = require("node:test");
const smpe = require("../smpe");
const source = fs.readFileSync(path.join(__dirname, "../../app.js"), "utf8");
const formatter = source.slice(source.indexOf("const fmtDate ="), source.indexOf("const fmtDateTime ="));
function appFunction(name) {
  // app.js retains a legacy directory renderer; the last declaration is the
  // active Patient Accounts implementation in the real Desktop page.
  const start = name === 'renderPatients' ? source.lastIndexOf('\nfunction renderPatients(') + 1 : source.search(new RegExp("^function " + name + "\\(", "m"));
  assert.ok(start >= 0);
  const rest = source.slice(start), end = rest.indexOf("\n}");
  assert.ok(end >= 0, "Function closing brace exists");
  return rest.slice(0, end + 2);
}
function renderer() {
  const context = vm.createContext({
    AlphaSmpe: smpe,
    activeProfile: () => ({ accountType: 'Staff' }),
    state: { page: "records", role: "staff", search: "", subview: "list", medicalRecordsView: "patients" },
    data: { medicalRecords: [], patients: [
      { id: "PAT-TEST-001", userId: "synthetic-one", name: "Synthetic Patient One", last: "", age: "18", sex: "Female", contact: "" },
      { id: "PAT-TEST-002", userId: "synthetic-two", name: "Synthetic Patient Two", age: "19", sex: "Male", contact: "" },
      { id: "PAT-TEST-003", userId: "synthetic-three", name: "Synthetic Patient Three", last: "invalid-date", age: "20", sex: "Female", contact: "" },
    ] },
    esc: smpe.escape, initials: () => "SP", statusBadge: () => "", infoRow: (label, value) => label + ": " + value, cap: value => value,
  });
  vm.runInContext(formatter, context);
  for (const name of ['clinicAccountTypeLabel', 'desktopWorkspaceRole']) vm.runInContext(appFunction(name), context);
  for (const name of ["smpeData", "medicalRecordsViewOptions", "workspacePageMeta", "renderRecords", "filteredPatientRecords", "renderPatientRecordsDirectory", "renderPatientDetail", "patientDetailTab", "isHomeServiceAppointment", "patientSubmittedRecords", "patientHomeServiceAppointments", "patientMedicalBackground", "patientQueueVisits", "renderPatientQueueVisits", "queueDetailData", "renderPatientHomeServices", "renderPatientSmpeCards", "renderPatientForm", "filteredPatientAccounts", "renderPatients"]) {
    vm.runInContext(appFunction(name), context);
  }
  return context;
}
test("missing and invalid dates never crash Intl formatting; valid dates retain the original display", () => {
  const context = renderer();
  for (const value of ["", undefined, null, "invalid-date", "2026-13-01"]) {
    context.value = value;
    assert.equal(vm.runInContext("fmtDate(value)", context), "Not recorded");
  }
  assert.equal(vm.runInContext("fmtDate('2026-10-13')", context), "Oct 13, 2026");
  assert.equal(vm.runInContext("fmtDate('2026-10-13', {year:'numeric'})", context), "2026");
});
test("Medical Records default entry renders every patient, even when no previous visit exists", () => {
  const context = renderer();
  const html = context.renderRecords();
  assert.doesNotMatch(html, /Patient Medical Records/);
  assert.match(html, /class="toolbar patient-records-toolbar"/);
  for (const id of ["001", "002", "003"]) assert.ok(html.includes('data-patient-view="PAT-TEST-' + id + '"'));
  assert.match(html, /Email Address/); assert.doesNotMatch(html, /Last Consultation|data-patient-edit|data-detail-tab/);
  assert.equal((html.match(/> View<\/button>/g) || []).length, 3);
  assert.match(html, /patient-records-scroll/);
  assert.doesNotMatch(html, /smpe-tabs|data-medical-records-view/);
  assert.deepEqual(Array.from(context.medicalRecordsViewOptions(), option => option[2]), ["Patient Records", "SMAPE Approval", "MAPE Approval"]);
  for (const [view, heading] of [["patients", "Patient Records"], ["approval", "SMAPE Approval"], ["history", "SMAPE Approval"], ["mape","MAPE Approval"], ["mape_history","MAPE Approval"]]) {
    context.state.medicalRecordsView = view;
    assert.equal(context.workspacePageMeta()[0], heading);
  }
  context.state.medicalRecordsView = "patients";
  context.state.role = "admin";
  const adminHtml = context.renderRecords();
  assert.match(adminHtml, /patient-records-toolbar[\s\S]*data-search[\s\S]*data-patient-add/);
});
test("Add and Update Patient Record put all six associated labels inside profile-style fields", () => {
  const c = renderer();
  for (const selectedId of [null, "PAT-TEST-001"]) {
    c.state.selectedId = selectedId;
    const html = c.renderPatientForm();
    assert.doesNotMatch(html, /Patient contact details only|Medical answers and measurements|form-row three/);
    assert.equal((html.match(/class="form-row"/g) || []).length, 3);
    assert.equal((html.match(/class="form-group account-floating-field"/g) || []).length, 6);
    assert.deepEqual([...html.matchAll(/name="([^"]+)"/g)].map(match => match[1]), [...(selectedId ? [] : ["userId"]), "name", "birthdate", "sex", "contact", "email", "address"]);
    for (const id of ["patientName", "patientBirthdate", "patientSex", "patientContact", "patientEmail", "patientAddress"]) {
      assert.match(html, new RegExp(`<(?:input|select) id="${id}"`));
      assert.equal((html.match(new RegExp(`for="${id}"`, "g")) || []).length, 1);
    }
    assert.match(html, selectedId ? /Update Patient Record/ : /Add Patient Record/);
    assert.match(html, /name="birthdate" type="date"[^>]*max="\d{4}-\d{2}-\d{2}"[^>]*required/);
    assert.match(html, /name="contact" type="tel"/);
    assert.match(html, /name="email" type="email"/);
  }
  const css = fs.readFileSync(path.join(__dirname, '../../styles.css'), 'utf8');
  assert.match(css, /:is\(#staffForm, #profileForm, #inventoryForm, #otpForm, #patientForm\) \.account-floating-field > input/);
});

test("patient form preserves saved demographics, empty values, validation, and escaped text", () => {
  const c = renderer();
  Object.assign(c.data.patients[0], { name: 'Synthetic " <Patient>', birthdate: '2004-10-21', sex: 'Female', contact: '09123456789', email: 'synthetic@example.test', address: 'Fictional <address>' });
  c.state.selectedId = "PAT-TEST-001";
  const html = c.renderPatientForm();
  assert.match(html, /value="Synthetic &quot; &lt;Patient&gt;"/);
  assert.match(html, /value="2004-10-21"/);
  assert.match(html, /<option selected>Female<\/option>/);
  assert.match(html, /value="09123456789"/);
  assert.match(html, /value="synthetic@example.test"/);
  assert.match(html, /value="Fictional &lt;address&gt;"/);
  assert.equal((html.match(/ required/g) || []).length, 4);
  assert.doesNotMatch(html, /<Patient>|<address>|name="age"|physicalAssessment|medicalHistory/);
  c.state.selectedId = null;
  assert.doesNotMatch(c.renderPatientForm(), /name="email"[^>]*value="synthetic@example.test"|value="2004-10-21"/);
});

test("new clinic patient form does not require a mobile account and all save labels are icon-free", () => {
  const c = renderer(); c.state.selectedId = null; c.state.role = 'admin';
  const html = c.renderPatientForm();
  assert.match(html, /No mobile account/); assert.doesNotMatch(html, /name="userId"[^>]*required/);
  assert.doesNotMatch(html, /name="email"[^>]*readonly/); assert.doesNotMatch(html, /fa-floppy-disk/);
  assert.match(html, /<button class="btn">Save Patient Record<\/button>/);
  c.data.patients.push({ id: 'PAT-C-QA', clinicRecordId: 'clinic_test', name: 'Clinic patient', email: '' }); c.state.selectedId = 'PAT-C-QA';
  const edit = c.renderPatientForm(); assert.doesNotMatch(edit, /patientRegisteredAccount|readonly|fa-floppy-disk/);
  const detail = c.renderPatientDetail(); assert.doesNotMatch(detail, /patientForm/); assert.match(detail, /data-patient-edit="PAT-C-QA"/);
  c.state.role = 'staff'; assert.doesNotMatch(c.renderPatientDetail(), /data-patient-edit/);
});

test("clinic-only profiles appear in Patient Records but never in Patient Accounts access controls", () => {
  const c = renderer(); c.state.role = 'admin'; c.state.filter = 'all';
  c.data.patients.push({ id: 'PAT-C-QA', clinicRecordId: 'clinic_test', userId: '', name: 'No Mobile Account Patient' });
  assert.match(c.renderPatientRecordsDirectory(), /PAT-C-QA/);
  assert.doesNotMatch(c.renderPatients(), /PAT-C-QA|No Mobile Account Patient|data-patient-access=""/);
});

test("a patient with no recorded visit can also open the patient detail screen", () => {
  const context = renderer();
  Object.assign(context.data.patients[0], { status: "active", allergies: "", conditions: "", history: "" });
  Object.assign(context.state, { subview: "detail", selectedId: "PAT-TEST-001", filter: "info" });
  const html = context.renderRecords();
  assert.match(html, /Synthetic Patient One/); assert.match(html, /Not provided/);
  assert.doesNotMatch(html, /Blood Type|Last Visit|Consultation History|Prescriptions|Lab Results/);
});

test("patient demographics and directory search show only saved email/contact with safe missing values and escaped markup", () => {
  const c = renderer(); c.data.patients[0].age = 0; c.data.patients[0].email = 'synthetic@example.test';
  c.data.patients[0].name = '<img src=x onerror=alert(1)>'; c.data.patients[0].contact = '09123456789';
  let html = c.renderRecords(); assert.match(html, /<td>0<\/td>/); assert.match(html, /&lt;img/); assert.doesNotMatch(html, /<img/);
  c.state.search = 'SYNTHETIC@EXAMPLE.TEST'; html = c.renderRecords(); assert.match(html, /PAT-TEST-001/); assert.doesNotMatch(html, /PAT-TEST-002/);
  c.state.search = '09123456789'; assert.match(c.renderRecords(), /PAT-TEST-001/);
});

test("medical background contains only this patient's submitted SMAPE forms and home-service bookings", () => {
  const c = renderer(), patient = c.data.patients[0];
  c.data.medicalRecords = [
    { id:'own', userId:patient.userId, patientSubmitted:true, recordType:'patient_medical_record' },
    { id:'other', userId:'other-patient', patientSubmitted:true, recordType:'patient_medical_record' },
    { id:'deleted', userId:patient.userId, patientSubmitted:true, recordType:'patient_medical_record', deletedAt:'date' },
    { id:'legacy', userId:patient.userId, recordType:'consultation', title:'Private old consultation' },
  ];
  c.data.appointments = [
    { id:'home', userId:patient.userId, visitType:'home_service', date:'2026-10-20' },
    { id:'clinic', userId:patient.userId, bookingSource:'mobile', visitType:'clinic' },
    { id:'unrelated', userId:'other-patient', patientNo:patient.id, visitType:'home_service' },
    { id:'unidentified', patientName:patient.name, email:patient.email, visitType:'home_service' },
    { id:'gone', userId:patient.userId, visitType:'home_service', deleted:true },
  ];
  assert.equal(c.patientSubmittedRecords(patient).length, 1);
  assert.equal(c.patientHomeServiceAppointments(patient).map(row=>row.id).join(), 'home');
  const html = c.patientMedicalBackground(patient);
  assert.match(html, /1 submitted medical form/); assert.match(html, /1 home-service booking/);
  assert.doesNotMatch(html, /Consultation|Prescriptions|Allergies|Conditions|Blood Type|Private/);
  c.data.medicalRecords = []; c.data.appointments = [c.data.appointments[1]];
  const empty = c.patientMedicalBackground(patient); assert.equal((empty.match(/>None</g)||[]).length,3);
  assert.doesNotMatch(empty, /data-detail-filter/);
});

test("removed or invalid detail tabs safely fall back to Patient Info without exposing old clinical panels", () => {
  const c = renderer(); Object.assign(c.state, {subview:'detail',selectedId:'PAT-TEST-001'});
  for (const tab of ['history','prescriptions','labs','unknown']) {
    c.state.filter = tab; const html = c.renderRecords();
    assert.match(html, /Medical Background/); assert.doesNotMatch(html, /Consultation History|Prescriptions|Lab Results|Blood Type/);
    assert.match(html, /data-detail-filter="info"/); assert.match(html, /data-detail-filter="home_service"/);
  }
  assert.doesNotMatch(c.renderPatientForm(), /Blood Type|name="blood"|name="allergies"|name="conditions"|name="history"/);
});
test("refreshing away the selected patient does not crash or show a different patient's medical detail", () => {
  const context = renderer();
  Object.assign(context.state, { subview: "detail", selectedId: "removed-patient", filter: "info" });
  const html = context.renderRecords();
  assert.match(html, /no longer available/); assert.match(html, /data-back-list/);
  assert.doesNotMatch(html, /Synthetic Patient One|Synthetic Patient Two/);
  context.data.patients = [];
  assert.match(context.renderRecords(), /Back to Medical Records/);
});
test("F5 restores only a valid Medical Records section, scoped to the signed-in account", () => {
  const context = renderer();
  const stored = new Map();
  Object.assign(context, { APP_PAGE_KEY: "page", APP_FILTER_KEY: "filter", MEDICAL_RECORDS_VIEW_KEY_BASE: "alpha-medical-records-view-v1",
    storedValue: key => stored.get(key), setStoredValue: (key, value) => stored.set(key, value) });
  vm.runInContext("let activeAccountUid = 'first-owner';", context);
  for (const name of ["accountStorageKey", "persistViewState", "readMedicalRecordsView"]) vm.runInContext(appFunction(name), context);
  Object.assign(context.state, { screen: "app", medicalRecordsView: "history" });
  context.persistViewState();
  assert.equal(context.readMedicalRecordsView(), "history");
  assert.equal(stored.get("alpha-medical-records-view-v1:first-owner"), "history");
  vm.runInContext("activeAccountUid = 'second-owner';", context);
  assert.equal(context.readMedicalRecordsView(), "patients");
  stored.set("alpha-medical-records-view-v1:second-owner", "approval");
  assert.equal(context.readMedicalRecordsView(), "approval");
  stored.set("alpha-medical-records-view-v1:second-owner", "invalid");
  assert.equal(context.readMedicalRecordsView(), "patients");
});
test("changing signed-in accounts clears old SMAPE records and frozen form selections before reloading cache", () => {
  const context = renderer();
  const defaultsStart = source.indexOf("const cleanDefaults = {");
  const defaultsEnd = source.indexOf("\n};", defaultsStart) + 4;
  vm.runInContext(source.slice(defaultsStart, defaultsEnd), context);
  vm.runInContext("let activeAccountUid = 'old-owner'; let lastRemoteSignature = '';", context);
  Object.assign(context, { structuredClone, stopRealtimeSync: () => {}, readLocalData: () => null,
    resetDesktopPinLock: () => {},
    window: { AlphaFirebase: { resetClinicCache: () => {} } }, storedValue: () => null, setAuthenticationValue: () => {},
    MEDICAL_RECORDS_VIEW_KEY_BASE: "alpha-medical-records-view-v1", FIREBASE_SESSION_KEY: "session" });
  Object.assign(context.state, { firebase: { uid: "old-owner" }, medicalRecordsView: "history", smpeSelection: { record: { userId: "old-patient" } }, smpeSaving: true });
  context.data.medicalRecords = [{ id: "old-form", userId: "old-patient", personalBackground: { firstName: "Private old answer" } }];
  context.data.patientLinkArchive = [{ original: { name: "Private old local draft" } }];
  for (const name of ["accountStorageKey", "readMedicalRecordsView", "ensureDataShape", "persistFirebaseSession"]) vm.runInContext(appFunction(name), context);
  context.persistFirebaseSession({ uid: "new-owner", desktopTwoFactor: true });
  assert.equal(context.data.medicalRecords.length, 0);
  assert.equal(context.data.patientLinkArchive.length, 0);
  assert.equal(context.state.smpeSelection, null);
  assert.equal(context.state.smpeSaving, false);
  assert.equal(context.state.medicalRecordsView, "patients");
  context.data.medicalRecords = null; context.ensureDataShape();
  assert.equal(context.data.medicalRecords.length, 0);
  context.data.medicalRecords = [{ id: "new-owner-form" }];
  context.state.smpeSelection = { key: "new-owner-form" };
  Object.assign(context, { clearTimeout, removeStoredValue: () => {}, setSyncStatus: () => {} });
  vm.runInContext("let remoteSaveTimer; let quotaResumeTimer; let firestoreAuditLogsCache = [];", context);
  vm.runInContext(appFunction("clearFirebaseSession"), context);
  context.clearFirebaseSession();
  assert.equal(context.data.medicalRecords.length, 0);
  assert.equal(context.state.smpeSelection, null);
  assert.equal(context.state.firebase, null);
});
