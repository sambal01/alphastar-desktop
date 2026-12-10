'use strict';
const test = require('node:test'), assert = require('node:assert/strict'), vm = require('node:vm'), fs = require('node:fs'), path = require('node:path');
const source = fs.readFileSync(path.join(__dirname, '../../app.js'), 'utf8');
function body(name) {
  const start = source.indexOf('function ' + name + '('), end = source.indexOf('\n}', start) + 2;
  assert.ok(start >= 0 && end > start);
  return source.slice(start >= 6 && source.slice(start - 6, start) === 'async ' ? start - 6 : start, end);
}
function fixture() {
  const legacy = { id: 'PAT-LOCAL', name: 'Same name', birthdate: '2004-10-21', sex: 'Female', contact: '09000000000', address: 'Original address', consultations: [{ summary: 'Local history remains private' }] };
  const account = { id: 'PAT-ONE', userId: 'patient_one', name: 'Same name', birthdate: '2004-10-21', sex: 'Female', contact: '09111111111', address: 'Account address', email: 'one@example.test' };
  const other = { ...account, id: 'PAT-TWO', userId: 'patient_two', email: 'two@example.test' };
  const calls = { requests: [], saves: 0, commits: 0, renders: 0, notices: [] };
  const context = vm.createContext({ state: { selectedId: legacy.id, role: 'admin', firebase: { uid: 'admin_one', idToken: 'synthetic' }, syncGeneration: 1 },
    data: { patients: [legacy, account, other] }, structuredClone, crypto: require('node:crypto'),
    FormData: class { constructor(form) { this.values = Object.entries(form.values); } [Symbol.iterator]() { return this.values[Symbol.iterator](); } },
    window: { AlphaFirebase: { updatePatientProfile: true, saveClinicPatientRecord: true } },
    AlphaFirebase: { saveClinicPatientRecord: async (_token, id, patch) => { calls.requests.push({ id, patch }); return { saved: { id: 'PAT-C-QA', clinicRecordId: id, userId: '', name: patch.fullName, contact: patch.phone, birthdate: patch.birthDate, sex: patch.gender, address: patch.address, email: patch.email } }; },
      updatePatientProfile: async (_token, uid, patch) => { calls.requests.push({ uid, patch }); return { saved: { name: patch.fullName, contact: patch.phone, birthdate: patch.birthDate, sex: patch.gender, address: patch.address } }; }, patientAgeFromBirthDate: () => 22, friendlyError: error => error.message },
    ensureFirebaseSession: async () => {}, toast: (message, type) => calls.notices.push({ message, type }), save: () => calls.saves++,
    markFormDraftCommitted: () => calls.commits++, render: () => calls.renders++, scheduleRealtimePoll: () => {}, saveFormDraft: () => {},
  });
  for (const name of ['savePatientRecordForm', 'selectPatientRecordAccount', 'applyRemoteData']) vm.runInContext(body(name), context);
  const submit = { disabled: false, isConnected: true, innerHTML: 'Save Patient Record' }, input = { disabled: false, isConnected: true };
  const form = { dataset: {}, values: { name: 'Updated Patient', birthdate: '2004-10-21', sex: 'Female', contact: '09999999999', address: 'Updated address', userId: 'patient_one', confirmPatientLink: 'on' },
    querySelectorAll: () => [submit, input], querySelector: () => submit };
  return { context, calls, form, legacy, account, other, submit };
}
test('desktop-only patient saves cannot select or implicitly link any mobile account', async () => {
  for (const change of [{ userId: '' }, { userId: 'unknown' }, { confirmPatientLink: '' }]) {
    const f = fixture(), before = structuredClone(f.context.data); Object.assign(f.form.values, change);
    await f.context.savePatientRecordForm(f.form);
    assert.equal(f.calls.requests.length, 1); assert.equal(f.calls.requests[0].uid, undefined); assert.match(f.calls.requests[0].id, /^clinic_/);
    assert.deepEqual(f.account, before.patients[1]); assert.deepEqual(f.other, before.patients[2]);
  }
});
test('saving a legacy local patient preserves its backup and creates a clinic-only record without linking accounts', async () => {
  const f = fixture(), original = structuredClone(f.legacy), other = structuredClone(f.other);
  await f.context.savePatientRecordForm(f.form);
  assert.equal(f.calls.requests.length, 1); assert.equal(f.calls.requests[0].uid, undefined);
  assert.equal(f.context.data.patients.length, 3); assert.equal(f.account.name, 'Same name'); assert.deepEqual(f.other, other);
  assert.deepEqual(f.context.data.patientLinkArchive[0].original, original); assert.equal(f.context.data.patientLinkArchive[0].clinicRecordId, f.calls.requests[0].id);
  assert.equal(f.calls.commits, 1); assert.equal(f.context.state.subview, 'list'); assert.equal(f.context.state.selectedId, 'PAT-C-QA');
  assert.equal(f.context.state.patientRecordSaving, false); assert.equal(f.submit.disabled, false);
});
test('failed/offline saves retain the form, local record, typed fields and retry ability without success messages', async () => {
  const f = fixture(), original = structuredClone(f.context.data);
  f.context.AlphaFirebase.saveClinicPatientRecord = async () => { throw new Error('Temporary save failure'); };
  await f.context.savePatientRecordForm(f.form);
  assert.deepEqual(f.context.data, original); assert.equal(f.calls.commits, 0); assert.equal(f.calls.saves, 0); assert.equal(f.calls.renders, 0);
  assert.equal(f.form.values.contact, '09999999999'); assert.equal(f.submit.disabled, false); assert.equal(f.context.state.patientRecordSaving, false);
  assert.equal(f.calls.notices.at(-1).type, 'error');
});
test('duplicate submissions run once and a late response after account switch cannot alter the new account', async () => {
  const f = fixture(), original = structuredClone(f.context.data); let finish, attempts = 0;
  f.context.state.selectedId = 'PAT-ONE';
  f.context.AlphaFirebase.updatePatientProfile = () => { attempts++; return new Promise(resolve => { finish = resolve; }); };
  const pending = f.context.savePatientRecordForm(f.form); await new Promise(resolve => setImmediate(resolve));
  await f.context.savePatientRecordForm(f.form); assert.equal(attempts, 1);
  f.context.state.firebase = { uid: 'different_admin', idToken: 'another' }; f.context.state.syncGeneration++;
  finish({ saved: { name: 'Must not apply' } }); await pending;
  assert.deepEqual(f.context.data, original); assert.equal(f.calls.commits, 0); assert.equal(f.context.state.patientRecordSaving, false);
});
test('registered edits cannot retarget another UID through a tampered selector', async () => {
  const f = fixture(); f.context.state.selectedId = 'PAT-ONE'; f.form.values.userId = 'patient_two';
  await f.context.savePatientRecordForm(f.form); assert.equal(f.calls.requests[0].uid, 'patient_one'); assert.equal(f.other.name, 'Same name');
});
test('remote refresh preserves local-only drafts and the account-local archive without turning them into remote accounts', () => {
  const f = fixture(), original = structuredClone(f.legacy);
  Object.assign(f.context, { cleanDefaults: { patients: [], patientLinkArchive: [] }, ensureDataShape: () => {}, mergeCanonicalAppointments: rows => rows, mergeAuditLogs: rows => rows });
  vm.runInContext('let firestoreAuditLogsCache = [];', f.context);
  f.context.data.patientLinkArchive = [{ original: { id: 'previous-local' }, linkedUserId: 'patient_two' }];
  f.context.applyRemoteData({ patients: [{ id: 'PAT-ONE', userId: 'patient_one', name: 'Latest account name' }] });
  assert.equal(f.context.data.patients.length, 2); assert.equal(f.context.data.patients[0].name, 'Latest account name');
  assert.deepEqual(f.context.data.patients[1], original); assert.equal(f.context.data.patients[1].userId, undefined);
  assert.equal(f.context.data.patientLinkArchive[0].original.id, 'previous-local');
});

