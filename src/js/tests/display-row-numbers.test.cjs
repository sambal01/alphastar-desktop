'use strict';
const test = require('node:test'), assert = require('node:assert/strict');
const fs = require('node:fs'), path = require('node:path'), vm = require('node:vm');
const AlphaWorkspaceReports = require('../workspace-reports');
const source = fs.readFileSync(path.join(__dirname, '../../app.js'), 'utf8');
function extract(name) {
  const start = source.lastIndexOf('\nfunction ' + name + '('); assert.ok(start >= 0, name);
  const rest = source.slice(start + 1), end = rest.slice(1).search(/\n(?:async )?function /);
  return end < 0 ? rest : rest.slice(0, end + 1);
}
const cases = [
  ['Medicine Inventory', 'renderInventory', 11], ['Supply Inventory', 'renderSupplyInventory', 10],
  ['Mobile Accounts', 'renderPatients', 7], ['Patient Records', 'renderPatientRecordsDirectory', 8],
  ['Patient Approval', 'renderSmpeDirectory', 6], ['Patient History', 'renderSmpeDirectory', 6],
];
function fixture(name, render) {
  const rows = ['Alpha', 'Beta', 'Gamma'].map((name, index) => ({
    id: 'KEEP-' + (index + 7), userId: 'uid-' + (index + 7), key: 'form-' + (index + 7),
    name, patientName: name, patientNo: 'PAT-' + (index + 7), email: name + '@example.invalid', contact: 'Synthetic',
    stock: 12, reorder: 3, unit: 'Boxes', category: 'Synthetic', generic: 'Generic', directoryStatus: 'active',
    record: { medicalRecordId: 'FORM-' + (index + 7), status: 'Pending', submittedAt: '2026-11-18T00:00:00Z' },
  }));
  const context = vm.createContext({
    state: { role: 'admin', subview: 'list', search: '', filter: 'all', inventoryView: 'medicine', medicalRecordsView: name === 'Patient History' ? 'history' : 'approval' },
    data: { inventory: rows, supplies: rows, patients: rows }, visible: rows,
    esc: value => String(value ?? '').replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('"', '&quot;'),
    initials: name => name[0], cap: value => value, fmtDate: value => value || 'Not recorded', queueMetric: () => '',
    statusBadge: value => '<span>' + value + '</span>', smpeStatusBadge: () => '<span>Pending</span>',
    AlphaWorkspaceReports,
    inventoryActions: item => '<button data-inventory-view="' + item.id + '">Manage</button>',
    renderPatientMonthSelector: () => '', renderRecordMonthFilter: () => '',
    AlphaSmpe: { text: value => String(value ?? ''), historyView: view => view === 'history', directoryType: () => 'all', dateFilterKey: () => 'submittedDate', date: value => value || '', submittedAt: record => record.submittedAt, clinicReceivedDate: () => '' },
  });
  for (const filtered of ['filteredPatientAccounts', 'filteredPatientRecords', 'filteredSmpeDirectory']) context[filtered] = () => context.visible;
  for (const fn of ['stockStatus', 'supplyDisplayId', 'inventoryStockExportRows', 'inventoryStockExportPayload', 'filteredSupplies', render]) vm.runInContext(extract(fn), context);
  return { context, rows, html: () => context[render]() };
}
for (const [name, render, columns] of cases) test(name + ' reseeds display numbers without changing IDs, data or action targets', () => {
  const { context, rows, html } = fixture(name, render);
  const inventory = name.includes('Inventory');
  if (inventory) rows.reverse();
  const savedIds = rows.map(row => row.id);
  const numbers = markup => [...markup.matchAll(inventory ? /<td class="(?:inventory|supply)-id-cell"[^>]*><strong[^>]*>(?:MED-|SUP )(\d+)<\/strong>/g : /<td class="record-row-number" data-label="No\.\">(\d+)<\/td>/g)].map(match => Number(match[1]));
  for (const role of ['admin', 'staff', 'doctor']) {
    context.state.role = role;
    const before = JSON.stringify(rows), markup = html();
    assert.deepEqual(numbers(markup), [1, 2, 3]);
    assert.equal((markup.match(/<th\b/g) || []).length, columns);
    if (inventory) {
      assert.doesNotMatch(markup, /record-row-number|data-label="No\."|>No\.</);
      assert.match(markup, new RegExp('<thead><tr><th scope="col">' + (name === 'Medicine Inventory' ? 'Medicine' : 'Supply') + ' ID</th>'));
      assert.match(markup, /title="KEEP(?:-| )7"/);
    } else assert.match(markup, /<th scope="col" class="record-row-number">No\.<\/th>/);
    assert.equal(JSON.stringify(rows), before);
    if (name.includes('Inventory')) assert.match(markup, /data-(?:supply-manage|inventory-view)="KEEP-7"/);
    else assert.ok(markup.includes(name.includes('Patient Approval') || name === 'Patient History' ? 'FORM-7' : 'KEEP-7'));
  }
  context.visible = rows.slice(1); context.state.search = 'Beta';
  assert.deepEqual(numbers(html()), inventory ? [2] : [1, 2]);
  if (inventory) {
    const kind = name === 'Medicine Inventory' ? 'medicine' : 'supply';
    const expected = kind === 'medicine' ? 'MED-002' : 'SUP 002';
    for (const format of ['pdf', 'xlsx']) {
      const exported = context.inventoryStockExportPayload(format, kind).rows;
      assert.deepEqual(Array.from(exported, row => row[kind + 'Id']), [expected]);
      assert.equal(exported[0][kind], 'Beta');
    }
  }
  context.visible = []; context.state.search = 'No match';
  assert.deepEqual(numbers(html()), []);
  assert.match(html(), new RegExp('colspan="' + columns + '"'));
  context.visible = rows; context.state.search = ''; assert.deepEqual(numbers(html()), [1, 2, 3]);
  assert.deepEqual(rows.map(row => row.id), savedIds);
  if (inventory) {
    rows.splice(1, 1); context.visible = rows;
    const markup = html();
    assert.deepEqual(numbers(markup), [1, 2], 'Removing a listed item leaves no display-number gap');
    assert.deepEqual(rows.map(row => row.id), savedIds.filter(id => id !== 'KEEP-8'), 'Remaining saved IDs do not change');
    assert.match(markup, /data-(?:supply-manage|inventory-view)="KEEP-9"/);
  }
});

for (const [name, render] of cases.slice(0, 2)) test(name + ' exports consecutive IDs for all and each stock filter', () => {
  const { context, rows, html } = fixture(name, render);
  const kind = render === 'renderInventory' ? 'medicine' : 'supply';
  const prefix = kind === 'medicine' ? 'MED-' : 'SUP ';
  assert.equal(context.stockStatus({ stock: '0', reorder: '2' }), 'out_of_stock');
  assert.equal(context.stockStatus({ stock: '2', reorder: '10' }), 'low_stock');
  rows.splice(0, rows.length, ...Array.from({ length: 48 }, (_, index) => ({
    id: 'SAVED-' + (index + 14), name: 'Item ' + (index + 1), stock: [5, 2, 0][index % 3], reorder: 2,
  })));
  rows.push({ id: 'SAVED-62', name: 'Deleted', stock: 5, reorder: 2, deleted: true });
  for (const [filter, count, balances] of [['all', 48, [5, 2, 0]], ['in_stock', 16, [5]], ['low_stock', 16, [2]], ['out_of_stock', 16, [0]]]) {
    context.state.filter = filter;
    const ids = Array.from({ length: count }, (_, i) => prefix + String(i + 1).padStart(3, '0'));
    const rendered = [...html().matchAll(/<td class="(?:inventory|supply)-id-cell"[^>]*><strong[^>]*>([^<]+)<\/strong>/g)].map(match => match[1]);
    assert.deepEqual(rendered, ids);
    for (const format of ['pdf', 'xlsx']) {
      const payload = context.inventoryStockExportPayload(format, kind);
      assert.equal(payload.stockFilter, filter);
      assert.deepEqual(Array.from(payload.rows, row => row[kind + 'Id']), ids);
      assert.deepEqual([...new Set(Array.from(payload.rows, row => row.stock))], balances);
    }
  }
  assert.equal(rows[47].id, 'SAVED-61');
});
