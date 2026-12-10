// Real DOM/style checks with synthetic notices, isolated storage and no network access.
const { app, BrowserWindow } = require("electron");
const fs = require("node:fs");
const path = require("node:path");
const assert = require("node:assert/strict");
const source = fs.readFileSync(path.join(__dirname, "../src/app.js"), "utf8");
const workspaceFont = fs.readFileSync(path.join(__dirname, "../src/assets/fonts/Poppins-Medium.ttf")).toString("base64");
const css = fs.readFileSync(path.join(__dirname, "../src/styles.css"), "utf8").replace("./assets/fonts/Poppins-Medium.ttf", `data:font/ttf;base64,${workspaceFont}`);
function functionSource(name) {
  const start = source.indexOf(`function ${name}(`);
  assert.ok(start >= 0, `${name} exists`);
  const remaining = source.slice(start);
  const end = remaining.slice(1).search(/\n(?:async )?function /);
  return end < 0 ? remaining : remaining.slice(0, end + 1);
}
function clickBlock(startText, endText) {
  const start = source.indexOf(startText), end = source.indexOf(endText, start + startText.length);
  assert.ok(start >= 0 && end > start);
  return source.slice(start, end);
}
const functions = ["notificationStorageId", "notificationTimestampMs", "notificationTimeLabel", "notificationRelativeTimeLabel", "notificationTypeMeta", "notificationDestinationPage", "notificationIsDesktopRelevant", "relatedAppointmentForNotification", "desktopNotificationDismissals", "visibleNotifications", "unreadNotifications", "notificationBadgeMarkup", "notificationButtonMarkup", "notificationSectionMarkup", "clearDesktopNotifications", "undoClearDesktopNotifications", "notificationFooterMarkup", "notificationSourceMeta", "notificationDetailMarkup", "openNotificationDetail", "openNotificationRecord", "returnFromNotificationDetail", "notificationRowsMarkup", "notificationModalIsOpen", "refreshNotificationsModal", "markNotificationsReadInDesktop", "syncNotificationBadge", "showModal", "closeModal", "showNotifications"];

