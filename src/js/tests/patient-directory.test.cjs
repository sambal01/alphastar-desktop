const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const test = require("node:test");
const vm = require("node:vm");

const source = fs.readFileSync(path.join(__dirname, "../../app.js"), "utf8");
const css = fs.readFileSync(path.join(__dirname, "../../styles.css"), "utf8").replace(/\r\n/g, "\n");
const firebaseService = fs.readFileSync(path.join(__dirname, "../firebase-service.js"), "utf8");
const backend = fs.readFileSync(path.join(__dirname, "../../../backend/src/server.js"), "utf8");
const start = source.indexOf('function filteredPatientAccounts(');
const remaining = source.slice(start);
const patientRenderer = remaining.slice(0, remaining.indexOf('\nfunction renderInventory('));

function renderer(patients = []) {
  const context = vm.createContext({
    state: { search: "", filter: "all", role: "admin" },
    data: { patients },
    esc: value => String(value ?? "").replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll('"', "&quot;"),
    initials: () => "TP",
    cap: value => value[0].toUpperCase() + value.slice(1),
    fmtDate: value => value,
    statusBadge: value => `<span>${value}</span>`,
  });
  vm.runInContext(patientRenderer, context);
  return context;
}

test("the summary counts all mobile accounts, excludes clinic-only records, and stays independent of table filters", () => {
  const context = renderer([
    { id: "PAT-1", userId: "uid-1", name: "Active Patient", accessStatus: "active", lastActivityAt: new Date().toISOString() },
    { id: "PAT-2", userId: "uid-2", name: "Inactive Patient", accessStatus: "active", lastActivityAt: "2020-01-01T00:00:00.000Z" },
    { id: "PAT-3", userId: "uid-3", name: "Disabled Patient", accessStatus: "disabled" },
    { id: "PAT-C-1", clinicRecordId: "clinic-only", name: "Clinic-only Patient" },
  ]);
  const checkSummary = count => {
    const html = context.renderPatients();
    assert.match(html, new RegExp(`class="metric-value">${count}</strong><span class="metric-label">Mobile Accounts</span>`));
    assert.match(html, /role="group" aria-label="Mobile account summary"/);
    assert.match(html, /<svg viewBox="0 0 24 24" width="39" height="39" fill="currentColor" aria-hidden="true" focusable="false">/);
    assert.equal((html.match(/class="card queue-stat"/g) || []).length, 1);
    assert.match(html, /^<div class="mobile-accounts-summary-row"><div class="metrics-grid mobile-account-stats"/);
    assert.ok(html.indexOf("mobile-account-stats") < html.indexOf("patient-accounts-export-actions"));
    return html;
  };
  checkSummary(3);
  context.state.search = "no match";
  assert.match(checkSummary(3), /No patient accounts yet/);
  context.state.search = "";
  context.state.filter = "disabled";
  assert.equal((checkSummary(3).match(/data-patient-account=/g) || []).length, 1);
  context.data.patients.push({ id: "PAT-4", userId: "uid-4", name: "New Mobile Patient" });
  checkSummary(4);
});

test("an empty mobile-account summary shows zero and shares a responsive row with exports", () => {
  assert.match(renderer().renderPatients(), /class="metric-value">0<\/strong><span class="metric-label">Mobile Accounts<\/span>/);
  const summary = css.match(/^\.page-content \.mobile-account-stats \{([\s\S]*?)\n\}/m)[1];
  assert.match(summary, /width: min\(100%, 334px\)/);
  assert.match(summary, /grid-template-columns: minmax\(0, 1fr\)/);
  assert.match(summary, /margin: 0;/);
  const row = css.match(/^\.mobile-accounts-summary-row \{([\s\S]*?)\n\}/m)[1];
  assert.match(row, /display: flex/);
  assert.match(row, /align-items: center/);
  assert.match(row, /flex-wrap: wrap/);
  assert.match(row, /margin: 0 0 16px/);
});

