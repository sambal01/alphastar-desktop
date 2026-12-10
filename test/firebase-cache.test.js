const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const test = require("node:test");
const vm = require("node:vm");

const source = (name) => fs.readFileSync(path.join(__dirname, "../src/js", name), "utf8");

test("legacy mobile bookings retain their source and Philippine appointment date", async () => {
  const { api, root } = service();
  root.appointments = {
    mobile_patient_123: { userId: "patient", scheduledAt: "2026-09-12T23:00:00.000Z", status: "pending" },
    mobile_patient_456: { userId: "patient", appointmentDate: "2026-09-14", startTime: "09:00", status: "pending" },
    mobile_staff_copy: { userId: "patient", source: "desktop", scheduledAt: "2026-09-12T23:00:00.000Z" },
  };
  const result = await api.loadClinicData("token", "admin", "admin");
  const early = result.appointments.find((row) => row.id === "mobile_patient_123");
  assert.equal(early.bookingSource, "mobile");
  assert.equal(early.date, "2026-09-13");
  const separate = result.appointments.find((row) => row.id === "mobile_patient_456");
  assert.equal(separate.date, "2026-09-14");
  assert.equal(separate.time, "09:00");
  assert.equal(result.appointments.find((row) => row.id === "mobile_staff_copy").bookingSource, "desktop");
});

test("workspace and report snapshots exclude marked sample stock and its movements", async () => {
  const { api, root } = service();
  root.inventory = { sample: { sampleData: true }, medicine: { name: "Clinic medicine" } };
  root.supplies = { seed: { sampleData: true }, supply: { name: "Clinic supply" } };
  root.stockTransactions = { sampleMove: { itemId: "sample" }, realMove: { itemId: "medicine" }, archivedSample: { sampleData: true } };
  root.supplyStockTransactions = { sampleMove: { itemId: "seed" }, realMove: { itemId: "supply" } };
  const result = await api.loadClinicData("token", "admin", "admin");
  for (const [key, id] of Object.entries({ inventory: "medicine", supplies: "supply", transactions: "realMove", supplyTransactions: "realMove" })) {
    assert.deepEqual(Array.from(result[key], row => row.id), [id]);
  }
  assert.equal(root.inventory.sample.sampleData, true);
  assert.ok(root.stockTransactions.sampleMove);
});

function service({ clinicResponse, requestAbortSignal = AbortSignal } = {}) {
  const root = {
    users: {
      admin: { role: "admin", fullName: "Administrator", publicId: "ADM-0001" },
      patient: { role: "patient", fullName: "Original account name" },
    },
    patientProfiles: { patient: { userId: "patient", fullName: "Updated from mobile", phone: "09123456789" } },
  };
  const requests = [];
  const failures = new Set();
  const notificationReads = new Map();
  const context = vm.createContext({
    window: {
      alphaFirebaseConfig: { apiKey: "test-api-key", projectId: "alpha-star-clinic-mobile", authDomain: "alpha-star-clinic-mobile.firebaseapp.com", databaseURL: "https://alpha-star-clinic-mobile-default-rtdb.firebaseio.com" },
      alphaApiBaseUrl: "http://clinic.test/api",
    },
    structuredClone, AbortController, AbortSignal: requestAbortSignal, atob, TextDecoder, URLSearchParams, setTimeout, clearTimeout, setInterval, clearInterval,
    fetch: async (url, options = {}) => {
      const request = { url: new URL(url), options };
      requests.push(request);
      const collection = request.url.pathname.slice(1).replace(/\.json$/, "");
      if (failures.has(collection)) throw new Error("offline");
      if (request.url.hostname === "clinic.test" && request.url.pathname.endsWith("/patient-record-removals")) {
        return { ok: true, json: async () => ({ ok: true, removals: root.desktopPatientRecordRemovals || {} }) };
      }
      if (request.url.hostname === "clinic.test" && request.url.pathname.endsWith("/notifications/read-state")) {
        const account = options.headers.Authorization;
        const ids = notificationReads.get(account) || [];
        if (options.method !== "PATCH") return { ok: true, json: async () => ({ ok: true, ids }) };
        notificationReads.set(account, [...new Set([...ids, ...JSON.parse(options.body).ids])]);
      }
      if (request.url.hostname === "clinic.test") return clinicResponse ? clinicResponse(request) : { ok: true, json: async () => ({ ok: true }) };
      return { ok: true, json: async () => structuredClone(root[collection] || null) };
    },
  });
  vm.runInContext(source("live-sync.js"), context);
  vm.runInContext(source("firebase-service.js"), context);
  return { api: context.window.AlphaFirebase, root, requests, failures };
}

