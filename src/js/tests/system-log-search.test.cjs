const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const source = fs.readFileSync(path.join(__dirname, '../../app.js'), 'utf8');
const start = source.indexOf('function renderSystemLogs() {');
assert.ok(start >= 0);
const remaining = source.slice(start);
const end = remaining.slice(1).search(/\n(?:async )?function /);
const renderSource = end < 0 ? remaining : remaining.slice(0, end + 1);
const esc = value => String(value ?? '').replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('"', '&quot;');
function renderer() {
  const context = vm.createContext({
    AlphaHistoryActivity: require('../history-activity'),
    state: { role: 'admin', search: '', systemLogSection: 'activity' },
    data: { auditLogs: [
      { id: 'first-test-log', actorName: 'Test Admin', actorEmail: 'admin@example.test', actorRole: 'admin', summary: 'Account updated', action: 'account_updated', source: 'desktop', createdAt: '2026-10-19T01:00:00Z' },
      { id: 'second-test-log', actorName: 'Test Staff', actorEmail: 'staff@example.test', actorRole: 'staff', summary: 'Signed in', action: 'login', source: 'desktop', createdAt: '2026-10-19T02:00:00Z' },
    ] },
    esc, todayISO: '2026-10-19', resolveSystemLogActor: log => log,
    systemLogMatchesAction: () => true, systemLogDateKey: log => log.createdAt.slice(0, 10),
    systemLogSummaryText: log => log.summary, systemLogSourceBadge: esc,
    initials: value => value.split(' ').map(part => part[0]).join(''),
    statusBadge: esc, fmtDateTime: value => value, queueMetric: () => '', cap: value => value,
  });
  const filterStart = source.indexOf('function filteredSystemLogs(');
  const filterEnd = source.indexOf('\nfunction systemLogExportPayload(', filterStart);
  for (const name of ['normalizeSystemLogAction', 'systemLogMatchesAction']) {
    const rest = source.slice(source.indexOf('function ' + name + '(')), end = rest.slice(1).search(/\n(?:async )?function /);
    vm.runInContext(rest.slice(0, end + 1), context);
  }
  vm.runInContext(source.slice(source.indexOf('function systemLogSectionValue('), filterStart), context);
  vm.runInContext(source.slice(filterStart, filterEnd), context);
  vm.runInContext(renderSource, context);
  return context;
}
test('System Logs shows its search hint inside the input with an accessible label', () => {
  const context = renderer();
  const html = context.renderSystemLogs();
  assert.deepEqual([...html.matchAll(/data-system-log-section="([^"]+)"/g)].map(match => match[1]), ['desktop', 'mobile', 'activity']);
  assert.match(html, /class="system-log-tabs" role="tablist" aria-label="System Logs"/);
  assert.doesNotMatch(html, /Admin System Logs/);
  assert.match(html, /<input data-search aria-label="Search system logs" placeholder="Search system logs\.\.\." value="">/);
  assert.equal((html.match(/data-search/g) || []).length, 1);
  for (const filter of ['role', 'action', 'date']) assert.ok(html.includes(`data-system-log-filter="${filter}"`));
});

test('Activity Logs includes Total Logins beside its activity summaries and preserves historical events', () => {
  const context = renderer(), metrics = [];
  context.queueMetric = (icon, value, label) => { metrics.push({ label, value }); return ''; };
  context.data.auditLogs.push({ ...context.data.auditLogs[0], id: 'legacy-appointment-log', action: 'appointment_completed', actionLabel: 'Appointment Completed' });
  const before = JSON.stringify(context.data.auditLogs), html = context.renderSystemLogs();
  assert.deepEqual(metrics.map(metric => metric.label), ['Total Activities', 'Total Logins', 'Desktop Activities', 'Mobile Activities', 'Activities Today']);
  assert.equal(metrics[0].value, 2);
  assert.equal(metrics[1].value, 1);
  assert.match(html, /class="metrics-grid queue-stats system-logs-metrics system-logs-metrics-activity"/);
  assert.doesNotMatch(html, /Appointment Activity/);
  assert.doesNotMatch(html, /data-log-view="legacy-appointment-log"|Appointment|Scheduling/);
  assert.equal(JSON.stringify(context.data.auditLogs), before);
});
test('The search hint does not replace typed text or change matching by user, email and action', () => {
  const context = renderer();
  for (const search of ['Test Admin', 'ADMIN@EXAMPLE.TEST', 'account updated']) {
    context.state.search = search;
    const html = context.renderSystemLogs();
    assert.ok(html.includes(`value="${esc(search)}"`));
    assert.match(html, /data-log-view="first-test-log"/);
    assert.doesNotMatch(html, /data-log-view="second-test-log"/);
  }
});
test('Typed search text is escaped and System Logs remains administrator-only', () => {
  const context = renderer();
  context.state.search = '" autofocus onfocus="test';
  assert.ok(context.renderSystemLogs().includes(`value="${esc(context.state.search)}"`));
  assert.doesNotMatch(context.renderSystemLogs(), /value="" autofocus/);
  context.state.role = 'staff';
  const restricted = context.renderSystemLogs();
  assert.match(restricted, /visible to administrators only/);
  assert.doesNotMatch(restricted, /data-search|data-log-view|data-history-activity/);
});

test('source choices and combined rows contain only Desktop/Mobile while legacy Website events remain stored', () => {
  const c = renderer();
  c.data.auditLogs.push({ ...c.data.auditLogs[0], id: 'legacy-website-log', source: 'website', createdAt: '2026-10-20T01:00:00Z' });
  const before = JSON.stringify(c.data.auditLogs);
  c.state.systemLogSection = 'activity'; c.state.systemLogSourceFilter = 'website';
  const html = c.renderSystemLogs(), select = html.match(/<select data-system-log-filter="source">([\s\S]*?)<\/select>/)[1];
  assert.deepEqual([...select.matchAll(/option value="([^"]+)"/g)].map(match => match[1]), ['all', 'mobile', 'desktop']);
  assert.equal(c.state.systemLogSourceFilter, 'all');
  assert.doesNotMatch(html, /data-log-view="legacy-website-log"/); assert.equal(JSON.stringify(c.data.auditLogs), before);
});

test('System Logs retains its previous layout without the daily activity panel', () => {
  const c = renderer();
  c.data.auditLogs.push({ ...c.data.auditLogs[0], id: 'third-test-log', createdAt: '2026-10-20T01:00:00Z' });
  c.state.systemLogDateFilter = '2026-10-20';
  const html = c.renderSystemLogs();
  assert.doesNotMatch(html, /Daily system activity|history-activity|data-history-/);
  assert.match(html, /<\/div><article class="card table-card system-logs-card">/);
  assert.match(html, /data-log-view="third-test-log"/);
  assert.doesNotMatch(html, /data-log-view="first-test-log"|data-log-view="second-test-log"/);
  c.state.search = 'Test Staff'; const filtered = c.renderSystemLogs();
  assert.doesNotMatch(filtered, /Daily system activity|history-activity|data-history-/);
  assert.doesNotMatch(filtered, /data-log-view=/);
  assert.match(filtered, /data-system-log-filter="date"/);
});

test('Desktop and Mobile pages show login-only summaries and omit irrelevant action/source controls',()=>{
  const c=renderer(),metrics=[];c.queueMetric=(_icon,value,label)=>{metrics.push({value,label});return '';};
  c.data.auditLogs[1].status='success';
  c.data.auditLogs.push({...c.data.auditLogs[1],id:'failed-login',action:'login_failed',status:'failed'}, {...c.data.auditLogs[1],id:'mobile-login',source:'mobile',action:'patient_login'}, {...c.data.auditLogs[0],id:'mobile-pin',source:'mobile',action:'patient_pin_verified'});
  c.state.systemLogSection='desktop';c.state.systemLogActionFilter='inventory';
  let html=c.renderSystemLogs();
  assert.deepEqual(metrics.map(item=>item.label),['Total Logins','Successful Logins','Failed Logins','Logins Today']);
  assert.deepEqual(metrics.slice(0,3).map(item=>item.value),[2,1,1]);
  assert.doesNotMatch(html,/Login events only from AlphaStar Desktop|All recorded Desktop and Mobile activity/);
  assert.doesNotMatch(html,/data-system-log-filter="(?:source|action)"|data-log-view="(?:first-test-log|mobile-login|mobile-pin)"/);
  metrics.length=0;c.state.systemLogSection='mobile';html=c.renderSystemLogs();
  assert.equal(metrics[0].value,1);assert.match(html,/data-log-view="mobile-login"/);assert.doesNotMatch(html,/data-log-view="(?:failed-login|second-test-log|mobile-pin)"/);
  assert.doesNotMatch(html,/system-logs-metrics-activity/);
  c.state.systemLogSection='activity';c.state.systemLogActionFilter='all';
  const totals=()=>{metrics.length=0;c.renderSystemLogs();return Object.fromEntries(metrics.map(item=>[item.label,item.value]));};
  assert.equal(totals()['Total Logins'],3,'Both platforms include successful and failed login events without PIN checks');
  c.state.systemLogSourceFilter='mobile';assert.equal(totals()['Total Logins'],1);
  c.state.systemLogRoleFilter='admin';assert.equal(totals()['Total Logins'],0);
  c.state.systemLogRoleFilter='all';c.state.search='Test Staff';assert.equal(totals()['Total Logins'],1);
  c.state.search='';c.state.systemLogActionFilter='security';assert.equal(totals()['Total Logins'],0);
  c.state.systemLogActionFilter='all';c.state.systemLogDateFilter='2026-10-20';assert.equal(totals()['Total Logins'],0);
  c.state.systemLogDateFilter='2026-10-19';assert.equal(totals()['Total Logins'],1);
  c.data.auditLogs.push({...c.data.auditLogs[1],id:'new-live-login',source:'mobile',action:'patient_login'});
  assert.equal(totals()['Total Logins'],2,'The next live render includes new matching logins');
});
