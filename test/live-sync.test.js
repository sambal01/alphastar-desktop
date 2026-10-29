const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const test = require("node:test");
const vm = require("node:vm");
const { createCollectionCache, createEventParser } = require("../src/js/live-sync.js");

const liveSource = fs.readFileSync(path.join(__dirname, "../src/js/live-sync.js"), "utf8");

function deferred() {
  let resolve;
  let reject;
  const promise = new Promise((yes, no) => { resolve = yes; reject = no; });
  return { promise, resolve, reject };
}

async function settle() {
  for (let index = 0; index < 12; index += 1) await Promise.resolve();
}

function streamRuntime() {
  const timers = new Map();
  const intervals = new Map();
  const connections = [];
  let sequence = 0;
  const context = vm.createContext({
    window: {}, AbortController, TextDecoder, structuredClone,
    setTimeout(callback, delay) { const id = ++sequence; timers.set(id, { callback, delay }); return id; },
    clearTimeout(id) { timers.delete(id); },
    setInterval(callback, delay) { const id = ++sequence; intervals.set(id, { callback, delay }); return id; },
    clearInterval(id) { intervals.delete(id); },
  });
  vm.runInContext(liveSource, context);
  const fetcher = async (url, options) => {
    let pending;
    const queue = [];
    const connection = { url, options, cancellations: 0 };
    const deliver = (result) => {
      if (pending) { const request = pending; pending = null; request.resolve(result); }
      else queue.push(result);
    };
    connection.send = (value) => deliver({ done: false, value: new TextEncoder().encode(value) });
    connection.end = () => deliver({ done: true });
    options.signal.addEventListener("abort", () => {
      if (pending) { pending.reject(new DOMException("Aborted", "AbortError")); pending = null; }
    });
    connections.push(connection);
    return {
      ok: true, status: 200,
      body: { getReader: () => ({
        read() {
          if (queue.length) return Promise.resolve(queue.shift());
          if (options.signal.aborted) return Promise.reject(new DOMException("Aborted", "AbortError"));
          pending = deferred();
          return pending.promise;
        },
        async cancel() { connection.cancellations += 1; },
      }) },
    };
  };
  return { subscribe: context.window.AlphaLiveSync.subscribe, timers, intervals, connections, fetcher };
}

test("SSE parser handles fragmented CRLF, multiline data, comments and consecutive events", () => {
  const events = [];
  const consume = createEventParser((event) => events.push(event));
  const input = ': keepalive\r\n\r\nevent: change\r\ndata: {"paths":\r\ndata: ["patientProfiles"]}\r\n\r\nevent: change\ndata: {"paths":["appointments","notifications"]}\n\n';
  for (const character of input) consume(character);
  assert.equal(events.length, 2);
  assert.equal(events[0].event, "change");
  assert.deepEqual(JSON.parse(events[0].data).paths, ["patientProfiles"]);
  assert.deepEqual(JSON.parse(events[1].data).paths, ["appointments", "notifications"]);
});

test("one authenticated stream delivers changes for multiple clinic collections", async () => {
  const runtime = streamRuntime();
  const changes = [];
  const errors = [];
  const stop = runtime.subscribe({ url: "http://clinic.test/api/staff/sync/stream", token: "test-token", fetcher: runtime.fetcher, onChange: (paths) => changes.push([...paths]), onError: (error) => errors.push(error) });
  await settle();
  assert.equal(runtime.connections.length, 1);
  const connection = runtime.connections[0];
  assert.equal(connection.options.headers.Authorization, "Bearer test-token");
  assert.equal(connection.options.cache, "no-store");
  connection.send('event: change\r\ndata: {"paths":["users","patientProfiles"]}\r');
  connection.send('\n\r\nevent: change\ndata: {"paths":["appointments"]}\n\n');
  await settle();
  assert.deepEqual(changes, [["users", "patientProfiles"], ["appointments"]]);
  assert.equal(runtime.connections.length, 1);
  assert.equal(errors.length, 0);
  stop();
  await settle();
  assert.equal(connection.options.signal.aborted, true);
  assert.equal(connection.cancellations, 1);
  assert.equal(runtime.timers.size, 0);
  assert.equal(runtime.intervals.size, 0);
});

