"use strict";
const { app, BrowserWindow } = require('electron'), assert = require('node:assert/strict'), fs = require('node:fs'), path = require('node:path');
const { installTestLifecycle, safeWrite } = require('./electron-test-lifecycle.cjs');
installTestLifecycle(app); app.disableHardwareAcceleration();
const output = path.join(__dirname, '../out/select-arrows-qa'); fs.mkdirSync(output, { recursive: true });
app.whenReady().then(async () => {
  const win = new BrowserWindow({ show: false, width: 1280, height: 920, webPreferences: { sandbox: true, contextIsolation: true, nodeIntegration: false, backgroundThrottling: false, offscreen: true, partition: 'select-arrows-offline-' + process.pid } });
  win.webContents.session.webRequest.onBeforeRequest((details, done) => done({ cancel: !/^(file|data):/.test(details.url) }));
  const evaluate = (fn, value) => win.webContents.executeJavaScript('(' + fn.toString() + ')(' + JSON.stringify(value) + ')');
  try {
    await win.loadFile(path.join(__dirname, '../src/index.html'));
    await win.webContents.insertCSS('*,*::before,*::after{transition:none!important;animation:none!important}');
    await evaluate(() => {
      document.querySelector('#introSplash')?.remove(); stopRealtimeSync(); scheduleRealtimePoll = () => {};
      renewSecureDesktopSession = async () => {}; loadFirebaseData = async () => false;
      Object.assign(state, { screen: 'app', role: 'admin', page: 'patients', filter: 'all', subview: 'list', selectedId: null, formDirty: false, search: '', charts: [], chartMap: {}, pendingRemoteData: null, syncGeneration: 1, firebase: { uid: 'synthetic-admin', idToken: 'fake', expiresAt: Date.now() + 3600000 } });
      Object.assign(data, { patients: [{ id: 'PAT-QA', userId: 'synthetic-patient', name: 'Synthetic Patient', email: 'patient@example.test', status: 'active' }],
        queue: [{ id: 'qa-ticket', queueNo: 'A-001', patientName: 'Synthetic Patient', serviceName: 'Complete Laboratory', status: 'completed' }],
        services: [], appointments: [], medicalRecords: [], inventory: [], staff: [], schedules: [], transactions: [], auditLogs: [], notifications: [], profile: { name: 'Synthetic Admin' }, adminProfile: { name: 'Synthetic Admin' } });
      window.__checkSelectArrows = () => {
        const fields = [...document.querySelectorAll('select')].filter(node => node.getClientRects().length);
        return fields.map(node => {
          const style = getComputedStyle(node), rect = node.getBoundingClientRect(), label = node.closest('.account-floating-field')?.querySelector('label');
          return { id: node.id || node.name || node.dataset.systemLogFilter || 'filter',
            arrow: style.appearance === 'none' && style.backgroundImage.includes('data:image/svg+xml') && style.backgroundRepeat === 'no-repeat' && style.backgroundSize === '14px 14px',
            position: style.backgroundPosition.includes('14px') && /(?:50%|center)/.test(style.backgroundPosition),
            spacing: parseFloat(style.paddingRight) === 42 && rect.width > 42,
            labelFits: !label || label.getBoundingClientRect().right <= rect.right - 30,
            noDuplicate: !['""', "''"].includes(getComputedStyle(node.parentElement, '::after').content),
            visible: rect.left >= 0 && rect.right <= innerWidth && rect.width <= node.parentElement.getBoundingClientRect().width + 2 };
        });
      };
    });
    const screens = [
      { name: 'patient-accounts', page: 'patients', noDropdowns: true }, { name: 'clinic-accounts', page: 'accounts' },
      { name: 'clinic-account-form', page: 'accounts', subview: 'form' },
      { name: 'patient-record-form', page: 'records', subview: 'add' },
      { name: 'queue-history', page: 'queue', filter: 'history' },
      { name: 'appointments', page: 'appointments' }, { name: 'inventory', page: 'inventory' },
      { name: 'medicine-form', page: 'inventory', subview: 'form' },
      { name: 'system-logs', page: 'logs' }, { name: 'queue-add', page: 'queue', modal: true },
    ];
    let total = 0;
    for (const width of [1280, 860, 390]) for (const theme of ['light', 'dark']) {
      win.setContentSize(width, 920);
      for (const screen of screens) {
        const rows = await evaluate(async ({ screen, theme }) => {
          closeModal(); Object.assign(state, { page: screen.page, subview: screen.subview || 'list', filter: screen.filter || 'all', selectedId: null, formDirty: false, search: '', medicalRecordsView: 'patients', appointmentView: 'mobile', theme });
          render(); if (screen.modal) queueAddPatientDialog();
          // The app intentionally forces light mode; exercise retained dark
          // styles directly without changing that production preference.
          document.documentElement.dataset.theme = theme;
          document.documentElement.style.colorScheme = theme;
          await document.fonts.ready; await new Promise(resolve => setTimeout(resolve, 35));
          const rows = window.__checkSelectArrows();
          return rows.map(row => ({ ...row, theme: getComputedStyle(document.documentElement).getPropertyValue('--select-chevron').includes(theme === 'dark' ? 'bff4eb' : '102d33') }));
        }, { screen, theme });
        if (screen.noDropdowns) assert.equal(rows.length, 0, 'Tabbed filters remain unchanged on ' + screen.name);
        else assert.ok(rows.length, 'Expected dropdowns on ' + screen.name);
        for (const row of rows) for (const [key, value] of Object.entries(row)) if (key !== 'id') assert.equal(value, true, `${screen.name} ${width} ${theme}: ${row.id} ${key}`);
        total += rows.length;
        if (width !== 860 && ['queue-add', 'clinic-account-form', 'system-logs', 'patient-accounts'].includes(screen.name)) fs.writeFileSync(path.join(output, `${screen.name}-${width}-${theme}.png`), (await win.webContents.capturePage()).toPNG());
      }
    }
    await evaluate(async () => {
      closeModal();
      showModal({ title: 'Synthetic dropdown checks', body: '<label for="qaNativeSelect">Selection</label><select id="qaNativeSelect"><option>First</option><option>Second</option><option>Third</option></select><select aria-label="Multiple" multiple><option>A</option><option>B</option></select><select aria-label="List" size="3"><option>A</option><option>B</option></select>' });
      await new Promise(requestAnimationFrame);
      document.querySelector('#qaNativeSelect').focus();
    });
    win.webContents.focus();
    await win.webContents.sendInputEvent({ type: 'keyDown', keyCode: 'End' });
    await win.webContents.sendInputEvent({ type: 'keyUp', keyCode: 'End' });
    assert.equal(await evaluate(() => document.querySelector('#qaNativeSelect').selectedIndex), 2, 'Native keyboard selection remains functional');
    assert.equal(await evaluate(() => [...document.querySelectorAll('select[multiple],select[size="3"]')].every(node => getComputedStyle(node).appearance !== 'none' && getComputedStyle(node).backgroundImage === 'none')), true, 'Listboxes do not gain a dropdown arrow');
    win.webContents.setZoomFactor(1.25);
    assert.equal(await evaluate(() => window.__checkSelectArrows().filter(row => row.id === 'qaNativeSelect').every(row => row.position && row.spacing)), true, 'Arrow remains fixed at 125 percent zoom');
    win.webContents.debugger.attach('1.3');
    await win.webContents.debugger.sendCommand('Emulation.setEmulatedMedia', { features: [{ name: 'forced-colors', value: 'active' }] });
    assert.equal(await evaluate(() => { const style = getComputedStyle(document.querySelector('#qaNativeSelect')); return style.appearance === 'auto' && style.backgroundImage === 'none'; }), true, 'High contrast restores the native arrow');
    win.webContents.debugger.detach();
    await evaluate(() => { closeModal(); state.firebase = null; stopRealtimeSync(); clearTimeout(formDraftSaveTimer); });
    safeWrite(1, `PASS: ${total} dropdown checks across 10 screens, 3 widths and both themes; single aligned arrows, text/label spacing, keyboard selection, listboxes, zoom and high contrast. Synthetic data only; external network blocked.\nQA output: ${output}\n`);
  } finally { if (!win.isDestroyed()) win.destroy(); }
}).then(() => app.quit()).catch(error => { safeWrite(2, String(error.stack || error) + '\n'); app.exit(1); });
