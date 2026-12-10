'use strict';
const { app, BrowserWindow } = require('electron');
const { installTestLifecycle, safeWrite } = require('./electron-test-lifecycle.cjs');
const { alphabeticalDirectoryFixture } = require('./fixtures/alphabetical-directories.cjs');
const assert = require('node:assert/strict'), fs = require('node:fs'), path = require('node:path');
installTestLifecycle(app); app.disableHardwareAcceleration();
app.whenReady().then(async () => {
  const win = new BrowserWindow({ show: false, width: 1280, height: 940,
    webPreferences: { sandbox: true, contextIsolation: true, nodeIntegration: false, backgroundThrottling: false, partition: 'alphabetical-lists-' + process.pid } });
  win.webContents.session.webRequest.onBeforeRequest((details, done) => done({ cancel: !/^(file|data):/.test(details.url) }));
  const evaluate = (fn, input) => win.webContents.executeJavaScript('(' + fn.toString() + ')(' + JSON.stringify(input) + ')');
  const output = path.join(__dirname, '../out/alphabetical-directories-qa'); fs.mkdirSync(output, { recursive: true });
  try {
    await win.loadFile(path.join(__dirname, '../src/index.html'));
    const fixture = alphabeticalDirectoryFixture();
    await evaluate(fixture => {
      document.querySelector('#introSplash')?.remove(); stopRealtimeSync();
      Object.assign(state, { screen: 'app', page: 'accounts', role: 'admin', subview: 'list', filter: 'all', search: '', formDirty: false,
        firebase: { uid: 'team-z' }, pendingRemoteData: null, remoteLoading: false, remoteSaving: false, charts: [], chartMap: {},
        accountTypeFilter: 'all', queueHistoryStatusFilter: 'all', queueHistoryServiceFilter: 'all', patientAccessPending: new Map(),
        appointmentView: 'mobile', appointmentListView: 'history', appointmentServiceFilter: 'all', appointmentDateMode: 'all',
        appointmentStatusFilter: 'all', appointmentDoctorFilter: 'all', appointmentQuickFilter: 'all', appointmentSourceFilter: 'all',
        appointmentDateFilter: '', appointmentBookedFilter: '', appointmentDateFrom: '', appointmentDateTo: '' });
      Object.assign(data, fixture, { notifications: [], services: [], inventory: [], adminProfile: { name: 'Synthetic Administrator', email: 'admin@example.test' } });
      window.originalSortFixtureOrders = Object.fromEntries(['staff', 'patients', 'appointments', 'queue', 'medicalRecords'].map(key => [key, data[key].map(row => row.id)]));
      render();
    }, fixture);
    const cases = [
      { name: 'account-management', page: 'accounts', table: '.accounts-table', attribute: 'data-staff-edit', prefix: 'ACC-', nameSelector: '.cell-title strong' },
      { name: 'patient-accounts', page: 'patients', table: '.patients-scroll table', attribute: 'data-patient-account', prefix: 'patient-', nameSelector: '.cell-title strong' },
      { name: 'appointment-history', page: 'appointments', table: '.home-service-appointments-table table', attribute: 'data-appointment-view', prefix: 'APT-', nameSelector: '.cell-title strong' },
      { name: 'queue-history', page: 'queue', table: '.queue-history-table table', attribute: 'data-queue-manage', prefix: 'QUEUE-', nameSelector: 'td:nth-child(2) strong', filter: 'history' },
      { name: 'patient-records', page: 'records', table: '.patient-records-table', attribute: 'data-patient-view', prefix: 'PAT-', nameSelector: '.cell-title strong', view: 'patients' },
      { name: 'smpe-approval', page: 'records', table: '.smpe-directory', attribute: 'data-smpe-open', prefix: 'pending-', nameSelector: 'td:first-child strong', view: 'approval' },
      { name: 'smpe-history', page: 'records', table: '.smpe-directory', attribute: 'data-smpe-record', prefix: 'reviewed-', nameSelector: 'td:first-child strong', view: 'history' },
    ];
    for (const item of cases) {
      const result = await evaluate(async item => {
        Object.assign(state, { page: item.page, subview: 'list', selectedId: null, filter: item.filter || 'all', search: '', medicalRecordsView: item.view || 'patients',
          recordsMenuOpen: item.page === 'records', appointmentsMenuOpen: item.page === 'appointments', queueMenuOpen: item.page === 'queue', accessMenuOpen: ['accounts', 'patients'].includes(item.page) });
        renderAtWorkspaceTop(); await document.fonts.ready;
        await new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)));
        const rows = [...document.querySelectorAll(item.table + ' tbody tr')];
        return rows.map(row => ({ id: (row.matches('[' + item.attribute + ']') ? row : row.querySelector('[' + item.attribute + ']'))?.getAttribute(item.attribute), name: row.querySelector(item.nameSelector)?.textContent.trim() }));
      }, item);
      assert.deepEqual(result.map(row => row.id), fixture.expected.map(key => item.prefix + key), item.name + ' A–Z action IDs');
      assert.deepEqual(result.map(row => row.name), fixture.expected.map(key => fixture.people.find(person => person.key === key).name.trim()), item.name + ' name/record association');
      fs.writeFileSync(path.join(output, item.name + '.png'), (await win.webContents.capturePage()).toPNG());
      const filtered = await evaluate(async item => {
        const search = document.querySelector('#pageContent [data-search]'); search.value = 'bruno'; search.dispatchEvent(new Event('input', { bubbles: true }));
        await new Promise(resolve => setTimeout(resolve, 350));
        return [...document.querySelectorAll(item.table + ' tbody [' + item.attribute + ']')].map(button => button.getAttribute(item.attribute));
      }, item);
      assert.deepEqual(filtered, [item.prefix + 'b'], item.name + ' existing search still works');
    }
    assert.equal(await evaluate(() => {
      state.firebase = null; stopRealtimeSync();
      return Object.entries(window.originalSortFixtureOrders).every(([key, ids]) => JSON.stringify(data[key].map(row => row.id)) === JSON.stringify(ids));
    }), true, 'Rendering never rewrites saved array order');
    safeWrite(1, 'PASS: All seven real desktop tables sort A–Z by displayed name, keep correct action IDs, retain search, and leave saved data order unchanged. Synthetic records only; external requests blocked.\n');
  } finally { if (!win.isDestroyed()) win.destroy(); }
}).then(() => app.quit()).catch(error => { safeWrite(2, String(error.stack || error) + '\n'); app.exit(1); });
