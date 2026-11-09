"use strict";
const { app, BrowserWindow } = require("electron"), assert = require("node:assert/strict"), fs = require("node:fs"), path = require("node:path");
const { installTestLifecycle, safeWrite } = require("./electron-test-lifecycle.cjs");
const { createQueueDetailPdf, registerQueueDetailPdf } = require("../queue-detail-pdf");
installTestLifecycle(app); app.disableHardwareAcceleration();
const output = path.join(__dirname, "../out/queue-patient-workflows-qa"); fs.mkdirSync(output, { recursive: true });
app.whenReady().then(async () => {
  const win = new BrowserWindow({ show: false, width: 1280, height: 900, webPreferences: { sandbox: true, contextIsolation: true, nodeIntegration: false, backgroundThrottling: false, offscreen: true, partition: 'queue-patient-offline-' + process.pid } });
  win.webContents.session.webRequest.onBeforeRequest((details, done) => done({ cancel: !/^(file|data):/.test(details.url) }));
  const evaluate = (fn, value) => win.webContents.executeJavaScript('(' + fn.toString() + ')(' + JSON.stringify(value) + ')');
  try {
    await win.loadFile(path.join(__dirname, '../src/index.html'));
    await win.webContents.insertCSS('*,*::before,*::after{transition:none!important;animation:none!important}');
    await evaluate(() => {
      document.querySelector('#introSplash')?.remove(); stopRealtimeSync(); scheduleRealtimePoll = () => {};
      renewSecureDesktopSession = async () => {}; loadFirebaseData = async () => false;
      Object.assign(state, { screen: 'app', page: 'queue', role: 'staff', filter: 'all', subview: 'list', formDirty: false, search: '', charts: [], chartMap: {}, pendingRemoteData: null, syncGeneration: 1,
        firebase: { uid: 'synthetic-staff', idToken: 'fake', expiresAt: Date.now() + 3600000 } });
      Object.assign(data, { patients: [
        { id: 'PAT-QA-ONE', userId: 'patient_one', name: 'Same Synthetic Name', status: 'active' },
        { id: 'PAT-QA-TWO', userId: 'patient_two', name: 'Same Synthetic Name', status: 'active' },
        { id: 'PAT-C-QA', clinicRecordId: 'clinic_1234567890abcdef1234567890abcdef', name: 'Clinic Synthetic Patient', status: 'active' },
      ], queue: [{ id: 'cancelled-ticket', userId: 'patient_one', queueNo: 'A-013', patientName: 'Same Synthetic Name', serviceName: 'Buntis Package', status: 'cancelled', floor: '2nd Floor', room: 'Room 01', checkedInAt: '2026-10-24T01:05:00Z' },
        { id: 'other-ticket', userId: 'patient_two', queueNo: 'A-014', patientName: 'Same Synthetic Name', serviceName: 'ECG', status: 'completed', checkedInAt: '2026-10-23T01:00:00Z' }],
        services: [], appointments: [], medicalRecords: [], inventory: [], staff: [], schedules: [], transactions: [], auditLogs: [], notifications: [], profile: { name: 'Synthetic Staff' } });
      window.__queueRequests = []; window.__queuePdfs = []; window.__notices = []; toast = (...args) => window.__notices.push(args);
      AlphaFirebase.createQueueEntry = async (_token, input) => {
        window.__queueRequests.push(input); if (window.__failQueueSave) throw Error('Synthetic queue save unavailable');
        if (window.__queueRace) { const error = Error('This patient already has an ongoing queue entry (A-099). Complete or cancel it before adding another.'); error.code = 'QUEUE_PATIENT_ALREADY_QUEUED'; throw error; }
        if (window.__queueOtherRequest) return { duplicate: true, queueEntry: { ...input, id: 'race-ticket', queueNo: 'A-099', status: 'waiting', checkedInAt: '2026-10-24T02:00:00Z' } };
        return { duplicate: Boolean(window.__queueRetry), queueEntry: { ...input, queueNo: 'A-015', status: 'waiting', checkedInAt: '2026-10-24T02:00:00Z' } };
      };
      window.desktopBridge = { exportQueueDetailPdf: async payload => { window.__queuePdfs.push(payload); return { canceled: true }; } }; render();
    });
    for (const width of [1280, 860, 390]) for (const theme of ['light', 'dark']) {
      win.setContentSize(width, 900);
      const result = await evaluate(async ({ theme }) => {
        closeModal(); document.documentElement.dataset.theme = theme; queueAddPatientDialog(); await document.fonts.ready; await new Promise(resolve => setTimeout(resolve, 80));
        const form = document.querySelector('#queueAddForm');
        const submit = document.querySelector('[form="queueAddForm"]');
        if (submit.textContent !== 'Add Patient' || submit.querySelector('i,svg')) throw Error('Queue form submit must stay text-only');
        const inside = [...form.querySelectorAll('.account-floating-field')].every(field => {
          const box = field.querySelector('input,select').getBoundingClientRect(), label = field.querySelector('label').getBoundingClientRect();
          return label.top >= box.top && label.bottom <= box.bottom && label.left >= box.left && label.right <= box.right;
        });
        const selects = [...form.querySelectorAll('select')];
        const labelAt = (control, top, size) => { const label = getComputedStyle(control.nextElementSibling); return label.top === top + 'px' && label.fontSize === size + 'px'; };
        const initiallyInside = selects.every(control => !control.value && labelAt(control, 20, 15));
        const blankFocusStaysInside = selects.every(control => { control.focus(); return labelAt(control, 20, 15); });
        selects.forEach(control => { control.value = control.options[1].value; control.dispatchEvent(new Event('change', { bubbles: true })); });
        const selectedFloats = selects.every(control => labelAt(control, 6, 11));
        form.elements.patientName.focus();
        const filledBlurStaysRaised = selects.every(control => labelAt(control, 6, 11));
        selects.forEach(control => { control.value = ''; control.dispatchEvent(new Event('change', { bubbles: true })); });
        const clearedReturnsInside = selects.every(control => labelAt(control, 20, 15));
        // Programmatic/restored selections must work without a CSS-only class
        // getting stale or a synthetic change event being required.
        form.elements.floor.value = '2nd Floor'; const programmaticFloats = labelAt(form.elements.floor, 6, 11);
        form.elements.floor.value = '';
        return { inside, initiallyInside, blankFocusStaysInside, selectedFloats, filledBlurStaysRaised, clearedReturnsInside, programmaticFloats, fields: form.querySelectorAll('.account-floating-field').length, noNotes: !/optional|Link this clinic|Home-service bookings|e\.g\.|Choose a service|Select a floor/.test(form.innerHTML),
          invalid: !form.checkValidity(), fits: document.querySelector('.modal').getBoundingClientRect().right <= innerWidth && document.documentElement.scrollWidth <= innerWidth };
      }, { theme });
      assert.deepEqual(result, { inside: true, initiallyInside: true, blankFocusStaysInside: true, selectedFloats: true, filledBlurStaysRaised: true, clearedReturnsInside: true, programmaticFloats: true, fields: 5, noNotes: true, invalid: true, fits: true }, 'queue form ' + width + ' ' + theme);
      fs.writeFileSync(path.join(output, 'queue-add-' + width + '-' + theme + '.png'), (await win.webContents.capturePage()).toPNG());
      await evaluate(async () => {
        const form = document.querySelector('#queueAddForm');
        for (const control of form.querySelectorAll('select')) { control.value = control.options[1].value; control.dispatchEvent(new Event('change', { bubbles: true })); }
        form.elements.room.value = 'Room 101'; form.elements.room.dispatchEvent(new Event('input', { bubbles: true })); form.elements.room.blur();
        await new Promise(resolve => setTimeout(resolve, 80));
      });
      fs.writeFileSync(path.join(output, 'queue-add-filled-' + width + '-' + theme + '.png'), (await win.webContents.capturePage()).toPNG());
      for (const status of ['completed', 'cancelled', 'waiting', 'called']) {
        const layout = await evaluate(async ({ status }) => {
          data.queue[0].status = status; queueManagementDialog('cancelled-ticket'); await new Promise(resolve => setTimeout(resolve, 80));
          const modal = document.querySelector('.queue-detail-modal'), body = modal.querySelector('.modal-body'), cancel = modal.querySelector('.queue-detail-cancel'), footer = modal.querySelector('.modal-footer');
          const close = modal.querySelector('.modal-close'), closeStyle = getComputedStyle(close), closeBox = close.getBoundingClientRect();
          const plainClose = closeStyle.backgroundColor === 'rgba(0, 0, 0, 0)' && closeStyle.boxShadow === 'none' && closeBox.width === 32 && closeBox.height === 32 && close.getAttribute('aria-label') === 'Close dialog';
          close.focus();
          const focusedClose = document.activeElement === close && getComputedStyle(close).backgroundColor === 'rgba(0, 0, 0, 0)';
          close.blur();
          const before = cancel.getBoundingClientRect(), rect = modal.getBoundingClientRect(); body.scrollTop = body.scrollHeight; const after = cancel.getBoundingClientRect();
          const dark = document.documentElement.dataset.theme === 'dark', actions = [...modal.querySelectorAll('[data-queue-status]')], group = modal.querySelector('.queue-modal-footer-actions');
          return { plainClose, focusedClose, noReturn: !/Return to Waiting|No actions are available/.test(modal.textContent), dateTime: /Oct 24, 2026/.test(modal.textContent) && /09:05/.test(modal.textContent),
            surface: getComputedStyle(modal).backgroundColor === (dark ? 'rgb(13, 36, 34)' : 'rgb(255, 255, 255)'),
            heroUnchanged: getComputedStyle(modal.querySelector('.queue-detail-hero')).backgroundColor === (dark ? 'rgb(8, 31, 29)' : 'rgb(234, 251, 247)'),
            transparent: [...modal.querySelectorAll('.info-block')].every(node => getComputedStyle(node).backgroundColor === 'rgba(0, 0, 0, 0)'),
            lines: [...modal.querySelectorAll('.info-block')].every(node => parseFloat(getComputedStyle(node).borderTopWidth) >= 1),
            actions: actions.map(button => button.textContent.trim()).join('|') === (status === 'waiting' ? 'Call Patient|Cancel Queue' : status === 'called' ? 'Complete Queue' : ''),
            plainMatchingActions: actions.every(button => {
              const style = getComputedStyle(button);
              const matches = style.backgroundColor === 'rgb(15, 118, 110)';
              return !button.querySelector('i,svg') && matches && button.getBoundingClientRect().height === actions[0].getBoundingClientRect().height;
            }),
            leftActions: getComputedStyle(group).justifyContent === 'flex-start' && actions.every(button => button.getBoundingClientRect().left >= group.getBoundingClientRect().left && button.getBoundingClientRect().right <= cancel.getBoundingClientRect().left),
            fixedCancel: before.bottom === after.bottom && after.right <= rect.right && after.bottom <= rect.bottom && Math.abs(after.right - footer.getBoundingClientRect().right) <= 23,
            fits: modal.scrollWidth <= modal.clientWidth && rect.left >= 0 && rect.right <= innerWidth, hasPdf: !!modal.querySelector('[data-queue-detail-pdf]'), cancel: cancel.textContent.trim() };
        }, { status });
        assert.deepEqual(layout, { plainClose: true, focusedClose: true, noReturn: true, dateTime: true, surface: true, heroUnchanged: true, transparent: true, lines: true, actions: true, plainMatchingActions: true, leftActions: true, fixedCancel: true, fits: true, hasPdf: false, cancel: 'Cancel' }, 'detail ' + status + ' ' + width + ' ' + theme);
        fs.writeFileSync(path.join(output, 'queue-detail-' + status + '-' + width + '-' + theme + '.png'), (await win.webContents.capturePage()).toPNG());
      }
    }
    await evaluate(async () => {
      const check = (value, message) => { if (!value) throw Error(message); }, settle = () => new Promise(resolve => setTimeout(resolve, 80));
      document.documentElement.dataset.theme = 'light'; document.documentElement.style.colorScheme = 'light';
      document.querySelector('.queue-detail-modal .modal-close').click();
      check(!document.querySelector('.queue-detail-modal') && !state.queueDetailView, 'Plain X still closes the queue dialog and clears its snapshot');
      const prepare = selection => {
        closeModal(); queueAddPatientDialog(); const form = document.querySelector('#queueAddForm'); form.elements.userId.value = selection; form.elements.userId.dispatchEvent(new Event('change', { bubbles: true }));
        form.elements.serviceName.value = 'ECG'; form.elements.floor.value = '1st Floor'; form.elements.room.value = 'Room 101'; return form;
      };
      let form = prepare('patient_one'); check(form.elements.patientName.readOnly && form.elements.patientName.value === 'Same Synthetic Name', 'Saved patient selection fills name');
      let warning = form.querySelector('#queueAddPatientError');
      check(!warning.hidden && warning.textContent.includes('A-013') && getComputedStyle(warning).color === 'rgb(180, 35, 24)' && document.querySelector('[form="queueAddForm"]').disabled, 'Active saved patient shows a red inline warning and cannot submit');
      check(form.elements.userId.getAttribute('aria-invalid') === 'true' && getComputedStyle(form.elements.userId).borderTopColor === 'rgb(217, 117, 107)', 'Conflicting patient field also has a clear red outline');
      const beforeBlocked = window.__queueRequests.length; form.dispatchEvent(new Event('submit', { bubbles: true, cancelable: true })); await settle();
      check(window.__queueRequests.length === beforeBlocked, 'A forced blocked submit never reaches the API');
      form = prepare('patient_two'); check(document.querySelector('[form="queueAddForm"]').disabled === false && form.querySelector('#queueAddPatientError').hidden, 'Different saved namesake with a completed visit is allowed');
      window.__queueRace = true; form.requestSubmit(); await settle();
      check(document.querySelector('#queueAddForm') === form && !form.querySelector('#queueAddPatientError').hidden && form.querySelector('#queueAddPatientError').textContent.includes('A-099') && document.querySelector('[form="queueAddForm"]').disabled, 'Server rejects a stale-list conflict without closing the form or claiming success');
      window.__queueRace = false; form = prepare('patient_two'); window.__queueOtherRequest = true; form.requestSubmit(); await settle();
      check(document.querySelector('#queueAddForm') === form && document.querySelector('[form="queueAddForm"]').disabled && !form.querySelector('#queueAddPatientError').hidden, 'An existing ticket from another request is not presented as a successful new addition');
      window.__queueOtherRequest = false; data.queue = data.queue.filter(entry => entry.id !== 'race-ticket');
      check(!window.__notices.some(args => /added to the queue/.test(args[0])), 'Blocked duplicate attempts never show success');
      form = prepare('patient_one');
      form.elements.userId.value = ''; form.elements.userId.dispatchEvent(new Event('change', { bubbles: true })); check(!form.elements.patientName.readOnly && !form.elements.patientName.value, 'Blank selection permits a walk-in');
      form.elements.patientName.value = '  SAME  SYNTHETIC NAME '; form.elements.patientName.dispatchEvent(new Event('input', { bubbles: true }));
      check(document.querySelector('[form="queueAddForm"]').disabled && !form.querySelector('#queueAddPatientError').hidden, 'Case/spacing-normalized ongoing walk-in name is blocked');
      form.elements.patientName.value = 'Synthetic Walk-in'; form.elements.patientName.dispatchEvent(new Event('input', { bubbles: true })); form.requestSubmit(); await settle();
      check(!window.__queueRequests.at(-1).userId && !window.__queueRequests.at(-1).clinicRecordId, 'A different walk-in can save without guessing a patient record');
      form = prepare('clinic:clinic_1234567890abcdef1234567890abcdef'); window.__failQueueSave = true; form.requestSubmit(); await settle();
      check(document.querySelector('#queueAddForm') === form && !document.querySelector('[form="queueAddForm"]').disabled, 'Failed save restores retry');
      window.__failQueueSave = false; window.__queueRetry = true; form.requestSubmit(); await settle(); window.__queueRetry = false; const request = window.__queueRequests.at(-1);
      check(request.clinicRecordId === 'clinic_1234567890abcdef1234567890abcdef' && !request.userId && request.patientName === 'Clinic Synthetic Patient', 'Clinic record is separate from Auth UID');
      check(data.queue.some(entry => entry.clinicRecordId === request.clinicRecordId), 'Confirmed ticket available immediately');
      form = prepare('clinic:clinic_1234567890abcdef1234567890abcdef');
      check(document.querySelector('[form="queueAddForm"]').disabled && !form.querySelector('#queueAddPatientError').hidden, 'Clinic-only patient is also blocked while ongoing');
      closeModal();
      Object.assign(state, { page: 'records', medicalRecordsView: 'patients', selectedId: 'PAT-C-QA', subview: 'detail', filter: 'queue_visits', search: '' }); render();
      check(document.querySelectorAll('[data-patient-queue-view]').length === 1, 'Clinic Patient Records lists its linked queue');
      document.querySelector('[data-patient-queue-view]').focus(); document.querySelector('[data-patient-queue-view]').click(); check(!document.querySelector('.queue-detail-modal [data-queue-status]'), 'History details read-only');
      document.querySelector('[data-queue-detail-pdf]').click(); await settle(); check(window.__queuePdfs.length === 1 && window.__queuePdfs[0].record.patientName === 'Clinic Synthetic Patient', 'PDF snapshots the selected visit');
      check(!window.__notices.some(args => /PDF saved/.test(args[0])), 'Canceled PDF has no success notice');
      document.querySelector('.queue-detail-cancel').click(); check(!document.querySelector('.queue-detail-modal') && document.activeElement?.matches('[data-patient-queue-view]'), 'Cancel restores View focus');
      state.selectedId = 'PAT-QA-ONE'; render(); check(document.querySelectorAll('[data-patient-queue-view]').length === 1 && !document.querySelector('.patient-queue-visits-table').textContent.includes('A-014'), 'Same-name other patient excluded');
    });
    win.setContentSize(1280, 900); await evaluate(() => { document.documentElement.dataset.theme = 'light'; });
    fs.writeFileSync(path.join(output, 'patient-queue-visits.png'), (await win.webContents.capturePage()).toPNG());
    for (const width of [1280, 390]) {
      win.setContentSize(width, 900);
      await evaluate(async () => {
        queueAddPatientDialog(); const select = document.querySelector('#queueRegisteredPatient'); select.value = 'patient_one'; select.dispatchEvent(new Event('change', { bubbles: true }));
        await new Promise(resolve => setTimeout(resolve, 80));
      });
      fs.writeFileSync(path.join(output, 'queue-duplicate-warning-' + width + '-light.png'), (await win.webContents.capturePage()).toPNG());
      await evaluate(() => closeModal());
    }
    const record = { queueNo: 'A-013', patientName: 'Synthetic Patient', service: 'Buntis Package', status: 'Cancelled', date: 'Oct 24, 2026', time: '09:05 AM', estimatedWait: '0 minutes', floor: '2nd Floor', room: 'Room 01', nextService: 'No next service' };
    let handler; const target = path.join(output, 'synthetic-queue-details.pdf');
    registerQueueDetailPdf({ ipcMain: { removeHandler() {}, handle(_name, fn) { handler = fn; } }, BrowserWindow, dialog: { showSaveDialog: async () => ({ canceled: false, filePath: target }) } }, win);
    assert.equal((await handler({ sender: win.webContents, senderFrame: win.webContents.mainFrame }, { record })).ok, true, 'Native export saves an actual PDF');
    fs.writeFileSync(path.join(output, 'synthetic-queue-details-long.pdf'), await createQueueDetailPdf(BrowserWindow, { record: { ...record, patientName: 'Synthetic long name '.repeat(15), room: 'Long destination room '.repeat(15), nextService: 'Next supported service '.repeat(12) } }));
    await evaluate(() => { closeModal(); state.firebase = null; stopRealtimeSync(); clearTimeout(formDraftSaveTimer); resetTvExitControls(); });
    safeWrite(1, 'PASS: Floating labels, teal Complete Queue, red ongoing-patient warning/outline with disabled submit, namesakes, walk-ins, backend conflicts, lost-ack retries, Patient Records and PDFs; 30 responsive/theme checks. No live network/data.\nQA output: ' + output + '\n');
  } finally { if (!win.isDestroyed()) win.destroy(); }
}).then(() => app.quit()).catch(error => { safeWrite(2, String(error.stack || error) + '\n'); app.exit(1); });