test("clean EOF reconnects after a delay and stopping cancels a pending retry", async () => {
  const runtime = streamRuntime();
  const errors = [];
  const stop = runtime.subscribe({ url: "http://clinic.test/stream", token: "token", fetcher: runtime.fetcher, retryMs: 1500, onError: (error) => errors.push(error) });
  await settle();
  runtime.connections[0].end();
  await settle();
  assert.equal(errors.length, 1);
  assert.match(errors[0].message, /closed/i);
  assert.equal(runtime.connections.length, 1, "EOF must not spin an immediate reconnect loop");
  assert.equal(runtime.timers.size, 1);
  const [id, timer] = [...runtime.timers][0];
  assert.equal(timer.delay, 1500);
  runtime.timers.delete(id);
  timer.callback();
  await settle();
  assert.equal(runtime.connections.length, 2);
  runtime.connections[1].end();
  await settle();
  assert.equal(runtime.timers.size, 1);
  stop();
  await settle();
  assert.equal(runtime.timers.size, 0);
  assert.equal(runtime.intervals.size, 0);
});

test("HTTP and stream authentication errors are surfaced to session recovery", async () => {
  for (const status of [401, 403]) {
    const runtime = streamRuntime();
    const errors = [];
    const stop = runtime.subscribe({ url: "http://clinic.test/stream", token: "token", fetcher: async () => ({ ok: false, status }), onError: (error) => errors.push(error) });
    await settle();
    assert.equal(errors.length, 1);
    assert.equal(errors[0].status, status);
    stop();
  }
  const runtime = streamRuntime();
  const errors = [];
  const stop = runtime.subscribe({ url: "http://clinic.test/stream", token: "token", fetcher: runtime.fetcher, onError: (error) => errors.push(error) });
  await settle();
  runtime.connections[0].send('event: error\ndata: {"code":"SESSION_EXPIRED","error":"Sign in again"}\n\n');
  await settle();
  assert.equal(errors.length, 1);
  assert.equal(errors[0].status, 401);
  assert.equal(errors[0].code, "SESSION_EXPIRED");
  stop();
});

test("collection cache deduplicates inflight loads and reloads only invalidated collections", async () => {
  const cache = createCollectionCache();
  cache.selectOwner("clinic:admin-a");
  const pending = deferred();
  let userReads = 0;
  let appointmentReads = 0;
  const users = () => { userReads += 1; return pending.promise; };
  const appointments = async () => { appointmentReads += 1; return [{ id: "booking" }]; };
  const first = cache.read("users", users);
  const second = cache.read("users", users);
  await settle();
  assert.equal(userReads, 1);
  pending.resolve([{ id: "patient", name: "Initial" }]);
  const [left, right] = await Promise.all([first, second]);
  left[0].name = "Local draft";
  assert.equal(right[0].name, "Initial");
  await cache.read("appointments", appointments);
  cache.invalidate(["appointments"]);
  assert.equal((await cache.read("users", users))[0].name, "Initial");
  await cache.read("appointments", appointments);
  assert.equal(userReads, 1);
  assert.equal(appointmentReads, 2);
});

test("failed refresh preserves a prior cache entry and dirty reads can recover", async () => {
  const cache = createCollectionCache();
  cache.selectOwner("clinic:admin-a");
  await cache.read("users", async () => [{ id: "patient" }]);
  await assert.rejects(cache.read("users", async () => { throw new Error("offline"); }, true), /offline/);
  assert.deepEqual(await cache.read("users", () => { throw new Error("should remain cached"); }), [{ id: "patient" }]);
  cache.invalidate(["users"]);
  await assert.rejects(cache.read("users", async () => { throw new Error("offline"); }), /offline/);
  assert.deepEqual(await cache.read("users", async () => [{ id: "new-patient" }]), [{ id: "new-patient" }]);
});

test("invalidation during an inflight request is retained for the next read", async () => {
  const cache = createCollectionCache();
  cache.selectOwner("clinic:admin-a");
  const pending = deferred();
  let reads = 0;
  const first = cache.read("patientProfiles", () => { reads += 1; return pending.promise; });
  await settle();
  cache.invalidate(["patientProfiles"]);
  pending.resolve({ patient: { fullName: "Before mobile save" } });
  await first;
  const latest = await cache.read("patientProfiles", async () => { reads += 1; return { patient: { fullName: "After mobile save" } }; });
  assert.equal(reads, 2);
  assert.equal(latest.patient.fullName, "After mobile save");
});

test("switching cache owner discards old rows and isolates inflight results", async () => {
  const cache = createCollectionCache();
  cache.selectOwner("clinic:admin-a");
  const pending = deferred();
  const oldRequest = cache.read("users", () => pending.promise);
  await settle();
  cache.selectOwner("clinic:admin-b");
  await cache.read("users", async () => [{ id: "account-b" }]);
  pending.resolve([{ id: "account-a" }]);
  await oldRequest;
  assert.deepEqual(await cache.read("users", () => { throw new Error("unexpected read"); }), [{ id: "account-b" }]);
  cache.reset();
  assert.deepEqual(await cache.read("users", async () => []), []);
});
