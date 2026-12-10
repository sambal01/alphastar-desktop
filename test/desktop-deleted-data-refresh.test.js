"use strict";
const test = require("node:test"), assert = require("node:assert/strict"), vm = require("node:vm"), fs = require("node:fs"), path = require("node:path");
const source = fs.readFileSync(path.join(__dirname, "../src/app.js"), "utf8");
function body(name) {
  const start = source.search(new RegExp("^(?:async )?function " + name + "\\(", "m"));
  assert.ok(start >= 0, name); const remaining = source.slice(start);
  return remaining.slice(0, remaining.indexOf("\n}") + 2);
}
const plain = value => JSON.parse(JSON.stringify(value));
const log = id => ({ id, createdAt: "2026-11-13T00:00:00Z", action: "synthetic_event" });
function runtime() {
  const handlers = [], calls = { saved: [], renders: 0 }, state = { screen: "app", page: "logs", role: "admin", firebase: { uid: "synthetic-admin", idToken: "synthetic-token" }, syncGeneration: 1, firestoreAuditLogsLoaded: false };
  const data = { patients: [], auditLogs: [log("old-cache")], patientLinkArchive: [], medicalRecords: [], adminProfile: { name: "Synthetic admin" }, inventory: [{ id: "medicine", stock: 10 }], supplies: [{ id: "supply", stock: 20 }] };
  const c = vm.createContext({ state, data, structuredClone, Date, console, firestoreAuditSyncRevision: 0,
    firestoreAuditLogUnsubscribe: null, firestoreAuditLogsCache: [], cleanDefaults: { patients: [], auditLogs: [], medicalRecords: [], patientLinkArchive: [], adminProfile: {} },
    normalizeSystemLogDate: value => value, firebaseSyncPaused: () => false, signIntoFirestoreAppointments: async () => {},
    save: () => calls.saved.push(structuredClone(data)), render: () => calls.renders++, userIsEditing: () => false,
    syncNotificationBadge() {}, toast() {}, ensureDataShape() {}, mergeCanonicalAppointments: rows => rows,
  });
  c.AlphaFirestoreAppointments = { subscribeAuditLogs: (next, error) => { const handler = { next, error, stopped: false }; handlers.push(handler); return () => { handler.stopped = true; }; } };
  c.window = { AlphaFirestoreAppointments: c.AlphaFirestoreAppointments };
  for (const name of ["auditLogIdentity", "mergeAuditLogs", "applyRemoteData", "stopFirestoreAuditLogSync", "startFirestoreAuditLogSync"]) vm.runInContext(body(name), c);
  const snapshot = (auditLogs = [], patients = [], medicalRecords = []) => ({ auditLogs, patients, medicalRecords,
    inventory: [{ id: "medicine", stock: 10 }], supplies: [{ id: "supply", stock: 20 }], profile: { name: "Synthetic staff" } });
  return { c, state, data, handlers, calls, snapshot };
}

test("empty Firestore snapshots remove deleted logs without discarding current Realtime Database logs", async () => {
  const r = runtime(); r.c.applyRemoteData(r.snapshot([log("rtdb-current")]));
  await r.c.startFirestoreAuditLogSync(); r.handlers[0].next([log("firestore-old")]);
  assert.deepEqual(plain(r.data.auditLogs.map(row => row.id).sort()), ["firestore-old", "rtdb-current"]);
  r.handlers[0].next([]);
  assert.deepEqual(plain(r.data.auditLogs.map(row => row.id)), ["rtdb-current"]);
  assert.equal(r.calls.saved.at(-1).auditLogs.length, 1);
});

test("empty live sources clear the persisted merged cache in either arrival order", async () => {
  for (const firestoreFirst of [true, false]) {
    const r = runtime(); await r.c.startFirestoreAuditLogSync(); r.handlers[0].next([log("firestore-old")]);
    r.c.applyRemoteData(r.snapshot([log("rtdb-old")]));
    if (firestoreFirst) { r.handlers[0].next([]); r.c.applyRemoteData(r.snapshot()); }
    else { r.c.applyRemoteData(r.snapshot()); r.handlers[0].next([]); }
    assert.equal(r.data.auditLogs.length, 0); assert.equal(r.calls.saved.at(-1).auditLogs.length, 0);
    assert.deepEqual(plain(r.data.inventory), [{ id: "medicine", stock: 10 }]);
    assert.deepEqual(plain(r.data.supplies), [{ id: "supply", stock: 20 }]);
  }
});

