const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const path = require('node:path');

const appSource = fs.readFileSync(path.join(__dirname, '../src/app.js'), 'utf8');
function notificationRenderer() {
  const now = Date.parse('2026-10-12T06:30:00Z');
  const notices = [
    { id: 'unread', type: 'appointment', title: 'New Mobile Appointment', message: 'A patient requested a home service.', createdAt: now - 120000, read: false },
    { id: 'read', type: 'medical record', title: 'SMPE form submitted', message: 'Review the submitted medical form.', createdAt: now - 3600000, read: true },
  ];
  const context = vm.createContext({
    state: {},
    Date: class extends Date { static now() { return now; } },
    notices,
    visibleNotifications: () => notices,
    unreadNotifications: () => notices.filter(notice => !notice.read).length,
    esc: value => String(value ?? '').replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('"', '&quot;'),
  });
  for (const name of ['notificationStorageId', 'notificationTimestampMs', 'notificationTimeLabel', 'notificationRelativeTimeLabel', 'notificationBadgeMarkup', 'notificationButtonMarkup', 'notificationTypeMeta', 'notificationSectionMarkup', 'notificationFooterMarkup', 'notificationRowsMarkup', 'refreshNotificationsModal']) {
    const start = appSource.indexOf(`function ${name}(`);
    assert.ok(start >= 0, `${name} exists`);
    const end = appSource.indexOf('\nfunction ', start + 1);
    vm.runInContext(appSource.slice(start, end < 0 ? undefined : end), context);
  }
  return { context, notices, now };
}

test('mobile bookings create one persistent staff alert even without a backend staff notification', () => {
  const source = fs.readFileSync(path.join(__dirname, '../src/app.js'), 'utf8');
  const context = vm.createContext({
    data: { appointments: [{ id: 'mobile_1', bookingSource: 'mobile', patientName: 'Test Patient', createdAt: '2026-09-13T01:00:00Z' }], notifications: [] },
    NOTIFICATION_DELETED_KEY_BASE: 'deleted', NOTIFICATION_READ_KEY_BASE: 'read',
    desktopNotificationDismissals: () => ({ through: 0, ids: [] }),
    accountStorageKey: (key) => key, readStoredIdSet: () => new Set(),
    bookingSourceForAppointment: (row) => row.bookingSource,
    notificationIsDesktopRelevant: (row) => row.userId === 'desktop-staff',
  });
  for (const name of ['notificationStorageId', 'notificationTimestampMs', 'visibleNotifications']) {
    const start = source.indexOf(`function ${name}(`);
    const end = source.indexOf('\nfunction ', start + 1);
    vm.runInContext(source.slice(start, end), context);
  }
  const notices = vm.runInContext('visibleNotifications()', context);
  assert.equal(notices.length, 1);
  assert.equal(notices[0].referenceId, 'mobile_1');
  assert.equal(notices[0].read, false);
  context.data.notifications = [{ ...notices[0], read: true }];
  const merged = vm.runInContext('visibleNotifications()', context);
  assert.equal(merged.length, 1);
  assert.equal(merged[0].read, true);
  context.data.notifications = [];
  assert.equal(vm.runInContext('visibleNotifications()', context).length, 1);
  context.data.desktopNotificationReadIds = [merged[0].id];
  assert.equal(vm.runInContext('visibleNotifications()', context)[0].read, true);
  context.data.desktopNotificationReadIds = [];
  assert.equal(vm.runInContext('visibleNotifications()', context)[0].read, false);
});

test('notifications match the mobile list with transparent icons, unread dots and right-side times', () => {
  const { context } = notificationRenderer();
  const html = context.notificationRowsMarkup();
  assert.equal((html.match(/class="notification-icon"/g) || []).length, 2);
  assert.equal((html.match(/class="notification-unread-dot"/g) || []).length, 1);
  assert.match(html, /data-notice-open="unread"/);
  assert.match(html, /class="notification-time" data-notification-relative/);
  assert.match(html, /2m ago/);
  assert.match(html, /1h ago/);
  assert.doesNotMatch(html, /notification-new-badge|notification-source|notification-open|notification-meta/);
  assert.match(context.notificationSectionMarkup(), /Recent Updates/);
  assert.match(context.notificationSectionMarkup(), /Mark as Read/);
  assert.doesNotMatch(context.notificationSectionMarkup(), /disabled/);
  assert.doesNotMatch(context.notificationFooterMarkup(), /data-notifications-read/);
});

test('mark-as-read is disabled after reading all notices, including an empty mailbox', () => {
  const { context, notices } = notificationRenderer();
  notices.forEach(notice => { notice.read = true; });
  assert.match(context.notificationSectionMarkup(), /data-notifications-read disabled/);
  assert.doesNotMatch(context.notificationRowsMarkup(), /notification-unread-dot/);
  assert.match(context.notificationSectionMarkup([]), /disabled/);
  assert.match(context.notificationRowsMarkup([]), /No recent updates/);
});

