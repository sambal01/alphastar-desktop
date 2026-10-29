const { app, BrowserWindow } = require('electron');
require('./electron-test-lifecycle.cjs').installTestLifecycle(app);
const fs = require('node:fs'), path = require('node:path'), assert = require('node:assert/strict');
app.disableHardwareAcceleration();
app.whenReady().then(async () => {
  const win = new BrowserWindow({ show: false, width: 1280, height: 940, webPreferences: { sandbox: true, contextIsolation: true, nodeIntegration: false, backgroundThrottling: false, offscreen: true, partition: 'home-service-appointments-test-' + process.pid } });
  win.webContents.session.webRequest.onBeforeRequest((details, callback) => callback({ cancel: !/^(file|data):/.test(details.url) }));
  const evaluate = (fn, value) => win.webContents.executeJavaScript('Promise.resolve().then(() => (' + fn.toString() + ')(' + JSON.stringify(value) + ')).catch(error => { throw new Error(error.stack); })');
  const output = path.join(__dirname, '../out/home-service-appointments-qa'); fs.mkdirSync(output, { recursive: true });
  try {
    await win.loadFile(path.join(__dirname, '../src/index.html'));
    await evaluate(() => {
      document.querySelector('#introSplash')?.remove();
      Object.assign(state, { screen: 'app', role: 'admin', page: 'appointments', appointmentView: 'mobile', appointmentListView: 'ongoing', appointmentDateMode: 'all', appointmentDateFilter: '', appointmentBookedFilter: '', appointmentStatusFilter: 'all', appointmentServiceFilter: 'all', appointmentDoctorFilter: 'all', appointmentSourceFilter: 'all', appointmentsMenuOpen: true, formDirty: false, search: '', firebase: null, pendingRemoteData: null });
      const check = (value, message) => { if (!value) throw new Error(message); };
      const names = ['Vaccination Services', 'Check-Up Bata-Matanda', 'Anti-Rabies Vaccine', 'Anti-Tetanus Toxoid'];
      const booking = (id, serviceName, extra = {}) => ({ id, recordKey: id, userId: 'synthetic-patient', patientName: 'Synthetic Patient', patientNo: 'PAT-TEST', bookingSource: 'mobile', serviceName, status: 'pending', date: todayISO, startTime: '09:00', endTime: '10:00', time: '09:00', appointmentNumber: 'APT-' + id, ...extra });
      const rows = names.map((name, index) => booking('current-' + index, name));
      rows.push(booking('older-home', 'Older Home Package'), booking('explicit-home', names[0], { bookingSource: 'desktop', visitType: 'home_service' }), booking('clinic-only', 'ECG', { bookingSource: 'desktop', visitType: 'clinic' }), booking('website', 'Website Service', { bookingSource: 'website' }), booking('deleted', 'Removed Home Service', { deletedAt: '2026-10-21' }), booking('finished', names[0], { status: 'completed' }));
      rows.push(booking('expired-booking', names[1], { status: 'expired' }), booking('cancelled-booking', names[2], { status: 'cancelled' }), booking('legacy-no-show', names[3], { status: 'no_show' }));
      Object.assign(data, { appointments: rows, services: mobileHomeServiceOffers.map((offer, index) => ({ service_id: offer.id, service_name: offer.name, status: index === 3 ? 'inactive' : 'active' })), patients: [{ userId: 'synthetic-patient', name: 'Current Synthetic Patient', id: 'PAT-TEST', address: 'Fictional home address', contact: '09990000000' }], staff: [], adminProfile: { name: 'Synthetic Admin' }, profile: { name: 'Synthetic Staff' } });
      window.__homeQa = { check, names, booking, rows };
      render();
      check(document.querySelector('.page-heading h1').textContent === 'Home Service Appointments' && !document.querySelector('.appointment-page-head'), 'Home-service title is in the top bar without a duplicate page heading');
      check(document.querySelector('[data-appointment-section="mobile"]').textContent === 'Home Service Appointments', 'Workspace menu identifies home service');
      check(!document.querySelector('.appointment-summary-grid, .home-service-offers'), 'Home Service Appointments removes the summary cards and mobile-service offer panel');
      check([...document.querySelector('#homeAppointmentServiceFilter').options].map(option => option.value).join('|') === ['all', ...names].join('|'), 'The Home-service offer dropdown contains exactly the four mobile offers plus All services');
      check(document.querySelectorAll('.home-service-appointments-table tbody [data-appointment-view]').length === 6, 'Only active mobile/explicit home bookings are listed');
      check(!/clinic-only|Website Service|Removed Home Service/.test(document.querySelector('.home-service-appointments-table').textContent), 'Clinic, website and removed records stay separate');
      check(/9:00 AM - 10:00 AM/.test(document.querySelector('.home-service-appointments-table').textContent), 'Time columns include the complete booked range');
      for (const [index, name] of names.entries()) {
        const select = document.querySelector('#homeAppointmentServiceFilter'); select.value = name; select.dispatchEvent(new Event('change', { bubbles: true }));
        check(document.querySelectorAll('.home-service-appointments-table tbody [data-appointment-view]').length === (index === 0 ? 2 : 1) && document.querySelector('[data-appointment-view="current-' + index + '"]'), 'The ' + name + ' dropdown option filters the correct ongoing requests');
      }
      state.appointmentServiceFilter = 'Older Home Package'; render();
      check(state.appointmentServiceFilter === 'all' && document.querySelector('[data-appointment-view="older-home"]'), 'A saved legacy service filter resets to All services without hiding older bookings');
      state.search = 'Older Home Package'; render();
      check(document.querySelectorAll('.home-service-appointments-table tbody [data-appointment-view]').length === 1 && document.querySelector('[data-appointment-view="older-home"]'), 'Older bookings remain searchable without adding a fifth offer');
      state.search = ''; render();
      document.querySelector('[data-appointment-view="current-0"]').click();
      check(document.querySelector('.appointment-detail-modal').textContent.includes('Fictional home address'), 'Home detail includes the account-linked current profile address');
      document.querySelector('.appointment-detail-modal [data-close-modal]').click();
      state.appointmentStatusFilter = 'pending'; render();
      document.querySelector('[data-appointment-section="history"]').click();
      check(document.querySelector('.page-heading h1').textContent === 'Home Service History' && !document.querySelector('.appointment-page-head') && document.querySelectorAll('.home-service-appointments-table tbody [data-appointment-view]').length === 4, 'History resets a stale active filter and preserves completed, expired, cancelled and legacy no-show records');
      check(!document.querySelector('.appointment-summary-grid, .home-service-offers'), 'History removes both summary cards and the mobile home-service offers panel');
      check([...document.querySelector('#homeAppointmentStatusFilter').options].map(option => option.value).join('|') === 'all|completed|expired|cancelled', 'History offers only the three final status filters plus All statuses');
      for (const [status, id] of [['completed', 'finished'], ['expired', 'expired-booking'], ['cancelled', 'cancelled-booking']]) {
        const statusSelect = document.querySelector('#homeAppointmentStatusFilter'); statusSelect.value = status; statusSelect.dispatchEvent(new Event('change', { bubbles: true }));
        check(document.querySelectorAll('.home-service-appointments-table tbody [data-appointment-view]').length === 1 && document.querySelector('[data-appointment-view="' + id + '"]'), 'The ' + status + ' status selects its exact saved booking');
      }
      state.appointmentStatusFilter = 'expired'; render();
      document.querySelector('[data-appointment-section="mobile"]').click();
      check(state.appointmentStatusFilter === 'all' && !document.querySelector('.appointment-summary-grid, .home-service-offers') && document.querySelector('#homeAppointmentServiceFilter').options.length === 5, 'Returning to ongoing resets the history-only filter and preserves the clean four-offer layout');
      const search = document.querySelector('[data-search]'); search.value = 'APT-current-2'; search.dispatchEvent(new Event('input', { bubbles: true }));
      return new Promise(resolve => setTimeout(() => {
        check(document.querySelectorAll('.home-service-appointments-table tbody [data-appointment-view]').length === 1, 'Appointment references remain searchable');
        state.search = ''; render(); resolve();
      }, 300));
    });
    for (const role of ['admin', 'staff']) for (const width of [1280, 1101, 860, 390]) for (const theme of ['light', 'dark']) {
      win.setContentSize(width, 940);
      const result = await evaluate(async ({ role, theme }) => {
        const q = window.__homeQa;
        state.bookingSchedule = { owner: '', serviceName: q.names[0], date: bookingScheduleToday(), rows: [], loadedKey: bookingScheduleToday() + '::' + q.names[0], loading: false, saving: false, dirty: false, notice: '', error: '' };
        for (const [view, title] of [['mobile', 'Home Service Appointments'], ['history', 'Home Service History'], ...(role === 'admin' ? [['slots', 'Edit Appointment Schedule']] : [])]) {
          state.role = role; state.appointmentView = view === 'history' ? 'mobile' : view; state.appointmentListView = view === 'history' ? 'history' : 'ongoing';
          renderAtWorkspaceTop(); document.documentElement.dataset.theme = theme; await document.fonts.ready;
          await new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)));
          const heading = document.querySelector('.page-heading h1'), titleBox = heading.getBoundingClientRect(), headerBox = document.querySelector('.topbar').getBoundingClientRect();
          const bellBox = document.querySelector('.notification-btn').getBoundingClientRect(), profileBox = document.querySelector('.topbar-profile').getBoundingClientRect();
          q.check(heading.textContent === title && heading.title === title, 'Correct top-bar title for ' + view + ' and ' + role);
          q.check(heading.scrollWidth <= heading.clientWidth + 1 && titleBox.width > 0 && titleBox.left >= headerBox.left && titleBox.right <= bellBox.left && titleBox.bottom <= headerBox.bottom && profileBox.right <= headerBox.right, 'The entire ' + view + ' title fits without overlapping header actions at ' + innerWidth + 'px');
          q.check(!document.querySelector('.appointment-page-head, #serviceSlotScheduleForm .card-header') && !/Requests from Alphastar Mobile\. Clinic staff confirm each home visit\.|Set mobile booking times and capacity/.test(document.querySelector('#pageContent').textContent), 'Repeated appointment headings and descriptions are removed');
          if (view === 'slots') q.check(parseFloat(getComputedStyle(document.querySelector('#serviceSlotScheduleForm > .card-body')).paddingTop) >= 16, 'Slot selectors keep even padding after their old header is removed');
          if (view !== 'slots') {
            q.check(!document.querySelector('.appointment-summary-grid, .home-service-offers'), 'Both appointment lists stay free of summary and offer panels');
            q.check([...document.querySelector('#homeAppointmentServiceFilter').options].map(option => option.value).join('|') === ['all', ...q.names].join('|'), 'Both appointment lists show only the four current offers');
            const page = document.querySelector('.appointments-page').getBoundingClientRect(), toolbar = document.querySelector('.home-service-toolbar').getBoundingClientRect();
            const firstControl = document.querySelector('.appointments-page > .system-logs-export-actions')?.getBoundingClientRect() || toolbar;
            q.check(Math.abs(firstControl.top - page.top) <= 1, 'The filters or existing history export controls start at the top without leftover panel space');
          }
          if (view === 'history') {
            q.check(!document.querySelector('.appointment-summary-grid, .home-service-offers'), 'History stays free of summary and offer cards at every viewport');
            q.check([...document.querySelector('#homeAppointmentStatusFilter').options].map(option => option.value).join('|') === 'all|completed|expired|cancelled', 'History keeps exactly its three final status choices');
            const page = document.querySelector('.appointments-page').getBoundingClientRect(), toolbar = document.querySelector('.home-service-toolbar').getBoundingClientRect();
            const exports = document.querySelector('.appointments-page > .system-logs-export-actions')?.getBoundingClientRect();
            q.check(exports ? Math.abs(exports.top - page.top) <= 1 && toolbar.top >= exports.bottom && toolbar.top - exports.bottom <= 24 : Math.abs(toolbar.top - page.top) <= 1, 'History starts at its existing export controls and filters without blank card space');
            q.check([...document.querySelectorAll('.home-service-toolbar .appointment-filter-field')].every(field => { const input = field.querySelector('input, select'), rect = input.getBoundingClientRect(); return rect.width > 0 && rect.left >= toolbar.left && rect.right <= toolbar.right + 1; }), 'History fields fit at ' + innerWidth + 'px');
          }
        }
        state.role = role; state.appointmentView = 'mobile'; state.appointmentListView = 'ongoing'; state.appointmentDateMode = 'all'; state.appointmentServiceFilter = 'all'; state.formDirty = false;
        renderAtWorkspaceTop(); document.documentElement.dataset.theme = theme; await document.fonts.ready;
        await new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)));
        const fields = [...document.querySelectorAll('.home-service-toolbar .appointment-filter-field')];
        const toolbar = document.querySelector('.home-service-toolbar').getBoundingClientRect();
        return {
          outerFits: document.documentElement.scrollWidth <= innerWidth,
          fourOffersOnly: document.querySelector('#homeAppointmentServiceFilter').options.length === 5,
          noRemovedPanels: !document.querySelector('.appointment-summary-grid, .home-service-offers'),
          equalControlHeights: fields.every(field => Math.abs(field.querySelector('input, select').getBoundingClientRect().height - 44) <= 1),
          filtersFit: fields.every(field => { const input = field.querySelector('input, select'), rect = input.getBoundingClientRect(), label = field.querySelector('label').getBoundingClientRect(); return rect.width > 0 && rect.left >= toolbar.left && rect.right <= toolbar.right + 1 && rect.top >= label.bottom; }),
          correctRole: role === 'admin' || !document.querySelector('[data-appointment-section="slots"]'),
          correctTheme: document.documentElement.dataset.theme === theme,
        };
      }, { role, theme });
      for (const [name, value] of Object.entries(result)) assert.equal(value, true, `${name} for ${role} at ${width}px ${theme}`);
      await new Promise(resolve => setTimeout(resolve, 150));
      if (role === 'admin') fs.writeFileSync(path.join(output, `home-service-${width}-${theme}.png`), (await win.webContents.capturePage()).toPNG());
      await evaluate(async () => {
        state.appointmentView = 'mobile'; state.appointmentListView = 'history'; renderAtWorkspaceTop();
        await document.fonts.ready; await new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)));
        window.__homeQa.check(document.querySelector('.page-heading h1').textContent === 'Home Service History' && !document.querySelector('.appointment-summary-grid, .home-service-offers'), 'History is rendered before its screenshot');
      });
      await new Promise(resolve => setTimeout(resolve, 150));
      if (role === 'admin') fs.writeFileSync(path.join(output, `appointment-history-${width}-${theme}.png`), (await win.webContents.capturePage()).toPNG());
    }
    await evaluate(async () => {
      const q = window.__homeQa;
      state.role = 'admin'; state.appointmentListView = 'ongoing'; state.appointmentDateMode = 'custom_range'; state.appointmentDateFrom = ''; state.appointmentDateTo = ''; render();
      q.check(document.querySelector('#appointmentDateFrom')?.labels.length === 1 && document.querySelector('#appointmentDateTo')?.labels.length === 1, 'Custom range inputs have visible associated labels');
      state.appointmentDateMode = 'all';
      data.appointments = Array.from({ length: 36 }, (_, i) => q.booking('scroll-' + i, q.names[i % 4])); render();
      const scroll = document.querySelector('.home-service-appointments-table .table-scroll'); scroll.scrollTop = scroll.scrollHeight;
      q.check(scroll.scrollHeight > scroll.clientHeight && scroll.scrollTop > 0, 'Large appointment lists scroll inside their bounded table');
      q.check(getComputedStyle(scroll.querySelector('th')).position === 'sticky', 'Table headings stay visible when scrolling');
      state.bookingSchedule = { owner: '', serviceName: q.names[0], date: bookingScheduleToday(), rows: [], loadedKey: bookingScheduleToday() + '::' + q.names[0], loading: false, saving: false, dirty: false, notice: '', error: '' };
      state.appointmentView = 'slots'; render();
      q.check(document.querySelector('.page-heading h1').textContent === 'Edit Appointment Schedule' && !document.querySelector('#serviceSlotScheduleForm .card-header'), 'Slot page has its title only at the top');
      q.check([...document.querySelector('#bookingScheduleService').options].map(option => option.textContent).join('|') === q.names.join('|'), 'Slot management uses the mobile offers, not the old clinic catalog');
      q.check(!document.querySelector('#serviceSlotScheduleForm').textContent.includes('Digital X-Ray'), 'Unrelated clinic services are not advertised as mobile offers');
      state.firebase = null; stopRealtimeSync();
    });
    console.log('PASS: Both appointment lists remove summary/offer panels, offer only the four mobile service filters, and keep equal-height controls without blank space. Filtering, older-booking search, history statuses and slots work for Admin/Staff at 1280, 1101, 860 and 390px in light/dark themes. No live data or network used.');
  } finally { if (!win.isDestroyed()) win.destroy(); }
}).then(() => app.quit()).catch(error => { console.error(error); app.exit(1); });
