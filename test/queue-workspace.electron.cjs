// Real workspace regression, synthetic data only and no network access.
const { app, BrowserWindow } = require("electron");
require("./electron-test-lifecycle.cjs").installTestLifecycle(app);
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
app.disableHardwareAcceleration();
app.whenReady().then(async () => {
  const win = new BrowserWindow({ show: false, width: 1280, height: 940,
    webPreferences: { sandbox: true, contextIsolation: true, nodeIntegration: false, backgroundThrottling: false, offscreen: true, partition: "queue-workspace-test-" + process.pid } });
  win.webContents.session.webRequest.onBeforeRequest((details, cb) => cb({ cancel: !/^(file|data):/.test(details.url) }));
  try {
    await win.loadFile(path.join(__dirname, "../src/index.html"));
    const result = await win.webContents.executeJavaScript("(" + (async function () {
      const check = (value, message) => { if (!value) throw new Error(message); };
      const errors = []; window.addEventListener("error", event => errors.push(event.message));
      document.querySelector("#introSplash")?.remove();
      Object.assign(state, { screen: "app", role: "admin", page: "dashboard", filter: "all", subview: "list", search: "",
        firebase: null, formDirty: false, pendingRemoteData: null, charts: [], chartMap: {}, tvDisplayOpen: false });
      activeAccountUid = "synthetic_staff";
      Object.assign(data, { queue: [
        { id: "clinic_waiting", queueNo: "A-001", patientName: "Synthetic Clinic Patient", serviceName: "ECG", status: "waiting", floor: "1st Floor", room: "Room 101" },
        { id: "clinic_skipped", queueNo: "A-017", patientName: "Synthetic Skipped Patient", serviceName: "School Package", status: "skipped", floor: "1st Floor", room: "Room 121" },
        { id: "clinic_done", queueNo: "A-002", patientName: "Synthetic Completed Patient", serviceName: "ECG", status: "completed", floor: "1st Floor", room: "Room 101" },
        { id: "clinic_cancelled", queueNo: "A-003", patientName: "Synthetic Cancelled Patient", serviceName: "ECG", status: "cancelled", floor: "1st Floor", room: "Room 101" },
        { id: "xray_done", queueNo: "A-004", patientName: "Synthetic Xray Patient", serviceName: "X-Ray", status: "done", floor: "2nd Floor", room: "Room 201" },
        { id: "xray_cancelled", queueNo: "A-005", patientName: "Synthetic Legacy Patient", serviceName: "X-Ray", status: "canceled", floor: "2nd Floor", room: "Room 201" }],
        appointments: [{ id: "synthetic_home", patientName: "Synthetic Home Patient", serviceName: "ECG", source: "mobile", status: "pending" }],
        patients: [], medicalRecords: [], inventory: [], notifications: [{ id: "synthetic_queue_notice", userId: "desktop-staff",
          type: "queue", title: "Clinic queue updated", createdAt: Date.now(), read: false }],
        profile: { name: "Synthetic Staff" }, adminProfile: { name: "Synthetic Admin" }, staff: [], schedules: [] });
      for (const role of ["admin", "staff"]) {
        state.role = role; state.page = "dashboard"; render();
        check(document.querySelector('.nav-list [data-nav="queue"]'), role + " has Queue Monitoring");
        check(document.querySelector("#pageContent").textContent.includes("Patients in Queue"), "Dashboard queue metric restored");
        state.accessMenuOpen = false; state.appointmentsMenuOpen = false; syncWorkspaceSidebar();
        const existingContent = document.querySelector('#pageContent');
        const accessButton = document.querySelector('.nav-list [data-nav="access"]');
        if (accessButton) {
          accessButton.click();
          check(state.accessMenuOpen && document.querySelector('.access-subnav.open'), 'Account Access opens before testing the Appointments parent');
        } else state.accessMenuOpen = true; // Staff must also clear any stale Admin-only expansion state.
        document.querySelector('.nav-list [data-nav="appointments"]').click();
        check(!state.accessMenuOpen && !document.querySelector('.access-subnav.open') && (!accessButton || accessButton.getAttribute('aria-expanded') === 'false'), 'Clicking Appointments closes Account Access immediately');
        check(state.appointmentsMenuOpen && document.querySelector('.appointments-subnav.open') && document.querySelector('[data-nav="appointments"]').getAttribute('aria-expanded') === 'true', 'The Appointments submenu opens normally');
        check(document.querySelector('#pageContent') === existingContent && state.page === 'dashboard', 'Expanding a sidebar menu preserves the current workspace content');
        document.querySelector('.nav-list [data-nav="appointments"]').click();
        check(!state.appointmentsMenuOpen && !document.querySelector('.appointments-subnav.open'), 'The Appointments parent can still close its own submenu');
        document.querySelector('.nav-list [data-nav="queue"]').click();
        document.querySelector('.nav-list [data-queue-view="ongoing"]').click();
        check(state.page === "queue" && state.filter === "ongoing", "Real ongoing queue navigation");
        check(document.querySelector('.page-heading h1').textContent === 'Ongoing Queue', 'Ongoing Queue replaces the generic top-bar title');
        check(!document.querySelector('#pageContent .queue-section-head, #pageContent .queue-view-tabs'), 'Queue title is not repeated inside the content');
        check(!document.querySelector('[data-queue-add-patient] i,[data-queue-add-patient] svg,[data-tv-display] i,[data-tv-display] svg'), 'Add Patient and TV Display launchers are text-only');
        check(document.querySelector('[data-queue-add-patient]').textContent === 'Add Patient' && document.querySelector('[data-tv-display]').textContent === 'TV Display', 'Queue launcher labels remain clear');
        document.querySelector('[data-queue-add-patient]').click();
        check(document.querySelector('#queueAddForm'), 'Right-aligned Add Patient still opens the existing queue form'); closeModal();
        check(document.querySelector('[data-queue-manage="clinic_waiting"]'), "Waiting patient is manageable");
        check(!document.querySelector('[data-queue-manage="clinic_skipped"]') && !document.querySelector('.queue-table tbody').textContent.includes('Synthetic Skipped Patient'), 'Skipped entry and its Manage button are absent from Ongoing Queue');
        check(data.queue.find(row => row.id === 'clinic_skipped')?.status === 'skipped', 'Existing skipped record remains saved without a status conversion');
        document.querySelector('[data-queue-manage="clinic_waiting"]').click();
        check(document.querySelector('[data-queue-status="clinic_waiting"]'), "Manage panel has status actions");
        check(!document.querySelector('.queue-detail-modal [data-queue-detail-pdf]'), 'Ongoing Queue details omit PDF export');
        check([...document.querySelectorAll('.queue-modal-footer-actions [data-queue-status]')].map(button => button.textContent.trim()).join('|') === 'Call Patient|Cancel Queue', 'Waiting actions stay on the left with Skip removed');
        check(!document.querySelector('.queue-modal-footer-actions i,.queue-modal-footer-actions svg'), 'Queue actions are text-only');
        closeModal();
        document.querySelector('.nav-list [data-queue-view="history"]').click();
        check(state.filter === "history" && document.querySelector("#pageContent").textContent.includes("Synthetic Completed Patient"), "Queue History restored");
        check(document.querySelector('.page-heading h1').textContent === 'Queue History', 'Switching queue views updates the top title in place');
        check(!document.querySelector('.queue-stats, .queue-page-actions, [data-queue-add-patient], [data-tv-display]'), 'History removes all pictured summary cards and operational controls');
        check([...document.querySelector('#queueHistoryStatus').options].map(option => option.value).join('|') === 'all|completed|cancelled', 'History has only All statuses, Completed and Cancelled');
        check([...document.querySelector('#queueHistoryService').options].map(option => option.value).join('|') === 'all|ECG|X-Ray', 'Services are listed once each rather than grouped or duplicated');
        const selectFilter = (id, value) => { const select = document.querySelector(id); select.value = value; select.dispatchEvent(new Event('change', { bubbles: true })); };
        selectFilter('#queueHistoryStatus', 'cancelled');
        check(document.querySelectorAll('.queue-history-table [data-queue-manage]').length === 2, 'Cancelled filter includes both saved status spellings');
        selectFilter('#queueHistoryService', 'X-Ray');
        check(document.querySelectorAll('.queue-history-table [data-queue-manage]').length === 1 && document.querySelector('[data-queue-manage="xray_cancelled"]'), 'Status and service filters combine without changing the Queue History route');
        const search = document.querySelector('#queueHistorySearch'); search.value = 'A-005'; search.focus(); search.setSelectionRange(5, 5); search.dispatchEvent(new Event('input', { bubbles: true }));
        await new Promise(resolve => setTimeout(resolve, 240));
        check(document.querySelector('[data-queue-manage="xray_cancelled"]') && document.activeElement.id === 'queueHistorySearch' && document.activeElement.selectionStart === 5, 'Search filters queue numbers and keeps input focus and cursor');
        const emptySearch = document.querySelector('#queueHistorySearch'); emptySearch.value = 'no matching patient'; emptySearch.dispatchEvent(new Event('input', { bubbles: true }));
        await new Promise(resolve => setTimeout(resolve, 240));
        check(document.querySelector('.queue-history-table').textContent.includes('No matching completed or cancelled') && document.querySelector('#queueHistoryService').options.length === 3, 'Empty filtered results retain the full service dropdown');
        document.querySelector('.nav-list [data-queue-view="ongoing"]').click();
        check(state.search === '' && state.queueHistoryStatusFilter === 'all' && state.queueHistoryServiceFilter === 'all' && document.querySelector('.queue-stats'), 'Returning to Ongoing Queue clears history filters and keeps its controls/cards');
        state.firebase = { uid: "synthetic-tv-" + role, desktopTwoFactor: true }; startDesktopIdleTimer({ verified: true });
        document.querySelector("[data-tv-display]").click();
        check(state.tvDisplayOpen && document.querySelector(".tv-display"), "TV Display restored");
        check(!desktopIdleGuard.active, "Public TV does not use staff inactivity lock");
        document.querySelector("[data-exit-tv]").click();
        check(!state.tvDisplayOpen && state.screen === "app" && !app.inert && desktopIdleGuard.active, "Short TV exit returns without PIN for " + role);
        // Expired exit and actual PIN submission are covered by the TV-control
        // and idle-lock tests; normal queue navigation stays available here.
        desktopIdleGuard.stop(); state.firebase = null;
      }
      const originalProfile = { ...data.profile };
      data.profile = { ...data.profile, accountRole: "staff", accountType: "Doctor", name: "Synthetic Doctor" };
      Object.assign(state, { role: "staff", page: "queue", filter: "ongoing", firebase: null, formDirty: false });
      check(desktopWorkspaceRole() === "doctor", "Saved Doctor type is recognized under the staff sign-in role");
      renderAtWorkspaceTop();
      check(!document.querySelector('.queue-page-actions, [data-queue-add-patient], [data-tv-display]'), "Doctor queue hides both tools without an empty toolbar");
      check(document.querySelector('.queue-stats') && document.querySelector('[data-queue-manage="clinic_waiting"]'), "Doctor queue monitoring and existing Manage actions remain available");
      state.firebase = { uid: "synthetic-doctor" };
      for (const attribute of ["data-queue-add-patient", "data-tv-display"]) {
        const stale = document.createElement("button"); stale.setAttribute(attribute, ""); document.querySelector("#pageContent").append(stale); stale.click(); stale.remove();
      }
      check(!document.querySelector('#queueAddForm, .tv-display') && !state.tvDisplayOpen, "Stale doctor tool clicks cannot open Add Patient or TV Display");
      data.profile = originalProfile; state.firebase = null;
      check(visibleNotifications().some(row => row.id === "synthetic_queue_notice"), "Queue notifications restored");
      check(notificationDestinationPage(data.notifications[0]) === "queue", "Queue notices open the queue");
      appointmentDestinationDialog("synthetic_home", "confirmed");
      check(!document.querySelector("#appointmentDestinationFloor") && !document.querySelector("#appointmentDestinationRoom"), "Home approval has no clinic destination fields");
      check(document.querySelector('[data-confirm="appointmentApprove"]'), "Home approval action remains usable");
      closeModal();
      state.firebase = { uid: "synthetic_staff", idToken: "synthetic-token", refreshToken: "synthetic-refresh", expiresAt: Date.now() + 3600000,
        desktopTwoFactor: true, desktopDeviceId: "synthetic-device", desktopSessionId: "synthetic-session", role: "staff" };
      persistFirebaseSession(state.firebase); persistAppSession("staff"); startDesktopIdleTimer({ verified: true }); persistViewState(); saveLocalData();
      state.firebase = null; stopRealtimeSync();
      check(!errors.length, errors.join("; "));
      return { errors: errors.length, roles: 2 };
    }).toString() + ")()");
    assert.equal(result.errors, 0); assert.equal(result.roles, 2);
    await new Promise(resolve => { win.webContents.once("did-finish-load", resolve); win.webContents.reload(); });
    const reloaded = await win.webContents.executeJavaScript("({ screen: state.screen, page: state.page, filter: state.filter, queue: data.queue.map(row => ({id:row.id,status:row.status})), hasManage: Boolean(document.querySelector('[data-queue-manage=\"clinic_waiting\"]')) })");
    assert.equal(reloaded.screen === "app" && reloaded.page === "queue" && reloaded.hasManage, true, "F5 restores the queue: " + JSON.stringify(reloaded));
    await win.webContents.executeJavaScript("document.querySelector('#introSplash')?.remove(); state.firebase = null; stopRealtimeSync(); new Promise(resolve => setTimeout(resolve, 100))");
    const output = path.join(__dirname, "../out/queue-workspace-qa"); fs.mkdirSync(output, { recursive: true });
    fs.writeFileSync(path.join(output, "queue-restored.png"), (await win.webContents.capturePage()).toPNG());
    for (const role of ['admin', 'staff']) for (const width of [1280, 860, 390]) for (const theme of ['light', 'dark']) for (const view of ['ongoing', 'history']) {
      win.setContentSize(width, 940);
      const layout = await win.webContents.executeJavaScript('(' + (async ({ role, theme, view }) => {
        Object.assign(state, { role, page: 'queue', filter: view, subview: 'list', search: '', formDirty: false, firebase: null }); renderAtWorkspaceTop();
        document.documentElement.dataset.theme = theme; await document.fonts.ready;
        await new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)));
        const row = document.querySelector('.queue-page-actions'), rowBox = row?.getBoundingClientRect(), rowStyle = row ? getComputedStyle(row) : null;
        const buttons = row ? [...row.querySelectorAll('button')] : [], boxes = buttons.map(button => button.getBoundingClientRect());
        const history = view === 'history', toolbar = document.querySelector('.queue-history-toolbar'), toolbarBox = toolbar?.getBoundingClientRect();
        const fields = toolbar ? [...toolbar.querySelectorAll('input, select')] : [];
        const heading = document.querySelector('.page-heading h1'), titleBox = heading.getBoundingClientRect(), bell = document.querySelector('.notification-btn').getBoundingClientRect();
        return {
          selectedTitle: heading.textContent === (view === 'history' ? 'Queue History' : 'Ongoing Queue') && heading.title === heading.textContent,
          headingFits: heading.scrollWidth <= heading.clientWidth + 1 && titleBox.right <= bell.left && titleBox.bottom <= document.querySelector('.topbar').getBoundingClientRect().bottom,
          noRectangle: history ? !row : !row.classList.contains('toolbar') && rowStyle.backgroundColor === 'rgba(0, 0, 0, 0)' && rowStyle.boxShadow === 'none' && rowStyle.borderTopWidth === '0px' && rowStyle.backdropFilter === 'none' && rowStyle.paddingTop === '0px',
          rightAligned: history ? !buttons.length : buttons.length === 2 && Math.abs(boxes[1].right - rowBox.right) <= 1 && boxes.every(box => box.left >= rowBox.left && box.right <= rowBox.right && box.height >= 38) && boxes[0].right <= boxes[1].left,
          noDuplicates: !document.querySelector('.queue-section-head, .queue-view-tabs') && document.querySelectorAll('[data-queue-add-patient]').length === (history ? 0 : 1) && document.querySelectorAll('[data-tv-display]').length === (history ? 0 : 1),
          historyToolbarFits: !history || (fields.length === 4 && fields.every(field => { const rect = field.getBoundingClientRect(), label = field.labels[0]?.getBoundingClientRect(); return rect.height === 38 && rect.width > 0 && rect.left >= toolbarBox.left && rect.right <= toolbarBox.right && label && rect.top >= label.bottom; })),
          historyToolbarCompact: !history || (getComputedStyle(toolbar).paddingTop === '10px' && getComputedStyle(toolbar).columnGap === '10px' && toolbarBox.height < (innerWidth > 900 ? 100 : innerWidth > 500 ? 180 : 330) && fields.every(field => field.getBoundingClientRect().top - field.labels[0].getBoundingClientRect().bottom <= 7)),
          historyOneRowOnDesktop: !history || innerWidth <= 900 || Math.max(...fields.map(field => field.getBoundingClientRect().bottom)) - Math.min(...fields.map(field => field.getBoundingClientRect().bottom)) < 1,
          historyStartsAtExportsAndFilters: !history || (() => { const exports = document.querySelector('.queue-history-export-actions'), content = document.querySelector('#pageContent'); return !document.querySelector('.queue-stats') && exports?.querySelectorAll('[data-queue-history-export]').length === 2 && exports.nextElementSibling === toolbar && Math.abs(exports.getBoundingClientRect().top - content.getBoundingClientRect().top - parseFloat(getComputedStyle(content).paddingTop)) < 1 && toolbarBox.top >= exports.getBoundingClientRect().bottom; })(),
          noOuterOverflow: document.documentElement.scrollWidth <= innerWidth,
          queuePreserved: Boolean(document.querySelector(view === 'history' ? '.queue-history-table [data-queue-manage="clinic_done"]' : '[data-queue-manage="clinic_waiting"]')),
        };
      }).toString() + ')(' + JSON.stringify({ role, theme, view }) + ')');
      for (const [name, okay] of Object.entries(layout)) assert.equal(okay, true, name + ' for ' + role + ' ' + view + ' at ' + width + 'px ' + theme);
      if (role === 'admin') {
        await new Promise(resolve => setTimeout(resolve, 180));
        fs.writeFileSync(path.join(output, `queue-${view}-${width}-${theme}.png`), (await win.webContents.capturePage()).toPNG());
      }
    }
    await win.webContents.executeJavaScript(`(() => {
      data.queue = Array.from({length:30},(_,i)=>({id:'history-size-'+i,queueNo:'A-'+String(i+1).padStart(3,'0'),patientName:'Synthetic History Patient '+i,serviceName:'ECG',status:i%2?'completed':'cancelled',floor:'1st Floor',room:'Room 101'}));
      Object.assign(state,{role:'admin',page:'queue',filter:'history',search:'',queueHistoryStatusFilter:'all',queueHistoryServiceFilter:'all',firebase:null,formDirty:false});
    })()`);
    for (const width of [1280,860,390]) for (const theme of ['light','dark']) {
      win.setContentSize(width,940);
      const size = await win.webContents.executeJavaScript('(' + (async theme => {
        renderAtWorkspaceTop(); document.documentElement.dataset.theme = theme; await document.fonts.ready;
        await new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve)));
        const scroll = document.querySelector('.queue-history-table .queue-table-scroll');
        const reference = document.createElement('div'); reference.className = 'table-scroll patients-scroll'; reference.style.visibility = 'hidden';
        reference.append(scroll.querySelector('table').cloneNode(true)); document.querySelector('#pageContent').append(reference);
        const style = getComputedStyle(scroll), referenceStyle = getComputedStyle(reference);
        const sameReference = Math.abs(scroll.getBoundingClientRect().height - reference.getBoundingClientRect().height) < 1 && ['maxHeight','scrollbarGutter','overscrollBehavior','scrollPaddingTop'].every(key=>style[key] === referenceStyle[key]);
        reference.remove(); scroll.scrollTop = scroll.scrollHeight;
        const scrollWorks = scroll.scrollHeight > scroll.clientHeight && scroll.scrollTop > 0;
        scroll.scrollTop = 0;
        return {sameReference,scrollWorks,largerHeight:Math.abs(scroll.getBoundingClientRect().height-Math.min(innerHeight*.58,540))<=1,stickyHeader:getComputedStyle(scroll.querySelector('th')).position==='sticky',noOuterOverflow:document.documentElement.scrollWidth<=innerWidth};
      }).toString()+')('+JSON.stringify(theme)+')');
      for(const [name,okay] of Object.entries(size)) assert.equal(okay,true,name+' at '+width+'px '+theme);
      await new Promise(resolve=>setTimeout(resolve,150));
      fs.writeFileSync(path.join(output,`queue-history-expanded-${width}-${theme}.png`),(await win.webContents.capturePage()).toPNG());
    }
    for (const width of [1280, 860, 390]) for (const theme of ['light', 'dark']) {
      win.setContentSize(width, 940);
      const layout = await win.webContents.executeJavaScript('(' + (async theme => {
        Object.assign(data.profile, { accountRole: 'staff', accountType: 'Doctor', name: 'Synthetic Doctor' });
        data.queue = [{ id: 'doctor-visible', queueNo: 'A-001', patientName: 'Synthetic Queue Patient', serviceName: 'ECG', status: 'waiting', floor: '1st Floor', room: 'Room 101' }];
        Object.assign(state, { screen: 'app', role: 'staff', page: 'queue', filter: 'ongoing', firebase: null, formDirty: false });
        renderAtWorkspaceTop(); document.documentElement.dataset.theme = theme;
        await document.fonts.ready; await new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)));
        return { doctor: desktopWorkspaceRole() === 'doctor', noTools: !document.querySelector('.queue-page-actions, [data-queue-add-patient], [data-tv-display]'), startsWithMetrics: document.querySelector('#pageContent').firstElementChild.classList.contains('queue-stats'), queueVisible: !!document.querySelector('[data-queue-manage="doctor-visible"]'), noOuterOverflow: document.documentElement.scrollWidth <= innerWidth };
      }).toString() + ')(' + JSON.stringify(theme) + ')');
      for (const [name, okay] of Object.entries(layout)) assert.equal(okay, true, 'Doctor ' + name + ' at ' + width + 'px ' + theme);
      fs.writeFileSync(path.join(output, `queue-doctor-${width}-${theme}.png`), (await win.webContents.capturePage()).toPNG());
    }
    console.log("PASS: Doctor queue hides Add Patient/TV Display and blocks stale clicks, with unchanged monitoring at 1280/860/390px in light/dark themes. Admin/Staff queue, management, history, TV display, queue notices, home-service approval and F5 restoration remain usable. No live data/network.");
    console.log('PASS: Appointments parent closes Account Access; Queue History matches the Patient Accounts height/scroll sizing, with sticky headings across 1280/860/390px and light/dark themes.');
    console.log('PASS: Queue History replaces summary/actions with search, Completed/Cancelled status and individual service filters. Filters combine, preserve focus and retain legacy statuses. Ongoing controls and both queue titles remain intact at 1280/860/390px in light/dark themes for Admin/Staff.');
  } finally { if (!win.isDestroyed()) win.destroy(); }
}).then(() => app.quit()).catch(error => { console.error(error); app.exit(1); });
