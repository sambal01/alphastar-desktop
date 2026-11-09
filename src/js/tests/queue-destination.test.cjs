const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const test = require("node:test");
const vm = require("node:vm");

const source = fs.readFileSync(path.join(__dirname, "../../app.js"), "utf8");

test("Add Patient shows required destination fields and all three floors", () => {
  let modal;
  const start = source.indexOf("function queueAddPatientDialog() {");
  const end = source.indexOf("\nfunction renderRecords()", start);
  const context = vm.createContext({
    window: { crypto: require("node:crypto").webcrypto },
    desktopWorkspaceRole: () => "staff",
    data: { patients: [], services: [] }, patientBookingServices: ["ECG"],
    availableQueueAppointments: () => [], uid: () => "q_test", esc: String,
    showModal: (value) => { modal = value; },
  });
  const idStart = source.indexOf("function createLocalDesktopId(");
  vm.runInContext(source.slice(idStart, source.indexOf("\nfunction ", idStart + 1)), context);
  vm.runInContext(source.slice(start, end), context);
  context.queueAddPatientDialog();
  assert.match(modal.body, /name="floor" required/);
  assert.match(modal.body, /name="room" required maxlength="160"/);
  for (const floor of ["1st Floor", "2nd Floor", "3rd Floor"]) {
    assert.ok(modal.body.includes(`<option value="${floor}">${floor}</option>`));
  }
  for (const field of ["estimatedWaitMinutes", "queueNo", "appointmentId"]) assert.ok(!modal.body.includes(`name="${field}"`));
  assert.ok(!modal.body.includes("Confirmed appointment"));
  assert.match(modal.body, /name="queueRequestId" value="queue_desktop-[a-f0-9-]{36}"/);
  assert.ok(!modal.body.includes('name="id"'), "Named controls must not shadow form.id");
});

async function submitDestination(destination) {
  const calls = [];
  const messages = [];
  const api = {
    createQueueEntry: async (token, body) => { calls.push(body); return { queueEntry: { ...body, queueNo: "A-001" } }; },
    friendlyError: (error) => error.message,
  };
  const context = vm.createContext({
    data: { queue: [], patients: [{ id: "PAT-QA", userId: "patient", name: "Patient" }] },
    e: { target: { id: "queueAddForm", dataset: {} }, submitter: {} },
    syncQueueAddPatientAvailability: () => false,
    desktopWorkspaceRole: () => "staff",
    FormData: class { constructor() { return Object.entries({ queueRequestId: "q_test", userId: "patient", patientName: "Patient", serviceName: "ECG", ...destination }); } },
    state: { filter: "completed", firebase: { idToken: "token" } }, AlphaFirebase: api, window: { AlphaFirebase: api },
    toast: (message) => messages.push(message), setSyncStatus() {},
    renewSecureDesktopSession: async () => {}, loadFirebaseData: async () => {},
    closeModal() {}, render() {}, scheduleRealtimePoll() {}, console,
  });
  const start = source.indexOf('  if (e.target.id === "queueAddForm") {');
  const end = source.indexOf('  if (e.target.id === "desktopAppointmentForm") {', start);
  const identity = source.indexOf("function queuePatientForSelection(");
  vm.runInContext(source.slice(identity, source.indexOf("\nfunction ", identity + 1)), context);
  const helper = source.indexOf("function applyAddedQueueEntry(");
  vm.runInContext(source.slice(helper, source.indexOf("\nfunction renderRecords()", helper)), context);
  await vm.runInContext(`(async () => { ${source.slice(start, end)} })()`, context);
  return { calls, messages, context };
}

test("queue form submits the staff's floor and trimmed room to the API", async () => {
  const result = await submitDestination({ floor: "2nd Floor", room: " Room 101 " });
  assert.equal(result.calls.length, 1);
  assert.equal(result.calls[0].floor, "2nd Floor");
  assert.equal(result.calls[0].room, "Room 101");
  assert.equal(result.calls[0].userId, "patient");
  assert.equal(result.calls[0].id, "q_test");
  assert.equal(result.context.data.queue[0].queueNo, "A-001");
  assert.equal(result.context.data.queue[0].status, "waiting");
  assert.equal(result.context.state.filter, "all");
  assert.equal(result.messages.some((message) => /added to the queue/.test(message)), true);
  for (const field of ["estimatedWaitMinutes", "queueNo", "appointmentId"]) assert.equal(field in result.calls[0], false);
});

test("queue form does not submit missing or invalid destinations", async () => {
  for (const destination of [{}, { floor: "4th Floor", room: "101" }, { floor: "1st Floor", room: " " }]) {
    const result = await submitDestination(destination);
    assert.equal(result.calls.length, 0);
    assert.match(result.messages[0], /destination floor/);
  }
});
