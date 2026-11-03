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

test("patient accounts use one labeled, keyboard-focusable scroll region without truncating records", () => {
  const patients = Array.from({ length: 40 }, (_, index) => ({ id: `PAT-${index + 1}`, userId: `uid-${index + 1}`, name: `Test Patient ${index + 1}`, email: `patient${index + 1}@example.test`, status: "active" }));
  const html = renderer(patients).renderPatients();
  assert.equal((html.match(/class="table-scroll patients-scroll"/g) || []).length, 1);
  assert.match(html, /patients-scroll" tabindex="0" role="region" aria-label="Patient accounts, scroll to see more patients"/);
  assert.equal((html.match(/data-patient-access=/g) || []).length, 40);
  assert.match(html, /data-patient-access="uid-40"/);
  assert.doesNotMatch(html, /<h2>Patient Account Directory<\/h2>/);
  assert.match(html, /placeholder="Search by patient ID, name, email or contact\.\.\."/);
  assert.match(html, />Disabled<\/button>/);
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
  assert.match(html, /data-patient-access="uid-2"/);
  assert.doesNotMatch(html, /data-patient-access="uid-(?:1|3)"/);
  assert.match(html, /patients-scroll/);
});

test("patient access actions distinguish inactivity from an administrator security lock", () => {
  const html = renderer([
    { id: "PAT-1", userId: "uid-active", name: "Active Patient", accessStatus: "active", lastActivityAt: new Date().toISOString() },
    { id: "PAT-2", userId: "uid-stale", name: "Stale Patient", accessStatus: "active", lastActivityAt: "2020-01-01T00:00:00.000Z" },
    { id: "PAT-3", userId: "uid-disabled", name: "Disabled Patient", accessStatus: "disabled", lastActivityAt: new Date().toISOString() },
  ]).renderPatients();
  assert.match(html, /data-patient-access="uid-active" data-patient-access-mode="disable"[^>]*>Disable<\/button>/);
  assert.match(html, /data-patient-access="uid-stale" data-patient-access-mode="disable"[^>]*>Disable<\/button>/);
  assert.match(html, /data-patient-access="uid-disabled" data-patient-access-mode="enable"[^>]*>Enable<\/button>/);
  assert.match(html, /<span>inactive<\/span>/);
  assert.match(html, /<span>disabled<\/span>/);
});

test("an empty directory keeps its message and scroll region without blank filler rows", () => {
  const html = renderer().renderPatients();
  assert.match(html, /No patient accounts yet/);
  assert.match(html, /patients-scroll/);
  assert.doesNotMatch(html, /data-patient-access=/);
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
  const toolbar = css.match(/^\.page-content \.patient-accounts-toolbar \{([\s\S]*?)\n\}/m)[1];
  assert.match(toolbar, /background: transparent/);
  assert.match(toolbar, /box-shadow: none/);
});

test("patient account data and backend expose explicit access control fields", () => {
  assert.match(firebaseService, /const accessStatus =/);
  assert.match(firebaseService, /user\.lastActivityAt/);
  assert.match(firebaseService, /async function updatePatientAccountAccess/);
  assert.match(backend, /app\.patch\("\/api\/staff\/patient-accounts\/:userId\/access"/);
  assert.match(backend, /auth\.updateUser\(targetUid, \{ disabled: !enabled \}\)/);
  assert.match(backend, /auth\.revokeRefreshTokens\(targetUid\)/);
});
