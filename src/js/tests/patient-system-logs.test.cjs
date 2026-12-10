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
    state: { firebase: { uid: "synthetic-admin" }, role: "admin", search: "", systemLogSection: "activity" },
    data: { patients: [{ userId: "synthetic-patient", name: "Synthetic Patient", email: "patient@example.test" }], staff: [] },
    activeProfile: () => ({}), cap: value => value.replaceAll("_", " "), structuredClone,
  });
  for (const name of ["systemLogSectionValue", "currentSystemLog", "systemLogLogin", "systemLogActivity", "normalizeSystemLogAction", "systemLogActionLabel", "normalizeSystemLogSource",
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

test("only sign-in event names qualify as login logs, not security settings, PIN checks or sign-outs",()=>{
  const c=fixture();
  for(const action of ['login','patient_login','staff_login','login_failed','desktop_security_staff_login','patient.sign-in.verified','mobile_signin_success'])assert.equal(c.systemLogLogin({action}),true,action);
  for(const action of ['logout','patient_logout','patient_pin_verified','patient_pin_failed','patient_password_reset','login_settings_updated','login_method_changed','patient_account_created','inventory_updated'])assert.equal(c.systemLogLogin({action}),false,action);
});

test("platform login scopes and the complete activity stream use identical table/export rows without deleting history",()=>{
  const c=fixture(),row=(id,source,action,status='success')=>c.resolveSystemLogActor({id,source,action,status,actorId:'synthetic-patient',createdAt:'2026-11-18T16:30:00Z'});
  c.data.auditLogs=[row('desktop-success','desktop','login'),row('desktop-failure','desktop','login_failed','failed'),row('mobile-success','patient_app','patient_login'),row('pin','mobile','patient_pin_verified'),row('security','mobile','patient_password_reset'),row('logout','desktop','logout'),row('form','mobile','patient_medical_record_submitted'),row('stock','desktop','inventory_updated'),row('legacy-web','website','patient_login'),row('retired','mobile','appointment_created')];
  const before=JSON.stringify(c.data.auditLogs);
  for(const [section,expected] of [['desktop',['desktop-failure','desktop-success']],['mobile',['mobile-success']]]){
    c.state.systemLogSection=section;c.state.systemLogActionFilter='inventory';
    assert.deepEqual(Array.from(c.filteredSystemLogs(),log=>log.id).sort(),expected);
    for(const format of ['xlsx','pdf']){const payload=c.systemLogExportPayload(format);assert.deepEqual(Array.from(payload.rows,log=>log.id).sort(),expected);assert.equal(payload.filters.action,'login');assert.equal(payload.filters.source,section);}
  }
  c.state.systemLogSection='activity';c.state.systemLogActionFilter='all';
  assert.equal(c.filteredSystemLogs().length,8);
  c.state.systemLogActionFilter='security';assert.deepEqual(Array.from(c.filteredSystemLogs(),log=>log.id),['security']);
  c.state.systemLogActionFilter='authentication';assert.deepEqual(Array.from(c.filteredSystemLogs(),log=>log.id).sort(),['desktop-failure','desktop-success','logout','mobile-success','pin']);
  c.state.systemLogActionFilter='all';c.state.systemLogSourceFilter='mobile';assert.equal(c.filteredSystemLogs().length,4);
  c.state.systemLogDateFilter='2026-11-19';assert.equal(c.filteredSystemLogs().length,4);
  c.state.systemLogDateFilter='2026-11-18';assert.equal(c.filteredSystemLogs().length,0);
  assert.equal(JSON.stringify(c.data.auditLogs),before);
});

test("other account sign-ins remain visible across many activities and legacy Mobile log timestamps", () => {
  const c = fixture();
  const logins = [
    { id: "staff-pc", actorId: "staff-account", actorName: "Test Staff", actorRole: "staff", source: "desktop", action: "desktop_login" },
    { id: "doctor-pc", actorId: "doctor-account", actorName: "Test Doctor", actorRole: "doctor", source: "desktop", action: "desktop_login" },
    { id: "old-mobile", actorId: "synthetic-patient", actorRole: "patient", action: "patient_login" },
    { id: "web", actorId: "synthetic-patient", actorRole: "patient", source: "website", action: "patient_login" },
  ].map((log) => ({ ...log, timestamp: "2026-11-18T16:30:00Z" }));
  const newerActivities = Array.from({ length: 350 }, (_, index) => ({
    id: "activity-" + index, action: "inventory_updated", source: "desktop", createdAt: "2026-11-19T12:00:00Z",
  }));
  c.data.auditLogs = c.mergeAuditLogs(logins, newerActivities);
  assert.equal(c.data.auditLogs[0].id, "activity-0");
  assert.equal(c.data.auditLogs.length, 354);
  c.state.systemLogSection = "desktop";
  assert.deepEqual(Array.from(c.filteredSystemLogs(), (row) => row.actorId), ["staff-account", "doctor-account"]);
  c.state.systemLogSection = "mobile";
  assert.deepEqual(Array.from(c.filteredSystemLogs(), (row) => row.id), ["old-mobile"]);
  assert.equal(c.filteredSystemLogs()[0].actorName, "Synthetic Patient");
});