test("Desktop account saves reject unreadable replies and confirm the intended account", async () => {
  let next = new SyntaxError("Truncated response");
  const { api } = service({ clinicResponse: async () => ({ ok: true, status: 200, json: async () => {
    if (next instanceof Error) throw next;
    return next;
  } }) });
  await assert.rejects(api.updateStaffAccount("token", "staff", { name: "Pending name" }), { code: "INVALID_SERVER_RESPONSE" });
  next = { ok: true, profile: { userId: "different-staff" } };
  await assert.rejects(api.updateStaffAccount("token", "staff", { name: "Pending name" }), /did not confirm this account change/i);
  next = { ok: true, profile: { userId: "staff", name: "Confirmed name" } };
  const token = "test." + Buffer.from(JSON.stringify({ sub: "staff" })).toString("base64url") + ".test";
  assert.equal((await api.updateOwnProfile(token, { name: "Confirmed name" })).profile.name, "Confirmed name");
});

test("a Desktop save times out while awaiting its response body and can be retried", async () => {
  let shouldTimeout = true;
  const deadlines = [];
  const { api, requests } = service({
    requestAbortSignal: { timeout(ms) {
      deadlines.push(ms);
      const controller = new AbortController();
      if (shouldTimeout) setImmediate(() => controller.abort(new DOMException("Timed out", "TimeoutError")));
      return controller.signal;
    } },
    clinicResponse: async ({ options }) => ({ ok: true, status: 200, json: () => shouldTimeout
      ? new Promise((_, reject) => options.signal.addEventListener("abort", () => reject(options.signal.reason), { once: true }))
      : Promise.resolve({ ok: true, profile: { userId: "staff", name: "Confirmed name" } }) }),
  });
  await assert.rejects(api.updateStaffAccount("token", "staff", { name: "Confirmed name" }), error => error.code === "REQUEST_TIMEOUT" && /refresh the record/i.test(error.message));
  assert.equal(requests.length, 1);
  shouldTimeout = false;
  assert.equal((await api.updateStaffAccount("token", "staff", { name: "Confirmed name" })).profile.name, "Confirmed name");
  assert.deepEqual(deadlines, [45000, 45000]);
});

test("patient age handles birthdays, newborns, leap dates, missing/future/invalid values without inventing ages", () => {
  const { api } = service();
  assert.equal(api.patientAgeFromBirthDate('2004-10-21','2026-10-20'),21);
  assert.equal(api.patientAgeFromBirthDate('2004-10-21','2026-10-21'),22);
  assert.equal(api.patientAgeFromBirthDate('2026-10-20','2026-10-20'),0);
  assert.equal(api.patientAgeFromBirthDate('2004-02-29','2026-02-28'),21);
  assert.equal(api.patientAgeFromBirthDate('2004-02-29','2026-03-01'),22);
  for (const value of ['',undefined,'not-a-date','2004-02-30','2026-13-01','2027-01-01']) assert.equal(api.patientAgeFromBirthDate(value,'2026-10-20'),'');
});

test("patient mapping prefers current profile birth date and contact, falls back to SMPE sex, and preserves age zero", async () => {
  const { api, root } = service();
  Object.assign(root.patientProfiles.patient, { birthDate:'2004-10-21',gender:'',contactNumber:'09999999999',phone:'09111111111' });
  root.medicalRecords = {
    old: { userId:'patient',patientSubmitted:true,recordType:'patient_medical_record',submittedAt:'2026-01-01',personalBackground:{sex:'Male',age:'99'} },
    current: { userId:'patient',patientSubmitted:true,recordType:'patient_medical_record',submittedAt:'2026-10-20',personalBackground:{sex:'Female',age:'88',dateOfBirth:'2001-01-01'} },
    other: { userId:'another',patientSubmitted:true,recordType:'patient_medical_record',submittedAt:'2026-10-21',personalBackground:{sex:'Other',contactNumber:'PRIVATE-OTHER'} },
  };
  let p = (await api.loadClinicData('token','admin','admin')).patients[0];
  assert.equal(p.age,api.patientAgeFromBirthDate('2004-10-21')); assert.equal(p.sex,'Female'); assert.equal(p.contact,'09999999999');
  const today = new Intl.DateTimeFormat('en-CA',{timeZone:'Asia/Manila',year:'numeric',month:'2-digit',day:'2-digit'}).format(new Date());
  Object.assign(root.patientProfiles.patient,{birthDate:today,gender:'Prefer not to say'}); api.invalidateClinicData(['patientProfiles']);
  p = (await api.loadClinicData('token','admin','admin',{incremental:true})).patients[0];
  assert.equal(p.age,0); assert.equal(p.sex,'Prefer not to say');
});

