'use strict';
const test = require('node:test'), assert = require('node:assert/strict'), fs = require('node:fs'), vm = require('node:vm');
const clinical = require('../clinical-records');
const source = fs.readFileSync(require.resolve('../clinical-workspace'), 'utf8');
const settle = () => new Promise(resolve => setImmediate(resolve));
function fixture() {
  const patient = { id: 'PAT-ONE', userId: 'patient', name: 'Synthetic Patient' }, requests = [], events = {}, modals = [];
  let session = { uid: 'staff', token: 'fake', generation: 1 }, dialog = null, selected = true, invalidations = 0;
  const context = { window: {}, AlphaClinical: clinical, Intl, Date, Map, crypto: require('node:crypto'), setInterval() {}, document: {
    addEventListener: (name, fn) => events[name] = fn,
    getElementById: () => null,
    querySelector: () => dialog?.isConnected ? dialog : null,
  } };
  vm.runInNewContext(source, context);
  const workspace = context.window.AlphaClinicalWorkspace;
  workspace.init({ session: () => session, patient: () => patient, isSelected: id => selected && id === patient.id, isHistoryActive: () => true,
    invalidate() { invalidations++; }, showModal(value) {
      modals.push(value);
      const body = { innerHTML: value.body }, footer = { innerHTML: value.footer }, control = { focus() {} };
      dialog = { isConnected: true, body, footer, attributes: {}, setAttribute(name, value) { this.attributes[name] = value; },
        querySelector: selector => selector === '.modal-body' ? body : selector === '.modal-footer' ? footer : control };
    }, toast() {}, api: { clinicalRecords: (_token, identity) => new Promise((resolve, reject) => requests.push({ identity, resolve, reject })) } });
  const click = (attribute, dataset = {}) => events.click({ preventDefault() {}, stopImmediatePropagation() {}, target: { closest: () => ({ hasAttribute: value => value === attribute, dataset }) } });
  return { workspace, patient, requests, modals, click, events, get dialog() { return dialog; }, get invalidations() { return invalidations; },
    close: () => { if (dialog) dialog.isConnected = false; }, switchPatient: () => { selected = false; },
    switchAccount: () => session = { uid: 'other-staff', token: 'other', generation: 2 } };
}
const response = name => ({ records: [{ id: 'visit-one', serviceName: name, visitAt: '2026-11-16T01:00:00Z', status: 'draft', revision: 1, notes: {}, vitals: {} }], services: [], canRelease: false });

test('Record Vital Signs uses Save without changing draft submission or later visit actions',()=>{
  const start=source.indexOf('  function recordFooter('),end=source.indexOf('  function openRecord(',start);
  assert.ok(start>=0&&end>start);
  const footer=vm.runInNewContext(source.slice(start,end)+'\nrecordFooter');
  const record={status:'draft'},patient={userId:'synthetic-patient'};
  const initial=footer(record,true,false,patient),existing=footer(record,false,false,patient);
  assert.match(initial,/type="submit" form="clinicalRecordForm" value="draft">Save<\/button>/);
  assert.doesNotMatch(initial,/Save Record|Save Draft|value="awaiting_review"/);
  assert.match(existing,/value="draft">Save Draft<\/button>/);
  assert.match(existing,/value="awaiting_review">Finish &amp; Request Review<\/button>/);
});
test('saving a form invalidates cached visits and discards an earlier in-flight vital-sign response', async () => {
  const f = fixture(); f.workspace.render(f.patient); assert.equal(f.requests.length, 1);
  f.workspace.invalidatePatient(f.patient); f.workspace.render(f.patient); assert.equal(f.requests.length, 2);
  f.requests[0].resolve(response('Stale before form save')); await settle();
  assert.doesNotMatch(f.workspace.render(f.patient), /Stale before form save/);
  f.requests[1].resolve(response('Fresh after form save')); await settle();
  assert.match(f.workspace.render(f.patient), /Fresh after form save/);
});
test('Select Services refreshes even a cached history instead of reusing old form measurements', async () => {
  const f = fixture(); f.workspace.render(f.patient); f.requests[0].resolve(response('Existing visit')); await settle();
  f.click('data-clinical-action'); assert.equal(f.requests.length, 2); assert.equal(f.modals.length, 1);
  assert.match(f.dialog.body.innerHTML, /Loading clinic services/); assert.match(f.dialog.footer.innerHTML, /disabled/);
  const dialog = f.dialog;
  f.requests[1].resolve({ ...response('Latest visit'), services: [{ id: 'check', name: 'Consultation' }] }); await settle();
  assert.equal(f.modals[0].title, 'Select Services'); assert.match(f.dialog.body.innerHTML, /Consultation/);
  assert.match(f.dialog.footer.innerHTML, />Continue<\/button>/);assert.doesNotMatch(f.dialog.footer.innerHTML, /Continue to Vital Signs/);
  assert.equal(f.dialog, dialog, 'The popup is updated in place, never opened twice');
  assert.equal(f.dialog.attributes['aria-busy'], 'false'); assert.equal(f.invalidations, 1, 'Fetching services does not rebuild the underlying workspace');
  assert.equal(f.requests[1].identity.userId, 'patient');
});

