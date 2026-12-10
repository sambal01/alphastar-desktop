const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const test = require("node:test");
const vm = require("node:vm");

const source = fs.readFileSync(path.join(__dirname, "../src/app.js"), "utf8");
const saveSource = source.match(/^const save = [\s\S]*?^};/m)[0];
const syncSource = source.match(/^async function syncFirebaseData\([\s\S]*?^}/m)[0];
const pollSource = source.match(/^async function pollFirebaseData\([\s\S]*?^}/m)[0];

function runtime(saveToCloud) {
  const calls = [];
  const data = { note: "saved" };
  const context = vm.createContext({
    data,
    navigator: { onLine: true },
    state: { screen: "app", firebase: { idToken: "synthetic-token", uid: "synthetic-staff" } },
    AlphaFirebase: {
      saveClinicData: async (token, role, payload) => {
        calls.push(["cloud", payload.note]);
        return saveToCloud?.(payload);
      },
      friendlyError: (error) => error.message,
    },
    lastRemoteSignature: JSON.stringify(data),
    remoteSaveTimer: null,
    firebaseSyncPaused: () => context.state.paused === true,
    ensureFirebaseSession: async () => {},
    pauseFirebaseForQuota: () => false,
    dataSignature: (payload = data) => JSON.stringify(payload),
    saveLocalData: () => calls.push(["local", data.note]),
    scheduleRealtimePoll: (delay) => calls.push(["poll", delay]),
    clearCommittedFormDrafts: () => calls.push(["clear drafts"]),
    clearTimeout: () => {},
    setTimeout: () => "synthetic-timer",
    setSyncStatus: (status) => calls.push(["status", status]),
    updateSyncBadge: () => {},
    toast: (message) => calls.push(["toast", message]),
    console: { warn: () => {} },
    structuredClone,
    REMOTE_SAVE_DELAY_MS: 350,
    REMOTE_SAVE_RETRY_MS: 10000,
    REALTIME_SYNC_EVENT_MS: 120,
  });
  context.window = { AlphaFirebase: context.AlphaFirebase };
  vm.runInContext(`${saveSource}\n${syncSource}\n${pollSource}\nglobalThis.save = save;`, context);
  return { context, calls, data };
}

test("changes made during a quota pause or while offline are uploaded when syncing resumes", async () => {
  for (const offline of [false, true]) {
    const { context, calls, data } = runtime();
    context.state.paused = !offline;
    context.navigator.onLine = !offline;
    data.note = "pending";
    context.save();
    assert.equal(context.state.localChangesPending, true);
    await context.pollFirebaseData();
    assert.deepEqual(calls, [["local", "pending"]]);

    context.state.paused = false;
    context.navigator.onLine = true;
    await context.pollFirebaseData();
    assert.ok(calls.some(([event, value]) => event === "cloud" && value === "pending"));
    assert.equal(context.state.localChangesPending, false);
  }
});

test("a failed cloud save delays its retry and keeps drafts until Firebase acknowledges the change", async () => {
  let attempts = 0;
  const { context, calls, data } = runtime(() => {
    if (++attempts === 1) throw new Error("Synthetic connection loss");
  });
  data.note = "pending";
  context.save();
  await context.pollFirebaseData();
  assert.equal(context.state.localChangesPending, true);
  assert.equal(calls.some(([event]) => event === "clear drafts"), false);
  await context.pollFirebaseData();
  assert.equal(attempts, 1);

  context.state.remoteSaveRetryAt = 1;
  await context.pollFirebaseData();
  assert.equal(attempts, 2);
  assert.equal(context.state.localChangesPending, false);
  assert.equal(calls.filter(([event]) => event === "toast").length, 1);
  assert.equal(calls.filter(([event]) => event === "clear drafts").length, 1);
});

test("acknowledging one snapshot leaves changes made during that save queued", async () => {
  let release;
  let started;
  const firstSave = new Promise((resolve) => { release = resolve; });
  const firstStarted = new Promise((resolve) => { started = resolve; });
  const { context, calls, data } = runtime((payload) => {
    if (payload.note === "first") {
      started();
      return firstSave;
    }
  });
  data.note = "first";
  context.save();
  const pending = context.pollFirebaseData();
  await firstStarted;
  data.note = "second";
  context.save();
  release();
  await pending;
  assert.equal(context.state.localChangesPending, true);
  assert.equal(calls.some(([event]) => event === "clear drafts"), false);
  await context.pollFirebaseData();
  assert.deepEqual(calls.filter(([event]) => event === "cloud"), [["cloud", "first"], ["cloud", "second"]]);
  assert.equal(context.state.localChangesPending, false);
});