test("SMPE fallbacks use the latest non-deleted patient submission and build the saved profile address", async () => {
  const { api, root } = service();
  root.patientProfiles.patient = {userId:'patient',houseNumber:'12',street:'Sample street',city:'Sample city',province:'Sample province',zipCode:'1234'};
  root.medicalRecords = {
    old: {userId:'patient',patientSubmitted:true,recordType:'patient_medical_record',submittedAt:'2026-01-01',personalBackground:{age:'20',sex:'Male'}},
    new: {userId:'patient',patientSubmitted:true,recordType:'patient_medical_record',submittedAt:'2026-10-20',personalBackground:{dateOfBirth:'2005-10-20',age:'12',sex:'Female',contactNumber:'09990000000',emailAddress:'smpe@example.test'}},
    removed: {userId:'patient',patientSubmitted:true,recordType:'patient_medical_record',submittedAt:'2026-10-21',deleted:true,personalBackground:{age:'90',sex:'Other'}},
    unrelated: {userId:'another',patientSubmitted:true,recordType:'patient_medical_record',submittedAt:'2026-10-22',personalBackground:{age:'75',sex:'Male'}},
  };
  let p = (await api.loadClinicData('token','admin','admin')).patients[0];
  assert.equal(p.birthdate,'2005-10-20'); assert.equal(p.age,api.patientAgeFromBirthDate('2005-10-20')); assert.equal(p.sex,'Female');
  assert.equal(p.contact,'09990000000'); assert.equal(p.email,'smpe@example.test'); assert.match(p.address,/12, Sample street, Sample city/);
  root.medicalRecords = {}; api.invalidateClinicData(['medicalRecords']);
  p = (await api.loadClinicData('token','admin','admin',{incremental:true})).patients[0];
  assert.equal(p.age,''); assert.equal(p.sex,''); assert.equal(p.contact,''); assert.equal(p.email,'');
});

test("mobile patient profile changes update desktop names and reuse unaffected collections", async () => {
  const { api, root, requests } = service();
  const initial = await api.loadClinicData("token", "admin", "admin");
  assert.equal(initial.patients[0].name, "Updated from mobile");
  const initialRequests = requests.length;
  await api.loadClinicData("token", "admin", "admin", { incremental: true });
  assert.equal(requests.length, initialRequests, "An unchanged read should reuse all cached collections");
  root.patientProfiles.patient.fullName = "Latest mobile name";
  root.patientProfiles.patient.phone = "09999999999";
  api.invalidateClinicData(["patientProfiles"]);
  const updated = await api.loadClinicData("token", "admin", "admin", { incremental: true });
  assert.equal(updated.patients[0].name, "Latest mobile name");
  assert.equal(updated.patients[0].contact, "09999999999");
  assert.equal(requests.length, initialRequests + 1);
  assert.equal(requests.at(-1).url.pathname, "/patientProfiles.json");
});

test("queue creation invalidates cached queue data without waiting for a live event", async () => {
  const { api, root } = service();
  await api.loadClinicData("token", "admin", "admin");
  root.queueEntries = { new_queue: { id: "new_queue", queueNo: "A-001", status: "waiting", floor: "2nd Floor", room: "Room 101" } };
  await api.createQueueEntry("token", { patientName: "Patient", serviceName: "ECG", floor: "2nd Floor", room: "Room 101" });
  const updated = await api.loadClinicData("token", "admin", "admin", { incremental: true });
  assert.equal(updated.queue.length, 1);
  assert.equal(updated.queue[0].queueNo, "A-001");
  assert.equal(updated.queue[0].room, "Room 101");
});

test("queue creation retries one temporary local backend fetch failure", async () => {
  const root = { users: {}, patientProfiles: {} };
  let queueAttempts = 0;
  const context = vm.createContext({
    window: {
      alphaFirebaseConfig: { apiKey: "test-api-key", projectId: "alpha-star-clinic-mobile", authDomain: "alpha-star-clinic-mobile.firebaseapp.com", databaseURL: "https://alpha-star-clinic-mobile-default-rtdb.firebaseio.com" },
      alphaApiBaseUrl: "http://clinic.test/api",
    },
    structuredClone, AbortController, TextDecoder, URLSearchParams, setTimeout, clearTimeout, setInterval, clearInterval,
    fetch: async (url) => {
      if (String(url).endsWith("/staff/queue")) {
        queueAttempts += 1;
        if (queueAttempts === 1) throw new TypeError("fetch failed");
        return { ok: true, json: async () => ({ ok: true, queueEntry: { id: "queue_test" } }) };
      }
      const collection = new URL(url).pathname.slice(1).replace(/\.json$/, "");
      return { ok: true, json: async () => structuredClone(root[collection] || null) };
    },
  });
  vm.runInContext(source("live-sync.js"), context);
  vm.runInContext(source("firebase-service.js"), context);
  const result = await context.window.AlphaFirebase.createQueueEntry("token", { id: "queue_test" });
  assert.equal(queueAttempts, 2);
  assert.equal(result.queueEntry.id, "queue_test");
});