test('Add Patient defaults to clinic-only saving without a mobile user, email or implicit account match', async () => {
  const f = fixture(); f.context.state.selectedId = null; f.form.values.userId = ''; f.form.values.email = '';
  const original = structuredClone(f.account);
  await f.context.savePatientRecordForm(f.form);
  assert.equal(f.calls.requests.length, 1); assert.match(f.calls.requests[0].id, /^clinic_[a-f0-9]{32}$/);
  assert.equal(f.calls.requests[0].uid, undefined); assert.equal(f.calls.requests[0].patch.email, '');
  const patient = f.context.data.patients.find(row => row.clinicRecordId);
  assert.equal(patient.userId, ''); assert.equal(patient.id, 'PAT-C-QA'); assert.deepEqual(f.account, original);
  assert.equal(f.context.state.subview, 'list'); assert.equal(f.calls.commits, 1); assert.equal(f.submit.disabled, false);
});

test('clinic-only offline retries reuse the same reference and never add a local success/duplicate before confirmation', async () => {
  const f = fixture(); f.context.state.selectedId = null; f.form.values.userId = '';
  const original = structuredClone(f.context.data), save = f.context.AlphaFirebase.saveClinicPatientRecord; let failedId;
  f.context.AlphaFirebase.saveClinicPatientRecord = async (_token, id) => { failedId = id; throw new Error('Offline'); };
  await f.context.savePatientRecordForm(f.form);
  assert.deepEqual(f.context.data, original); assert.equal(f.calls.commits, 0); assert.equal(f.submit.disabled, false);
  f.context.AlphaFirebase.saveClinicPatientRecord = save; await f.context.savePatientRecordForm(f.form);
  assert.equal(f.calls.requests[0].id, failedId); assert.equal(f.context.data.patients.filter(row => row.clinicRecordId === failedId).length, 1);
});