test("patient accounts use one labeled, keyboard-focusable scroll region without truncating records", () => {
  const patients = Array.from({ length: 40 }, (_, index) => ({ id: `PAT-${index + 1}`, userId: `uid-${index + 1}`, name: `Test Patient ${index + 1}`, email: `patient${index + 1}@example.test`, status: "active" }));
  const html = renderer(patients).renderPatients();
  assert.equal((html.match(/class="table-scroll patients-scroll"/g) || []).length, 1);
  assert.match(html, /patients-scroll" tabindex="0" role="region" aria-label="Patient accounts, scroll to see more patients"/);
  assert.equal((html.match(/data-patient-account=/g) || []).length, 40);
  assert.match(html, /data-patient-account="uid-40"/);
  assert.equal((html.match(/<th>/g) || []).length, 6);
  assert.doesNotMatch(html, /<th>Actions?<\/th>|data-patient-access|patient-access-action/);
  assert.doesNotMatch(html, /<h2>Patient Account Directory<\/h2>/);
  assert.match(html, /placeholder="Search by patient ID, name, email or contact\.\.\."/);
  assert.match(html, /<select data-filter-select aria-label="Mobile account status">/);
  assert.match(html, /<option value="disabled"[^>]*>Disabled<\/option>/);
  assert.doesNotMatch(html, /class="tabs"|data-filter="/);
});

test("patient search and status filters still narrow the scrollable directory", () => {
  const context = renderer([
    { id: "PAT-1", userId: "uid-1", name: "Maria Active", email: "active@example.test", accessStatus: "active", lastActivityAt: new Date().toISOString() },
    { id: "PAT-2", userId: "uid-2", name: "Maria Inactive", email: "inactive@example.test", accessStatus: "active", lastActivityAt: "2020-01-01T00:00:00.000Z" },
    { id: "PAT-3", userId: "uid-3", name: "Other Patient", email: "other@example.test", accessStatus: "active", lastActivityAt: "2020-01-01T00:00:00.000Z" },
  ]);
  context.state.search = "MARIA";
  context.state.filter = "inactive";
  const html = context.renderPatients();
  assert.match(html, /data-patient-account="uid-2"/);
  assert.doesNotMatch(html, /data-patient-account="uid-(?:1|3)"/);
  assert.match(html, /patients-scroll/);
});

test("mobile account statuses remain visible without enable or disable actions", () => {
  const html = renderer([
    { id: "PAT-1", userId: "uid-active", name: "Active Patient", accessStatus: "active", lastActivityAt: new Date().toISOString() },
    { id: "PAT-2", userId: "uid-stale", name: "Stale Patient", accessStatus: "active", lastActivityAt: "2020-01-01T00:00:00.000Z" },
    { id: "PAT-3", userId: "uid-disabled", name: "Disabled Patient", accessStatus: "disabled", lastActivityAt: new Date().toISOString() },
  ]).renderPatients();
  assert.match(html, /data-patient-account="uid-active"/);
  assert.match(html, /data-patient-account="uid-stale"/);
  assert.match(html, /data-patient-account="uid-disabled"/);
  assert.doesNotMatch(html, /data-patient-access|>Disable<\/button>|>Enable<\/button>/);
  assert.match(html, /<span>active<\/span>/);
  assert.match(html, /<span>inactive<\/span>/);
  assert.match(html, /<span>disabled<\/span>/);
});

test("an empty directory keeps its message and scroll region without blank filler rows", () => {
  const html = renderer().renderPatients();
  assert.match(html, /No patient accounts yet/);
  assert.match(html, /patients-scroll/);
  assert.match(html, /colspan="7"/);
  assert.doesNotMatch(html, /data-patient-account=|data-patient-access=/);
});

test("directory scroll styling caps height, retains both scroll axes and pins column headings", () => {
  const scroll = css.match(/^\.patients-scroll,\n\.queue-history-table \.queue-table-scroll \{([\s\S]*?)\n\}/m)[1];
  assert.match(scroll, /max-height: min\(58dvh, 540px\)/);
  assert.match(scroll, /overflow: auto/);
  assert.match(scroll, /scrollbar-gutter: stable/);
  assert.doesNotMatch(scroll, /(?:^|\n)\s*(?:min-)?height:/);
  const headings = css.match(/^\.patients-scroll th \{([\s\S]*?)\n\}/m)[1];
  assert.match(headings, /position: sticky/);
  assert.match(headings, /top: 0/);
  assert.match(headings, /background: var\(--mint-soft\)/);
  assert.match(css, /\.page-content \.patient-accounts-toolbar \{ display: grid; grid-template-columns: minmax\(0, 1fr\) 200px; \}/);
});

test("patient account data and backend expose explicit access control fields", () => {
  assert.match(firebaseService, /const accessStatus =/);
  assert.match(firebaseService, /user\.lastActivityAt/);
  assert.match(firebaseService, /async function updatePatientAccountAccess/);
  assert.match(backend, /app\.patch\("\/api\/staff\/patient-accounts\/:userId\/access"/);
  assert.match(backend, /auth\.updateUser\(targetUid, \{ disabled: !enabled \}\)/);
  assert.match(backend, /auth\.revokeRefreshTokens\(targetUid\)/);
});