test("a loaded but unaccepted snapshot cannot become a save baseline", async () => {
  const { api } = service();
  const remote = await api.loadClinicData("token", "admin", "admin");
  await assert.rejects(api.saveClinicData("token", "admin", remote, "admin"), /not finished loading/i);
  api.acceptClinicData(remote);
  await api.saveClinicData("token", "admin", remote, "admin");
});

test("deferred incoming mobile changes do not turn an unchanged desktop view into writes", async () => {
  const { api, root, requests } = service();
  const displayed = await api.loadClinicData("token", "admin", "admin");
  api.acceptClinicData(displayed);
  root.patientProfiles.patient.fullName = "Arrived while desktop was editing";
  root.patientProfiles.patient.phone = "09999999999";
  api.invalidateClinicData(["patientProfiles"]);
  const deferredRemote = await api.loadClinicData("token", "admin", "admin", { incremental: true });
  assert.equal(deferredRemote.patients[0].name, "Arrived while desktop was editing");
  await api.saveClinicData("token", "admin", displayed, "admin");
  assert.equal(requests.filter((request) => request.url.hostname === "clinic.test" && request.options.method && request.options.method !== "GET").length, 0, "Remote changes must never be reverted by saving an unchanged local view");
});

test("failed collection refresh leaves accepted data intact and later retries recover", async () => {
  const { api, root, requests, failures } = service();
  const displayed = await api.loadClinicData("token", "admin", "admin");
  api.acceptClinicData(displayed);
  failures.add("patientProfiles");
  api.invalidateClinicData(["patientProfiles"]);
  await assert.rejects(api.loadClinicData("token", "admin", "admin", { incremental: true }), /unreachable/i);
  failures.clear();
  root.patientProfiles.patient.fullName = "Recovered profile";
  const recovered = await api.loadClinicData("token", "admin", "admin", { incremental: true });
  assert.equal(recovered.patients[0].name, "Recovered profile");
  assert.equal(requests.filter((request) => request.url.pathname === "/patientProfiles.json").length, 3);
  assert.equal(requests.filter((request) => request.url.pathname === "/users.json").length, 1);
});

test("changing signed-in account refetches scoped collections and requires its own accepted baseline", async () => {
  const { api, root, requests } = service();
  const initial = await api.loadClinicData("token-a", "admin", "admin");
  api.acceptClinicData(initial);
  await api.markDesktopNotificationsRead("token-a", ["seen-by-a"]);
  assert.deepEqual((await api.loadClinicData("token-a", "admin", "admin", { incremental: true })).desktopNotificationReadIds, ["seen-by-a"]);
  const otherAccountStarts = requests.length;
  root.users = { other: { role: "staff", fullName: "Other account", publicId: "STF-0001" } };
  root.patientProfiles = {};
  const next = await api.loadClinicData("token-b", "other", "staff", { incremental: true });
  assert.equal(next.profile.name, "Other account");
  assert.equal(next.patients.length, 0);
  assert.deepEqual(next.desktopNotificationReadIds, []);
  const nextRequests = requests.slice(otherAccountStarts);
  const rtDbRequests = nextRequests.filter((request) => request.url.hostname !== "clinic.test");
  assert.ok(rtDbRequests.some((request) => request.url.pathname === "/users.json"));
  assert.equal(rtDbRequests.every((request) => request.url.searchParams.get("auth") === "token-b"), true);
  const readStateRequests = nextRequests.filter((request) => request.url.pathname.endsWith("/notifications/read-state"));
  assert.equal(readStateRequests.length, 1);
  assert.equal(readStateRequests[0].options.headers.Authorization, "Bearer token-b");
  await assert.rejects(api.saveClinicData("token-b", "staff", next, "other"), /not finished loading/i);
  api.acceptClinicData(next);
  await api.saveClinicData("token-b", "staff", next, "other");
  api.resetClinicCache();
  await assert.rejects(api.saveClinicData("token-b", "staff", next, "other"), /not finished loading/i);
});
