'use strict';
const { app, BrowserWindow } = require('electron');
const { installTestLifecycle, safeWrite } = require('./electron-test-lifecycle.cjs');
const assert = require('node:assert/strict'), path = require('node:path'), fs = require('node:fs'), os = require('node:os');
installTestLifecycle(app); app.disableHardwareAcceleration();
app.whenReady().then(async () => {
  const win = new BrowserWindow({ show: false, width: 1100, height: 940, webPreferences: { sandbox: true, contextIsolation: true, nodeIntegration: false, backgroundThrottling: false, partition: 'patient-record-link-offline-test' } });
  win.webContents.session.webRequest.onBeforeRequest((details, done) => done({ cancel: !details.url.startsWith('file:') && !details.url.startsWith('data:') }));
  try {
    await win.loadFile(path.join(__dirname, '../src/index.html'));
    // Hidden windows can pause transition clocks. Check final field geometry,
    // not an intermediate animation frame, without changing runtime styling.
    await win.webContents.insertCSS('#patientForm .account-floating-field > label { transition: none !important; }');
    const result = await win.webContents.executeJavaScript('(' + (async function () {
      const check = (value, message) => { if (!value) throw new Error(message); };
      document.querySelector('#introSplash')?.remove();
      stopRealtimeSync(); scheduleRealtimePoll = () => {};
      Object.assign(state, { screen: 'app', role: 'admin', page: 'records', medicalRecordsView: 'patients', subview: 'list', filter: 'info', search: '', selectedId: null, formDirty: false, firebase: null, charts: [], chartMap: {} });
      const legacy = { id: 'PAT-LOCAL-QA', name: 'Same Synthetic Name', birthdate: '2004-10-21', sex: 'Female', contact: '09000000000', address: 'Local test address', consultations: [{ summary: 'Synthetic local history' }] };
      Object.assign(data, { patients: [legacy,
        { id: 'PAT-ONE-QA', userId: 'synthetic_one', name: 'Same Synthetic Name', email: 'one@example.test', birthdate: '2004-10-21', sex: 'Female', contact: '09111111111', address: 'One test address' },
        { id: 'PAT-TWO-QA', userId: 'synthetic_two', name: 'Same Synthetic Name', email: 'two@example.test', birthdate: '2004-10-21', sex: 'Female', contact: '09222222222', address: 'Two test address' }],
        patientLinkArchive: [], medicalRecords: [], notifications: [], appointments: [], queue: [], inventory: [], staff: [], schedules: [], transactions: [], auditLogs: [] });
      render();
      document.querySelector('[data-patient-view="PAT-LOCAL-QA"]').click();
      let form = document.querySelector('#patientForm');
      check(form && /saved only on this computer/.test(form.textContent), 'View on the unlinked record opens the repair form with a clear local-only message');
      check(form.elements.userId.value === '' && form.elements.name.value === legacy.name, 'No account is guessed, and original patient details are retained');
      check(form.querySelector('#patientEmail').readOnly, 'Auth email is not editable');
      window.__linkRequests = [];
      AlphaFirebase.updatePatientProfile = async (_token, uid, patch) => {
        window.__linkRequests.push({ uid, patch });
        if (window.__linkReject) throw new Error('Synthetic backend unavailable');
        return { saved: { name: patch.fullName, contact: patch.phone, address: patch.address, birthdate: patch.birthDate, sex: patch.gender } };
      };
      state.firebase = { uid: 'synthetic_admin', idToken: 'synthetic', expiresAt: Date.now() + 3600000 };
      form.requestSubmit(); await new Promise(resolve => setTimeout(resolve, 50));
      check(window.__linkRequests.length === 0 && document.querySelector('#patientForm') === form, 'No selection cannot submit or dismiss the form');
      form.elements.userId.value = 'synthetic_two'; form.elements.userId.dispatchEvent(new Event('change', { bubbles: true }));
      check(form.elements.email.value === 'two@example.test' && form.elements.name.value === legacy.name, 'Explicit selection shows the chosen email without replacing the legacy details');
      form.requestSubmit(); await new Promise(resolve => setTimeout(resolve, 50));
      check(window.__linkRequests.length === 0, 'Linking requires the same-patient checkbox');
      form.elements.confirmPatientLink.checked = true;
      window.__linkReject = true; form.requestSubmit(); await new Promise(resolve => setTimeout(resolve, 100));
      check(window.__linkRequests.length === 1 && document.querySelector('#patientForm') === form && data.patients.includes(legacy), 'Backend failure leaves the original record and form intact');
      check(!form.querySelector('button:not([type="button"])').disabled && form.elements.contact.value === '09000000000', 'Failure restores controls and typed values for retry');
      window.__linkReject = false; form.requestSubmit(); await new Promise(resolve => setTimeout(resolve, 100));
      check(window.__linkRequests.length === 2 && window.__linkRequests.at(-1).uid === 'synthetic_two', 'Retry saves only the explicitly chosen UID');
      check(data.patients.length === 2 && data.patients.find(item => item.userId === 'synthetic_one').contact === '09111111111', 'Other same-name account remains unchanged and no duplicate is created');
      check(data.patientLinkArchive.length === 1 && data.patientLinkArchive[0].original.consultations[0].summary === 'Synthetic local history', 'Original local history is preserved in the account-local backup');
      check(state.subview === 'list' && !document.querySelector('#patientForm'), 'Confirmed success returns to the patient list');
      state.selectedId = null; state.subview = 'add'; state.formDirty = false; render();
      form = document.querySelector('#patientForm'); form.elements.userId.value = 'synthetic_one'; form.elements.userId.dispatchEvent(new Event('change', { bubbles: true }));
      check(form.elements.email.value === 'one@example.test' && form.elements.contact.value === '09111111111', 'Add Patient starts from the explicitly selected registered profile');
      await new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)));
      await new Promise(resolve => setTimeout(resolve, 250));
      for (const field of form.querySelectorAll('.account-floating-field')) {
        const control = field.querySelector('input,select'), label = field.querySelector('label');
        if (control.value) check(label.getBoundingClientRect().bottom <= control.getBoundingClientRect().top + 25, 'Selected profile label position: ' + control.id + ', top=' + getComputedStyle(label).top + ', size=' + getComputedStyle(label).fontSize + ', placeholder=' + control.matches(':placeholder-shown'));
      }
      check(form.elements.email.readOnly, 'Selecting a mobile account keeps its Auth email read-only');
      form.elements.userId.value = ''; form.elements.userId.dispatchEvent(new Event('change', { bubbles: true }));
      check(!form.elements.userId.required && !form.elements.email.readOnly && !form.elements.email.required, 'No mobile account and no email are valid for a clinic patient');
      check(!form.querySelector('button:not([type="button"]) i') && form.querySelector('button:not([type="button"])').textContent === 'Save Patient Record', 'Save Patient Record uses text only');
      const values = { name: 'Synthetic Walk-in Patient', birthdate: '2002-01-02', sex: 'Female', contact: '09333333333', address: 'Synthetic Clinic Address', email: '' };
      for (const [field, value] of Object.entries(values)) { form.elements[field].value = value; form.elements[field].dispatchEvent(new Event('input', { bubbles: true })); }
      // Switching to an existing account and back must not lose manual entries.
      form.elements.userId.value = 'synthetic_one'; form.elements.userId.dispatchEvent(new Event('change', { bubbles: true }));
      form.elements.userId.value = ''; form.elements.userId.dispatchEvent(new Event('change', { bubbles: true }));
      check(form.elements.name.value === values.name && form.elements.email.value === '' && !form.elements.email.readOnly, 'Manual patient details survive an optional account selection');
      window.__clinicRequests = []; window.__clinicReject = true;
      AlphaFirebase.saveClinicPatientRecord = async (_token, id, patch) => {
        window.__clinicRequests.push({ id, patch });
        if (window.__clinicReject) throw new Error('Synthetic clinic storage failure');
        return { saved: { id: 'PAT-C-SYNTHETIC', patientNo: 'PAT-C-SYNTHETIC', clinicRecordId: id, userId: '', name: patch.fullName,
          birthdate: patch.birthDate, sex: patch.gender, contact: patch.phone, address: patch.address, email: patch.email, status: 'active' } };
      };
      check(form.checkValidity(), 'Clinic-only patient details satisfy native form validation');
      form.requestSubmit(); await new Promise(resolve => setTimeout(resolve, 100));
      check(window.__clinicRequests.length === 1 && data.patients.length === 2 && document.querySelector('#patientForm') === form, 'A failed clinic save keeps the form and does not add a patient');
      window.__clinicReject = false; form.requestSubmit(); await new Promise(resolve => setTimeout(resolve, 100));
      check(window.__clinicRequests.length === 2 && window.__clinicRequests[0].id === window.__clinicRequests[1].id, 'Retry keeps one stable clinic reference');
      check(data.patients.length === 3 && data.patients.find(patient => patient.clinicRecordId)?.userId === '', 'Clinic-only patient appears in directory without a mobile login');
      document.querySelector('[data-patient-view="PAT-C-SYNTHETIC"]').click();
      check(!document.querySelector('#patientForm') && document.querySelector('[data-patient-edit="PAT-C-SYNTHETIC"]'), 'Clinic patient opens ordinary details with an Admin edit action');
      document.querySelector('[data-patient-edit="PAT-C-SYNTHETIC"]').click(); form = document.querySelector('#patientForm');
      check(form && !form.elements.userId && !form.elements.email.readOnly, 'Clinic-only editing never requires a mobile account');
      form.elements.address.value = 'Updated Synthetic Address'; form.requestSubmit(); await new Promise(resolve => setTimeout(resolve, 100));
      check(data.patients.length === 3 && data.patients.find(patient => patient.clinicRecordId).address === 'Updated Synthetic Address', 'Clinic-only edit updates the same patient without duplicates');
      state.role = 'staff'; state.selectedId = 'PAT-C-SYNTHETIC'; state.subview = 'detail'; render();
      check(!document.querySelector('[data-patient-edit]') && !document.querySelector('[data-patient-add]'), 'Staff retain read-only patient access');
      state.role = 'admin'; state.selectedId = null; state.subview = 'add'; state.formDirty = false; render(); form = document.querySelector('#patientForm');
      for (const [field, value] of Object.entries(values)) form.elements[field].value = value;
      document.querySelector('#toastRegion').innerHTML = '';
      state.firebase = null; stopRealtimeSync(); clearTimeout(formDraftSaveTimer); clearVisibleFormDrafts();
      await new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)));
      return { calls: window.__linkRequests.length, clinicCalls: window.__clinicRequests.length, patients: data.patients.length, archived: data.patientLinkArchive.length };
    }).toString() + ')()');
    assert.deepEqual(result, { calls: 2, clinicCalls: 3, patients: 3, archived: 1 });
    const output = fs.mkdtempSync(path.join(os.tmpdir(), 'alphastar-patient-link-ui-'));
    await new Promise(resolve => setTimeout(resolve, 100));
    fs.writeFileSync(path.join(output, 'patient-form-no-mobile.png'), (await win.webContents.capturePage()).toPNG());
    safeWrite(1, 'PASS: Clinic-only add/edit/failure/retry, text-only Save Patient Record, optional mobile account, legacy link/archive and Staff read-only controls; all external requests blocked.\nScreenshot: ' + path.join(output, 'patient-form-no-mobile.png') + '\n');
  } finally { if (!win.isDestroyed()) win.destroy(); }
}).then(() => app.quit()).catch(error => { safeWrite(2, String(error.stack || error) + '\n'); app.exit(1); });
