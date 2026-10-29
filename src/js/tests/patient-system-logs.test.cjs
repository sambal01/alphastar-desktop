const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");
const source = fs.readFileSync(path.join(__dirname, "../../app.js"), "utf8");
function fn(name) {
  const start = source.indexOf("function " + name + "("), rest = source.slice(start);
  assert.ok(start >= 0, name);
  return rest.slice(0, rest.indexOf("\n}") + 2);
}
function fixture() {
  const c = vm.createContext({
    state: { firebase: { uid: "synthetic-admin" }, role: "admin", search: "" },
    data: { patients: [{ userId: "synthetic-patient", name: "Synthetic Patient", email: "patient@example.test" }], staff: [] },
    activeProfile: () => ({}), cap: value => value.replaceAll("_", " "), structuredClone,
  });
  for (const name of ["normalizeSystemLogAction", "systemLogActionLabel", "normalizeSystemLogSource",
    "normalizeSystemLogDate", "systemLogMatchesAction", "systemLogDateKey", "systemLogSummaryText",
    "resolveSystemLogActor", "filteredSystemLogs", "systemLogExportPayload", "auditLogIdentity", "mergeAuditLogs"]) vm.runInContext(fn(name), c);
  return c;
}
test("patient activities have readable actions and separate registration/authentication/security/record filters", () => {
  const c = fixture();
  const groups = {
    registration: ["patient_account_created"],
    authentication: ["patient_login", "patient_logout", "patient_pin_verified", "patient_pin_failed"],
    security: ["patient_authenticator_enabled", "patient_authenticator_disabled", "patient_pin_created", "patient_pin_changed", "patient_pin_reset", "patient_password_changed", "patient_password_reset"],
    medical_records: ["patient_medical_record_submitted", "patient_medical_record_updated", "smpe_approved", "medical_record_created"],
  };
  for (const [group, actions] of Object.entries(groups)) for (const action of actions) {
    assert.equal(c.systemLogMatchesAction({ action }, group), true, action);
    assert.notEqual(c.systemLogActionLabel(action), action.replaceAll("_", " "), action);
    for (const other of Object.keys(groups).filter(key => key !== group)) assert.equal(c.systemLogMatchesAction({ action }, other), false, action + "/" + other);
  }
});
test("legacy timestamp/source/target fields and patient actors remain readable", () => {
  const c = fixture();
  const row = c.resolveSystemLogActor({ id: "synthetic", actorId: "synthetic-patient", actorName: "Patient",
    action: "patient_medical_record_submitted", timestamp: "2026-10-23T16:30:00Z", targetType: "medicalRecords",
    targetId: "record-synthetic", details: { source: "mobile" } });
  assert.equal(row.actorName, "Synthetic Patient"); assert.equal(row.actorRole, "patient");
  assert.equal(row.source, "mobile"); assert.equal(row.targetCollection, "medicalRecords");
  assert.equal(row.targetId, "record-synthetic"); assert.equal(c.systemLogDateKey(row), "2026-10-24");
  assert.equal(c.systemLogDateKey({ createdAt: "invalid-date" }), "");
});
test("new canonical IDs deduplicate mirrored events without collapsing separate activities", () => {
  const c = fixture(), row = { id: "same-synthetic-id", action: "patient_login", createdAt: "2026-10-24T08:00:00Z" };
  const merged = c.mergeAuditLogs([row], [{ ...row, source: "mobile" }, { ...row, id: "another-synthetic-id", action: "patient_pin_verified" }]);
  assert.equal(merged.length, 2);
  assert.equal(merged.find(item => item.id === row.id).source, "mobile");
});
test("patient category exports match filtered records and contain no raw auth/medical details", () => {
  const c = fixture();
  c.data.auditLogs = ["patient_account_created", "patient_login", "patient_pin_changed", "patient_medical_record_submitted"].map((action, i) => c.resolveSystemLogActor({
    id: "synthetic-" + i, action, actorId: "synthetic-patient", source: "mobile", createdAt: "2026-10-24T08:00:00Z",
    details: { password: "NEVER-EXPORT", medicalHistory: "NEVER-EXPORT" },
  }));
  for (const group of ["registration", "authentication", "security", "medical_records"]) {
    c.state.systemLogActionFilter = group;
    const payload = c.systemLogExportPayload("xlsx");
    assert.equal(payload.rows.length, 1, group);
    assert.equal(payload.rows[0].actorRole, "patient");
    assert.doesNotMatch(JSON.stringify(payload), /NEVER-EXPORT|medicalHistory|password/);
  }
});
