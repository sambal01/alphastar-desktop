const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const vm = require("node:vm");
const source = fs.readFileSync(require("node:path").join(__dirname, "../src/app.js"), "utf8");

function runtime() {
  const calls = { accepted: [], requests: [], renders: 0, scheduled: [], chatEvents: [], chatMounts: 0 };
  let editing = false;
  let fetchData = async () => ({ patients: [{ id: "patient", name: "Changed on mobile" }] });
  const state = { screen: "app", role: "admin", firebase: { uid: "admin", idToken: "token" }, syncGeneration: 0 };
  const data = { patients: [{ id: "patient", name: "Old cached name" }] };
  const api = {
    loadClinicData: (...args) => { calls.requests.push(args); return fetchData(); },
    acceptClinicData: (value) => calls.accepted.push(value), friendlyError: (error) => error.message,
  };
  const context = vm.createContext({
    state, data, AlphaFirebase: api, window: { AlphaFirebase: api, AlphaHumanChat: { onLiveChange: paths => calls.chatEvents.push(paths) } }, navigator: { onLine: true },
    mountHumanChat: () => calls.chatMounts++,
    console: { warn() {} }, Date, REALTIME_SYNC_EVENT_MS: 120,
    dataSignature: (value = data) => JSON.stringify(value), userIsEditing: () => editing,
    applyRemoteData: (value) => Object.assign(data, structuredClone(value)),
    setSyncStatus: (status, message) => Object.assign(state, { syncStatus: status, syncMessage: message }),
    firebaseSyncPaused: () => false, pauseFirebaseForQuota: () => false, ensureFirebaseSession: async () => {},
    render: () => calls.renders++, syncNotificationBadge() {}, notificationModalIsOpen: () => false,
    toast() {}, lastRemoteSignature: "", scheduleRealtimePoll: (delay) => calls.scheduled.push(delay),
  });
  for (const name of ["applyPendingRemoteData", "loadFirebaseData", "handleRealtimeChange"]) {
    const start = source.search(new RegExp(`^(?:async )?function ${name}\\(`, "m"));
    assert.notEqual(start, -1);
    const rest = source.slice(start);
    const end = rest.slice(1).search(/\n(?:async )?function /);
    vm.runInContext(end < 0 ? rest : rest.slice(0, end + 1), context);
  }
  return { context, state, data, calls, edit(value) { editing = value; }, fetch(fn) { fetchData = fn; } };
}

test("a mobile update refreshes the visible desktop and accepted cache automatically", async () => {
  const r = runtime();
  r.context.handleRealtimeChange(["patientProfiles"]);
  assert.equal(r.state.liveChangePending, true);
  assert.deepEqual(r.calls.scheduled, [120]);
  await r.context.loadFirebaseData({ realtime: true, incremental: true, renderAfter: true });
  assert.equal(r.data.patients[0].name, "Changed on mobile");
  assert.equal(r.calls.accepted.length, 1);
  assert.equal(r.calls.renders, 1);
  assert.equal(r.calls.requests[0][3].incremental, true);
});

test("chat stream events reach the independent unread watcher even while Dashboard is open",()=>{
  const r=runtime();r.state.page="dashboard";r.context.handleRealtimeChange(["humanChats"]);
  assert.equal(r.calls.chatMounts,1);assert.deepEqual(r.calls.chatEvents,[["humanChats"]]);assert.equal(r.calls.renders,0);
});

test("incoming records wait for an open form without changing the save baseline, then apply without a new fetch", async () => {
  const r = runtime();
  r.edit(true);
  await r.context.loadFirebaseData({ realtime: true, renderAfter: true });
  assert.equal(r.data.patients[0].name, "Old cached name");
  assert.equal(r.calls.accepted.length, 0);
  assert.ok(r.state.pendingRemoteData);
  r.edit(false);
  assert.equal(r.context.applyPendingRemoteData(), true);
  assert.equal(r.data.patients[0].name, "Changed on mobile");
  assert.equal(r.calls.requests.length, 1);
});

test("a second mobile change during a fetch schedules another incremental read", async () => {
  const r = runtime();
  let release;
  r.fetch(() => new Promise((resolve) => { release = resolve; }));
  const pending = r.context.loadFirebaseData({ realtime: true });
  await new Promise(setImmediate);
  r.context.handleRealtimeChange(["appointments"]);
  release({ appointments: [] });
  await pending;
  assert.equal(r.state.liveChangePending, true);
  assert.equal(r.calls.scheduled.at(-1), 120);
});

test("late replies after logout never enter a different account's display or cache", async () => {
  const r = runtime();
  let release;
  r.fetch(() => new Promise((resolve) => { release = resolve; }));
  const pending = r.context.loadFirebaseData({ renderAfter: true });
  await new Promise(setImmediate);
  r.state.firebase = { uid: "another-user", idToken: "another-token" };
  r.state.syncGeneration++;
  release({ patients: [{ name: "Private old result" }] });
  assert.equal(await pending, false);
  assert.equal(r.calls.accepted.length, 0);
  assert.equal(r.calls.renders, 0);
  assert.equal(r.data.patients[0].name, "Old cached name");
});

test("network errors preserve cached records and do not retry in a tight loop", async () => {
  const r = runtime();
  r.state.liveChangePending = true;
  r.fetch(async () => { throw new Error("Offline"); });
  await r.context.loadFirebaseData({ realtime: true, silent: true });
  assert.equal(r.data.patients[0].name, "Old cached name");
  assert.equal(r.calls.accepted.length, 0);
  assert.equal(r.state.liveChangePending, false);
  assert.deepEqual(r.calls.scheduled, []);
});

test("unsent local edits are not overwritten by a background read", async () => {
  const r = runtime();
  r.state.localChangesPending = true;
  assert.equal(await r.context.loadFirebaseData({ realtime: true }), false);
  assert.equal(r.calls.requests.length, 0);
  assert.equal(r.calls.accepted.length, 0);
});
