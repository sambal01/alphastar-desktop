'use strict';
const test = require('node:test'), assert = require('node:assert/strict');
const fs = require('node:fs'), path = require('node:path'), vm = require('node:vm');
const smpe = require('../smpe');
const { alphabeticalDirectoryFixture } = require('../../../test/fixtures/alphabetical-directories.cjs');
const source = fs.readFileSync(path.join(__dirname, '../../app.js'), 'utf8');
function functionSource(name) {
  const matches = [...source.matchAll(new RegExp('^function ' + name + '\\(', 'gm'))];
  assert.ok(matches.length, name);
  const rest = source.slice(matches.at(-1).index);
  return rest.slice(0, rest.indexOf('\n}') + 2);
}
function fixture() {
  const data = alphabeticalDirectoryFixture();
  const c = vm.createContext({ data, AlphaClinical: require("../clinical-records"), AlphaSmpe: smpe, AlphaHistoryActivity: require('../history-activity'),
    state: { patientRecordsMonth:"all", patientFormHistoryMonth:"all", role: 'admin', subview: 'list', filter: 'all', accountTypeFilter: 'all', search: '', firebase: { uid: 'team-z' },
      appointmentListView: 'history', appointmentView: 'mobile', appointmentServiceFilter: 'all', appointmentStatusFilter: 'all', appointmentDateMode: 'all',
      queueHistoryStatusFilter: 'all', queueHistoryServiceFilter: 'all', medicalRecordsView: 'approval' },
    esc: smpe.escape, cap: String, initials: () => 'SP', statusBadge: String, fmtDate: String, desktopWorkspaceRole: () => 'admin',
    clinicAccountTypeLabel: item => item.accountType === 'admin' ? 'Admin' : item.accountType === 'doctor' ? 'Doctor' : 'Staff',
    queueMetric: () => '', isQueueEntryServing: () => false, nextAvailableQueueEntry: () => null, queueCount: () => 0,
    homeServiceFilterNames: () => ['Anti-Rabies Vaccine'], appointmentSourceMatchesView: () => true,
    appointmentFilteredRows: () => data.appointments.filter(row => row.patientName.toLowerCase().includes(c.state.search.trim().toLowerCase())),
    isAppointmentHistoryEntry: row => ['completed', 'expired', 'cancelled', 'no_show'].includes(row.status),
    bookingSourceForAppointment: () => 'mobile', appointmentServiceName: row => row.serviceName,
    appointmentTimeSlotLabel: () => '09:00–09:30', appointmentStatusBadge: row => row.status,
    smpeData: () => smpe.collect(data.medicalRecords, data.patients), smpeStatusBadge: row => row.status,
  });
  for (const name of ['isQueueHistoryEntry', 'queueRowsForView', 'queueHistoryEntryStatus', 'queueHistoryServiceName', 'queueHistoryServiceOptions', 'queueHistoryDateKey', 'queueHistoryFilteredRows', 'queueHistoryRows', 'queueActions', 'queueDisplayStatus',
    'monthlyPatientRecords', 'renderRecordMonthFilter', 'renderPatientMonthSelector', 'desktopAdministratorNumbers', 'desktopAccountRows', 'desktopAccountPhoto', 'profilePhotoSource', 'renderAccounts', 'filteredPatientAccounts', 'renderPatients', 'renderAppointments', 'renderQueue', 'filteredPatientRecords', 'renderPatientRecordsDirectory', 'smpeDirectoryDateKey', 'filteredSmpeDirectory', 'renderSmpeDirectory']) vm.runInContext(functionSource(name), c);
  return { c, data };
}
const cases = [
  ['Account Management', 'renderAccounts', {}, 'data-staff-edit', 'ACC-'],
  ['Mobile Accounts', 'renderPatients', {}, 'data-patient-account', 'patient-'],
  ['Home Service History', 'renderAppointments', {}, 'data-appointment-view', 'APT-'],
  ['Queue History', 'renderQueue', { filter: 'history' }, 'data-queue-manage', 'QUEUE-'],
  ['Patient Records', 'renderPatientRecordsDirectory', {}, 'data-patient-view', 'PAT-'],
  ['SMPE Approval', 'renderSmpeDirectory', { medicalRecordsView: 'approval' }, 'data-smpe-open', 'pending-'],
  ['SMPE History', 'renderSmpeDirectory', { medicalRecordsView: 'history' }, 'data-smpe-open', 'reviewed-'],
];
const ids = (html, attribute) => [...html.matchAll(new RegExp(attribute + '="([^"]+)"', 'g'))].map(match => match[1]);
for (const [label, render, setup, attribute, prefix] of cases) {
  test(label + ' sorts displayed names A–Z, case/accent-insensitively with natural numbers, without rewriting data', () => {
    const { c, data } = fixture(); Object.assign(c.state, setup);
    const before = JSON.stringify(data);
    assert.deepEqual(ids(c[render](), attribute), data.expected.map(key => prefix + key));
    assert.equal(JSON.stringify(data), before, 'Rendering must not reorder or alter saved source arrays');
    c.state.search = 'ana';
    assert.deepEqual(ids(c[render](), attribute), [prefix + 'a'], 'Existing search is applied before sorting');
  });
}
test('account alphabetical order replaces own-account/role priority without losing the signed-in marker', () => {
  const { c } = fixture(); const html = c.renderAccounts();
  assert.equal(ids(html, 'data-staff-edit').at(-1), 'ACC-z');
  assert.match(html, /account-you/);
  c.state.accountTypeFilter = 'Doctor'; assert.deepEqual(ids(c.renderAccounts(), 'data-staff-edit'), ['ACC-a']);
});
test('history sorting never changes the live serving queue or the active appointment ordering', () => {
  const { c, data } = fixture();
  data.queue = data.queue.map(row => ({ ...row, status: 'waiting' })); c.state.filter = 'ongoing';
  assert.deepEqual(ids(c.renderQueue(), 'data-queue-manage'), data.queue.map(row => row.id));
  data.appointments = data.appointments.map(row => ({ ...row, status: 'pending' })); c.state.appointmentListView = 'ongoing';
  assert.deepEqual(ids(c.renderAppointments(), 'data-appointment-view'), data.appointments.map(row => row.id));
});
test('identical names retain their existing relative order and distinct record identities', () => {
  const { c, data } = fixture();
  data.patients = [data.patients[0], { ...data.patients[0], id: 'PAT-second', userId: 'patient-second' }];
  data.medicalRecords.push({id:'approved-second',userId:'patient-second',patientSubmitted:true,recordType:'patient_medical_record',status:'Approved',reviewedAt:'2026-11-01T00:00:00Z'});
  assert.deepEqual(ids(c.renderPatientRecordsDirectory(), 'data-patient-view'), ['PAT-z', 'PAT-second']);
});
