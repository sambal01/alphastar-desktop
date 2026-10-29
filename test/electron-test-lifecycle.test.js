const test = require("node:test");
const assert = require("node:assert/strict");
const { EventEmitter } = require("node:events");
const { safeWrite, installTestLifecycle } = require("./electron-test-lifecycle.cjs");
function fixture({ brokenReporter = false } = {}) {
  const runtime = new EventEmitter();
  Object.assign(runtime, { pid: 100, ppid: 90, env: {}, stdout: new EventEmitter(), stderr: new EventEmitter(), kill: () => {} });
  const intervals = [], timeouts = [], cleared = [], exits = [], reports = [];
  const timers = { setInterval: fn => { intervals.push(fn); return { unref() {} }; }, setTimeout: fn => { timeouts.push(fn); return { unref() {} }; },
    clearInterval: id => cleared.push(id), clearTimeout: id => cleared.push(id) };
  const lifecycle = installTestLifecycle({ exit: code => exits.push(code) }, { processRef: runtime, timers, report: message => {
    if (brokenReporter) throw Object.assign(new Error('Broken pipe'), { code: 'EPIPE' }); reports.push(message);
  } });
  return { runtime, intervals, timeouts, cleared, exits, reports, lifecycle };
}
test("test log writes survive a closed pipe without throwing a second exception", () => {
  assert.equal(safeWrite(1, 'test', () => { throw Object.assign(new Error('Broken pipe'), { code: 'EPIPE' }); }), false);
  let actual; assert.equal(safeWrite(1, 'test', (fd, message) => { actual = [fd, message]; }), true); assert.deepEqual(actual, [1, 'test']);
});
test("stdout/stderr EPIPE aborts only the offline test with a nonzero result, not a GUI exception", () => {
  for (const name of ['stdout','stderr']) {
    const f = fixture();
    assert.doesNotThrow(() => f.runtime[name].emit('error', Object.assign(new Error('Broken pipe'), { code: 'EPIPE' })));
    assert.deepEqual(f.exits, [1]); assert.match(f.reports[0], /Broken pipe/); assert.equal(f.cleared.length, 2);
  }
});
test("synchronous logging errors and unhandled promise errors remain failures, even when reporting is broken", () => {
  for (const event of ['uncaughtException','unhandledRejection']) {
    const f = fixture({ brokenReporter: true }); assert.doesNotThrow(() => f.runtime.emit(event, new Error('Fixture failure'))); assert.deepEqual(f.exits, [1]);
  }
});
test("the offline Electron test exits when its exact launcher is gone", () => {
  const f = fixture(); let checked;
  f.runtime.kill = (pid, signal) => { checked = [pid, signal]; throw Object.assign(new Error('Missing parent'), { code: 'ESRCH' }); };
  f.intervals[0](); assert.deepEqual(checked, [90,0]); assert.deepEqual(f.exits, [1]); assert.match(f.reports[0], /launcher closed/);
});
test("a live or inaccessible parent is not killed, and stalled tests have their own time limit", () => {
  const f = fixture(); f.intervals[0](); assert.deepEqual(f.exits, []);
  f.runtime.kill = () => { throw Object.assign(new Error('Not allowed'), { code: 'EPERM' }); };
  f.intervals[0](); assert.deepEqual(f.exits, []); f.timeouts[0](); assert.deepEqual(f.exits, [1]); assert.match(f.reports[0], /time limit/);
});
test("normal test completion disposes all watchdogs and error listeners", () => {
  const f = fixture(); f.lifecycle.dispose(); assert.equal(f.cleared.length, 2);
  for (const event of ['uncaughtException','unhandledRejection','exit']) assert.equal(f.runtime.listenerCount(event), 0);
  assert.equal(f.runtime.stdout.listenerCount('error'), 0); assert.equal(f.runtime.stderr.listenerCount('error'), 0); assert.deepEqual(f.exits, []);
});