test('Select Services appears before the network finishes; repeated clicks share one request and block premature creation', async () => {
  const f = fixture(); f.workspace.render(f.patient); f.click('data-clinical-action');
  assert.equal(f.modals.length, 1); assert.equal(f.requests.length, 1, 'The pending history read is reused');
  assert.match(f.dialog.body.innerHTML, /Loading clinic services/);
  f.click('data-clinical-action'); f.click('data-clinical-action');
  assert.equal(f.modals.length, 1); assert.equal(f.requests.length, 1);
  f.events.submit({ target: { id: 'clinicalServiceForm' }, preventDefault() {}, stopImmediatePropagation() {} });
  f.requests[0].resolve({ ...response('Fresh'), services: [{ id: 'check', name: 'Consultation' }] }); await settle();
  assert.doesNotMatch(f.dialog.body.innerHTML, /Loading clinic services/); assert.doesNotMatch(f.dialog.footer.innerHTML, /disabled/);
  assert.equal(f.invalidations, 0);
});

test('closing, selecting another patient or switching staff cannot reopen a delayed service popup', async () => {
  for (const change of ['close', 'switchPatient', 'switchAccount']) {
    const f = fixture(); f.click('data-clinical-action'); const dialog = f.dialog, before = dialog.body.innerHTML;
    f[change](); f.requests[0].resolve({ ...response('Old'), services: [{ id: 'private', name: 'Old patient service' }] }); await settle();
    assert.equal(f.modals.length, 1); assert.equal(dialog.body.innerHTML, before);
  }
});

test('a service connection failure has an in-place Retry and stays disabled until a fresh response succeeds', async () => {
  const f = fixture(); f.click('data-clinical-action'); const dialog = f.dialog;
  f.requests[0].reject(Error('Synthetic offline')); await settle();
  assert.match(f.dialog.body.innerHTML, /Synthetic offline/); assert.match(f.dialog.body.innerHTML, /data-clinical-service-retry/);
  assert.match(f.dialog.footer.innerHTML, /disabled/);
  f.click('data-clinical-service-retry'); f.click('data-clinical-service-retry');
  assert.equal(f.requests.length, 2);
  f.requests[1].resolve({ ...response('Fresh'), services: [{ id: 'xray', name: 'Digital X-Ray' }] }); await settle();
  assert.equal(f.dialog, dialog); assert.equal(f.modals.length, 1); assert.match(f.dialog.body.innerHTML, /Digital X-Ray/);
  assert.doesNotMatch(f.dialog.footer.innerHTML, /disabled/);
});
test('an account switch drops an old pending clinical response and its source measurements', async () => {
  const f = fixture(); f.workspace.render(f.patient); f.switchAccount(); f.workspace.render(f.patient);
  f.requests[0].resolve(response('Old private clinical visit')); await settle();
  assert.doesNotMatch(f.workspace.render(f.patient), /Old private clinical visit/);
  f.requests[1].resolve(response('Current account visit')); await settle();
  assert.match(f.workspace.render(f.patient), /Current account visit/);
});

