"use strict";
const test = require("node:test"), assert = require("node:assert/strict"), fs = require("node:fs"), path = require("node:path"), vm = require("node:vm");
const source = fs.readFileSync(path.join(__dirname, "../src/app.js"), "utf8");
const smpe = require("../src/js/smpe");
function fn(name) { const matches = [...source.matchAll(new RegExp("^(?:async )?function " + name + "\\(", "gm"))]; const rest = source.slice(matches.at(-1).index); return rest.slice(0, rest.indexOf("\n}") + 2); }
const CLINIC = "clinic_1234567890abcdef1234567890abcdef";
function fixture() {
  let modal; const notices = [];
  const c = vm.createContext({ data: { patients: [{ id: "PAT-ONE", userId: "patient_one", name: "Same Name" }, { id: "PAT-C-QA", clinicRecordId: CLINIC, name: "Same Name" }], queue: [] },
    state: { screen: "app", role: "staff", firebase: { uid: "synthetic-staff", idToken: "fake" }, syncGeneration: 1 },
    esc: smpe.escape, cap: value => String(value || "").replaceAll("_", " "), statusBadge: value => '<span>' + smpe.escape(value) + '</span>',
    infoBlock: (title, rows) => title + rows.map(([label, value]) => label + ':' + value).join('|'),
    isQueueDestinationOccupied: () => false, queueDestinationLabel: () => '1st Floor - Room 101', showModal: value => { modal = value; }, toast: (...args) => notices.push(args),
    patientBookingServices: ["ECG"], createLocalDesktopId: () => "desktop-synthetic", window: {}, desktopWorkspaceRole: () => "staff",
  });
  for (const name of ["queuePatientForSelection", "queuePatientNameKey", "queueAddPatientConflict", "queueAddPatientDialog", "patientQueueVisits", "renderPatientQueueVisits", "queueDisplayStatus", "queueDetailData", "queueActionOptions", "queueManagementDialog", "syncQueueDetailPdfControl", "exportQueueDetailPdf"]) vm.runInContext(fn(name), c);
  return { c, notices, modal: () => modal };
}
test("queue form has five inside labels and no help text, optional marks, required stars or example placeholders", () => {
  const { c, modal } = fixture(); c.queueAddPatientDialog(); const html = modal().body;
  assert.match(modal().footer, /type="submit" form="queueAddForm">Add Patient<\/button>/);
  assert.doesNotMatch(modal().footer, /<i|<svg/);
  assert.match(html, /id="queueAddPatientError" class="queue-add-error" role="alert" hidden/);
  assert.equal((html.match(/account-floating-field/g) || []).length, 5);
  for (const [id, name, label] of [["queueRegisteredPatient", "userId", "Registered patient"], ["queuePatientName", "patientName", "Patient name"], ["queueSelectedService", "serviceName", "Selected service"], ["queueDestinationFloor", "floor", "Destination floor"], ["queueDestinationRoom", "room", "Destination room"]]) {
    assert.match(html, new RegExp('id="' + id + '" name="' + name + '"'));
    assert.match(html, new RegExp('for="' + id + '">' + label + '<'));
  }
  assert.doesNotMatch(html, /Link this clinic|Home-service bookings|optional|Walk-in without|Choose a service|Select a floor|e\.g\.|\*|<small/);
  assert.doesNotMatch(html, /name="userId"[^>]*required/); assert.match(html, /name="patientName"[^>]*required/);
  assert.match(html, new RegExp('value="clinic:' + CLINIC + '"')); assert.match(html, /value="patient_one"/);
  assert.equal(c.queuePatientForSelection('clinic:' + CLINIC).id, 'PAT-C-QA'); assert.equal(c.queuePatientForSelection('patient_one').id, 'PAT-ONE');
  assert.equal(c.queuePatientForSelection('Same Name'), null); assert.equal(c.queuePatientForSelection(''), null);
});
test("Patient Records shows only explicitly linked queues, never same-name or conflicting-identity entries", () => {
  const { c } = fixture();
  c.data.queue = [
    { id: 'old', userId: 'patient_one', status: 'completed', checkedInAt: '2026-10-23T01:00:00Z' },
    { id: 'latest', userId: 'patient_one', status: 'waiting', checkedInAt: '2026-10-24T01:00:00Z' },
    { id: 'clinic', clinicRecordId: CLINIC, status: 'cancelled' },
    { id: 'other', userId: 'patient_two', patientName: 'Same Name', patientId: 'PAT-ONE' },
    { id: 'name-only', patientName: 'Same Name' },
    { id: 'deleted', userId: 'patient_one', deletedAt: '2026-10-24T01:00:00Z' },
    { id: 'mixed', userId: 'patient_one', clinicRecordId: CLINIC },
    { id: 'public-id', patientNumber: 'PAT-ONE' },
    { id: 'conflicting-public-ids', patientNo: 'PAT-ONE', patientId: 'PAT-TWO' },
  ];
  const before = JSON.stringify(c.data.queue);
  assert.deepEqual(Array.from(c.patientQueueVisits(c.data.patients[0]), entry => entry.id), ['latest', 'old', 'public-id']);
  assert.deepEqual(Array.from(c.patientQueueVisits(c.data.patients[1]), entry => entry.id), ['clinic']);
  assert.equal(JSON.stringify(c.data.queue), before);
});
test("queue visit table escapes data, shows date/time, status/destination and links to read-only details", () => {
  const { c, modal } = fixture(); c.data.queue = [{ id: 'queue_one', userId: 'patient_one', queueNo: 'A-001', patientName: '<Patient>', serviceName: '<ECG>', status: 'waiting', floor: '1st Floor', room: '<Room>', checkedInAt: '2026-10-23T17:05:00Z' }];
  const html = c.renderPatientQueueVisits(c.data.patients[0]);
  assert.match(html, /Oct 24, 2026/); assert.match(html, /01:05/); assert.match(html, /&lt;ECG&gt;/); assert.match(html, /&lt;Room&gt;/);
  assert.match(html, /data-patient-queue-view="queue_one"/); assert.doesNotMatch(html, /data-queue-status/);
  c.queueManagementDialog('queue_one', { readOnly: true }); assert.match(modal().footer, /Export PDF/); assert.doesNotMatch(modal().footer, /data-queue-status|Call Patient|Skip/);
  assert.match(c.renderPatientQueueVisits(c.data.patients[1]), /No linked queue visits/);
});
test("queue details use check-in/creation date, keep date-only missing time honest, and remove Return to Waiting/no-actions text", () => {
  const { c, modal } = fixture();
  const exact = c.queueDetailData({ checkedInAt: '2026-10-23T17:05:00Z', createdAt: '2020-01-01T01:00:00Z', updatedAt: '2026-10-25T12:00:00Z' });
  assert.equal(exact.date, 'Oct 24, 2026'); assert.match(exact.time, /01:05/);
  const legacy = c.queueDetailData({ queueDate: '2026-10-20', updatedAt: '2026-10-25T12:00:00Z' });
  assert.equal(legacy.date, 'Oct 20, 2026'); assert.equal(legacy.time, 'Not recorded');
  assert.equal(c.queueDetailData({ queueDate: '2026-02-30' }).date, 'Not recorded');
  for (const status of ['cancelled', 'canceled', 'completed', 'done', 'skipped']) {
    c.data.queue = [{ id: 'q', queueNo: 'A-013', status }]; c.queueManagementDialog('q');
    assert.doesNotMatch(modal().footer, /Return to Waiting|No actions|data-queue-status|Export PDF|data-queue-detail-pdf/);
    assert.match(modal().footer, /queue-detail-cancel[^>]*data-close-modal>Cancel<\/button>$/);
  }
});
test("queue management keeps the patient banner, with plain matching actions on the left and no PDF control", async () => {
  const { c, modal } = fixture();
  c.data.queue = [{ id: 'q', queueNo: 'A-008', status: 'waiting', patientName: 'Patient', serviceName: 'Complete Laboratory' }];
  for (const filter of ['all', 'ongoing', 'history']) {
    c.state.filter = filter; c.queueManagementDialog('q');
    assert.match(modal().body, /QUEUE MONITORING<\/span><h3>Patient<\/h3><p>Complete Laboratory<\/p>/);
    assert.match(modal().footer, /queue-modal-footer-actions"><button[^>]*data-status="called">Call Patient<\/button><button[^>]*data-status="cancelled">Cancel Queue<\/button><\/div><button[^>]*queue-detail-cancel/);
    assert.equal((modal().footer.match(/class="btn queue-detail-action"/g) || []).length, 2);
    assert.doesNotMatch(modal().footer, /Skip|data-status="skipped"|<i|btn-warning|btn-danger|btn-success|data-queue-detail-pdf|Export PDF/);
    assert.equal(await c.exportQueueDetailPdf('q'), false);
  }
});
test("Complete Queue replaces Start Service, is text-only and stays on the left", () => {
  const { c, modal } = fixture();
  for (const role of ['admin', 'staff']) for (const serviceId of ['', 'service-step']) {
    c.state.role = role;
    c.data.queue = [{ id: 'q', queueNo: 'A-008', status: 'called', appointmentServiceId: serviceId }];
    c.queueManagementDialog('q');
    assert.match(modal().footer, /class="btn queue-detail-action" data-queue-status="q" data-status="completed">Complete Queue<\/button>/);
    assert.match(modal().footer, /Complete Queue<\/button><\/div><button[^>]*queue-detail-cancel/);
    assert.doesNotMatch(modal().footer, /Start Service|Proceed to Floor|Complete Visit|<i|<svg|btn-success|fa-stethoscope/);
    assert.equal((modal().footer.match(/data-queue-status=/g) || []).length, 1);
  }
  c.queueManagementDialog('q', { readOnly: true });
  assert.doesNotMatch(modal().footer, /Complete Queue|data-queue-status/);
  c.isQueueDestinationOccupied = () => true; c.queueManagementDialog('q');
  assert.match(modal().footer, /Complete Queue/);
  for (const status of ['in_service', 'serving', 'in_progress', 'in_consultation', 'proceed_to_floor']) {
    c.data.queue[0].status = status; c.queueManagementDialog('q'); assert.match(modal().footer, /data-status="completed">Complete Queue/);
  }
});
test("queue guard blocks an active saved identity across services/dates, not a different namesake or a finished visit", () => {
  const { c } = fixture();
  for (const status of ['waiting', 'called', 'in_service', 'in_consultation', 'proceed_to_floor']) {
    c.data.queue = [{ id: 'existing', userId: 'patient_one', status, queueNo: 'A-017', serviceName: 'Another service', queueDate: '2026-09-01', patientName: 'Same Name' }];
    const before = JSON.stringify(c.data.queue);
    assert.match(c.queueAddPatientConflict({ userId: 'patient_one', patientName: 'Changed display name' }).message, /already has an ongoing queue entry \(A-017\)/);
    assert.equal(c.queueAddPatientConflict({ userId: 'clinic:' + CLINIC, patientName: 'Same Name' }), null);
    assert.match(c.queueAddPatientConflict({ patientName: ' SAME   NAME ' }).message, /different patient, select their saved patient record/);
    assert.equal(JSON.stringify(c.data.queue), before);
  }
  for (const status of ['completed', 'done', 'cancelled', 'canceled', 'skipped']) {
    c.data.queue = [{ userId: 'patient_one', patientName: 'Same Name', status }];
    assert.equal(c.queueAddPatientConflict({ userId: 'patient_one', patientName: 'Same Name' }), null);
    assert.equal(c.queueAddPatientConflict({ patientName: 'Same Name' }), null);
  }
  c.data.queue = [{ clinicRecordId: CLINIC, status: 'waiting', queueNo: 'A-018' }];
  assert.match(c.queueAddPatientConflict({ userId: 'clinic:' + CLINIC }).message, /A-018/);
});
test("PDF export uses displayed snapshot, not a changing queue; cancel/errors/session changes do not report false success", async () => {
  const { c, notices } = fixture(); c.data.queue = [{ id: 'q', queueNo: 'A-013', status: 'cancelled', patientName: 'Original name' }]; c.queueManagementDialog('q', { readOnly: true });
  const button = { setAttribute() {} }; c.modalRoot = { querySelector: selector => selector === '[data-queue-detail-pdf]' ? button : {} };
  let payload, finish; c.window.desktopBridge = { exportQueueDetailPdf: async input => { payload = input; return { canceled: true }; } };
  c.data.queue[0].patientName = 'Changed after opening'; assert.equal(await c.exportQueueDetailPdf('q'), false); assert.equal(payload.record.patientName, 'Original name'); assert.equal(notices.length, 0);
  c.window.desktopBridge.exportQueueDetailPdf = async () => ({ ok: true, filename: 'queue.pdf' }); assert.equal(await c.exportQueueDetailPdf('q'), true); assert.equal(notices.at(-1)[0], 'PDF saved: queue.pdf');
  c.window.desktopBridge.exportQueueDetailPdf = () => new Promise(resolve => { finish = resolve; });
  const pending = c.exportQueueDetailPdf('q'); assert.equal(await c.exportQueueDetailPdf('q'), false); const count = notices.length;
  c.state.firebase.uid = 'another-account'; finish({ ok: true, filename: 'stale.pdf' }); assert.equal(await pending, false); assert.equal(notices.length, count); assert.equal(c.state.queueDetailPdfBusy, false);
});
