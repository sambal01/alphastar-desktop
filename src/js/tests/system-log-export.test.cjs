"use strict";
const test = require("node:test"), assert = require("node:assert/strict"), fs = require("node:fs"), path = require("node:path"), vm = require("node:vm");
const source = fs.readFileSync(path.join(__dirname, "../../app.js"), "utf8");
function fn(name) { const start = source.search(new RegExp(`^(?:async )?function ${name}\\(`, "m")), rest = source.slice(start), end = rest.slice(1).search(/\n(?:async )?function /); assert.ok(start >= 0); return end < 0 ? rest : rest.slice(0, end + 1); }
function fixture(download = async () => ({ canceled: true })) {
  const calls = [], messages = [], buttons = ["xlsx", "pdf"].map(format => ({ dataset: { systemLogExport: format }, disabled: false, setAttribute() {}, span: {}, querySelector() { return this.span; } }));
  const context = vm.createContext({
    state: { role: "admin", page: "logs", search: "", systemLogSection: "activity", firebase: { uid: "synthetic-admin" } },
    data: { auditLogs: [
      { id: "older", actorName: "Synthetic Admin", actorEmail: "admin@example.invalid", actorRole: "admin", action: "account_updated", actionLabel: "Account Updated", summary: "Updated clinic address", source: "desktop", status: "success", createdAt: "2026-10-20T01:00:00Z", details: { password: "NO-EXPORT" }, secret: "NO-EXPORT" },
      { id: "newer", actorName: "Synthetic Patient", actorEmail: "patient@example.invalid", actorRole: "patient", action: "patient_login", actionLabel: "Patient Login", summary: "Signed in", source: "mobile", status: "success", createdAt: "2026-10-21T01:00:00Z" },
    ] },
    resolveSystemLogActor: log => log, normalizeSystemLogDate: value => value, cap: value => value,
    document: { querySelectorAll: selector => selector === '[data-system-log-export]' ? buttons : [] },
    window: { desktopBridge: { downloadSystemLogs: async payload => { calls.push(payload); return download(payload); } } },
    toast: (message, kind) => messages.push({ message, kind }),
  });
  for (const name of ["systemLogSectionValue", "currentSystemLog", "systemLogLogin", "systemLogActivity", "normalizeSystemLogAction", "systemLogMatchesAction", "systemLogDateKey", "systemLogSummaryText", "filteredSystemLogs", "systemLogExportPayload", "syncSystemLogExportControls", "downloadSystemLogs"]) vm.runInContext(fn(name), context);
  return { context, calls, messages, buttons, download: format => context.downloadSystemLogs(format) };
}
test("table and downloads use the same newest-first search, role, action, source and date filters", () => {
  const f = fixture(), c = f.context;
  assert.deepEqual(Array.from(c.filteredSystemLogs(), row => row.id), ["newer", "older"]);
  for (const [key, value] of [["search", "ADMIN@EXAMPLE.INVALID"], ["systemLogRoleFilter", "admin"], ["systemLogActionFilter", "account_updated"], ["systemLogSourceFilter", "desktop"], ["systemLogDateFilter", "2026-10-20"]]) {
    c.state[key] = value;
    const report = c.systemLogExportPayload("xlsx"); assert.deepEqual(Array.from(report.rows, row => row.id), ["older"], key);
    assert.doesNotMatch(JSON.stringify(report), /NO-EXPORT|details|password|secret/);
    c.state[key] = key === "search" || key.endsWith("DateFilter") ? "" : "all";
  }
  c.state.search = "not found"; assert.equal(c.systemLogExportPayload("pdf").rows.length, 0);
});
test("export access remains admin-only, requires the logs page, and accepts only Excel/PDF", async () => {
  const f = fixture();
  f.context.state.role = "staff"; assert.equal(await f.download("xlsx"), false);
  f.context.state.role = "admin"; f.context.state.page = "dashboard"; assert.equal(await f.download("pdf"), false);
  f.context.state.page = "logs"; assert.equal(await f.download("csv"), false); assert.equal(f.calls.length, 0);
});

test("daily comparison ignores only the selected date and preserves search/role/action/source scope", () => {
  const { context: c } = fixture();
  Object.assign(c.state, { systemLogSection: "mobile", systemLogDateFilter: "2026-10-20", systemLogRoleFilter: "patient", systemLogActionFilter: "login", systemLogSourceFilter: "mobile", search: "Synthetic Patient" });
  assert.equal(c.filteredSystemLogs().length, 0);
  const rows = c.filteredSystemLogs(undefined, { ignoreDate: true });
  assert.deepEqual(Array.from(rows, row => row.id), ["newer"]); assert.equal(c.systemLogDateKey(rows[0]), "2026-10-21");
  assert.equal(c.state.systemLogDateFilter, "2026-10-20");
});

test("a stale Website filter falls back to both current platforms without deleting legacy events", () => {
  const { context: c } = fixture();
  c.data.auditLogs.push({ ...c.data.auditLogs[0], id: "website-audit", source: "website" });
  const before = JSON.stringify(c.data.auditLogs); c.state.systemLogSection = "activity"; c.state.systemLogSourceFilter = "website";
  const payload = c.systemLogExportPayload("pdf");
  assert.equal(payload.filters.source, "all"); assert.equal(payload.filters.section, "activity"); assert.equal(payload.rows.length, 2);
  assert.deepEqual(Array.from(payload.rows, row => row.id), ["newer", "older"]);
  assert.equal(JSON.stringify(c.data.auditLogs), before);
});
test("no matching rows or a missing desktop bridge never starts an export", async () => {
  const f = fixture(); f.context.state.search = "missing"; assert.equal(await f.download("xlsx"), false); assert.equal(f.calls.length, 0);
  f.context.state.search = ""; f.context.window.desktopBridge = null; assert.equal(await f.download("pdf"), false); assert.equal(f.calls.length, 0);
});
test("repeated clicks are blocked, both actions disable, and cancel restores them without a success message", async () => {
  let finish; const f = fixture(() => new Promise(resolve => { finish = resolve; }));
  const pending = f.download("xlsx"); assert.ok(f.buttons.every(button => button.disabled)); assert.equal(f.buttons[0].span.textContent, "Saving...");
  assert.equal(await f.download("pdf"), false); assert.equal(f.calls.length, 1);
  finish({ canceled: true }); assert.equal(await pending, false); assert.ok(f.buttons.every(button => !button.disabled)); assert.equal(f.messages.length, 0);
  assert.deepEqual(f.buttons.map(button => button.span.textContent), ["Export to Excel", "Export to PDF"]);
});
test("successful exports report the filename and failed exports remain retryable", async () => {
  const f = fixture(async () => ({ ok: true, filename: "synthetic.xlsx" })); assert.equal(await f.download("xlsx"), true); assert.match(f.messages[0].message, /Excel saved: synthetic.xlsx/);
  const bad = fixture(async () => ({ ok: false, error: "Synthetic save failure" })); assert.equal(await bad.download("pdf"), false); assert.equal(bad.messages[0].kind, "error"); assert.ok(bad.buttons.every(button => !button.disabled));
});
test("an account switch cannot show the previous account's success and cannot leave exports locked", async () => {
  let finish; const f = fixture(() => new Promise(resolve => { finish = resolve; }));
  const pending = f.download("xlsx"); f.context.state.firebase.uid = "another-synthetic-admin"; finish({ ok: true, filename: "old-account.xlsx" });
  assert.equal(await pending, false); assert.equal(f.messages.length, 0); assert.equal(f.context.state.systemLogExportBusy, "");
});
