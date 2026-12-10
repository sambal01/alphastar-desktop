"use strict";
const test = require('node:test'), assert = require('node:assert/strict'), fs = require('node:fs'), vm = require('node:vm');
const smpe = require('../smpe'), clinical = require('../clinical-records');
const source = fs.readFileSync(require.resolve('../../app.js'), 'utf8');
function body(name) { const start = source.search(new RegExp('^(?:async )?function ' + name + '\\(', 'm')); const rest = source.slice(start); assert.ok(start >= 0); return rest.slice(0, rest.indexOf('\n}') + 2); }
for (const type of ['smape', 'mape']) test(type + ' full editor includes editable patient/history/vital/photo fields without changing the saved form', () => {
  const original = { examinationType: type, personalBackground: { firstName: 'Synthetic <Patient>', lastName: 'Test', requestedBy: '' }, medicalHistory: { tuberculosis: 'yes' }, medicalHistoryDetails: { tuberculosis: '<script>not executable</script>' }, physicalAssessment: { weight: '60' } };
  const before = JSON.stringify(original), draft = smpe.fullEditDraft(original), html = smpe.fullEditorHtml(original, draft);
  for (const field of ['personalBackground.firstName', 'personalBackground.lastName', 'personalBackground.dateOfBirth', 'personalBackground.presentAddress', 'medicalHistory.tuberculosis', 'medicalHistoryDetails.tuberculosis', 'physicalAssessment.weight', 'physicalAssessment.remarks']) assert.ok(html.includes('name="' + field + '"'), field);
  assert.match(html, /data-smpe-photo/); assert.doesNotMatch(html, /readonly|<script>/);
  assert.ok(html.includes('&lt;script&gt;not executable&lt;/script&gt;'));
  if (type === 'mape') assert.doesNotMatch(html, /name="personalBackground.requestedBy"[^>]*required/);
  draft.personalBackground.firstName = 'Changed'; draft.physicalAssessment.weight = '70'; assert.equal(JSON.stringify(original), before);
});
test('clinic-only forms collect under the correct patient and never match an unrelated missing userId', () => {
  const record = { id: 'form_one', clinicRecordId: 'clinic_one', clinicEntered: true, recordType: 'patient_medical_record', examinationType: 'mape', status: 'Approved', submittedAt: '2026-11-16T00:00:00Z', reviewedAt: '2026-11-16T01:00:00Z', personalBackground: {} };
  const patients = [{ id: 'PAT-WRONG', userId: '', clinicRecordId: 'clinic_other', name: 'Wrong Patient' }, { id: 'PAT-RIGHT', clinicRecordId: 'clinic_one', name: 'Right Patient' }];
  const rows = smpe.collect([record], patients).history; assert.equal(rows.length, 1); assert.equal(rows[0].patientNo, 'PAT-RIGHT'); assert.equal(rows[0].record.clinicRecordId, 'clinic_one');
  assert.equal(smpe.belongsTo(record, patients[0]), false); assert.equal(smpe.belongsTo(record, { userId: 'clinic_one' }), false);
  assert.equal(smpe.isSmpe({ ...record, userId: 'mobile' }), false);
});
test('saved first approval keeps the patient in the original archive after the last active form is removed', () => {
  const patient = { id: 'PAT-ONE', userId: 'one', firstApprovedAt: '2026-10-02T00:00:00Z' };
  assert.equal(clinical.directory([patient], [], '2026-10').length, 1); assert.equal(clinical.directory([patient], [], '2026-11').length, 0);
});
function fixture() {
  const record = { id: 'form_' + '1'.repeat(32), recordKey: 'form_' + '1'.repeat(32), clinicRecordId: 'clinic_one', clinicEntered: true, recordType: 'patient_medical_record', examinationType: 'mape', personalBackground: { firstName: 'Synthetic', lastName: 'Patient' }, medicalHistory: {}, medicalHistoryDetails: {}, physicalAssessment: {} };
  const selected = { key: record.id, record, creating: true, editDraft: smpe.fullEditDraft(record), patientName: 'Synthetic Patient' };
  const calls = { renders: 0, notices: [], requests: [] }, api = { createPatientMedicalForm: async (_token, key, input) => { calls.requests.push({ key, input }); return { record: { ...record, ...input, revision: 1, status: 'Approved', createdAt: '2026-11-16T01:00:00Z', submittedAt: '2026-11-16T01:00:00Z', reviewedAt: '2026-11-16T01:00:00Z' } }; }, invalidateClinicData() {}, friendlyError: error => error.message };
  const state = { page: 'patient-records', role: 'admin', smpeSelection: selected, firebase: { uid: 'admin', idToken: 'synthetic' }, syncGeneration: 1 };
  const c = vm.createContext({ AlphaSmpe: smpe, AlphaFirebase: api, window: { AlphaFirebase: api }, state, data: { medicalRecords: [], patients: [] }, renewSecureDesktopSession: async () => {}, toast: message => calls.notices.push(message), scheduleRealtimePoll() {}, renderAtWorkspaceTop: () => calls.renders++, renderWorkspacePageInPlace: () => calls.renders++, requestAnimationFrame: fn => fn(), document: { getElementById: () => form } });
  vm.runInContext(body('submitSmpeEdit'), c);
  const control = { disabled: false, textContent: '' }, form = { contains: () => false, elements: { namedItem: () => null }, reportValidity: () => true, querySelector: () => control, querySelectorAll: () => [control] };
  return { c, state, calls, api, selected, form };
}
for (const type of ['smape', 'mape']) test(type + ' Add New Form skips type selection and only exposes new vital-sign inputs', () => {
  const record = { id: 'saved_form', userId: 'patient', patientSubmitted: true, recordType: 'patient_medical_record', examinationType: type, status: 'Approved', revision: 3, submittedAt: '2026-11-01T00:00:00Z', personalBackground: { firstName: 'Fredilito', middleName: 'E', lastName: 'Sambal', guardianName: 'Saved guardian' }, medicalHistory: { tuberculosis: 'no' }, medicalHistoryDetails: {}, physicalAssessment: { weight: '60' } };
  const state = { page: 'patient-records', role: 'staff', selectedId: 'PAT-ONE', firebase: { uid: 'staff', idToken: 'fake' } }, modals = [];
  const c = vm.createContext({ state, data: { patients: [{ id: 'PAT-ONE', userId: 'patient', name: 'Fredilito E Sambal' }], medicalRecords: [record] }, AlphaSmpe: smpe, crypto: require('node:crypto'), closeModal() {}, showModal: value => modals.push(value), toast() {}, renderAtWorkspaceTop() {} });
  vm.runInContext(body('addPatientMedicalForm'), c); c.addPatientMedicalForm(type === 'mape' ? 'smape' : 'mape');
  assert.equal(modals.length, 0); assert.equal(state.smpeSelection.record.examinationType, type);
  assert.deepEqual(JSON.parse(JSON.stringify(state.smpeSelection.record.personalBackground)), record.personalBackground);
  assert.deepEqual(Object.keys(state.smpeSelection.editDraft).sort(), ['physicalAssessment', 'reason']);
  assert.ok(Object.values(state.smpeSelection.editDraft.physicalAssessment).every(value => value === ''));
  const html = smpe.editorHtml(state.smpeSelection.editDraft); assert.match(html, /name="physicalAssessment.weight"/); assert.doesNotMatch(html, /personalBackground|medicalHistory|data-smpe-photo/);
  assert.equal(state.smpeSelection.followUpSource.key, record.id);
  c.data.medicalRecords = []; state.smpeSelection = null; c.addPatientMedicalForm(); assert.equal(modals.length, 1); assert.match(modals[0].body, /Choose the form for this patient/);
});
test('patient avatar initials use first and last names rather than a middle initial', () => {
  const start = source.indexOf('const initials ='), end = source.indexOf('\nconst money', start), c = vm.createContext({});
  vm.runInContext(source.slice(start, end) + '\nglobalThis.avatarInitials = initials;', c);
  assert.equal(c.avatarInitials('Fredilito E Sambal'), 'FS'); assert.equal(c.avatarInitials('  Fredilito   E.  Sambal  '), 'FS');
  assert.equal(c.avatarInitials('Ana'), 'A'); assert.equal(c.avatarInitials(''), '');
});
test('returning-patient submit sends only a source reference and new vital signs', async () => {
  const f = fixture(); f.selected.followUpSource = { key: 'source', revision: 2, submittedAt: '2026-11-01T00:00:00Z' };
  f.selected.editDraft = { physicalAssessment: { weight: '65' }, personalBackground: { firstName: 'Must not send' } };
  await f.c.submitSmpeEdit(f.form); const payload = f.calls.requests[0].input;
  assert.deepEqual(Object.keys(payload).sort(), ['clinicRecordId', 'expectedSourceRevision', 'expectedSourceSubmittedAt', 'physicalAssessment', 'sourceFormKey']);
  assert.equal(payload.sourceFormKey, 'source'); assert.equal(payload.physicalAssessment.weight, '65');
});
test('new form submits once, keeps a stable key on failure, and rerenders Patient Records after a successful save', async () => {
  const f = fixture(); f.api.createPatientMedicalForm = async (_token, key) => { f.calls.requests.push(key); throw new Error('Offline'); };
  await f.c.submitSmpeEdit(f.form); assert.ok(f.selected.editDraft); assert.equal(f.selected.creating, true); assert.equal(f.state.smpeSaving, false);
  const g = fixture(); await g.c.submitSmpeEdit(g.form); assert.equal(g.calls.renders, 1); assert.equal(g.selected.creating, false); assert.equal(g.selected.editDraft, undefined); assert.equal(g.c.data.medicalRecords.length, 1);
});
test('duplicate submits are blocked and a late save after an account switch cannot mutate or unlock the new session', async () => {
  const f = fixture(); let finish, count = 0;
  f.api.createPatientMedicalForm = () => { count++; return new Promise(resolve => finish = resolve); };
  const pending = f.c.submitSmpeEdit(f.form); await new Promise(resolve => setImmediate(resolve));
  await f.c.submitSmpeEdit(f.form); assert.equal(count, 1);
  f.state.firebase = { uid: 'other', idToken: 'other' }; f.state.syncGeneration++; f.state.smpeSelection = null;
  const operation = {}; f.state.smpeSaveOperation = operation; f.state.smpeSaving = true;
  finish({ record: { ...f.selected.record, revision: 1, status: 'Approved' } }); await pending;
  assert.equal(f.c.data.medicalRecords.length, 0); assert.equal(f.calls.renders, 0); assert.equal(f.calls.notices.length, 0); assert.equal(f.state.smpeSaving, true); assert.equal(f.state.smpeSaveOperation, operation);
});
function backFixture() {
  const f = fixture(); f.state.selectedId = 'PAT-ONE'; f.state.subview = 'smpe_detail'; f.state.formDirty = true;
  f.selected.patientReturn = { patientId: 'PAT-ONE', clinicRecordId: 'clinic_one', search: 'saved search' };
  f.c.data.patients.push({ id: 'PAT-ONE', clinicRecordId: 'clinic_one' });
  f.calls.confirm = []; f.calls.close = 0;
  f.c.confirmAction = (...args) => f.calls.confirm.push(args);
  f.c.closeModal = () => { f.calls.close++; delete f.state.smpeBackRequest; };
  for (const name of ['backFromSmpeForm', 'handleConfirm']) vm.runInContext(body(name), f.c);
  return f;
}
for (const followUp of [false, true]) test((followUp ? 'returning-patient' : 'first') + ' new form Back asks before discarding and confirmation returns to the same patient', async () => {
  const f = backFixture(); if (followUp) f.selected.followUpSource = { key: 'original' };
  f.selected.editDraft.physicalAssessment.weight = '65'; const draft = f.selected.editDraft;
  f.c.backFromSmpeForm();
  assert.equal(f.calls.confirm[0][0], 'Discard unsaved changes?'); assert.equal(f.calls.confirm[0][2], 'smpeBackDiscard');
  assert.equal(f.state.smpeSelection, f.selected); assert.equal(f.selected.editDraft, draft); assert.equal(f.calls.renders, 0);
  assert.equal(f.c.data.medicalRecords.length, 0); assert.equal(f.calls.requests.length, 0);
  await f.c.handleConfirm('smpeBackDiscard', f.selected.key);
  assert.equal(f.state.smpeSelection, null); assert.equal(f.state.formDirty, false); assert.equal(f.state.subview, 'detail');
  assert.equal(f.state.filter, 'medical_forms'); assert.equal(f.state.selectedId, 'PAT-ONE'); assert.equal(f.state.search, 'saved search');
  assert.equal(f.calls.requests.length, 0); assert.equal(f.c.data.medicalRecords.length, 0);
});
test('clean new forms return without an unnecessary prompt; saves and stale confirmations cannot discard current edits', async () => {
  const clean = backFixture(); clean.state.formDirty = false; clean.c.backFromSmpeForm(); assert.equal(clean.calls.confirm.length, 0); assert.equal(clean.state.subview, 'detail');
  const busy = backFixture(); busy.state.smpeSaving = true; busy.c.backFromSmpeForm(); assert.equal(busy.calls.confirm.length, 0); assert.equal(busy.state.smpeSelection, busy.selected);
  for (const change of [f => f.state.syncGeneration++, f => f.state.firebase = { uid: 'other', idToken: 'other' }, f => f.state.smpeSelection = { ...f.selected }]) {
    const f = backFixture(); f.c.backFromSmpeForm(); change(f); const current = f.state.smpeSelection;
    await f.c.handleConfirm('smpeBackDiscard', f.selected.key); assert.equal(f.state.smpeSelection, current); assert.equal(f.state.formDirty, true); assert.equal(f.calls.renders, 0);
  }
});
