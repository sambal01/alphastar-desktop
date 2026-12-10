"use strict";
const test = require("node:test"), assert = require("node:assert/strict"), fs = require("node:fs"), path = require("node:path"), vm = require("node:vm");
const directory = path.join(__dirname, "../src/js"), plain = value => JSON.parse(JSON.stringify(value));
function fixture() {
  const root = { users: { admin: { role: "admin", fullName: "Synthetic Admin" }, patient: { role: "patient", fullName: "Synthetic Patient" } },
    patientProfiles: { patient: { userId: "patient", fullName: "Synthetic Patient" } },
    medicalRecords: { form: { userId: "patient", recordType: "patient_medical_record", patientSubmitted: true, examinationType: "smape", status: "approved" } },
    auditLogs: { log: { action: "synthetic_test" } }, inventory: { medicine: { stock: 10 } }, supplies: { supply: { stock: 20 } } };
  let failed = false; const requests = [];
  const c = vm.createContext({ window: { alphaFirebaseConfig: { apiKey: "synthetic", projectId: "alpha-star-clinic-mobile", authDomain: "alpha-star-clinic-mobile.firebaseapp.com", databaseURL: "https://alpha-star-clinic-mobile-default-rtdb.firebaseio.com" }, alphaApiBaseUrl: "https://synthetic-api.invalid/api" },
    structuredClone, AbortController, TextDecoder, URLSearchParams, setTimeout, clearTimeout, setInterval, clearInterval,
    fetch: async url => { const name = new URL(url).pathname.slice(1).replace(/\.json$/, ""); requests.push(name);
      if (failed) throw Error("Synthetic offline response"); return { ok: true, json: async () => structuredClone(root[name] || null) }; },
  });
  for (const file of ["live-sync.js", "firebase-service.js"]) vm.runInContext(fs.readFileSync(path.join(directory, file), "utf8"), c);
  return { root, api: c.window.AlphaFirebase, requests, fail() { failed = true; } };
}

test("a complete refresh replaces deleted patients, SMAPE/MAPE forms and logs with empty arrays", async () => {
  const r = fixture(), first = await r.api.loadClinicData("synthetic", "admin", "admin");
  assert.equal(first.patients.length, 1); assert.equal(first.medicalRecords.length, 1); assert.equal(first.auditLogs.length, 1);
  r.root.users = { admin: r.root.users.admin }; r.root.patientProfiles = {}; r.root.medicalRecords = {}; r.root.auditLogs = {};
  const next = await r.api.loadClinicData("synthetic", "admin", "admin");
  assert.equal(next.patients.length, 0); assert.equal(next.medicalRecords.length, 0); assert.equal(next.auditLogs.length, 0);
  assert.deepEqual(plain(next.inventory), plain(first.inventory)); assert.deepEqual(plain(next.supplies), plain(first.supplies));
});

test("a staff-linked UID mislabeled as patient does not remain in the Mobile Accounts directory after a reset", async () => {
  const r = fixture(), before = structuredClone(r.root);
  r.root.staff = { staffRecord: { userId: "patient", role: "staff", name: "Synthetic Staff" } };
  const next = await r.api.loadClinicData("synthetic", "admin", "admin");
  assert.equal(next.patients.length, 0); assert.equal(next.staff.length > 0, true);
  assert.deepEqual(r.root.users, before.users); assert.deepEqual(r.root.patientProfiles, before.patientProfiles);
});

test("staff exclusion is UID-based: unrelated clinic records sharing a display name are preserved", async () => {
  const r = fixture(); r.root.staff = { staffRecord: { userId: "staff-uid", name: "Synthetic Patient" } };
  r.root.patientProfiles.clinic = { recordId: "clinic", recordKind: "clinic_only", fullName: "Synthetic Patient" };
  const next = await r.api.loadClinicData("synthetic", "admin", "admin");
  assert.equal(next.patients.length, 2); assert.ok(next.patients.some(row => row.clinicRecordId === "clinic"));
});

test("a network error is not treated as a successful empty patient list", async () => {
  const r = fixture(), first = await r.api.loadClinicData("synthetic", "admin", "admin"); r.fail();
  await assert.rejects(r.api.loadClinicData("synthetic", "admin", "admin"), /unreachable/);
  assert.equal(first.patients.length, 1); assert.equal(first.medicalRecords.length, 1);
});