test('notification text and IDs are escaped instead of executing markup', () => {
  const { context, now } = notificationRenderer();
  const html = context.notificationRowsMarkup([{ id: 'id" onclick="bad', title: '<script>bad</script>', message: '<img src=x onerror=bad>', createdAt: now }]);
  assert.doesNotMatch(html, /<script>|<img/);
  assert.match(html, /&lt;script>/);
  assert.match(html, /data-notice-open="id&quot; onclick=&quot;bad"/);
});

test('relative times remain compact while preserving the full date in the tooltip', () => {
  const { context, now } = notificationRenderer();
  for (const [age, expected] of [[0, 'Now'], [30_000, 'Now'], [120_000, '2m ago'], [7_200_000, '2h ago'], [172_800_000, '2d ago']]) {
    assert.equal(context.notificationRelativeTimeLabel({ createdAt: now - age }), expected);
  }
  assert.match(context.notificationRelativeTimeLabel({ createdAt: now - 8 * 86400000 }), /Oct/);
  assert.equal(context.notificationRelativeTimeLabel({}), 'Time unavailable');
  assert.match(context.notificationRowsMarkup(), /title="2 min ago · .*2026/);
});

test('bell badges hide at zero and display readable single, double and capped counts', () => {
  const { context, notices } = notificationRenderer();
  assert.equal(context.notificationBadgeMarkup(0), '');
  for (const count of [1, 2, 3, 12, 99]) {
    assert.match(context.notificationBadgeMarkup(count), new RegExp(`>${count}</span>`));
  }
  assert.match(context.notificationBadgeMarkup(100), />99\+<\/span>/);
  assert.match(context.notificationButtonMarkup(), /aria-label="Notifications, 1 unread"/);
  notices[0].read = true;
  assert.doesNotMatch(context.notificationButtonMarkup(), /notification-badge/);
  assert.match(context.notificationButtonMarkup(), /aria-label="Open notifications"/);
});

test('live modal refresh updates the section, rows and badge together', () => {
  const { context, notices } = notificationRenderer();
  const section = {}, list = {}, footer = {};
  let badgeUpdates = 0;
  context.notificationModalIsOpen = () => true;
  context.modalRoot = { querySelector: selector => ({ '.notification-section': section, '.notification-list': list, '.notification-modal .modal-footer': footer })[selector] };
  context.syncNotificationBadge = () => { badgeUpdates++; };
  notices[0].read = true;
  context.refreshNotificationsModal();
  assert.match(section.innerHTML, /disabled/);
  assert.doesNotMatch(list.innerHTML, /notification-unread-dot/);
  assert.match(footer.innerHTML, /data-close-modal/);
  assert.equal(badgeUpdates, 1);
});

test('legacy per-message human chat notices collapse into one stable alert without reviving a read or deleted alert',()=>{
 const readIds=new Set(['old-1']),deletedIds=new Set(),id='a'.repeat(64);
 const context=vm.createContext({data:{appointments:[],medicalRecords:[],notifications:[
  {id:'old-1',type:'human_chat',referenceId:id,userId:'desktop-staff',createdAt:'2026-11-01T00:00:00Z'},
  {id:'old-2',type:'human_chat',referenceId:id,userId:'desktop-staff',createdAt:'2026-11-02T00:00:00Z'},
  {id:'native_chat_'+id,type:'human_chat',referenceId:id,userId:'desktop-staff',createdAt:'2026-11-02T01:00:00Z'},
  {id:'other',type:'human_chat',referenceId:'b'.repeat(64),userId:'desktop-staff',createdAt:'2026-11-02T02:00:00Z'},
 ]},NOTIFICATION_DELETED_KEY_BASE:'deleted',NOTIFICATION_READ_KEY_BASE:'read',desktopNotificationDismissals: () => ({ through: 0, ids: [] }),accountStorageKey:key=>key,readStoredIdSet:key=>key==='read'?readIds:deletedIds,notificationIsDesktopRelevant:()=>true,bookingSourceForAppointment:()=>''});
 for(const name of ['notificationStorageId','notificationTimestampMs','visibleNotifications']){const start=appSource.indexOf(`function ${name}(`),end=appSource.indexOf('\nfunction ',start+1);vm.runInContext(appSource.slice(start,end),context);}
 let result=context.visibleNotifications();assert.equal(result.length,2);assert.equal(result.find(row=>row.referenceId===id).id,'native_chat_'+id);assert.equal(result.find(row=>row.referenceId===id).read,true);
 deletedIds.add('old-2');result=context.visibleNotifications();assert.equal(result.length,1);assert.equal(result[0].id,'native_chat_'+'b'.repeat(64));
});