app.disableHardwareAcceleration();
app.whenReady().then(async () => {
  const testWindow = new BrowserWindow({ show: false, width: 1280, height: 900, webPreferences: { sandbox: true, contextIsolation: true, backgroundThrottling: false, partition: "notification-ui-regression" } });
  testWindow.webContents.session.webRequest.onBeforeRequest((details, callback) => callback({ cancel: !details.url.startsWith("data:") }));
  try {
    await testWindow.loadURL("data:text/html,<html><head><meta charset='UTF-8'></head><body><header class='topbar'><div class='page-heading'><h1>Dashboard</h1></div><div class='topbar-spacer'></div><div id='bell'></div></header><div id='modalRoot'></div></body></html>");
    const result = await testWindow.webContents.executeJavaScript(`(async () => {
      try {
      const style = document.createElement('style'); style.textContent = ${JSON.stringify(css)}; document.head.append(style);
      const modalRoot = document.querySelector('#modalRoot'), state = { screen: 'app', role: 'admin', page: 'dashboard', firebase: { uid: 'synthetic-admin' } };
      const data = { appointments: [{ id: 'AP-1', bookingSource: 'desktop' }], notifications: [] }, opened = [];
      const sets = new Map(), cutoffs = new Map(), NOTIFICATION_DELETED_KEY_BASE = 'deleted', NOTIFICATION_READ_KEY_BASE = 'read', NOTIFICATION_CLEARED_KEY_BASE = 'cleared', STORED_NOTIFICATION_LIMIT = 1000;
      const localStorage = {getItem: key => cutoffs.get(key) ?? null, setItem: (key, value) => cutoffs.set(key, value)};
      const accountStorageKey = key => key + ':' + state.firebase.uid, readStoredIdSet = key => new Set(sets.get(key) || []), writeStoredIdSet = (key, value) => sets.set(key, new Set(value));
      const toast = () => {};
      const bookingSourceForAppointment = row => row.bookingSource, activeProfile = () => ({ userId: 'synthetic-admin' });
      const esc = value => String(value ?? '').replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('"', '&quot;');
      const restoreVisibleFormDrafts = () => {}, syncDesktopNotificationReadState = async () => {};
      const appointmentDetailsDialog = id => opened.push(id), renderAtWorkspaceTop = () => opened.push(state.page);
      const canAccessDesktopPage = () => true, refreshDashboardBlocksInPlace = () => {}, isAppointmentHistoryEntry = () => false;
      const appointmentServiceName = () => 'Home service', appointmentTimeSlotLabel = () => '07:00 AM', appointmentStatus = () => 'pending';
      const cap = value => value, fmtDate = value => value, openAppointmentsView = () => { state.page = 'appointments'; };
      ${functions.map(functionSource).join("\n")}
      document.addEventListener('click', event => {
        const t = event.target.closest('button'); if (!t) return;
        if (t.matches('[data-notifications]')) return showNotifications();
        if (t.matches('[data-close-modal]')) return closeModal();
        if (t.dataset.notificationOpenRecord) return openNotificationRecord(t.dataset.notificationOpenRecord);
        if (t.matches('[data-notification-detail-back]')) return returnFromNotificationDetail();
        ${clickBlock('  if (t.matches("[data-notifications-read]")) {', '  if (t.dataset.accessView) {')}
        ${clickBlock('  if (t.dataset.noticeOpen) {', '  if (t.dataset.loginMode) {')}
      });
      const check = (condition, message) => { if (!condition) throw new Error(message); };
      const populate = count => { sets.clear(); data.notifications = Array.from({ length: count }, (_, index) => ({ id: 'notice-' + index, userId: 'desktop-staff', type: index % 2 ? 'medical record' : 'appointment', title: index % 2 ? 'Student Medical & Physical Examination form submitted for clinic review' : 'New Mobile Appointment', message: 'A patient submitted a request. Open this update to view the full information.', createdAt: Date.now() - (index + 1) * 120000, read: false, referenceId: index === 0 ? 'AP-1' : '' })); };
      populate(1); document.querySelector('#bell').innerHTML = notificationButtonMarkup();
      for (const count of [1, 2, 3, 12, 99, 100]) {
        populate(count); syncNotificationBadge();
        const badge = document.querySelector('.notification-badge'), button = document.querySelector('.notification-btn');
        const computed = getComputedStyle(badge), rect = badge.getBoundingClientRect(), parent = button.getBoundingClientRect();
        check(rect.width === 22 && rect.height === 22, 'Badge must remain circular for ' + count);
        check(computed.backgroundColor === 'rgb(239, 68, 68)' && computed.backgroundImage === 'none' && computed.boxShadow === 'none', 'Badge must be solid red without a glow');
        check(computed.color === 'rgb(255, 255, 255)' && computed.justifyContent === 'center' && computed.alignItems === 'center', 'Badge numbers must be centered and white');
        check(Math.abs(rect.right - parent.right) <= 4 && Math.abs(rect.top - parent.top) <= 4, 'Badge must stay anchored to bell corner');
        const range = document.createRange(); range.selectNodeContents(badge); const text = range.getBoundingClientRect();
        check(text.width <= 18 && Math.abs((text.left + text.right) / 2 - (rect.left + rect.right) / 2) < 1, 'Count must fit and remain centered');
        check(badge.textContent === (count > 99 ? '99+' : String(count)), 'Count formatting');
      }
      populate(0); syncNotificationBadge(); check(!document.querySelector('.notification-badge'), 'Zero hides badge');
      populate(3); syncNotificationBadge(); document.querySelector('[data-notifications]').click();
      check(document.querySelector('.notification-section h4').textContent === 'Recent Updates', 'Mobile section heading');
      check(document.querySelector('.notification-mark-button').textContent === 'Mark as Read', 'Mobile read action');
      check(getComputedStyle(document.querySelector('.notification-icon')).backgroundColor === 'rgba(0, 0, 0, 0)', 'Icon has no background');
      document.querySelector('[data-notice-open="notice-0"]').click();
      check(document.querySelector('.notification-context') && document.querySelector('.notification-badge').textContent === '2' && !opened.length, 'Click opens notification details and reads one notice without navigating');
      document.querySelector('[data-notification-open-record]').click();
      check(opened[0] === 'AP-1', 'Open uses the linked appointment in the isolated legacy appointment fixture');
      document.querySelector('[data-notifications]').click(); document.querySelector('[data-notifications-read]').click();
      check(!document.querySelector('.notification-badge') && document.querySelector('.notification-mark-button').disabled, 'Mark all read clears count and disables action');
      check(!document.querySelector('.notification-unread-dot'), 'Read items have no red dots');
      const original = JSON.stringify(data.notifications);
      document.querySelector('[data-notifications-clear]').click();
      check(!document.querySelector('.notification-item, .notification-badge') && JSON.stringify(data.notifications) === original, 'Clear All hides every visible notice without changing shared data');
      document.querySelector('[data-notifications-undo]').click();
      check(document.querySelectorAll('.notification-item').length === 3, 'Undo Clear restores the existing list');
      document.querySelector('[data-notifications-clear]').click();
      showNotifications();
      check(!document.querySelector('.notification-item'), 'The cleared list stays empty after reopening');
      state.firebase.uid = 'synthetic-staff';
      check(visibleNotifications().length === 3, 'Other accounts retain shared notices');
      state.firebase.uid = 'synthetic-admin';
      data.notifications.push({ id: 'new-notice', userId: 'desktop-staff', title: 'New clinic update', createdAt: Date.now() + 1000 });
      refreshNotificationsModal();
      check(document.querySelectorAll('.notification-item').length === 1 && document.querySelector('[data-notice-open="new-notice"]') && document.querySelector('.notification-badge')?.textContent === '1', 'New notifications remain visible and unread');
      cutoffs.clear();
      cutoffs.set(accountStorageKey(NOTIFICATION_CLEARED_KEY_BASE), String(Date.now() - 5000));
      check(desktopNotificationDismissals().through > 0 && desktopNotificationDismissals().ids.length === 0, "Legacy clear time is preserved");
      const firstChat = { id: "chat-message-1", type: "human_chat", referenceId: "thread-1", userId: "desktop-staff" };
      data.notifications = [
        { id: "existing-notice", title: "Earlier update", userId: "desktop-staff", createdAt: Date.now() + 120000 },
        { ...firstChat, createdAt: Date.now() - 2000 },
        { ...firstChat, id: "chat-message-2", createdAt: Date.now() - 1000 },
      ];
      refreshNotificationsModal();
      check(document.querySelectorAll(".notification-item").length === 2, "Chat notices are grouped before clearing");
      document.querySelector("[data-notifications-clear]").click();
      closeModal();
      state.page = "inventory";
      data.notifications = data.notifications.map(notice => ({...notice, createdAt: Date.now() + 240000}));
      document.querySelector("#bell").innerHTML = notificationButtonMarkup();
      check(!document.querySelector(".notification-badge"), "Switching workspaces after a live replay does not restore the red dot");
      showNotifications();
      check(!document.querySelector(".notification-item"), "Replayed notices stay cleared");
      data.notifications.push({ ...firstChat, id: "chat-message-3", createdAt: Date.now() + 1000 });
      refreshNotificationsModal();
      check(document.querySelectorAll(".notification-item").length === 1 && document.querySelector(".notification-badge")?.textContent === "1", "A new message in the same chat still restores the red dot");
      cutoffs.clear();
      populate(0); refreshNotificationsModal(); check(document.querySelector('.notification-empty strong').textContent === 'No recent updates', 'Mobile empty state');
      populate(18); refreshNotificationsModal();
      window.notificationLayout = () => {
        const modal = document.querySelector('.notification-modal'), list = document.querySelector('.notification-list');
        const rows = [...document.querySelectorAll('.notification-item')];
        return {
          modalFits: modal.getBoundingClientRect().left >= 0 && modal.getBoundingClientRect().right <= innerWidth && modal.getBoundingClientRect().bottom <= innerHeight,
          scrolls: list.scrollHeight > list.clientHeight && list.clientHeight > 0,
          titlesFit: rows.every(row => row.querySelector('strong').getBoundingClientRect().right <= row.querySelector('time').getBoundingClientRect().left),
          countSolid: getComputedStyle(document.querySelector('.notification-badge')).backgroundColor === 'rgb(239, 68, 68)',
          iconTransparent: getComputedStyle(rows[0].querySelector('.notification-icon')).backgroundColor === 'rgba(0, 0, 0, 0)',
          rowBackground: getComputedStyle(rows[0]).backgroundColor,
          width: innerWidth,
        };
      };
      return { interactionsPassed: true, layout: window.notificationLayout() };
      } catch (error) { return { error: String(error.stack || error) }; }
    })()`);
    if (result.error) throw new Error(result.error);
    assert.equal(result.interactionsPassed, true);
    const output = path.join(__dirname, "../out/notification-ui-qa");
    fs.mkdirSync(output, { recursive: true });
    for (const [width, height, theme] of [[1280, 900, "light"], [414, 760, "light"], [414, 400, "light"], [1280, 900, "dark"]]) {
      testWindow.setContentSize(width, height);
      await testWindow.webContents.executeJavaScript(`document.documentElement.dataset.theme = ${JSON.stringify(theme)}; new Promise(resolve => setTimeout(resolve, 220))`);
      const layout = await testWindow.webContents.executeJavaScript("window.notificationLayout()");
      for (const key of ["modalFits", "scrolls", "titlesFit", "countSolid", "iconTransparent"]) assert.equal(layout[key], true, `${key} at ${width}x${height} ${theme}`);
      assert.equal(layout.rowBackground, theme === "dark" ? "rgb(13, 36, 34)" : "rgb(255, 255, 255)", "Rows must match the active theme after the background transition");
      fs.writeFileSync(path.join(output, `notifications-${width}x${height}-${theme}.png`), (await testWindow.webContents.capturePage()).toPNG());
    }
    console.log("PASS: Notification clicks, read-all, live empty state, solid circular counts 1/2/3/12/99/99+, scrolling and light/dark responsive layouts. No clinic data or network access used.");
    app.exit(0);
  } catch (error) {
    console.error(error.stack || error.message);
    app.exit(1);
  }
});