test("Firestore does not treat the saved mixed log list as an authoritative RTDB snapshot", async () => {
  const r = runtime(); await r.c.startFirestoreAuditLogSync(); r.handlers[0].next([]);
  assert.equal(r.data.auditLogs.length, 0);
  r.c.applyRemoteData(r.snapshot([log("fresh-live")]));
  assert.deepEqual(plain(r.data.auditLogs.map(row => row.id)), ["fresh-live"]);
});

test("source replacement deduplicates mirrors and does not resurrect removed Firestore documents", async () => {
  const r = runtime(); r.c.applyRemoteData(r.snapshot([log("mirrored")])); await r.c.startFirestoreAuditLogSync();
  r.handlers[0].next([log("mirrored"), log("firestore-only")]); assert.equal(r.data.auditLogs.length, 2);
  r.handlers[0].next([log("mirrored")]); assert.equal(r.data.auditLogs.length, 1);
  r.c.applyRemoteData(r.snapshot()); assert.equal(r.data.auditLogs.length, 1);
  r.handlers[0].next([]); assert.equal(r.data.auditLogs.length, 0);
});

test("stopped listeners and late account-switch callbacks cannot repopulate cached logs", async () => {
  const r = runtime(); await r.c.startFirestoreAuditLogSync(); const old = r.handlers[0];
  r.c.stopFirestoreAuditLogSync(); r.data.auditLogs = [];
  old.next([log("stale")]); assert.equal(r.data.auditLogs.length, 0);
  await r.c.startFirestoreAuditLogSync(); r.state.firebase = { uid: "different-account", idToken: "synthetic" }; r.state.syncGeneration++;
  r.handlers[1].next([log("wrong-owner")]); assert.equal(r.data.auditLogs.length, 0);
});

test("logout while Firestore sign-in is pending does not register a late listener", async () => {
  const r = runtime(); let finish; r.c.signIntoFirestoreAppointments = () => new Promise(resolve => { finish = resolve; });
  const pending = r.c.startFirestoreAuditLogSync(); r.c.stopFirestoreAuditLogSync(); finish();
  assert.equal(await pending, false); assert.equal(r.handlers.length, 0);
});

test("a locked workspace accepts authoritative removals without rendering protected screens", async () => {
  const r = runtime(); await r.c.startFirestoreAuditLogSync(); r.handlers[0].next([log("old")]);
  r.state.screen = "pin-lock"; const renders = r.calls.renders;
  r.handlers[0].next([]); assert.equal(r.data.auditLogs.length, 0); assert.equal(r.calls.renders, renders);
});

test("complete empty clinical snapshots remove stale lists but archive local-only records for recovery", () => {
  const r = runtime(), local = { id: "PAT-LOCAL", name: "Synthetic cached legacy record", consultations: [{ summary: "Synthetic old history" }] };
  r.data.patients = [local, { id: "PAT-REMOTE", userId: "synthetic-patient" }, { id: "PAT-C", clinicRecordId: "clinic_synthetic" }];
  r.data.medicalRecords = [{ id: "SMAPE-OLD" }, { id: "MAPE-OLD" }];
  r.c.applyRemoteData(r.snapshot());
  assert.equal(r.data.patients.length, 0); assert.equal(r.data.medicalRecords.length, 0);
  assert.deepEqual(plain(r.data.patientLinkArchive[0].original), local);
  assert.equal(r.data.patientLinkArchive[0].reason, "empty-live-clinic-snapshot");
  r.c.applyRemoteData(r.snapshot()); assert.equal(r.data.patientLinkArchive.length, 1);
  assert.equal(r.calls.saved.at(-1).patients.length, 0);
});

test("partial reads and ordinary nonempty updates retain local-only drafts and archives", () => {
  const r = runtime(), local = { id: "PAT-LOCAL", name: "Synthetic legacy draft" };
  r.data.patients = [local]; r.c.applyRemoteData({ patients: [] });
  assert.deepEqual(plain(r.data.patients), [local]); assert.equal(r.data.patientLinkArchive.length, 0);
  r.c.applyRemoteData(r.snapshot([], [{ userId: "fresh-patient", id: "PAT-FRESH" }]));
  assert.equal(r.data.patients.length, 2); assert.equal(r.data.patientLinkArchive.length, 0);
});
