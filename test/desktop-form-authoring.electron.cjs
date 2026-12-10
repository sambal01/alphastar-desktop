"use strict";
const { app, BrowserWindow, ipcMain } = require('electron');
const assert = require('node:assert/strict'), fs = require('node:fs'), path = require('node:path');
const forms = require('../backend/src/staff-medical-forms');
const { __test: patients } = require('../backend/src/patient-record-routes');
const { installTestLifecycle, safeWrite } = require('./electron-test-lifecycle.cjs');
installTestLifecycle(app); app.disableHardwareAcceleration();
const NOW = Date.parse('2026-11-16T03:00:00Z'), CLINIC = 'clinic_' + '5'.repeat(32);
let root = { users: { admin: { role: 'admin', name: 'Synthetic Admin' }, staff: { role: 'staff', name: 'Synthetic Staff' }, mobile: { role: 'patient' }, other: { role: 'patient' } }, patientProfiles: { [CLINIC]: { recordId: CLINIC, recordKind: 'clinic_only', patientNumber: 'PAT-CLINIC', fullName: 'Synthetic Clinic Patient', birthDate: '2000-01-01', phone: '09123456789', address: 'Synthetic City', createdAt: '2026-11-01T00:00:00Z' } }, patientAdmissions: { mobile: { firstApprovedAt: '2026-11-01T00:00:00Z' } } };
const initialUsers = structuredClone(root.users);
app.whenReady().then(async () => {
  ipcMain.handle('form-authoring-test', (_event, action, key, input, actor) => {
    try {
      const next = structuredClone(root);
      const result = action === 'patient' ? { profile: patients.saveClinicPatientRecord(next, key, input, { uid: actor }, NOW, 'synthetic-patient-' + key) } : forms[action](next, key, input, { uid: actor }, NOW);
      root = next; return { ok: true, ...result };
    } catch (error) { return { ok: false, error: error.message, code: error.code }; }
  });
  const win = new BrowserWindow({ show: false, width: 1280, height: 940, webPreferences: { preload: path.join(__dirname, 'form-authoring.preload.cjs'), sandbox: true, contextIsolation: true, nodeIntegration: false, backgroundThrottling: false, offscreen: true, partition: 'form-authoring-offline-' + process.pid } });
  win.webContents.session.webRequest.onBeforeRequest((details, done) => done({ cancel: !/^(file|data):/.test(details.url) }));
  const evaluate = (fn, arg) => win.webContents.executeJavaScript('(async()=>{try{return await (' + fn.toString() + ')(' + JSON.stringify(arg) + ')}catch(error){throw new Error(error.stack)}})()');
  const output = path.join(__dirname, '../out/form-authoring-qa'); fs.mkdirSync(output, { recursive: true });
  try {
    await win.loadFile(path.join(__dirname, '../src/index.html'));
    await win.webContents.insertCSS('*,*::before,*::after{transition:none!important;animation:none!important}');
    await evaluate(({ CLINIC }) => {
      document.querySelector('#introSplash')?.remove(); stopRealtimeSync(); scheduleRealtimePoll = () => {}; renewSecureDesktopSession = async () => {}; ensureFirebaseSession = async () => {};
      AlphaClinical.month = () => '2026-11'; toast = (...args) => (window.__notices ||= []).push(args);
      Object.assign(state, { screen: 'app', role: 'admin', page: 'patient-records', subview: 'detail', selectedId: 'PAT-CLINIC', filter: 'medical_forms', search: '', firebase: { uid: 'admin', idToken: 'synthetic', expiresAt: Date.now() + 3600000 }, smpeSelection: null, formDirty: false, smpeSaving: false, patientRecordsMonth: '', charts: [], chartMap: {} });
      Object.assign(data, { patients: [{ id: 'PAT-CLINIC', clinicRecordId: CLINIC, clinicRegisteredAt: '2026-11-01T00:00:00Z', userId: '', name: 'Synthetic Clinic Patient', birthdate: '2000-01-01', age: 26, sex: 'Female', contact: '09123456789', address: 'Synthetic City' }, { id: 'PAT-MOBILE', userId: 'mobile', name: 'Synthetic Mobile Patient', age: 25, sex: 'Male', contact: '09999999999' }], medicalRecords: [], staff: [], auditLogs: [], inventory: [], supplies: [], appointments: [], queue: [], notifications: [], adminProfile: { name: 'Synthetic Admin' }, profile: { name: 'Synthetic Staff' } });
      window.__requests = []; window.__reject = false;
      const request = async (action, key, input) => {
        window.__requests.push({ action, key, input: structuredClone(input) });
        if (window.__reject) throw new Error('Synthetic offline failure');
        const result = await window.formAuthoringTest.request(action, key, JSON.parse(JSON.stringify(input)), state.firebase.uid);
        if (!result.ok) throw Object.assign(new Error(result.error), { code: result.code });
        return result;
      };
      AlphaFirebase.createPatientMedicalForm = (_token, key, input) => request('create', key, input);
      AlphaFirebase.updatePatientMedicalForm = (_token, key, input) => request('update', key, input);
      AlphaFirebase.deletePatientMedicalForm = (_token, key, input) => request('remove', key, input);
      AlphaFirebase.invalidateClinicData = () => {};
      AlphaFirebase.saveClinicPatientRecord = async (_token, key, input) => {
        const result = await request('patient', key, input), p = result.profile;
        return { ...result, saved: { id: p.patientNumber, patientNo: p.patientNumber, clinicRecordId: key, clinicRegisteredAt: p.createdAt, userId: '', name: p.fullName, birthdate: p.birthDate, sex: p.gender, contact: p.phone, address: p.address, email: p.email } };
      };
      render();
    }, { CLINIC });
    await evaluate(async () => {
      const check = (value, message) => { if (!value) throw Error(message); };
      const nextFrame = () => new Promise(resolve => requestAnimationFrame(resolve));
      const original = structuredClone(data.medicalRecords);
      for (const role of ['admin', 'staff', 'doctor']) {
        const record = {
          id: 'review-one', recordKey: 'review-one', userId: 'mobile', patientSubmitted: true,
          recordType: 'patient_medical_record', examinationType: 'smape', status: 'Pending',
          submittedAt: '2026-11-16T00:00:00Z', revision: 1,
          personalBackground: { firstName: 'Synthetic', lastName: 'Patient' },
        };
        data.medicalRecords = [record];
        Object.assign(state, { role, page: 'records', subview: 'list', medicalRecordsView: 'approval', smpeSelection: null });
        renderAtWorkspaceTop();
        document.querySelector('[data-smpe-open="review-one"]').click();
        const reviewButton = () => document.querySelector('#smpeReviewForm button[type="submit"]');
        if (role !== 'doctor') check(reviewButton()?.disabled, 'Pending review blocks approval with empty measurements');
        const edit = document.querySelector('[data-smpe-edit]');
        check(edit && !edit.disabled, 'Review Form offers Edit Form to ' + role);
        edit.click();
        const height = document.querySelector('#smpeEditForm input[name="physicalAssessment.height"]');
        check(height, 'Edit Form opens from Patient Approval for ' + role);
        const save = document.querySelector('#smpeEditForm [data-smpe-edit-save]');
        check(save?.textContent.trim() === 'Save Changes' && save.querySelector('i.fa-floppy-disk[aria-hidden="true"]'), 'Save Changes has a decorative save icon for ' + role);
        const workspace = document.querySelector('.app-main');
        const wheel = deltaY => height.dispatchEvent(new WheelEvent('wheel', { bubbles: true, cancelable: true, deltaY }));
        const saveVisible = () => {
          const bounds = save.getBoundingClientRect(), area = workspace.getBoundingClientRect();
          return bounds.top >= Math.max(0, area.top) && bounds.bottom <= Math.min(innerHeight, area.bottom) + 1;
        };
        await nextFrame();
        height.scrollIntoView({ block: 'center', behavior: 'instant' });
        height.focus({ preventScroll: true });
        const originalOffset = save.getBoundingClientRect().top;
        check(!saveVisible() && wheel(120), 'Downward scrolling before editing keeps normal behavior for ' + role);
        const requestCount = window.__requests.length;
        height.value = '166';
        height.dispatchEvent(new Event('input', { bubbles: true }));
        await nextFrame();
        check(Math.abs(save.getBoundingClientRect().top - originalOffset) < 1, 'Changing a vital sign alone does not move the editor for ' + role);
        check(wheel(-120) && !saveVisible(), 'Upward scrolling does not jump to Save Changes for ' + role);
        wheel(120);
        const scrollDeadline = performance.now() + 2000;
        while (!saveVisible() && performance.now() < scrollDeadline) await nextFrame();
        check(saveVisible(), 'Scrolling down after editing measurements brings Save Changes into view for ' + role);
        check(document.activeElement === height && window.__requests.length === requestCount, 'The scroll keeps focus and does not submit for ' + role);
        height.scrollIntoView({ block: 'center', behavior: 'instant' });
        check(wheel(120), 'The shortcut consumes at most one scroll for this edit for ' + role);
        document.querySelector('[data-smpe-back]').click();
        check(document.querySelector('[data-confirm="smpeCancelEdit"]'), 'An unsaved measurement still asks before discarding for ' + role);
        document.querySelector('[data-confirm="smpeCancelEdit"]').click();
        check(document.querySelector('[data-smpe-edit]') && !document.querySelector('#smpeEditForm') && state.smpeSelection.key === record.id, 'Back returns to the same Review Form');
        if (role !== 'doctor') {
          Object.assign(record, { examinationType: 'mape', revision: 2, physicalAssessment: { height: '158', weight: '52', bloodPressure: '120/80', pulseRate: '75', respiratoryRate: '18' } });
          renderWorkspacePageInPlace();
          check(reviewButton()?.disabled, 'A background revision requires a fresh review');
          document.querySelector('[data-smpe-latest]').click();
          check(!reviewButton().disabled, 'MAPE can be approved when all its template measurements are present');
          const checkbox = document.querySelector('#smpeReviewConfirmed');
          checkbox.focus();
          const bounds = checkbox.getBoundingClientRect(), style = getComputedStyle(checkbox);
          check(bounds.width === 18 && bounds.height === 18 && style.outlineStyle === 'none' && style.boxShadow === 'none', 'Focused review checkbox stays square without an outline or shadow');
          document.querySelector('label[for="smpeReviewConfirmed"]').click();
          check(checkbox.checked, 'The confirmation label toggles the checkbox');
        }
      }
      data.medicalRecords = original;
      Object.assign(state, { role: 'admin', page: 'patient-records', subview: 'detail', selectedId: 'PAT-CLINIC', filter: 'medical_forms', smpeSelection: null, formDirty: false });
      renderAtWorkspaceTop();
    });
    await evaluate(async () => {
      const check = (value, message) => { if (!value) throw Error(message); };
      const wait = async () => { for (let i = 0; i < 100 && state.smpeSaving; i++) await new Promise(resolve => setTimeout(resolve, 20)); };
      window.__fill = (name, value) => { const input = document.querySelector('#smpeEditForm [name="' + name + '"]'); check(input, 'Missing form field ' + name); input.value = value; input.dispatchEvent(new Event('input', { bubbles: true })); input.dispatchEvent(new Event('change', { bubbles: true })); };
      check(document.querySelector('[data-smpe-add] span:last-child')?.textContent === 'Add Form' && document.querySelector('[data-smpe-add] .account-add-icon[aria-hidden="true"]')?.textContent === '+', 'Clinic-only patients without a form get Add Form with a decorative plus: ' + JSON.stringify({ page: state.page, subview: state.subview, filter: state.filter, selectedId: state.selectedId, text: document.querySelector('#pageContent')?.textContent.slice(0, 700) }));
      document.querySelector('[data-smpe-add]').click(); document.querySelector('[data-smpe-new-type="smape"]').click();
      window.__fill('personalBackground.firstName', 'Unsaved first form');
      const initialKey = state.smpeSelection.key;
      document.querySelector('[data-smpe-back]').click();
      check(document.querySelector('#activeModalTitle')?.textContent === 'Discard unsaved changes?' && document.querySelector('[data-confirm="smpeBackDiscard"]'), 'First medical form Back opens the discard popup');
      document.querySelector('.modal [data-close-modal]').click();
      check(state.smpeSelection.key === initialKey && document.querySelector('[name="personalBackground.firstName"]').value === 'Unsaved first form', 'Cancel keeps the first-form editor and typed values');
      document.querySelector('[data-smpe-back]').click(); document.querySelector('[data-confirm="smpeBackDiscard"]').click();
      check(state.subview === 'detail' && state.filter === 'medical_forms' && !state.smpeSelection && !state.formDirty && data.medicalRecords.length === 0 && window.__requests.length === 0, 'Discard leaves the first form without creating a record');
      for (const type of ['smape', 'mape']) {
        const returning = data.medicalRecords.length > 0, originals = JSON.stringify(data.medicalRecords);
        document.querySelector('[data-smpe-add]').click();
        if (!returning) {
          check(document.querySelector('.modal')?.textContent.includes('Choose the form for this patient.'), 'First form still offers patient type selection');
          document.querySelector('[data-smpe-new-type="' + type + '"]').click();
          window.__fill('personalBackground.firstName', 'Synthetic'); window.__fill('personalBackground.lastName', type.toUpperCase()); window.__fill('medicalHistory.tuberculosis', 'no'); window.__fill('personalBackground.guardianName', 'Synthetic Guardian');
          const canvas = document.createElement('canvas'); canvas.width = canvas.height = 32; canvas.getContext('2d').fillRect(0, 0, 32, 32);
          const blob = await new Promise(resolve => canvas.toBlob(resolve, 'image/png'));
          const attaching = attachPatientFormPhoto(new File([blob], 'synthetic-square.png', { type: 'image/png' }));
          check(!document.querySelector('[data-smpe-photo-loading]').hidden && document.querySelector('#smpeEditForm button[type=submit]').disabled,'Photo preparation is visible and Save is disabled until it settles');
          await attaching;
          check(document.querySelector('[data-smpe-photo-loading]').hidden && !document.querySelector('[data-smpe-photo]').disabled,'The photo picker and its status return to idle');
        } else {
          check(!document.querySelector('.modal') && state.smpeSelection.followUpSource, 'Returning patient skips the form-choice dialog');
          check(!document.querySelector('#smpeEditForm [name^="personalBackground"], #smpeEditForm [name^="medicalHistory"], #smpeEditForm [data-smpe-photo]'), 'Only vital signs can be entered for the returning-patient form');
          check(state.smpeSelection.record.examinationType === 'smape', 'The original saved form type is reused');
          check(JSON.stringify(data.medicalRecords) === originals, 'Opening a new form preserves all previous forms');
        }
        check(state.smpeSelection.creating && document.querySelector('#smpeEditForm'), 'Add Form opens the appropriate editor');
        check(!document.querySelector('#smpeEditForm [name="reason"]'), 'New forms do not show a Reason for update field');
        window.__fill('physicalAssessment.weight', '61'); window.__fill('physicalAssessment.bloodPressure', '120/80');
        const photo = state.smpeSelection.record.patientPhoto || state.smpeSelection.editDraft.patientPhoto; check(photo.startsWith('data:image/jpeg;base64,'), 'The square patient photo is preserved');
        const key = state.smpeSelection.key;
        window.__reject = true; document.querySelector('#smpeEditForm').requestSubmit(); await wait();
        check(state.smpeSelection.editDraft && state.smpeSelection.key === key && state.smpeSelection.editDraft.physicalAssessment.weight === '61', 'Failed save preserves the stable reference and typed values');
        window.__reject = false; document.querySelector('#smpeEditForm').requestSubmit(); await wait();
        check(!state.smpeSelection.creating && !state.smpeSelection.editDraft && document.querySelector('.smpe-paper'), 'Successful save returns to the filled form inside Patient Records');
        check(!document.querySelector('[data-smpe-previous], .smpe-vitals-edit-action') && document.querySelector('[data-smpe-edit]')?.textContent.trim() === 'Edit Form', 'Full Edit Form replaces Previous Forms and the inline vital-sign button');
        check(document.querySelector('.smpe-paper img[alt="Patient 1 by 1 photo"]')?.src === photo, 'Saved form uses the attached 1 by 1 photo');
        document.querySelector('[data-smpe-edit]').click();
        check(!document.querySelector('#smpeEditForm [name="reason"]'), 'Edit Form does not show a Reason for update field');
        window.__fill('personalBackground.firstName', 'Updated'); window.__fill('medicalHistory.tuberculosis', 'yes'); window.__fill('medicalHistoryDetails.tuberculosis', 'Synthetic full answer'); window.__fill('physicalAssessment.weight', '63');
        document.querySelector('#smpeEditForm').requestSubmit(); await wait();
        check(state.smpeSelection.record.personalBackground.firstName === 'Updated' && state.smpeSelection.record.physicalAssessment.weight === '63' && state.smpeSelection.record.medicalHistory.tuberculosis === 'yes', 'Full editor saves all sections');
        check(data.medicalRecords.find(record => record.recordKey === key).revisionHistory[0].physicalAssessment.weight === '61', 'Original measurements remain in history');
        document.querySelector('[data-smpe-back]').click();
        check(state.subview === 'detail' && state.filter === 'medical_forms' && document.querySelector('[data-smpe-add] span:last-child')?.textContent === 'Add New Form', 'Back returns to the correct patient with Add New Form');
        check(!document.querySelector('.patient-background-records [data-smpe-version]') && !document.querySelector('.patient-background-records').textContent.includes('Previous form'), 'Medical Form cards omit previous-version links while retaining saved history');
      }
      check(data.medicalRecords.length === 2 && new Set(data.medicalRecords.map(record => record.clinicRecordId)).size === 1, 'Adding a second form never replaces the first or creates an account');
      const beforeDiscard = JSON.stringify(data.medicalRecords), beforeRequests = window.__requests.length;
      document.querySelector('[data-smpe-add]').click(); window.__fill('physicalAssessment.weight', '99');
      document.querySelector('[data-smpe-back]').click();
      check(document.querySelector('#activeModalTitle')?.textContent === 'Discard unsaved changes?', 'New returning-patient form Back opens the same popup');
      document.querySelector('.modal [data-close-modal]').click();
      check(document.querySelector('[name="physicalAssessment.weight"]').value === '99' && state.smpeSelection.followUpSource, 'Cancel preserves returning-patient vital signs');
      document.querySelector('[data-smpe-back]').click(); document.querySelector('[data-confirm="smpeBackDiscard"]').click();
      check(state.subview === 'detail' && state.filter === 'medical_forms' && state.selectedId === 'PAT-CLINIC' && JSON.stringify(data.medicalRecords) === beforeDiscard && window.__requests.length === beforeRequests, 'Discard new vital-sign form returns to the same patient without changing or saving records');
      document.querySelector('[data-smpe-open]').click(); document.querySelector('[data-smpe-delete]').click();
      check(document.querySelector('.modal')?.textContent.includes('Delete this form?'), 'Delete asks for confirmation');
      document.querySelector('[data-close-modal]').click(); check(!data.medicalRecords[0].deletedAt, 'Cancel deletion keeps the form');
      document.querySelector('[data-smpe-delete]').click(); document.querySelector('[data-smpe-delete-confirm]').click(); await wait();
      check(state.subview === 'detail' && data.medicalRecords.filter(record => !record.deletedAt).length === 1 && data.patients.length === 2, 'Confirmed deletion removes only the chosen form');
      // Mobile-account patient gets a separate staff-entered form, without impersonating a patient or changing authentication data.
      Object.assign(state, { role: 'staff', selectedId: 'PAT-MOBILE', filter: 'medical_forms', firebase: { uid: 'staff', idToken: 'synthetic' }, smpeSelection: null, formDirty: false }); render();
      document.querySelector('[data-smpe-add]').click(); document.querySelector('[data-smpe-new-type="mape"]').click();
      window.__fill('personalBackground.firstName', 'Synthetic'); window.__fill('personalBackground.lastName', 'Mobile'); window.__fill('physicalAssessment.weight', '70');
      document.querySelector('#smpeEditForm').requestSubmit(); await wait();
      check(state.smpeSelection.record.userId === 'mobile' && !state.smpeSelection.record.clinicRecordId, 'Staff save uses only the selected existing mobile identity');
      document.querySelector('[data-smpe-back]').click();
      // Add Patient is desktop-only, has no selector, and appears immediately after a save in this month.
      Object.assign(state, { role: 'admin', firebase: { uid: 'admin', idToken: 'synthetic' }, subview: 'add', selectedId: null, smpeSelection: null, formDirty: false, search: 'old search', patientRecordsMonth: '2026-10' }); render();
      let form = document.querySelector('#patientForm');
      check(!form.elements.userId && !document.querySelector('#patientRegisteredAccount') && document.querySelector('.section-head h2').textContent === 'Patient Information', 'Add Patient has the requested heading and no mobile-account controls');
      form.elements.name.value = 'Unsaved new patient'; form.elements.name.dispatchEvent(new Event('input', { bubbles: true }));
      document.querySelector('[data-back-list]').click();
      check(document.querySelector('#activeModalTitle')?.textContent === 'Discard unsaved changes?' && document.querySelector('[data-confirm="discardForm"]'), 'Add Patient Record Back asks before discarding');
      document.querySelector('.modal [data-close-modal]').click();
      check(document.querySelector('#patientForm').elements.name.value === 'Unsaved new patient', 'Cancel keeps the unsaved new patient information');
      document.querySelector('[data-back-list]').click(); document.querySelector('[data-confirm="discardForm"]').click();
      check(state.subview === 'list' && !data.patients.some(patient => patient.name === 'Unsaved new patient') && !state.formDirty, 'Discard returns to Patient Records without saving the new patient');
      document.querySelector('[data-patient-add]').click(); form = document.querySelector('#patientForm');
      check(form.elements.name.value === '', 'Discarded patient form draft is not restored');
      for (const [name, value] of Object.entries({ name: 'Synthetic New Patient', birthdate: '2000-01-01', sex: 'Female', contact: '09111111111', address: 'Synthetic City' })) { form.elements[name].value = value; form.elements[name].dispatchEvent(new Event('input', { bubbles: true })); }
      form.requestSubmit(); for (let i = 0; i < 100 && state.patientRecordSaving; i++) await new Promise(resolve => setTimeout(resolve, 20));
      const created = data.patients.find(patient => patient.name === 'Synthetic New Patient');
      check(/^PAT-\d{6}$/.test(created?.id || ''), 'Add Patient uses the same six-digit patient ID format as mobile');
      check(created?.clinicRegisteredAt && !created.userId && !state.search && !state.patientRecordsMonth && [...document.querySelectorAll('[data-patient-view]')].some(button => button.dataset.patientView === created.id), 'Newly saved clinic-only patient is immediately visible in the monthly directory');
    });
    await evaluate(() => { window.__medicalCardQaRecords = data.medicalRecords; });
    for (const width of [1280, 860, 390]) for (const theme of ['light', 'dark']) for (const count of [1, 2, 4]) {
      win.setContentSize(width, 940);
      const layout = await evaluate(async ({ theme, count }) => {
        document.documentElement.dataset.theme = theme;
        Object.assign(state, { page: 'patient-records', subview: 'detail', selectedId: 'PAT-CLINIC', filter: 'medical_forms', smpeSelection: null, formDirty: false });
        const patient = data.patients.find(patient => patient.id === state.selectedId);
        data.medicalRecords = Array.from({ length: count }, (_, index) => ({ id: 'medical-box-' + index, recordKey: 'medical-box-' + index, medicalRecordId: 'MAPE-QA-' + index,
          clinicRecordId: patient.clinicRecordId, clinicEntered: true, recordType: 'patient_medical_record', examinationType: index % 2 ? 'smape' : 'mape', revision: 1,
          status: 'Approved', submittedAt: '2026-11-17T13:07:00Z', reviewedAt: '2026-11-17T13:07:00Z', personalBackground: { firstName: 'Synthetic', lastName: 'Patient' } }));
        renderAtWorkspaceTop(); await document.fonts.ready;
        await new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)));
        const shell = document.querySelector('.patient-background-records'), grid = shell.querySelector('.smpe-patient-cards');
        const cards = [...grid.querySelectorAll('.patient-medical-forms-card')], boxes = cards.map(card => card.getBoundingClientRect());
        const columns = getComputedStyle(grid).gridTemplateColumns.split(' ').length, shellBox = shell.getBoundingClientRect();
        const entries = [...shell.querySelectorAll('.patient-medical-form-entry')];
        return { separateCards: cards.length === count && cards.every(card => card.querySelectorAll('.patient-medical-form-entry').length === 1),
          allForms: entries.length === count && shell.querySelectorAll('[data-smpe-open]').length === count,
          fullWidth: Math.abs(shellBox.width - shell.parentElement.getBoundingClientRect().width) < 1,
          filledRight: count < 2 || columns < 2 || Math.abs(boxes[0].top - boxes[1].top) < 1 && boxes[1].left > boxes[0].right && Math.abs(boxes[1].right - shellBox.right) < 1,
          fourthCard: count < 4 || columns < 2 || Math.abs(boxes[2].top - boxes[3].top) < 1 && boxes[3].left > boxes[2].right,
          responsiveColumns: columns === Math.max(1, Math.floor((shellBox.width + 16) / 376)),
          noOverflow: document.documentElement.scrollWidth <= innerWidth,
          entriesFit: entries.every(entry => { const rect = entry.getBoundingClientRect(), box = entry.closest('.card').getBoundingClientRect(); return rect.left >= box.left && rect.right <= box.right && rect.bottom <= box.bottom; }),
          contentsFit: [...grid.querySelectorAll('h3, .patient-form-reference, .patient-form-dates, .actions')].every(element => { const rect = element.getBoundingClientRect(), box = element.closest('.card').getBoundingClientRect(); return rect.left >= box.left && rect.right <= box.right; }),
          evenCards: boxes.every(box => Math.abs(box.width - boxes[0].width) < 1 && Math.abs(box.height - boxes[0].height) < 1),
          dates: entries.every(entry => entry.querySelector('dl').textContent.includes('Nov 17, 2026, 9:07 PM')) };
      }, { theme, count });
      for (const [key, value] of Object.entries(layout)) assert.equal(value, true, 'Medical Form box ' + key + ' ' + width + ' ' + theme + ' ' + count);
      await win.webContents.capturePage();
      await evaluate(() => new Promise(resolve => setTimeout(resolve, 80)));
      fs.writeFileSync(path.join(output, 'medical-form-box-' + count + '-' + width + '-' + theme + '.png'), (await win.webContents.capturePage()).toPNG());
    }
    await evaluate(() => { data.medicalRecords = window.__medicalCardQaRecords; delete window.__medicalCardQaRecords; });
    for (const width of [1280, 860, 390]) for (const theme of ['light', 'dark']) for (const type of ['smape', 'mape']) {
      win.setContentSize(width, 940);
      const layout = await evaluate(async ({ theme, type }) => {
        Object.assign(state, { role: 'admin', firebase: { uid: 'admin', idToken: 'synthetic' }, page: 'patient-records', subview: 'detail', selectedId: type === 'mape' ? 'PAT-MOBILE' : 'PAT-CLINIC', filter: 'medical_forms', smpeSelection: null, formDirty: false }); document.documentElement.dataset.theme = theme; render();
        addPatientMedicalForm(type); await document.fonts.ready; await new Promise(resolve => setTimeout(resolve, 90));
        const shell = document.querySelector('.smpe-record-shell').getBoundingClientRect();
        return { noOverflow: document.documentElement.scrollWidth <= innerWidth, controlsFit: [...document.querySelectorAll('#smpeEditForm input:not([type="file"]), #smpeEditForm textarea, #smpeEditForm select')].every(input => { const box = input.getBoundingClientRect(); return box.left >= shell.left && box.right <= shell.right && box.width > 0; }), noLegacyButtons: !document.querySelector('[data-smpe-previous], .smpe-vitals-edit-action'), vitalsOnly: !document.querySelector('#smpeEditForm [name^="personalBackground"], #smpeEditForm [name^="medicalHistory"], #smpeEditForm [data-smpe-photo]') && document.querySelectorAll('#smpeEditForm [data-smpe-section="physicalAssessment"]').length === 7, correctType: state.smpeSelection.record.examinationType === type };
      }, { theme, type });
      for (const [key, value] of Object.entries(layout)) assert.equal(value, true, key + ' ' + width + ' ' + theme + ' ' + type);
      fs.writeFileSync(path.join(output, type + '-' + width + '-' + theme + '.png'), (await win.webContents.capturePage()).toPNG());
    }
    assert.deepEqual(root.users, initialUsers); assert.equal(Object.keys(root.medicalRecords).length, 3);
    assert.equal(Object.values(root.medicalRecords).filter(record => record.deletedAt).length, 1);
    assert.equal(root.patientProfiles[CLINIC].createdAt, '2026-11-01T00:00:00Z');
    safeWrite(1, 'PASS: Real desktop Add Form/Add New Form, full edit, scroll to Save Changes for all three editing roles, photo attachment, offline retry, immutable history, confirmed deletion, mobile/clinic-only identity separation, mobile-format Add Patient IDs, immediate monthly display, 18 responsive Medical Form card-grid layouts and 12 editor layouts. Synthetic offline backend only.\nQA output: ' + output + '\n');
  } finally { ipcMain.removeHandler('form-authoring-test'); if (!win.isDestroyed()) win.destroy(); }
}).then(() => app.quit()).catch(error => { safeWrite(2, String(error.stack || error) + '\n'); app.exit(1); });
