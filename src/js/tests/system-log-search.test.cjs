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
    state: { role: 'admin', search: '' },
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
  vm.runInContext(source.slice(filterStart, filterEnd), context);
  vm.runInContext(renderSource, context);
  return context;
}
test('System Logs shows its search hint inside the input with an accessible label', () => {
  const context = renderer();
  const html = context.renderSystemLogs();
  assert.doesNotMatch(html, /Admin System Logs/);
  assert.match(html, /<input data-search aria-label="Search system logs" placeholder="Search system logs\.\.\." value="">/);
  assert.equal((html.match(/data-search/g) || []).length, 1);
  for (const filter of ['role', 'action', 'source', 'date']) assert.ok(html.includes(`data-system-log-filter="${filter}"`));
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

test('Website is removed only from the source choices, while old events remain under All sources', () => {
  const c = renderer();
  c.data.auditLogs.push({ ...c.data.auditLogs[0], id: 'legacy-website-log', source: 'website', createdAt: '2026-10-20T01:00:00Z' });
  const before = JSON.stringify(c.data.auditLogs);
  c.state.systemLogSourceFilter = 'website';
  const html = c.renderSystemLogs(), select = html.match(/<select data-system-log-filter="source">([\s\S]*?)<\/select>/)[1];
  assert.deepEqual([...select.matchAll(/option value="([^"]+)"/g)].map(match => match[1]), ['all', 'mobile', 'desktop']);
  assert.equal(c.state.systemLogSourceFilter, 'all');
  assert.match(html, /data-log-view="legacy-website-log"/); assert.equal(JSON.stringify(c.data.auditLogs), before);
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
