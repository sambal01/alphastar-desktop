// Isolated Chromium click/layout regression: synthetic accounts, no clinic session or network.
const { app, BrowserWindow } = require("electron");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");

const source = fs.readFileSync(path.join(__dirname, "../src/app.js"), "utf8");
const reportsSource = fs.readFileSync(path.join(__dirname, "../src/js/clinic-reports-page.js"), "utf8");
const workspaceFont = fs.readFileSync(path.join(__dirname, "../src/assets/fonts/Poppins-Medium.ttf")).toString("base64");
const css = fs.readFileSync(path.join(__dirname, "../src/styles.css"), "utf8").replace("./assets/fonts/Poppins-Medium.ttf", `data:font/ttf;base64,${workspaceFont}`);
const logo = `data:image/png;base64,${fs.readFileSync(path.join(__dirname, "../src/assets/alphastar picture.png")).toString("base64")}`;
const dashboardIcon = `data:image/png;base64,${fs.readFileSync(path.join(__dirname, "../src/assets/alphastarlogo.png")).toString("base64")}`;
function functionSource(name) {
  const matches = [...source.matchAll(new RegExp(`^(?:async )?function ${name}\\(`, "gm"))];
  assert.ok(matches.length, `${name} exists`);
  const remaining = source.slice(matches.at(-1).index);
  const end = remaining.slice(1).search(/\n(?:async )?function /);
  return end < 0 ? remaining : remaining.slice(0, end + 1);
}
function clickBlock(startText, endText) {
  const start = source.indexOf(startText);
  const end = source.indexOf(endText, start + startText.length);
  assert.ok(start >= 0 && end > start, `Click handler ${startText} exists`);
  return source.slice(start, end);
}
const functions = ["defaultFilterForPage", "isAccountAccessPage", "canAccessDesktopPage", "currentAccountAccessView", "accessViewOptions", "openAccountAccess", "sidebarNavItem", "scheduleViewOptions", "queueViewOptions", "appointmentViewOptions", "renderShell", "syncWorkspaceHeading", "syncWorkspaceSidebar", "updateRenderedWorkspacePage", "renderWorkspacePageInPlace", "renderPage", "renderAccess", "renderAccounts", "renderStaffForm", "renderPatients", "profileView", "profilePhotoSource", "desktopResetIcon", "clinicAccountTypeLabel", "clinicJobTitleForAccountType", "statusBadge", "queueMetric", "confirmAction", "handleConfirm", "clinicAccountPasswordError", "updateClinicAccountPasswordRules", "clinicAccountCreationSectionError", "syncClinicAccountCreationControls", "resetClinicAccountCreationConfirmation", "confirmClinicAccountCreationSection"];

functions.push("notificationBadgeMarkup", "notificationButtonMarkup", "profileInitials");
functions.push("desktopResetPasswordRules");
functions.push("renderDashboard", "metric", "dashboardList");
functions.push("openClinicAccountCreation");
functions.push("medicalRecordsViewOptions", "workspacePageMeta", "openMedicalRecordsView");
functions.push("submitClinicAccountEditSection", "cleanStaffFormData", "validEmail", "didEmailChange");
functions.push("clinicAccountEditSecurityNames", "resetClinicAccountEditConfirmation", "confirmClinicAccountEditSection", "syncClinicAccountEditSaveState");
functions.push("renderInventory", "renderInventoryForm", "inventoryActions", "inventoryStockExportRows", "inventoryDetailDialog", "infoBlock", "infoRow");
functions.push("filteredPatientAccounts");
functions.push("desktopWorkspaceRole");
functions.push("desktopAdministratorNumbers", "desktopAccountRows", "desktopAccountPhoto", "canDeleteDesktopAccount");