test('In progress visits offer Request Review, never Complete and Send, including for a reviewer', async () => {
  for (const canRelease of [false, true]) {
    const f = fixture(); f.workspace.render(f.patient);
    f.requests[0].resolve({ ...response('Consultation'), canRelease }); await settle();
    f.click('data-clinical-open', { clinicalOpen: 'visit-one' });
    assert.equal(f.modals[0].title, 'Visit Record');
    assert.match(f.dialog.footer.innerHTML, /value="awaiting_review">Finish &amp; Request Review/);
    assert.doesNotMatch(f.dialog.footer.innerHTML, /data-clinical-release|Complete &amp; Send/);
  }
});

test('Awaiting review replaces Request Review with Complete and Send only for a designated reviewer', async () => {
  for (const canRelease of [false, true]) {
    const f = fixture(), entry = response('Consultation'); entry.records[0].status = 'awaiting_review';
    f.workspace.render(f.patient); f.requests[0].resolve({ ...entry, canRelease }); await settle();
    f.click('data-clinical-open', { clinicalOpen: 'visit-one' });
    assert.match(f.dialog.body.innerHTML, /Awaiting clinical review/);
    assert.doesNotMatch(f.dialog.footer.innerHTML, /Finish &amp; Request Review|value="awaiting_review"/);
    assert.equal(f.dialog.footer.innerHTML.includes('data-clinical-release'), canRelease);
    if (canRelease) assert.match(f.dialog.footer.innerHTML, /Complete &amp; Send to Patient/);
  }
});

test('released records remain read-only and do not show draft, review or send actions', async () => {
  const f = fixture(), entry = response('Consultation'); entry.records[0].status = 'released';
  f.workspace.render(f.patient); f.requests[0].resolve({ ...entry, canRelease: true }); await settle();
  f.click('data-clinical-open', { clinicalOpen: 'visit-one' });
  assert.equal(f.modals[0].title, 'Medical Record');
  assert.doesNotMatch(f.dialog.footer.innerHTML, /data-clinical-release|value="draft"|value="awaiting_review"/);
  assert.match(f.dialog.body.innerHTML, /Read-only/);
});

test('visit cards match the Medical Form presentation and preserve per-record actions and data',async()=>{
  const f=fixture(),entry=response('Consultation & <Synthetic>');
  entry.records.push({...entry.records[0],id:'released-visit',status:'released',serviceName:'Digital X-Ray'});
  f.workspace.render(f.patient);f.requests[0].resolve(entry);await settle();
  const before=JSON.stringify(entry),html=f.workspace.render(f.patient);
  assert.equal((html.match(/class="card clinical-history-card"/g)||[]).length,2);
  assert.match(html,/Consultation &amp; &lt;Synthetic&gt;/);
  assert.match(html,/class="btn btn-sm" data-clinical-open="visit-one">Continue Record<\/button>/);
  assert.match(html,/class="btn btn-sm" data-clinical-open="released-visit">View Record<\/button>/);
  assert.equal(JSON.stringify(entry),before);
  const css=fs.readFileSync(require.resolve('../../styles.css'),'utf8');
  assert.match(css,/\.patient-background-records \.smpe-patient-cards,\s*\.patient-record-detail \.clinical-history\s*\{[^}]*grid-template-columns:repeat\(auto-fill,minmax\(min\(100%,360px\),1fr\)\);[^}]*gap:16px;/);
  assert.match(css,/\.patient-record-detail \.clinical-history \.clinical-history-card\s*\{[^}]*border: 1px solid var\(--line\);[^}]*border-radius: 14px;[^}]*background: var\(--white\);/);
  assert.match(css,/\.clinical-history-card > button\s*\{[^}]*margin-top:auto;/);
});
