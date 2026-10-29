'use strict';
const { app, BrowserWindow } = require('electron');
require('./electron-test-lifecycle.cjs').installTestLifecycle(app);
const fs = require('node:fs'), path = require('node:path'), assert = require('node:assert/strict');
app.disableHardwareAcceleration();
app.whenReady().then(async () => {
  const win = new BrowserWindow({ show: false, width: 1280, height: 940,
    webPreferences: { sandbox: true, contextIsolation: true, nodeIntegration: false, backgroundThrottling: false, offscreen: true, partition: 'records-search-toolbar-' + process.pid } });
  win.webContents.session.webRequest.onBeforeRequest((details, callback) => callback({ cancel: !/^(file|data):/.test(details.url) }));
  const evaluate = (fn, value) => win.webContents.executeJavaScript('Promise.resolve().then(() => (' + fn.toString() + ')(' + JSON.stringify(value) + ')).catch(error => { throw new Error(error.stack); })');
  const output = path.join(__dirname, '../out/records-search-toolbar-qa'); fs.mkdirSync(output, { recursive: true });
  try {
    await win.loadFile(path.join(__dirname, '../src/index.html'));
    await evaluate(() => {
      document.querySelector('#introSplash')?.remove();
      Object.assign(state, { screen: 'app', role: 'admin', page: 'records', subview: 'list', medicalRecordsView: 'patients', search: '', filter: 'all', recordsMenuOpen: true, firebase: null, pendingRemoteData: null, formDirty: false });
      data.patients = ['One', 'Two'].map((name, index) => ({ id: 'PAT-TEST-' + index, userId: 'synthetic-' + index, name: 'Synthetic Patient ' + name, age: '21', sex: 'Female', email: name.toLowerCase() + '@example.test', contact: '09990000000' }));
      const record = (index, status, id) => ({ id, recordKey: id, medicalRecordId: id, userId: 'synthetic-' + index, patientSubmitted: true, recordType: 'patient_medical_record', revision: 1, status, submittedAt: '2026-10-20T01:00:00Z', ...(status === 'Approved' ? { reviewedAt: '2026-10-21T01:00:00Z', reviewerName: 'Synthetic Reviewer' } : {}) });
      data.medicalRecords = [record(0, 'Pending Review', 'SMPE-PENDING-ONE'), record(1, 'Pending Review', 'SMPE-PENDING-TWO'), record(0, 'Approved', 'SMPE-DONE-ONE'), record(1, 'Approved', 'SMPE-DONE-TWO')];
      Object.assign(data, { notifications: [], appointments: [], staff: [], profile: { name: 'Synthetic Staff' }, adminProfile: { name: 'Synthetic Admin' } });
      render();
    });
    for (const role of ['admin', 'staff']) for (const width of [1280, 860, 390]) for (const theme of ['light', 'dark']) for (const view of ['patients', 'approval', 'history']) {
      win.setContentSize(width, 940);
      const result = await evaluate(async ({ role, theme, view }) => {
        Object.assign(state, { role, page: 'records', subview: 'list', medicalRecordsView: view, search: '', formDirty: false });
        renderAtWorkspaceTop(); document.documentElement.dataset.theme = theme;
        await document.fonts.ready; await new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)));
        await new Promise(resolve => setTimeout(resolve, 220));
        const toolbar = document.querySelector('.patient-records-toolbar, .smpe-directory-toolbar'), search = toolbar.querySelector('input[data-search]');
        const frame = toolbar.getBoundingClientRect(), input = search.getBoundingClientRect(), style = getComputedStyle(toolbar), fieldStyle = getComputedStyle(search);
        const action = toolbar.querySelector('[data-patient-add]'), actionBox = action?.getBoundingClientRect();
        // Compare against the actual System Logs CSS, without changing its page or filters.
        const reference = document.createElement('div'); reference.className = 'toolbar system-logs-toolbar'; reference.innerHTML = '<div class="search-box"><input data-search aria-label="Reference search"></div>';
        document.querySelector('#pageContent').append(reference);
        const referenceStyle = getComputedStyle(reference), referenceFieldStyle = getComputedStyle(reference.querySelector('input'));
        const sameReferenceStyle = ['paddingTop', 'paddingRight', 'columnGap', 'borderRadius', 'borderTopColor', 'backgroundColor'].every(key => style[key] === referenceStyle[key]) && ['height', 'minHeight', 'fontSize', 'borderRadius', 'backgroundColor', 'borderTopColor', 'paddingLeft'].every(key => fieldStyle[key] === referenceFieldStyle[key]);
        reference.remove();
        return {
          sameReferenceStyle,
          correctTitle: document.querySelector('.page-heading h1').textContent === ({ patients: 'Patient Records', approval: 'SMPE Approval', history: 'SMPE History' })[view],
          fillsWidth: Math.abs(frame.width - document.querySelector('#pageContent').clientWidth + parseFloat(getComputedStyle(document.querySelector('#pageContent')).paddingLeft) + parseFloat(getComputedStyle(document.querySelector('#pageContent')).paddingRight)) <= 2,
          fits: input.width > 0 && input.left > frame.left && input.right < frame.right && document.documentElement.scrollWidth <= innerWidth,
          compact: input.height === 38 && style.paddingTop === '10px' && style.columnGap === '8px',
          addPermission: Boolean(action) === (view === 'patients' && role === 'admin'),
          actionFits: !action || (actionBox.height === 38 && actionBox.left >= frame.left && actionBox.right <= frame.right && (innerWidth <= 640 ? actionBox.top >= input.bottom : Math.abs(actionBox.top - input.top) < 1)),
          accessible: Boolean(search.getAttribute('aria-label') && search.placeholder && toolbar.querySelector('.fa-magnifying-glass')),
          correctDateFilter: !toolbar.querySelector('select') && Boolean(toolbar.querySelector('input[type="date"]')) === (view !== 'patients'),
        };
      }, { role, theme, view });
      for (const [name, okay] of Object.entries(result)) assert.equal(okay, true, name + ' for ' + role + ' ' + view + ' at ' + width + 'px ' + theme);
      if (role === 'admin') {
        await new Promise(resolve => setTimeout(resolve, 100));
        fs.writeFileSync(path.join(output, `${view}-${width}-${theme}.png`), (await win.webContents.capturePage()).toPNG());
      }
    }
    await evaluate(async () => {
      const check = (okay, message) => { if (!okay) throw new Error(message); };
      for (const view of ['patients', 'approval', 'history']) {
        Object.assign(state, { role: 'admin', medicalRecordsView: view, subview: 'list', search: '' }); render();
        const field = document.querySelector('#pageContent input[data-search]'); field.value = view === 'patients' ? 'one@example.test' : view === 'approval' ? 'SMPE-PENDING-ONE' : 'SMPE-DONE-ONE'; field.dispatchEvent(new Event('input', { bubbles: true }));
        await new Promise(resolve => setTimeout(resolve, 300));
        check(document.querySelectorAll('#pageContent tbody tr').length === 1 && /Synthetic Patient One/.test(document.querySelector('#pageContent tbody').textContent), 'Search still filters the correct saved ' + view + ' record');
      }
      Object.assign(state, { role: 'admin', medicalRecordsView: 'patients', subview: 'list', search: '' }); render();
      document.querySelector('[data-patient-add]').click(); check(Boolean(document.querySelector('#patientForm')), 'Add Patient still opens the existing form');
      document.querySelector('[data-back-list]').click(); check(Boolean(document.querySelector('.patient-records-toolbar')), 'Back still returns to the directory');
      state.firebase = null; stopRealtimeSync();
    });
    console.log('PASS: All three records search bars match System Logs styling, fill their toolbar, and retain search/Add Patient behavior across Admin/Staff, 1280/860/390px, and light/dark themes. No live data or network used.');
  } finally { if (!win.isDestroyed()) win.destroy(); }
}).then(() => app.quit()).catch(error => { console.error(error); app.exit(1); });