test('clinic-only edits retain their reference and cannot be retargeted to a mobile account', async () => {
  const f = fixture(), id = 'clinic_1234567890abcdef1234567890abcdef';
  const clinic = { id: 'PAT-C-QA', clinicRecordId: id, userId: '', name: 'Clinic patient' }; f.context.data.patients.push(clinic);
  f.context.state.selectedId = clinic.id; f.form.values.userId = 'patient_two';
  await f.context.savePatientRecordForm(f.form);
  assert.equal(f.calls.requests[0].id, id); assert.equal(clinic.name, 'Updated Patient'); assert.equal(f.other.name, 'Same name');
  assert.equal(f.context.data.patientLinkArchive, undefined);
});

test('clinic-only saves block duplicate submission and discard a late response from a logged-out session', async () => {
  const f = fixture(), original = structuredClone(f.context.data); f.context.state.selectedId = null; f.form.values.userId = ''; let finish, attempts = 0;
  f.context.AlphaFirebase.saveClinicPatientRecord = () => { attempts++; return new Promise(resolve => { finish = resolve; }); };
  const pending = f.context.savePatientRecordForm(f.form); await new Promise(resolve => setImmediate(resolve));
  await f.context.savePatientRecordForm(f.form); assert.equal(attempts, 1);
  f.context.state.firebase = null; f.context.state.syncGeneration++;
  finish({ saved: { id: 'PAT-C-LATE', clinicRecordId: 'ignored', name: 'Must not apply' } }); await pending;
  assert.deepEqual(f.context.data, original); assert.equal(f.calls.commits, 0); assert.equal(f.context.state.patientRecordSaving, false);
});

test('refresh replaces server clinic-only records instead of duplicating or resurrecting them as local drafts', () => {
  const f = fixture(); Object.assign(f.context, { cleanDefaults: { patients: [], patientLinkArchive: [] }, ensureDataShape: () => {}, mergeCanonicalAppointments: rows => rows, mergeAuditLogs: rows => rows });
  vm.runInContext('let firestoreAuditLogsCache = [];', f.context);
  const clinic = { id: 'PAT-C-QA', clinicRecordId: 'clinic_1234567890abcdef1234567890abcdef', userId: '', name: 'Old name' };
  f.context.data.patients.push(clinic);
  f.context.applyRemoteData({ patients: [{ ...clinic, name: 'Refreshed name' }] });
  assert.equal(f.context.data.patients.filter(row => row.clinicRecordId).length, 1); assert.equal(f.context.data.patients[0].name, 'Refreshed name');
  f.context.applyRemoteData({ patients: [] }); assert.equal(f.context.data.patients.some(row => row.clinicRecordId), false);
});
