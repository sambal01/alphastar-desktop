'use strict';
// Fictional records only. Deliberately mix names, roles, dates and queue numbers.
function alphabeticalDirectoryFixture() {
  const people = [
    { key: 'z', name: 'Zoe Alpha' }, { key: 'b', name: 'bruno Santos' },
    { key: 'a', name: '  Ana Reyes ' }, { key: 'accent', name: 'Ábel Dela Cruz' },
    { key: 'p10', name: 'Patient 10' }, { key: 'p2', name: 'Patient 2' },
  ];
  const staff = people.map((person, index) => ({ id: 'ACC-' + person.key, userId: 'team-' + person.key, name: person.name,
    accountRole: index === 0 ? 'admin' : 'staff', accountType: index === 0 ? 'admin' : index === 2 ? 'doctor' : 'staff',
    status: 'active', contact: '09990000000', email: 'team.' + person.key + '@example.test' }));
  const patients = people.map(person => ({ id: 'PAT-' + person.key, patientNo: 'PAT-' + person.key, userId: 'patient-' + person.key,
    name: person.name, birthdate: '2004-10-21', age: '22', sex: 'Female', contact: '09990000000', email: person.key + '@example.test',
    address: 'Fictional QA address', status: 'active', accessStatus: 'active', lastActivityAt: '2099-01-01T00:00:00Z' }));
  const appointments = people.map((person, index) => ({ id: 'APT-' + person.key, ref: 'APT-' + person.key, userId: 'patient-' + person.key,
    patientUserId: 'patient-' + person.key, patientNo: 'PAT-' + person.key, patientName: person.name, visitType: 'home_service',
    bookingSource: 'mobile', serviceId: 'anti_rabies_vaccine', serviceName: 'Anti-Rabies Vaccine', reason: 'Anti-Rabies Vaccine',
    date: '2026-01-' + String(10 + index).padStart(2, '0'), time: '09:00', startTime: '09:00', endTime: '09:30',
    status: ['completed', 'expired', 'cancelled'][index % 3] }));
  const queue = people.map((person, index) => ({ id: 'QUEUE-' + person.key, queueNo: 'A-' + String(index + 1).padStart(3, '0'),
    patientName: person.name, status: index % 2 ? 'completed' : 'cancelled', serviceName: 'Fictional QA service', floor: '1st Floor', room: 'Room 01' }));
  const medicalRecords = people.flatMap((person, index) => ['pending', 'reviewed'].map(kind => ({
    id: kind + '-' + person.key, recordKey: kind + '-' + person.key, medicalRecordId: 'SMPE-' + kind + '-' + person.key,
    userId: 'patient-' + person.key, patientSubmitted: true, recordType: 'patient_medical_record', revision: 1,
    status: kind === 'pending' ? 'Pending Review' : 'Approved', submittedAt: '2026-10-' + String(20 - index).padStart(2, '0') + 'T01:00:00Z',
    ...(kind === 'reviewed' ? { reviewedAt: '2026-10-' + String(20 - index).padStart(2, '0') + 'T02:00:00Z', reviewerName: 'Synthetic Reviewer' } : {}),
    personalBackground: { firstName: person.name }, medicalHistory: {}, medicalHistoryDetails: {}, physicalAssessment: {},
  })));
  return { people, staff, patients, appointments, queue, medicalRecords, expected: ['accent', 'a', 'b', 'p2', 'p10', 'z'] };
}
module.exports = { alphabeticalDirectoryFixture };