app.whenReady().then(async () => {
  const testWindow = new BrowserWindow({ show: false, width: 1280, height: 900, webPreferences: { sandbox: true, contextIsolation: true, backgroundThrottling: false, partition: "account-access-regression" } });
  testWindow.webContents.session.webRequest.onBeforeRequest((details, callback) => callback({ cancel: !details.url.startsWith("data:") }));
  try {
    await testWindow.loadURL("data:text/html,<html><head><meta charset='UTF-8'></head><body><div id='app'></div><div id='modalRoot'></div></body></html>");
    const result = await testWindow.webContents.executeJavaScript(`(async () => {
      const style = document.createElement('style'); style.textContent = ${JSON.stringify(css)}; document.head.append(style);
      const app = document.querySelector('#app'), modalRoot = document.querySelector('#modalRoot');
      const admin = { id: 'ADM-0001', userId: 'synthetic-admin', accountId: 'ADM-0001', accountRole: 'admin', accountType: 'admin', name: 'Test Admin', email: 'admin@example.test', status: 'active', contact: '09123456789', address: 'Test clinic' };
      const data = { staff: [admin, { id: 'STF-0001', userId: 'synthetic-staff', accountRole: 'staff', accountType: 'staff', name: 'Test Staff', email: 'staff@example.test', status: 'active', contact: '09123456789' }, { id: 'STF-0002', userId: 'synthetic-inactive', accountRole: 'staff', accountType: 'staff', name: 'Test Staff Inactive', email: 'inactive@example.test', status: 'inactive' }], patients: [{ id: 'PAT-0001', userId: 'synthetic-patient', name: 'Test Patient', email: 'patient@example.test', contact: '09123456789', status: 'active' }] };
      const state = { screen: 'app', role: 'admin', page: 'dashboard', filter: 'all', search: '', accountTypeFilter: 'all', subview: 'list', selectedId: null, formDirty: false, firebase: { uid: 'synthetic-admin' } };
      Object.assign(data, { inventory: [], appointments: [], queue: [], schedules: [] });
      const todayISO = '2026-10-12', queueCount = () => 0, stockStatus = () => 'in_stock';
      const AlphaClinical = { month: () => todayISO.slice(0, 7) };
      let lastRenderedPage = state.page, clearedDrafts = 0;
      const esc = value => String(value ?? '').replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('"', '&quot;');
      const initials = value => value.split(' ').map(part => part[0]).join('');
      const cap = value => value[0].toUpperCase() + value.slice(1);
      const fmtDate = value => value, money = value => '₱' + Number(value).toFixed(2);
      const activeProfile = () => admin;
      const currentUser = () => ({ name: admin.name, shortName: admin.name.split(' ')[0], initials: profileInitials(admin.name), subtitle: state.role === 'admin' ? 'Administrator' : 'Staff' });
      const appLogoSrc = () => ${JSON.stringify(logo)};
      const dashboardLogoSrc = () => ${JSON.stringify(dashboardIcon)};
      // Daily graph behavior is covered by history-activity.electron.cjs.
      const renderDashboardHistoryActivity = () => '';
      const dashboardOverviewModel = () => ({ active: [], homes: [], pending: 0 });
      const AlphaDashboardOverview = { renderToday: () => '', renderPerformance: () => '', renderInventory: () => '' };
      const unreadNotifications = () => 0, screenTransitionClass = () => '';
      const profileMenuMarkup = () => '', renderTvDisplayMarkup = () => '';
      const renderQueue = renderDashboard, renderRecords = renderDashboard, renderSchedule = renderDashboard, renderAppointments = renderDashboard, renderSystemLogs = renderDashboard;
      const updateClock = () => {}, initPage = () => {}, syncTopbarProfileMenu = () => {}, syncTvExitControls = () => {};
      const canRefreshDashboardInPlace = () => false, canRefreshHumanChatInPlace = () => false, destroyDashboardCharts = () => {}, persistViewState = () => {}, clearRenderedScreenTransition = () => {}, scheduleRealtimePoll = () => {};
      const resetWorkspaceScroll = () => {}, toast = () => {};
      const normalizeEmail = value => String(value || '').trim().toLowerCase();
      const renewSecureDesktopSession = async () => true;
      const saveFormDraft = () => {}, clearFormDraft = () => {};
      const accountCalls = [], pendingAccountSaves = [];
      const AlphaFirebase = {
        updateStaffAccount: (token, target, payload) => { accountCalls.push({ method: 'update', token, target, payload }); return new Promise((resolve, reject) => pendingAccountSaves.push({ resolve, reject })); },
        resetStaffAccountPin: (token, target, currentPin, pin, confirmPin) => { accountCalls.push({ method: 'pin', token, target, currentPin, pin, confirmPin }); return new Promise((resolve, reject) => pendingAccountSaves.push({ resolve, reject })); },
        friendlyError: error => error.message,
      };
      const render = () => renderShell(), renderAtWorkspaceTop = () => renderShell();
      let medicineSaves = 0, medicineDraftCommits = 0;
      const save = () => medicineSaves++, markFormDraftCommitted = () => medicineDraftCommits++;
      const clearVisibleFormDrafts = () => { clearedDrafts++; };
      const closeModal = () => { modalRoot.innerHTML = ''; };
      const showModal = ({ title, body, footer }) => { modalRoot.innerHTML = '<div class="modal-backdrop"><article class="modal"><header class="modal-header"><h2>' + title + '</h2></header><div class="modal-body">' + body + '</div><footer class="modal-footer">' + footer + '</footer></article></div>'; };
      ${source.match(/const navByRole = \{[\s\S]*?\n\};/)[0]}
      ${source.match(/const pageMeta = \{[\s\S]*?\n\};/)[0]}
      ${reportsSource}
      ${functions.map(functionSource).join("\n")}
      document.addEventListener('input', e => {
        if (e.target.closest('form')) state.formDirty = true;
        ${clickBlock('  if (["clinicAccountPassword", "clinicAccountConfirmPassword"].includes(e.target.id)) {', '  if (updateSmpeEditDraft(e.target)) return;')}
        ${clickBlock('  if (e.target.matches("[data-search]")) {', '  if (e.target.classList.contains("otp-input")) {')}
      });
      document.addEventListener('change', e => {
        ${clickBlock('  if (e.target.matches("[data-filter-select]")) {', '  if (e.target.matches("[data-appointment-filter]")) {')}
      });
      document.addEventListener('submit', e => {
        e.preventDefault();
        window.lastSubmit = (async () => {
        ${clickBlock('  if (e.target.id === "staffForm") {', '  if (e.target.id === "signupForm") {')}
        ${clickBlock('  if (e.target.id === "inventoryForm") {', '  if (e.target.id === "scheduleForm") {')}
        })();
      });
      document.addEventListener('click', event => {
        window.lastAction = (async () => {
          const t = event.target.closest('button'); if (!t) return;
          if (t.matches('[data-close-modal]')) return closeModal();
          ${clickBlock('  if (t.matches("[data-toggle-password]")) {', '  if (t.id === "resendOtp") {')}
          ${clickBlock('  if (t.dataset.accessView) {', '  if (t.dataset.scheduleView) {')}
          ${clickBlock('  if (t.dataset.nav) {', '  if (t.matches("[data-menu-toggle]")) {')}
          ${clickBlock('  if (t.matches("[data-staff-create]")) {', '  if (t.dataset.staffEdit) {')}
          ${clickBlock('  if (t.dataset.staffEdit) {', '  if (t.dataset.staffToggle) {')}
          ${clickBlock('  if (t.dataset.patientProfile) {', '  if (t.matches("[data-queue-add-patient]"))')}
          ${clickBlock('  if (t.matches("[data-inventory-add]")) {', '  if (t.dataset.inventoryView)')}
          if (t.dataset.inventoryView) return inventoryDetailDialog(t.dataset.inventoryView);
          ${clickBlock('  if (t.matches("[data-back-list]")) {', '  if (t.dataset.')}
          ${clickBlock('  if (t.dataset.filter) {', '  if (t.dataset.detailFilter) {')}
          if (t.dataset.confirm) return handleConfirm(t.dataset.confirm, t.dataset.id);
        })();
      });
      const check = (condition, message) => { if (!condition) throw new Error(message); };
      const click = async selector => { const button = document.querySelector(selector); check(button, 'Missing ' + selector); button.click(); await window.lastAction; };
      const change = (selector, value) => { const control = document.querySelector(selector); check(control, 'Missing ' + selector); control.value = value; control.dispatchEvent(new Event('change', { bubbles: true })); };
      renderShell();
      await document.fonts.load('500 24px Poppins');
      check([...document.fonts].some(face => face.family === 'Poppins' && face.status === 'loaded'), 'Exact mobile heading font loads offline');
      check(document.querySelector('[data-nav="access"][aria-expanded="false"]') && getComputedStyle(document.querySelector('.access-subnav')).display === 'none', 'The previous Account Access parent starts collapsed');
      await click('[data-nav="access"]');
      check(document.querySelector('[data-nav="access"][aria-expanded="true"]') && document.querySelector('.access-subnav.open'), 'Opening Account Access shows its three account pages');
      await click('[data-nav="access"]');
      check(getComputedStyle(document.querySelector('.access-subnav')).display === 'none', 'Account Access closes again without opening a page');
      await click('[data-nav="access"]');
      check(!document.querySelector('[data-access-view="attendance"], [data-access-view="dtr"], .nav-list [data-nav="accounts"], .nav-list [data-nav="patients"]'), 'Removed entries remain absent');
      await click('[data-access-view="accounts"]');
      check(document.querySelector('.accounts-table') && document.querySelector('.page-heading h1').textContent === 'Desktop Accounts', 'Accounts route and heading work');
      await click('[data-staff-create]');
      check(document.querySelector('#staffForm') && state.selectedId === null && document.activeElement.id === 'clinicAccountName', 'Admin Add Account opens a fresh form and focuses Full Name');
      check(document.querySelector('#clinicAccountType').value === 'Staff' && document.querySelector('#clinicAccountEmail').required, 'Create form defaults to Staff with required email');
      check(document.querySelector('#staffForm button[type="submit"]').textContent === 'Add Account' && document.querySelector('#clinicAccountPin[required]') && document.querySelector('#clinicAccountConfirmPin[required]'), 'Adding an account requires a saved PIN and confirmation, not an email code');
      await click('[data-back-list]');
      check(document.querySelector('.accounts-table') && document.querySelector('[data-staff-create]'), 'Back returns to the organized account directory');
      check(document.querySelectorAll('[data-account-status-filter]').length === 1 && !document.querySelector('.accounts-toolbar .tabs'), 'Exactly one status dropdown replaces the old tabs');
      check(document.querySelector('[data-account-status-filter]').closest('.account-search-bar'), 'Status dropdown is inside the search bar');
      const search = document.querySelector('[data-search]'); search.focus(); search.value = 'Test Staff'; search.dispatchEvent(new Event('input', { bubbles: true }));
      await new Promise(resolve => setTimeout(resolve, 220));
      check(document.querySelectorAll('.accounts-table tbody tr').length === 2 && document.activeElement.matches('[data-search]'), 'Search filters accounts and keeps keyboard focus');
      change('[data-account-status-filter]', 'inactive');
      check(state.filter === 'inactive' && document.querySelectorAll('.accounts-table tbody tr').length === 1 && document.querySelector('.accounts-table').textContent.includes('inactive@example.test'), 'Inactive dropdown filters the searched accounts');
      change('[data-account-type-filter]', 'Doctor');
      check(document.querySelector('.accounts-table .empty') && document.querySelector('[data-account-status-filter]').value === 'inactive' && document.querySelector('[data-search]').value === 'Test Staff', 'Type filter combines with status and preserves search');
      change('[data-account-type-filter]', 'Staff');
      change('[data-account-status-filter]', 'active');
      check(document.querySelectorAll('.accounts-table tbody tr').length === 1 && document.querySelector('.accounts-table').textContent.includes('staff@example.test'), 'Active dropdown combines with account type and search');
      change('[data-account-status-filter]', 'all');
      check(document.querySelectorAll('.accounts-table tbody tr').length === 2, 'All statuses restores matching active and inactive accounts');
      state.search = ''; state.accountTypeFilter = 'all'; change('[data-account-status-filter]', 'active');
      check(document.querySelector('[data-access-view="accounts"].active'), 'Filtering preserves selection');
      await click('[data-staff-edit="STF-0001"]');
      const nameInput = document.querySelector('#clinicAccountName'); nameInput.value = 'Unsaved Name'; nameInput.dispatchEvent(new Event('input', { bubbles: true }));
      syncWorkspaceSidebar();
      check(document.querySelector('#clinicAccountName').value === 'Unsaved Name' && !modalRoot.innerHTML, 'Refreshing direct navigation preserves edits');
      await click('[data-access-view="patients"]');
      check(document.querySelector('[data-confirm="accessViewDiscard"]') && state.page === 'accounts', 'Leaving a dirty form asks first');
      await click('[data-close-modal]');
      check(document.querySelector('#clinicAccountName').value === 'Unsaved Name' && state.formDirty, 'Cancel retains edits');
      await click('[data-access-view="patients"]'); await click('[data-confirm="accessViewDiscard"]');
      check(state.page === 'patients' && clearedDrafts === 1 && !modalRoot.innerHTML, 'Confirm opens requested destination');
      check(document.querySelector('[data-patient-account="synthetic-patient"]') && document.querySelector('[data-access-view="patients"].active'), 'Mobile account directory remains usable');
      admin.name = 'Fredilito Reyes Sambal'; admin.photo = 'data:image/png;base64,stored-photo';
      check(!document.querySelector('[data-access-view="profile"]'), 'Update Profile is hidden from Account Access');
      openAccountAccess('profile');
      check(!document.querySelector('.access-subnav-btn.active'), 'My Profile does not highlight a different account section');
      check(document.querySelector('#profileForm') && !document.querySelector('[data-attendance], [data-dtr-apply]'), 'Update Profile replaces attendance screens');
      check(document.querySelector('[data-change-photo]') && document.querySelector('#profilePhotoInput') && !document.querySelector('.profile-inline-identity img'), 'Photo upload controls are available with a safe initials fallback for invalid legacy photos');
      check(document.querySelector('[data-profile-section="details"] > .profile-inline-identity .avatar').textContent === 'FS', 'Profile identity is inside Personal Information');
      const profileAvatar = document.querySelector('.profile-inline-identity .avatar'), avatarStyle = getComputedStyle(profileAvatar);
      check(avatarStyle.boxShadow === 'none' && avatarStyle.filter === 'none' && avatarStyle.borderTopWidth === '0px', 'Initials circle has no shadow, ring or filter');
      check(avatarStyle.backgroundColor === 'rgb(15, 118, 110)' && avatarStyle.color === 'rgb(255, 255, 255)', 'Avatar matches solid teal and white reference');
      check(profileAvatar.getBoundingClientRect().width === profileAvatar.getBoundingClientRect().height, 'Avatar remains circular');
      admin.name = 'Sarah'; renderShell();
      check(document.querySelector('.profile-inline-identity .avatar').textContent === 'S' && document.querySelector('.topbar-profile .avatar').textContent === 'S', 'Single-name initials match in Account Access and header');
      check(admin.photo === 'data:image/png;base64,stored-photo', 'Saved photo data is preserved');
      admin.name = 'Test Admin';
      state.role = 'staff'; state.page = 'patients'; state.filter = 'all'; renderShell();
      check(!document.querySelector('.nav-list [data-nav="patients"]') && !document.querySelector('[data-nav="access"]') && document.querySelector('.nav-list [data-nav="reports"]').textContent.includes('Generate Reports'), 'Staff replaces Patient Accounts with Generate Reports');
      check(document.querySelector('#pageContent').textContent.includes('restricted'), 'The removed Staff Patient Accounts route is inaccessible');
      state.page = 'accounts'; renderShell(); check(document.querySelector('#pageContent').textContent.includes('restricted'), 'Staff cannot open Account Management');
      check(!document.querySelector('[data-staff-create]'), 'Staff never sees the creation button');
      const forgedCreate = document.createElement('button'); forgedCreate.setAttribute('data-staff-create', ''); document.querySelector('#pageContent').append(forgedCreate);
      const staffSubview = state.subview; await click('[data-staff-create]');
      check(state.subview === staffSubview && !document.querySelector('#staffForm'), 'Forged Staff creation clicks cannot open the form');
      state.role = 'admin'; openAccountAccess('accounts'); renderShell();
      window.checkAccountAccessLayout = () => {
        const buttons = [...document.querySelectorAll('.access-subnav-btn')];
        return buttons.every(button => button.scrollWidth <= button.clientWidth && button.getBoundingClientRect().width > 0);
      };
      window.openProfileAvatarPreview = () => { admin.name = 'Fredilito Sambal'; openAccountAccess('profile'); renderShell(); };
      window.openDashboardBrandPreview = async role => {
        state.role = role; state.page = 'dashboard'; state.subview = 'list'; renderShell();
        const image = document.querySelector('.welcome-brand-logo'); await image.decode();
        await new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)));
        const frame = document.querySelector('.welcome-brand'), computed = getComputedStyle(frame), imageStyle = getComputedStyle(image);
        const banner = document.querySelector('.welcome-banner').getBoundingClientRect(), copy = document.querySelector('.welcome-copy').getBoundingClientRect(), rect = frame.getBoundingClientRect();
        return {
          heading: document.querySelector('.portal-kicker').textContent,
          logoLoaded: image.naturalWidth > 0,
          logoIsIcon: image.naturalWidth === 200 && image.naturalHeight === 200 && image.getAttribute('src') === dashboardLogoSrc(),
          transparent: computed.backgroundColor === 'rgba(0, 0, 0, 0)' && imageStyle.backgroundColor === 'rgba(0, 0, 0, 0)',
          flat: computed.boxShadow === 'none' && computed.borderTopWidth === '0px' && imageStyle.boxShadow === 'none' && imageStyle.objectFit === 'contain',
          fits: rect.left >= banner.left && rect.right <= banner.right && rect.bottom <= banner.bottom && (rect.left >= copy.right || rect.top >= copy.bottom),
        };
      };
      window.openWorkspaceHeaderPreview = page => {
        state.role = 'admin'; state.page = page; state.subview = 'list'; state.filter = defaultFilterForPage(page); state.search = ''; state.accountTypeFilter = 'all'; renderShell();
        const header = document.querySelector('.topbar'), heading = document.querySelector('.page-heading h1'), bell = document.querySelector('.notification-btn'), profile = document.querySelector('.topbar-profile');
        const style = getComputedStyle(header), titleStyle = getComputedStyle(heading);
        const rect = header.getBoundingClientRect(), titleRect = heading.getBoundingClientRect(), bellRect = bell.getBoundingClientRect(), profileRect = profile.getBoundingClientRect();
        return {
          fontFamily: titleStyle.fontFamily, fontWeight: titleStyle.fontWeight, titleColor: titleStyle.color,
          background: style.backgroundColor, bottomLine: style.borderBottomWidth, topLine: style.borderTopWidth,
          fullTitle: heading.title === workspacePageMeta(page)[0] && heading.textContent === workspacePageMeta(page)[0],
          fits: titleRect.width > 0 && titleRect.left >= rect.left && titleRect.right <= bellRect.left && bellRect.right <= profileRect.left && profileRect.right <= rect.right,
          fullTextFits: heading.scrollWidth <= heading.clientWidth,
        };
      };
      window.checkAccountCreationLayout = () => {
        const toolbar = document.querySelector('.accounts-toolbar'), button = document.querySelector('[data-staff-create]');
        if (!toolbar || !button) return false;
        const frame = toolbar.getBoundingClientRect();
        const controls = [toolbar.querySelector('.search-box'), button, toolbar.querySelector('[data-account-status-filter]'), toolbar.querySelector('[data-account-type-filter]')];
        const rects = controls.map(node => node.getBoundingClientRect());
        const fit = rects.every(rect => rect.width > 0 && rect.left >= frame.left - 1 && rect.right <= frame.right + 1 && rect.top >= frame.top && rect.bottom <= frame.bottom + 1);
        const separate = rects.every((a, index) => rects.slice(index + 1).every(b => a.right <= b.left + 1 || b.right <= a.left + 1 || a.bottom <= b.top + 1 || b.bottom <= a.top + 1));
        const searchBar = toolbar.querySelector('.account-search-bar').getBoundingClientRect();
        const [input, , status] = rects;
        const insideSearch = input.left >= searchBar.left && status.right <= searchBar.right && input.bottom <= searchBar.bottom && status.bottom <= searchBar.bottom && Math.abs(input.top - status.top) <= 1;
        const type = controls[3];
        return fit && separate && insideSearch && button.scrollWidth <= button.clientWidth + 1 && type.scrollWidth <= type.clientWidth + 1;
      };
      window.checkAccountTableLayout = () => {
        const table = document.querySelector('.accounts-table'), directory = document.querySelector('.accounts-scroll');
        const rows = [...table.querySelectorAll('tbody tr')], headers = [...table.querySelectorAll('th')];
        const heights = rows.map(row => row.getBoundingClientRect().height);
        const rowStyles = rows.map(row => getComputedStyle(row));
        const button = document.querySelector('[data-staff-create]'), plus = button.querySelector('.account-add-icon'), label = button.querySelector('span:last-child');
        const columnRects = headers.map(header => header.getBoundingClientRect());
        return {
          addLabel: label.textContent === 'Add Account' && plus.textContent === '+',
          plusSpacing: Math.abs(label.getBoundingClientRect().left - plus.getBoundingClientRect().right - 10) <= 1,
          uniformRows: heights.every(height => Math.abs(height - 64) <= 1),
          matchingBackgrounds: rowStyles.every(style => style.backgroundColor === rowStyles[0].backgroundColor) && !table.querySelector('.account-current-row'),
          signedInLabelRetained: table.querySelector('.account-you')?.textContent === 'You · signed in',
          alignedColumns: rows.every(row => [...row.cells].every((cell, index) => {
            const rect = cell.getBoundingClientRect();
            return Math.abs(rect.left - columnRects[index].left) <= 1 && Math.abs(rect.right - columnRects[index].right) <= 1;
          })),
          fullWidthDividers: rows.every(row => Math.abs(row.getBoundingClientRect().width - table.getBoundingClientRect().width) <= 1) && Math.abs(table.getBoundingClientRect().width - Math.max(directory.clientWidth, 940)) <= 1,
          noBlankScrollbarGutter: getComputedStyle(directory).scrollbarGutter === 'auto',
          headingsFit: headers.every(header => header.scrollWidth <= header.clientWidth + 1),
        };
      };
      window.checkAccountSectionSaves = async () => {
        const target = data.staff.find(account => account.id === 'STF-0001'), original = { ...target };
        const originalSession = { ...state.firebase };
        const waitFor = async count => { for (let i=0;i<100 && accountCalls.length<count;i++) await new Promise(resolve=>setTimeout(resolve,5)); check(accountCalls.length===count && pendingAccountSaves.length===1,'One save request for the exact confirmed target'); };
        try {
          accountCalls.length=0; pendingAccountSaves.length=0;
          Object.assign(state,{role:'admin',page:'accounts',subview:'form',selectedId:target.id,formDirty:false,firebase:{uid:'synthetic-admin',idToken:'synthetic-token'}});
          renderShell();
          const form=document.querySelector('#staffForm');
          const fill=(name,value)=>{const input=form.elements[name];input.value=value;input.dispatchEvent(new Event('input',{bubbles:true}));};
          const save=()=>{form.querySelector('[data-account-edit-save]').click();return window.lastSubmit;};
          syncClinicAccountEditSaveState(form);
          check(form.querySelector('[data-account-edit-save]').disabled,'Untouched account Save is disabled');
          fill('name','Unsaved Staff Name');fill('password','Strong-pass-123');fill('confirmPassword','Strong-pass-123');
          fill('currentPin','123456');fill('pin','654321');fill('confirmPin','654321');
          await click('[data-account-edit-confirm="pin"]');await click('[data-account-edit-confirm="password"]');
          check(accountCalls.length===0,'Confirm never saves a password or PIN');
          for(const section of ['pin','password']){
            const button=form.querySelector('[data-account-edit-confirm="'+section+'"]');
            check(button.disabled&&button.getAttribute('aria-pressed')==='true'&&button.querySelector('.profile-confirm-check'),'Confirm shows the same checked status as Update Profile');
          }
          fill('confirmPassword','Different-pass-123');
          check(!form.querySelector('[data-account-edit-confirm="password"]').disabled&&!form.querySelector('[data-account-edit-confirm="password"]').querySelector('svg'),'Editing clears only that credential checkmark');
          await save();check(accountCalls.length===0,'Unconfirmed or mismatching changes cannot save');
          fill('confirmPassword','Strong-pass-123');await click('[data-account-edit-confirm="password"]');
          const combined=save();await waitFor(1);
          check(form.getAttribute('aria-busy')==='true'&&[...form.querySelectorAll('input,button,select')].every(control=>control.disabled),'Save freezes all controls including Cancel and guards duplicates');
          check(accountCalls[0].method==='pin'&&accountCalls[0].target==='synthetic-staff'&&accountCalls[0].currentPin==='123456','Save verifies administrator PIN and changes only the selected account');
          pendingAccountSaves.shift().resolve({ok:true});await waitFor(2);
          check(accountCalls[1].method==='update'&&Object.keys(accountCalls[1].payload).join(',')==='password','Password update occurs only in Save');
          pendingAccountSaves.shift().resolve({profile:{}});await waitFor(3);
          check(accountCalls[2].payload.name==='Unsaved Staff Name','Save also applies personal edits');
          pendingAccountSaves.shift().resolve({profile:{name:'Unsaved Staff Name',contact:target.contact}});await combined;
          check(target.name==='Unsaved Staff Name'&&form.querySelector('.account-edit-summary h3').textContent===target.name,'Saved name updates the identity summary');
          check(['password','confirmPassword','currentPin','pin','confirmPin'].every(name=>form.elements[name].value===''),'Successfully saved security values are cleared');
          check(form.querySelector('[data-account-edit-save]').disabled&&!state.formDirty,'Completed save disables unchanged Save');
          fill('currentPin','123456');fill('pin','345678');fill('confirmPin','345678');await click('[data-account-edit-confirm="pin"]');
          const failed=save();await waitFor(4);pendingAccountSaves.shift().reject(new Error('Administrator PIN was not accepted'));await failed;
          check(form.elements.pin.value==='345678'&&!form.querySelector('[data-account-edit-save]').disabled&&state.formDirty,'Failure keeps staged values and enables retry, without claiming a save');
          fill('currentPin','654321');check(!form.querySelector('[data-account-edit-confirm="pin"]').disabled,'Correcting a PIN requires confirmation again');
          fill('currentPin','');fill('pin','');fill('confirmPin','');
          fill('password','Strong-pass-456');fill('confirmPassword','Strong-pass-456');await click('[data-account-edit-confirm="password"]');
          const stale=save();await waitFor(5);state.firebase.uid='different-admin';pendingAccountSaves.shift().resolve({});await stale;
          check(form.elements.password.value==='Strong-pass-456','Old account replies cannot clear another account form');
          return true;
        } finally {
          Object.assign(target,original);state.firebase=originalSession;state.formDirty=false;state.page='dashboard';state.subview='list';state.selectedId=null;renderShell();
        }
      };
      window.checkEditAccountLayout = async (theme = 'light') => {
        document.documentElement.dataset.theme = theme;
        state.role = 'admin'; state.page = 'accounts'; state.subview = 'form'; state.selectedId = 'STF-0001'; state.formDirty = false; renderShell();
        for (let node = document.querySelector('.account-edit-layout'); node; node = node.parentElement) node.scrollTop = 0;
        window.scrollTo(0, 0);
        await document.fonts.ready;
        await new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)));
        const form = document.querySelector('#staffForm'), layout = document.querySelector('.account-edit-layout'), summary = layout.querySelector('.account-edit-summary');
        const fields = [...form.querySelectorAll('input:not([type="hidden"]), select')];
        form.querySelectorAll('.account-floating-field > label').forEach(label => label.getAnimations().forEach(animation => animation.finish()));
        const frame = form.getBoundingClientRect(), page = document.querySelector('#pageContent').getBoundingClientRect();
        const sections = [...form.querySelectorAll('[data-account-section]')];
        const pinInputs = [...form.querySelector('[data-account-section="pin"] .form-row').querySelectorAll('input')];
        const pinBoxes = pinInputs.map(input => input.getBoundingClientRect());
        const saveActions = form.querySelector('.account-edit-save-actions'), save = saveActions.querySelector('[type="submit"]');
        const buttons = [...form.querySelectorAll('.form-actions button')];
        const eyeButtonsFit = [...form.querySelectorAll('.eye-btn')].every(button => { const input = button.parentElement.querySelector('input').getBoundingClientRect(), eye = button.getBoundingClientRect(); return eye.right <= input.right + 1 && eye.top >= input.top && eye.bottom <= input.bottom + 1; });
        let pinEyesWork = true;
        for (const input of pinInputs) {
          const eye = input.parentElement.querySelector('[data-toggle-password]');
          input.value = '123456';
          eye.click(); await window.lastAction;
          pinEyesWork &&= input.type === 'text' && input.value === '123456' && eye.getAttribute('aria-label') === 'Hide PIN' && pinInputs.filter(other => other !== input).every(other => other.type === 'password');
          eye.click(); await window.lastAction;
          pinEyesWork &&= input.type === 'password' && input.value === '123456' && eye.getAttribute('aria-label') === 'Show PIN';
          input.value = '';
        }
        const identityFrame = summary.getBoundingClientRect(), identityName = summary.querySelector('h3').getBoundingClientRect();
        const centeredIdentity = Math.abs((identityName.left + identityName.right) / 2 - (frame.left + frame.right) / 2) <= 1 && identityFrame.bottom < form.querySelector('#clinicAccountDetailsTitle').getBoundingClientRect().top && form.querySelector('#clinicAccountDetailsTitle').getBoundingClientRect().bottom < form.elements.name.getBoundingClientRect().top;
        return {
          profileStyle: layout.classList.contains('profile-update-layout') && summary.classList.contains('profile-inline-identity') && form.querySelector('[data-account-section="details"] > .account-edit-summary') === summary && form.querySelector('#clinicAccountDetailsTitle').textContent === 'Personal Information',
          correctAccount: summary.querySelector('.avatar').textContent === 'TS' && summary.querySelector('h3').textContent === 'Test Staff' && summary.textContent.includes('STF-0001') && !summary.querySelector('img'),
          clearSections: sections.map(section => section.dataset.accountSection).join(',') === 'details,password,pin' && sections.every(section => document.getElementById(section.getAttribute('aria-labelledby'))),
          securityHeading: form.querySelector('.account-security-title').textContent === 'Security Settings' && form.querySelector('.account-security-title').getBoundingClientRect().bottom < form.querySelector('#clinicAccountPasswordTitle').getBoundingClientRect().top && form.querySelector('.account-security-title').getBoundingClientRect().left >= frame.left,
          allFieldsFit: fields.length === 9 && !form.querySelector('#clinicAccountId') && fields.every(input => { const box = input.getBoundingClientRect(); return box.width > 0 && box.left >= frame.left && box.right <= frame.right + 1 && box.left >= page.left && box.right <= page.right + 1 && input.labels.length === 1; }),
          protectedIdentity: form.elements.email.readOnly && form.querySelector('#clinicAccountType').disabled && form.elements.status.value === 'active' && form.elements.status.type === 'hidden' && new FormData(form).get('role') === 'Staff' && !form.querySelector('#clinicAccountStatus'),
          credentialsStayOptional: ['password', 'confirmPassword', 'currentPin', 'pin', 'confirmPin'].every(name => !form.elements[name].required && form.elements[name].type === 'password' && form.elements[name].value === ''),
          adminAuthorizationKept: form.elements.currentPin.labels[0].textContent === 'Your Admin PIN' && form.elements.currentPin.pattern === '[0-9]{6}',
          evenPinFields: pinBoxes.every(box => Math.abs(box.height - pinBoxes[0].height) < 1 && Math.abs(box.width - pinBoxes[0].width) < 1) && (innerWidth > 640 ? pinBoxes.every(box => Math.abs(box.top - pinBoxes[0].top) < 1) : pinBoxes.every(box => Math.abs(box.left - pinBoxes[0].left) < 1)),
          saveAlignedRight: Math.abs(save.getBoundingClientRect().right - pinBoxes.at(-1).right) <= 1 && save.textContent === 'Save Changes' && form.querySelectorAll('[type="submit"]').length === 1,
          actionsFit: buttons.every(button => { const box = button.getBoundingClientRect(); return box.width > 0 && box.left >= frame.left && box.right <= frame.right + 1 && button.scrollWidth <= button.clientWidth + 1; }),
          deleteKeptSeparate: form.querySelector('[data-staff-delete="STF-0001"]').parentElement === saveActions.parentElement && !saveActions.querySelector('[data-staff-delete]'),
          centeredIdentity,
          pinEyesWork,
          confirmsAligned: [...form.querySelectorAll('[data-account-edit-confirm]')].length === 2 && [...form.querySelectorAll('[data-account-edit-confirm]')].every(button => { const section = button.closest('[data-account-section]'), rect = button.getBoundingClientRect(), frame = section.getBoundingClientRect(); return Math.abs(rect.right-frame.right)<=1 && [...section.querySelectorAll('input')].every(input => input.getBoundingClientRect().bottom < rect.top); }),
          eyeButtonsFit,
        };
      };
      window.checkAccountFloatingLabels = async () => {
        state.role = 'admin'; state.page = 'accounts'; state.subview = 'list'; state.selectedId = null; state.formDirty = false; renderShell();
        await click('[data-staff-create]');
        const name = document.querySelector('#clinicAccountName'), email = document.querySelector('#clinicAccountEmail');
        const createForm = document.querySelector('#staffForm'), createHeading = document.querySelector('.account-create-heading h2');
        const headingAligned = Math.abs(createHeading.getBoundingClientRect().left - createForm.getBoundingClientRect().left) <= 1;
        const pause = () => {
          // Deterministically settle real CSS transitions; hidden windows do not paint continuously.
          document.querySelectorAll('.account-floating-field > label').forEach(label => {
            label.getBoundingClientRect();
            label.getAnimations().forEach(animation => animation.finish());
          });
        };
        const inside = input => {
          const style = getComputedStyle(input.labels[0]);
          return style.fontSize === '15px' && style.top === '20px' && style.left === '16px';
        };
        const raised = input => {
          const label = input.labels[0], style = getComputedStyle(label), rect = input.getBoundingClientRect(), labelRect = label.getBoundingClientRect();
          return style.fontSize === '11px' && style.top === '6px' && style.left === '12px' && labelRect.top >= rect.top && labelRect.bottom <= rect.top + parseFloat(getComputedStyle(input).paddingTop) + 2;
        };
        name.blur(); await pause();
        const initiallyInside = inside(name) && inside(email);
        name.labels[0].click();
        getComputedStyle(name.labels[0]).top;
        const animationDetails = { reducedMotion: matchMedia('(prefers-reduced-motion: reduce)').matches, duration: getComputedStyle(name.labels[0]).transitionDuration, animations: name.labels[0].getAnimations().map(animation => animation.playState) };
        const smoothlyAnimating = animationDetails.reducedMotion ? animationDetails.duration === '0s' : animationDetails.animations.includes('running') && animationDetails.duration.split(',').every(value => value.trim() === '0.17s');
        const transitions = name.labels[0].getAnimations();
        transitions.forEach(animation => { animation.pause(); animation.currentTime = 85; });
        const halfwaySize = parseFloat(getComputedStyle(name.labels[0]).fontSize);
        const interpolatesSize = animationDetails.reducedMotion || (halfwaySize > 11 && halfwaySize < 15);
        await pause();
        const labelClickFocusesAndFloats = document.activeElement === name && raised(name);
        name.value = 'Test Account'; name.dispatchEvent(new Event('input', { bubbles: true })); email.focus(); await pause();
        const filledStaysRaised = raised(name) && raised(email);
        email.value = 'incomplete-email'; email.dispatchEvent(new Event('input', { bubbles: true })); email.blur(); await pause();
        const invalidEmailStaysRaised = !email.validity.valid && raised(email);
        name.value = ''; name.dispatchEvent(new Event('input', { bubbles: true })); email.value = ''; email.dispatchEvent(new Event('input', { bubbles: true })); await pause();
        const emptyBlurReturnsInside = inside(name) && inside(email);
        const textControls = [...document.querySelectorAll('.account-floating-field > input:not([type="hidden"])')];
        const requiredAndLabeled = textControls.length === 7 && textControls.every(input => input.required && input.labels.length === 1) && email.type === 'email';
        let remainingFieldsFloat = true, passwordTogglesWork = true;
        for (const id of ['clinicAccountContact', 'clinicAccountPassword', 'clinicAccountConfirmPassword']) {
          const input = document.querySelector('#' + id);
          remainingFieldsFloat &&= inside(input);
          input.labels[0].click(); await pause();
          remainingFieldsFloat &&= document.activeElement === input && raised(input);
          const typedValue = id === 'clinicAccountContact' ? '09123456789' : 'Test-private-pass-123';
          input.value = typedValue; input.dispatchEvent(new Event('input', { bubbles: true })); input.blur(); await pause();
          remainingFieldsFloat &&= raised(input);
          if (id !== 'clinicAccountContact') {
            const toggle = input.parentElement.querySelector('[data-toggle-password]');
            toggle.click(); await window.lastAction; await pause();
            passwordTogglesWork &&= input.type === 'text' && input.value === typedValue && toggle.getAttribute('aria-pressed') === 'true' && raised(input);
            toggle.click(); await window.lastAction; await pause();
            passwordTogglesWork &&= input.type === 'password' && input.value === typedValue && toggle.getAttribute('aria-pressed') === 'false' && raised(input);
          }
          input.value = ''; input.dispatchEvent(new Event('input', { bubbles: true })); input.blur(); await pause();
          remainingFieldsFloat &&= inside(input);
        }
        const type = document.querySelector('#clinicAccountType'), status = document.querySelector('#staffForm').elements.status;
        type.value = 'Doctor'; type.dispatchEvent(new Event('change', { bubbles: true })); type.focus(); await pause(); type.blur(); await pause();
        const selectsStayRaised = raised(type) && type.value === 'Doctor' && status.value === 'active' && status.type === 'hidden' && !document.querySelector('#clinicAccountStatus');
        const allFieldsSameHeight = [...textControls, type].every(input => input.getBoundingClientRect().height === 60);
        const eyeButtonsFit = [...document.querySelectorAll('.account-floating-field .eye-btn')].every(button => {
          const input = button.parentElement.querySelector('input'), frame = input.getBoundingClientRect(), rect = button.getBoundingClientRect(), label = input.labels[0].getBoundingClientRect();
          return rect.width === 44 && rect.height === 44 && rect.right <= frame.right && rect.top >= frame.top && rect.bottom <= frame.bottom && label.right <= rect.left;
        });
        const password = document.querySelector('#clinicAccountPassword'), confirmPassword = document.querySelector('#clinicAccountConfirmPassword');
        const pin = document.querySelector('#clinicAccountPin'), confirmPin = document.querySelector('#clinicAccountConfirmPin');
        const addAccount = document.querySelector('[data-account-create-submit]');
        const startsGated = addAccount.disabled;
        for (const input of [password, confirmPassword]) { input.value = 'Strong-pass-123'; input.dispatchEvent(new Event('input', { bubbles: true })); }
        await click('[data-account-create-confirm="password"]');
        const passwordConfirmed = document.querySelector('[data-account-section="password"]').dataset.confirmed === 'true' && [...document.querySelectorAll('[data-account-password-rule]')].every(rule => rule.classList.contains('met')) && addAccount.disabled;
        for (const input of [pin, confirmPin]) { input.value = '123456'; input.dispatchEvent(new Event('input', { bubbles: true })); }
        await click('[data-account-create-confirm="pin"]');
        const bothConfirmed = document.querySelector('[data-account-section="pin"]').dataset.confirmed === 'true' && !addAccount.disabled;
        const pinTogglesWork = [pin, confirmPin].every(input => input.parentElement.querySelector('[data-toggle-password]'));
        confirmPin.value = '654321'; confirmPin.dispatchEvent(new Event('input', { bubbles: true }));
        const editsResetConfirmation = document.querySelector('[data-account-section="pin"]').dataset.confirmed === 'false' && addAccount.disabled;
        state.selectedId = admin.id; state.formDirty = false; renderShell(); await pause();
        const editName = document.querySelector('#clinicAccountName'), editEmail = document.querySelector('#clinicAccountEmail');
        const savedAndReadonlyRaised = raised(editName) && raised(editEmail) && !document.querySelector('#clinicAccountId') && editEmail.readOnly && editEmail.value === admin.email && document.querySelector('#clinicAccountType').disabled;
        state.selectedId = null; renderShell();
        const previewName = document.querySelector('#clinicAccountName'); previewName.value = 'Test Account'; previewName.dispatchEvent(new Event('input', { bubbles: true })); await pause();
        const fields = [...document.querySelectorAll('.account-floating-field')], page = document.querySelector('#pageContent').getBoundingClientRect();
        const fits = fields.every(field => { const rect = field.getBoundingClientRect(); return rect.width > 0 && rect.left >= page.left && rect.right <= page.right; });
        await new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)));
        return { headingAligned, initiallyInside, smoothlyAnimating, interpolatesSize, labelClickFocusesAndFloats, filledStaysRaised, invalidEmailStaysRaised, emptyBlurReturnsInside, requiredAndLabeled, remainingFieldsFloat, passwordTogglesWork, selectsStayRaised, allFieldsSameHeight, eyeButtonsFit, startsGated, passwordConfirmed, bothConfirmed, pinTogglesWork, editsResetConfirmation, savedAndReadonlyRaised, fits, animationDetails };
      };
      window.openPatientScrollPreview = async role => {
        state.role = role; state.page = 'patients'; state.subview = 'list'; state.filter = 'all'; state.search = '';
        data.patients = Array.from({ length: 40 }, (_, index) => ({ id: 'PAT-' + String(index + 1).padStart(4, '0'), userId: 'patient-' + (index + 1), name: 'Test Patient ' + (index + 1), email: 'patient' + (index + 1) + '@example.test', contact: '09123456789', lastActivityAt: '2026-10-12', status: index % 2 ? 'inactive' : 'active' }));
        renderShell();
        await new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)));
        const directory = document.querySelector('.patients-scroll'), heading = directory.querySelector('th');
        const initialHeaderTop = heading.getBoundingClientRect().top;
        directory.focus({ preventScroll: true });
        directory.scrollTop = directory.scrollHeight; directory.scrollLeft = directory.scrollWidth;
        await new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)));
        const frame = directory.getBoundingClientRect(), last = directory.querySelector('tbody tr:last-child').getBoundingClientRect();
        const computed = getComputedStyle(directory);
        return {
          scrollsVertically: directory.scrollHeight > directory.clientHeight && directory.scrollTop > 0,
          scrollsHorizontally: directory.scrollWidth > directory.clientWidth && directory.scrollLeft > 0,
          allPatientsPresent: directory.querySelectorAll('[data-patient-account]').length === 40,
          lastPatientReachable: last.bottom <= frame.top + directory.clientTop + directory.clientHeight + 1 && last.bottom > frame.top,
          stickyHeader: Math.abs(heading.getBoundingClientRect().top - initialHeaderTop) <= 1 && getComputedStyle(heading).position === 'sticky',
          keyboardAccessible: document.activeElement === directory && directory.tabIndex === 0 && directory.getAttribute('role') === 'region',
          bounded: frame.bottom <= innerHeight && frame.left >= 0 && frame.right <= innerWidth && frame.height <= Math.min(innerHeight * .58, 540) + 1,
          bothAxesEnabled: computed.overflowY === 'auto' && computed.overflowX === 'auto',
        };
      };
      window.checkProfileFloatingLabels = async (role, theme) => {
        document.documentElement.dataset.theme = theme;
        state.role = role; state.page = 'access'; state.filter = 'profile'; state.subview = 'list'; state.selectedId = null; state.formDirty = false; renderShell();
        const form = document.querySelector('#profileForm'), inputs = [...form.querySelectorAll('input')], password = form.elements.currentPassword;
        const settle = () => form.querySelectorAll('.account-floating-field > label').forEach(label => { label.getBoundingClientRect(); label.getAnimations().forEach(animation => animation.finish()); });
        const inside = input => getComputedStyle(input.labels[0]).fontSize === '15px' && getComputedStyle(input.labels[0]).top === '20px';
        const raised = input => getComputedStyle(input.labels[0]).fontSize === '11px' && getComputedStyle(input.labels[0]).top === '6px';
        settle();
        const savedDetailsRaised = ['name', 'email', 'contact', 'address'].every(name => raised(form.elements[name]));
        const emptyPasswordsInside = ['currentPassword', 'newPassword', 'confirmPassword'].every(name => inside(form.elements[name]));
        password.labels[0].click(); getComputedStyle(password.labels[0]).top;
        const activeTransitions = password.labels[0].getAnimations();
        const smoothTransition = matchMedia('(prefers-reduced-motion: reduce)').matches || (activeTransitions.some(animation => animation.playState === 'running') && getComputedStyle(password.labels[0]).transitionDuration.split(',').every(value => value.trim() === '0.17s'));
        settle();
        const labelClickFocuses = document.activeElement === password && raised(password);
        password.value = 'Test-private-pass-123'; password.dispatchEvent(new Event('input', { bubbles: true })); password.blur(); settle();
        const filledPasswordRaised = raised(password);
        const toggle = password.parentElement.querySelector('[data-toggle-password]');
        toggle.click(); await window.lastAction; settle();
        const shows = password.type === 'text' && raised(password) && password.value === 'Test-private-pass-123' && toggle.getAttribute('aria-pressed') === 'true';
        toggle.click(); await window.lastAction; settle();
        const passwordToggleWorks = shows && password.type === 'password' && password.value === 'Test-private-pass-123' && toggle.getAttribute('aria-pressed') === 'false';
        let pinTogglesWork = true;
        for (const name of ['currentPin', 'pin', 'confirmPin']) {
          const input = form.elements[name], eye = input.parentElement.querySelector('[data-toggle-password]');
          input.value = '123456';
          eye.click(); await window.lastAction;
          pinTogglesWork &&= input.type === 'text' && input.value === '123456' && eye.getAttribute('aria-label') === 'Hide PIN' && eye.getAttribute('aria-pressed') === 'true' && eye.querySelector('svg') !== null;
          pinTogglesWork &&= ['currentPin', 'pin', 'confirmPin'].filter(other => other !== name).every(other => form.elements[other].type === 'password');
          eye.click(); await window.lastAction;
          pinTogglesWork &&= input.type === 'password' && input.value === '123456' && eye.getAttribute('aria-label') === 'Show PIN' && eye.getAttribute('aria-pressed') === 'false' && eye.querySelector('svg') !== null;
          input.value = '';
        }
        password.value = ''; password.dispatchEvent(new Event('input', { bubbles: true })); password.blur(); settle();
        const clearsBackInside = inside(password);
        const page = document.querySelector('#pageContent').getBoundingClientRect();
        const fits = inputs.every(input => { const rect = input.getBoundingClientRect(); return rect.height === 60 && rect.width > 0 && rect.left >= page.left && rect.right <= page.right; });
        const labelsFit = inputs.every(input => { const label = input.labels[0]; return label.scrollWidth <= label.clientWidth + 1 && !label.textContent.includes('*'); });
        const validationIntact = ['name', 'email', 'contact', 'address'].every(name => form.elements[name].required) && form.elements.email.readOnly && ['currentPassword', 'newPassword', 'confirmPassword'].every(name => !form.elements[name].required) && form.elements.newPassword.minLength === 8 && form.elements.confirmPassword.minLength === 8;
        const eyeButtonsFit = [...form.querySelectorAll('.eye-btn')].every(button => {
          const frame = button.parentElement.querySelector('input').getBoundingClientRect(), rect = button.getBoundingClientRect();
          return rect.width === 44 && rect.height === 44 && rect.top >= frame.top && rect.bottom <= frame.bottom && rect.right <= frame.right;
        });
        const formData = new FormData(form);
        const formContract = inputs.length === 10 && inputs.every(input => input.labels.length === 1) && formData.get('name') === admin.name && formData.get('email') === admin.email && formData.get('contact') === admin.contact && formData.get('address') === admin.address && formData.get('currentPassword') === '' && formData.get('pin') === '' && formData.get('confirmPin') === '';
        const sectionButtons = [...form.querySelectorAll('[data-profile-section="password"], [data-profile-section="pin"]')].every(section => {
          const action = section.querySelector('[data-profile-action]'), rect = action.getBoundingClientRect(), frame = section.getBoundingClientRect();
          const fields = [...section.querySelectorAll('input')].map(input => input.getBoundingClientRect());
          return action.dataset.profileAction === section.dataset.profileSection && action.type === 'button' && Math.abs(rect.right - frame.right) <= 1 && Math.abs(rect.bottom - frame.bottom) <= 1 && fields.every(field => field.bottom < rect.top) && rect.left >= frame.left && rect.width >= 80;
        });
        const footer = form.querySelector('.profile-save-actions'), save = form.querySelector('[data-profile-save]'), cancel = form.querySelector('[data-profile-cancel]');
        const securityTitle = form.querySelector('.account-security-title');
        const allActionsPresent = form.querySelectorAll('[data-profile-action]').length === 2 && !form.querySelector('[data-profile-action="details"]') && ['password', 'pin'].every(action => form.querySelector('[data-profile-action="' + action + '"]').textContent === 'Confirm') && save.textContent === 'Save Changes' && save.type === 'submit' && cancel.textContent === 'Cancel' && cancel.type === 'button' && footer.getBoundingClientRect().top >= form.querySelector('[data-profile-section="pin"]').getBoundingClientRect().bottom && Math.abs(save.getBoundingClientRect().right - footer.getBoundingClientRect().right) <= 1 && securityTitle.textContent === 'Security Settings' && securityTitle.getBoundingClientRect().bottom < form.querySelector('#profilePasswordTitle').getBoundingClientRect().top;
        const removedCopy = !/Leave all three password fields blank|Use a saved 6-digit PIN|Leave these fields blank|Enter your current PIN to change it|\\(optional\\)/.test(form.textContent);
        const identity = form.querySelector('[data-profile-section="details"] > .profile-inline-identity');
        const identityName = identity.querySelector('h3').getBoundingClientRect(), identityMeta = identity.querySelector('.muted').getBoundingClientRect();
        const compactIdentity = Math.abs(identityMeta.top - identityName.bottom - 4) <= 1;
        const center = rect => (rect.left + rect.right) / 2;
        const centeredIdentity = [identityName, identityMeta, identity.querySelector('.avatar').getBoundingClientRect()].every(rect => Math.abs(center(rect) - center(identity.getBoundingClientRect())) <= 1) && identity.getBoundingClientRect().bottom < form.elements.name.getBoundingClientRect().top;
        const passwordRules = form.querySelector('#profilePasswordRules'), passwordField = form.elements.newPassword;
        const rulesPresent = passwordRules.querySelectorAll('[data-profile-password-rule]').length === 4 && passwordField.getAttribute('aria-describedby') === 'profilePasswordRules' && ['8 characters minimum', 'At least one number', 'Upper & lowercase letters', 'At least one special character'].every(text => passwordRules.textContent.includes(text));
        const rulesFit = [...passwordRules.querySelectorAll('li')].every(row => { const rect = row.getBoundingClientRect(), frame = form.getBoundingClientRect(); return row.scrollWidth <= row.clientWidth + 1 && rect.left >= frame.left && rect.right <= frame.right; });
        document.querySelector('.app-main').scrollTop = 0;
        document.querySelector('#pageContent').scrollTop = 0;
        window.scrollTo(0, 0);
        await new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)));
        return { savedDetailsRaised, emptyPasswordsInside, smoothTransition, labelClickFocuses, filledPasswordRaised, passwordToggleWorks, pinTogglesWork, clearsBackInside, fits, labelsFit, validationIntact, eyeButtonsFit, formContract, sectionButtons, allActionsPresent, removedCopy, compactIdentity, centeredIdentity, rulesPresent, rulesFit };
      };
      window.checkMedicineFloatingLabels = async theme => {
        document.documentElement.dataset.theme = theme;
        state.role = 'admin'; state.page = 'inventory'; state.subview = 'list'; state.selectedId = null; state.search = ''; state.filter = 'all'; state.formDirty = false;
        data.inventory = []; medicineSaves = 0; medicineDraftCommits = 0; renderShell();
        await click('[data-inventory-add]');
        const form = document.querySelector('#inventoryForm'), controls = [...form.querySelectorAll('input, select')];
        const settle = () => document.querySelectorAll('#inventoryForm .account-floating-field > label').forEach(label => { label.getBoundingClientRect(); label.getAnimations().forEach(animation => animation.finish()); });
        const inside = input => getComputedStyle(input.labels[0]).fontSize === '15px' && getComputedStyle(input.labels[0]).top === '20px';
        const raised = input => getComputedStyle(input.labels[0]).fontSize === '11px' && getComputedStyle(input.labels[0]).top === '6px';
        settle();
        const emptyTextInside = ['name', 'generic', 'supplier', 'location'].every(name => inside(form.elements[name]));
        const zeroAndSelectedLabelsRaised = ['stock', 'reorder', 'category', 'unit'].every(name => raised(form.elements[name])) && form.elements.stock.value === '0';
        const date = form.elements.expiry, dateRect = date.getBoundingClientRect(), dateLabelRect = date.labels[0].getBoundingClientRect();
        const dateLabelClear = date.type === 'date' && date.value === '' && raised(date) && dateLabelRect.bottom <= dateRect.top + parseFloat(getComputedStyle(date).paddingTop) + 2;
        const nameInput = form.elements.name;
        nameInput.labels[0].click(); getComputedStyle(nameInput.labels[0]).top;
        const smoothFocus = document.activeElement === nameInput && (matchMedia('(prefers-reduced-motion: reduce)').matches || nameInput.labels[0].getAnimations().some(animation => animation.playState === 'running'));
        settle();
        let textFieldsFloat = raised(nameInput);
        for (const name of ['name', 'generic', 'location']) {
          const input = form.elements[name]; input.value = 'Test value'; input.dispatchEvent(new Event('input', { bubbles: true })); input.blur(); settle();
          textFieldsFloat &&= raised(input);
          input.value = ''; input.dispatchEvent(new Event('input', { bubbles: true })); input.blur(); settle(); textFieldsFloat &&= inside(input);
        }
        const stock = form.elements.stock, reorder = form.elements.reorder;
        stock.value = '-1'; reorder.value = '0.5';
        const numericLimitsIntact = stock.validity.rangeUnderflow && reorder.validity.stepMismatch && ['stock', 'reorder'].every(name => form.elements[name].min === '0');
        const values = { name: 'Test Medicine', generic: 'Test Generic', category: 'Antibiotic', stock: '0', unit: 'Bottles', reorder: '20', supplier: 'Generika Supply', expiry: '2027-10-13', location: 'Shelf A' };
        for (const [name, value] of Object.entries(values)) { form.elements[name].value = value; form.elements[name].dispatchEvent(new Event('input', { bubbles: true })); }
        settle();
        const allFilledRaised = controls.every(raised);
        const requiredInputsIntact = ['name', 'generic', 'stock', 'reorder', 'expiry'].every(name => form.elements[name].required) && ['supplier', 'location'].every(name => !form.elements[name].required) && form.checkValidity();
        const page = document.querySelector('#pageContent').getBoundingClientRect();
        const fits = controls.length === 9 && !form.elements.cost && !form.elements.price && controls.every(control => { const rect = control.getBoundingClientRect(); return rect.height === 60 && rect.width > 0 && rect.left >= page.left && rect.right <= page.right; });
        const labelsFit = controls.every(control => control.labels.length === 1 && control.labels[0].scrollWidth <= control.labels[0].clientWidth + 1 && !control.labels[0].textContent.includes('*'));
        form.requestSubmit();
        const saved = data.inventory[0];
        const saveContract = medicineSaves === 1 && medicineDraftCommits === 1 && data.inventory.length === 1 && saved.name === values.name && saved.stock === 0 && saved.reorder === 20 && !Object.hasOwn(saved, 'cost') && !Object.hasOwn(saved, 'price') && saved.expiry === values.expiry && saved.location === values.location;
        saved.cost = 12.5; saved.price = 25.75;
        await click('[data-inventory-view="' + saved.id + '"]');
        await click('[data-inventory-edit="' + saved.id + '"]'); settle();
        const editing = document.querySelector('#inventoryForm');
        const editingValuesRetained = state.selectedId === saved.id && [...editing.querySelectorAll('input, select')].every(raised) && Object.entries(values).every(([name, value]) => editing.elements[name].value === value);
        editing.elements.location.value = 'Shelf B'; editing.requestSubmit();
        const editSaveContract = medicineSaves === 2 && medicineDraftCommits === 2 && data.inventory.length === 1 && data.inventory[0].id === saved.id && data.inventory[0].location === 'Shelf B' && data.inventory[0].cost === 12.5 && data.inventory[0].price === 25.75;
        await click('[data-inventory-add]'); settle(); document.querySelector('.app-main').scrollTop = 0;
        await new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)));
        return { emptyTextInside, zeroAndSelectedLabelsRaised, dateLabelClear, smoothFocus, textFieldsFloat, numericLimitsIntact, allFilledRaised, requiredInputsIntact, fits, labelsFit, saveContract, editingValuesRetained, editSaveContract };
      };
      window.openLastPatientFromDirectory = async () => {
        const row = document.querySelector('[data-patient-account="patient-40"]');
        return Boolean(row && row.children.length === 6 && !document.querySelector('[data-patient-access]'));
      };
      return { clicksPassed: true, clearedDrafts, childLabels: [...document.querySelectorAll('.access-subnav-btn')].map(button => button.textContent.trim()), layoutFits: window.checkAccountAccessLayout() };
    })().catch(error => ({ qaError: error.stack || error.message }))`);
    assert.equal(result.qaError, undefined, result.qaError);
    assert.equal(result.clicksPassed, true);
    assert.equal(result.layoutFits, true, "Account Access labels fit at 1280px");
    assert.deepEqual(result.childLabels, ["Desktop Accounts", "Mobile Accounts"]);
    assert.equal(await testWindow.webContents.executeJavaScript('window.checkAccountSectionSaves()'), true, 'Staged password/PIN checks, Save-only updates, validation, duplicate prevention, failure recovery and account-switch isolation');
    const output = path.join(__dirname, "../out/account-access-qa");
    fs.mkdirSync(output, { recursive: true });
    fs.writeFileSync(path.join(output, "account-access-1280.png"), (await testWindow.webContents.capturePage()).toPNG());
    testWindow.setContentSize(1024, 768);
    assert.equal(await testWindow.webContents.executeJavaScript("window.checkAccountAccessLayout()"), true, "Account Access labels fit at 1024px");
    fs.writeFileSync(path.join(output, "account-access-1024.png"), (await testWindow.webContents.capturePage()).toPNG());
    await testWindow.webContents.executeJavaScript("window.openProfileAvatarPreview()");
    fs.writeFileSync(path.join(output, "account-profile-initials-1024.png"), (await testWindow.webContents.capturePage()).toPNG());
    for (const [width, role] of [[1280, "admin"], [1280, "staff"], [650, "admin"], [650, "staff"]]) {
      testWindow.setContentSize(width, 900);
      const branding = await testWindow.webContents.executeJavaScript(`window.openDashboardBrandPreview(${JSON.stringify(role)})`);
      assert.equal(branding.heading, `ALPHASTAR ${role.toUpperCase()} PORTAL`);
      for (const key of ["logoLoaded", "logoIsIcon", "transparent", "flat", "fits"]) assert.equal(branding[key], true, `${key} for ${role} at ${width}px`);
      fs.writeFileSync(path.join(output, `dashboard-brand-${role}-${width}.png`), (await testWindow.webContents.capturePage()).toPNG());
    }
    for (const width of [1280, 1024, 650, 390]) {
      testWindow.setContentSize(width, 900);
      for (const page of ["dashboard", "records", "accounts", "patients", "appointments", "inventory", "logs", "access"]) {
        const header = await testWindow.webContents.executeJavaScript(`window.openWorkspaceHeaderPreview(${JSON.stringify(page)})`);
        assert.match(header.fontFamily, /Poppins/);
        assert.equal(header.fontWeight, "500");
        assert.equal(header.titleColor, "rgb(17, 24, 39)");
        assert.equal(header.background, "rgb(201, 247, 233)");
        assert.equal(header.bottomLine, "1px");
        assert.equal(header.topLine, "0px");
        assert.equal(header.fullTitle, true);
        assert.equal(header.fits, true, `Header controls must not overlap ${page} at ${width}px`);
        if (width >= 650) assert.equal(header.fullTextFits, true, `${page} should be fully readable at ${width}px`);
      }
      await testWindow.webContents.executeJavaScript("window.openWorkspaceHeaderPreview('accounts'); new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)))");
      assert.equal(await testWindow.webContents.executeJavaScript("window.checkAccountCreationLayout()"), true, `Create Account and filters fit without overlaps at ${width}px`);
      const accountTable = await testWindow.webContents.executeJavaScript("window.checkAccountTableLayout()");
      for (const [key, passed] of Object.entries(accountTable)) assert.equal(passed, true, `${key} for Account Management at ${width}px`);
      fs.writeFileSync(path.join(output, `account-management-create-${width}.png`), (await testWindow.webContents.capturePage()).toPNG());
      testWindow.webContents.focus();
      const floatingLabels = await testWindow.webContents.executeJavaScript("window.checkAccountFloatingLabels()");
      for (const [key, passed] of Object.entries(floatingLabels)) if (key !== 'animationDetails') assert.equal(passed, true, `${key} for account floating labels at ${width}px: ${JSON.stringify(floatingLabels.animationDetails)}`);
      // Request a fresh compositor frame after the focused hidden-window checks.
      await testWindow.webContents.capturePage();
      await testWindow.webContents.executeJavaScript("new Promise(resolve => setTimeout(resolve, 80))");
      fs.writeFileSync(path.join(output, `account-form-floating-${width}.png`), (await testWindow.webContents.capturePage()).toPNG());
      await testWindow.webContents.executeJavaScript("window.openWorkspaceHeaderPreview('access'); new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)))");
      fs.writeFileSync(path.join(output, `workspace-header-${width}.png`), (await testWindow.webContents.capturePage()).toPNG());
    }
    for (const [width, theme] of [[1440, "light"], [1280, "light"], [1024, "light"], [650, "dark"], [390, "light"], [390, "dark"]]) {
      testWindow.setContentSize(width, 900); testWindow.webContents.focus();
      const editing = await testWindow.webContents.executeJavaScript(`window.checkEditAccountLayout(${JSON.stringify(theme)})`);
      for (const [key, passed] of Object.entries(editing)) assert.equal(Boolean(passed), true, `${key} for Edit Account at ${width}px in ${theme}`);
      await testWindow.webContents.capturePage();
      await testWindow.webContents.executeJavaScript("new Promise(resolve => setTimeout(resolve, 80))");
      fs.writeFileSync(path.join(output, `edit-account-profile-style-${width}-${theme}.png`), (await testWindow.webContents.capturePage()).toPNG());
      await testWindow.webContents.executeJavaScript("document.querySelector('.account-edit-save-actions').scrollIntoView({ block: 'end' }); new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)))");
      fs.writeFileSync(path.join(output, `edit-account-actions-${width}-${theme}.png`), (await testWindow.webContents.capturePage()).toPNG());
    }
    console.log("PASS: Edit Account matches Update Profile with account initials, labelled sections, aligned PIN fields and bottom-right save actions at six width/theme combinations; protected fields and admin authorization are unchanged.");
    for (const [width, role, theme] of [[1280, "admin", "light"], [1024, "admin", "light"], [390, "admin", "light"], [650, "admin", "dark"]]) {
      testWindow.setContentSize(width, 900); testWindow.webContents.focus();
      const profile = await testWindow.webContents.executeJavaScript(`window.checkProfileFloatingLabels(${JSON.stringify(role)}, ${JSON.stringify(theme)})`);
      for (const [key, passed] of Object.entries(profile)) assert.equal(passed, true, `${key} for Personal Information at ${width}px in ${theme}`);
      await testWindow.webContents.capturePage();
      await testWindow.webContents.executeJavaScript("new Promise(resolve => setTimeout(resolve, 80))");
      fs.writeFileSync(path.join(output, `personal-information-floating-${width}-${theme}.png`), (await testWindow.webContents.capturePage()).toPNG());
    }
    for (const [width, theme] of [[1280, "light"], [1024, "light"], [390, "light"], [650, "dark"]]) {
      testWindow.setContentSize(width, 900); testWindow.webContents.focus();
      const medicine = await testWindow.webContents.executeJavaScript(`window.checkMedicineFloatingLabels(${JSON.stringify(theme)})`);
      for (const [key, passed] of Object.entries(medicine)) assert.equal(passed, true, `${key} for Add/Edit Medicine at ${width}px in ${theme}`);
      await testWindow.webContents.capturePage();
      await testWindow.webContents.executeJavaScript("new Promise(resolve => setTimeout(resolve, 80))");
      fs.writeFileSync(path.join(output, `add-medicine-floating-${width}-${theme}.png`), (await testWindow.webContents.capturePage()).toPNG());
    }
    await testWindow.webContents.executeJavaScript("document.documentElement.dataset.theme = 'light'");
    for (const [width, height, role] of [[1280, 900, "admin"], [1024, 768, "admin"], [650, 900, "admin"], [390, 844, "admin"]]) {
      testWindow.setContentSize(width, height);
      const directory = await testWindow.webContents.executeJavaScript(`window.openPatientScrollPreview(${JSON.stringify(role)})`);
      for (const key of ["scrollsVertically", "allPatientsPresent", "lastPatientReachable", "stickyHeader", "keyboardAccessible", "bounded", "bothAxesEnabled"]) {
        assert.equal(directory[key], true, `${key} for Patient Accounts at ${width}x${height}`);
      }
      if (width <= 650) assert.equal(directory.scrollsHorizontally, true, `Patient columns remain reachable at ${width}px`);
      fs.writeFileSync(path.join(output, `patient-directory-scroll-${width}.png`), (await testWindow.webContents.capturePage()).toPNG());
      assert.equal(await testWindow.webContents.executeJavaScript("window.openLastPatientFromDirectory()"), true, "Last patient's account action remains reachable");
    }
    console.log("PASS: Patient Accounts scrolls to the last patient with sticky headings and a reachable account action; direct account controls fit from 390px to 1280px. No clinic data or network access used.");
    app.exit(0);
  } catch (error) {
    console.error(error.stack || error.message);
    app.exit(1);
  }
});
