const assert = require("node:assert/strict");
const test = require("node:test");
const fs = require("node:fs"), path = require("node:path"), vm = require("node:vm");
const { create, expired, IDLE_MS } = require("../src/js/desktop-pin-lock");
function clock() {
  let now = 1000000, id = 0;
  const timers = new Map(), locks = [], activity = [];
  const guard = create({ now: () => now, setTimer: (callback, delay) => { timers.set(++id, { callback, at: now + delay }); return id; },
    clearTimer: id => timers.delete(id), onLock: owner => locks.push(owner), onActivity: (owner, timestamp) => activity.push({ owner, timestamp }) });
  return { guard, locks, activity, timers, get now() { return now; }, advance(ms, runTimers = false) {
    now += ms;
    if (runTimers) for (const [id, timer] of [...timers]) if (timer.at <= now) { timers.delete(id); timer.callback(); }
  } };
}
test("exactly ten minutes locks once, including a timer while minimized", () => {
  const c = clock(); c.guard.start("first", c.now);
  c.advance(IDLE_MS - 1); assert.equal(c.guard.check(), true);
  c.advance(1, true); assert.deepEqual(c.locks, ["first"]);
  c.guard.check(); assert.equal(c.guard.touch("first"), false);
  assert.equal(c.locks.length, 1); assert.equal(c.timers.size, 0);
});
test("a short minimize/resume preserves the deadline rather than resetting or locking", () => {
  const c = clock(); c.guard.start("first", c.now);
  c.advance(10000); assert.equal(c.guard.check(), true);
  assert.equal(c.activity.length, 0);
  c.advance(IDLE_MS - 10000, true); assert.deepEqual(c.locks, ["first"]);
});
test("resume after suspended timers checks elapsed wall time before accepting input", () => {
  const c = clock(); c.guard.start("first", c.now);
  c.advance(20 * 60000);
  assert.equal(c.guard.touch("first"), false);
  assert.equal(c.activity.length, 0); assert.deepEqual(c.locks, ["first"]);
});
test("real activity renews one deadline; background checks never count as activity", () => {
  const c = clock(); c.guard.start("first", c.now);
  c.advance(IDLE_MS - 1000); c.guard.check(); assert.equal(c.guard.touch("first"), true);
  assert.equal(c.timers.size, 1); assert.equal(c.activity.length, 1);
  c.advance(IDLE_MS - 1); assert.equal(c.guard.check(), true);
  c.advance(1, true); assert.deepEqual(c.locks, ["first"]);
});
test("missing, invalid, future timestamps and clock rollback fail closed", () => {
  for (const value of [null, undefined, "1000000", NaN, 0, -1, 1.5, 1000001]) assert.equal(expired(value, 1000000), true);
  const c = clock(); c.guard.start("first", c.now); c.advance(-1);
  assert.equal(c.guard.check(), false); assert.deepEqual(c.locks, ["first"]);
});
test("account switch cancels the old timer and rejects activity from the old owner", () => {
  const c = clock(); c.guard.start("first", c.now); c.advance(500000);
  c.guard.start("second", c.now); assert.equal(c.timers.size, 1);
  assert.equal(c.guard.touch("first"), false); c.advance(100000, true);
  assert.equal(c.locks.length, 0); c.guard.stop(); c.advance(IDLE_MS, true);
  assert.equal(c.locks.length, 0); assert.equal(c.timers.size, 0);
});

test("active activity timestamp can be retained in memory, but stopping clears its public snapshot", () => {
  const c = clock(); assert.equal(c.guard.lastActivity, null);
  c.guard.start("first", c.now); assert.equal(c.guard.lastActivity, c.now);
  c.advance(1000); c.guard.touch("first"); assert.equal(c.guard.lastActivity, c.now);
  const timestamp = c.guard.lastActivity; c.guard.stop(); assert.equal(c.guard.lastActivity, null);
  c.advance(IDLE_MS - 1); assert.equal(c.guard.start("first", timestamp), true);
  c.advance(1, true); assert.deepEqual(c.locks, ["first"]); assert.equal(c.guard.lastActivity, null);
});
test("each saved account requires its own activity timestamp, and PIN verification starts a new deadline", () => {
  const source = fs.readFileSync(path.join(__dirname, "../src/app.js"), "utf8");
  const start = source.indexOf("function startDesktopIdleTimer("), end = source.indexOf("\nfunction ", start + 1);
  const saved = new Map(), c = clock();
  const context = vm.createContext({ state: { screen: "app", rememberMe: true, firebase: { uid: "first", desktopTwoFactor: true } },
    DESKTOP_ACTIVITY_KEY_BASE: "activity", Date: { now: () => c.now }, desktopIdleGuard: c.guard,
    storedValue: key => saved.get(key), setAuthenticationValue: (key, value) => saved.set(key, value) });
  vm.runInContext(source.slice(start, end), context);
  context.startDesktopIdleTimer(); assert.deepEqual(c.locks, ["first"]);
  context.startDesktopIdleTimer({ verified: true }); assert.equal(c.guard.active, true);
  assert.equal(saved.get("activity:first"), String(c.now));
  context.state.firebase.uid = "second"; context.startDesktopIdleTimer();
  assert.deepEqual(c.locks, ["first", "second"]);
});

function unlockFixture(role = "admin", reason = "inactivity") {
  const source = fs.readFileSync(path.join(__dirname, "../src/app.js"), "utf8");
  const start = source.indexOf("function finishDesktopPinUnlock("), end = source.indexOf("\nfunction ", start + 1);
  const calls = { dashboard: 0, restored: 0, welcome: [], sync: 0, timer: 0 };
  const root = () => ({ innerHTML: "old content", classList: { remove() {} }, removeAttribute() {}, querySelector: () => ({ scrollTo() {} }) });
  const context = vm.createContext({
    state: { role, screen: "pin-lock", firebase: { uid: "synthetic-account" } },
    desktopPinLockContext: { owner: "synthetic-account", reason, hadWorkspace: true, view: { page: "inventory", subview: "form", formDirty: true }, scroll: 0, mainScroll: 0, navScroll: 0 },
    app: root(), modalRoot: root(), toastRegion: root(), document: { body: root(), querySelector: () => ({ remove() {} }) },
    window: { scrollTo() {} }, startDesktopIdleTimer: () => calls.timer++, startRealtimeSync: () => calls.sync++,
    resetWorkspaceNavigation: () => Object.assign(context.state, { page: "dashboard", subview: "list", formDirty: false }),
    renderAtWorkspaceTop: () => calls.dashboard++, render: () => calls.restored++,
    toast: text => calls.welcome.push(text), welcomeUserName: () => "Synthetic",
  });
  vm.runInContext(source.slice(start, end), context);
  return { context, calls };
}

test("Admin and Staff inactivity unlocks open Dashboard with one Success welcome instead of the old form", () => {
  for (const role of ["admin", "staff"]) {
    const { context: c, calls } = unlockFixture(role);
    c.finishDesktopPinUnlock(); c.finishDesktopPinUnlock();
    assert.equal(c.state.screen, "app"); assert.equal(c.state.page, "dashboard");
    assert.equal(c.state.subview, "list"); assert.equal(c.state.formDirty, false); assert.equal(c.state.inventoryMenuOpen, false);
    assert.equal(c.modalRoot.innerHTML, ""); assert.equal(c.toastRegion.innerHTML, "");
    assert.equal(calls.dashboard, 1); assert.equal(calls.sync, 1); assert.equal(calls.timer, 1);
    assert.deepEqual(calls.welcome, ["Welcome to Alpha Star Clinic, Synthetic!"]);
  }
});

test("a TV-return unlock keeps its original destination and never creates the idle welcome", () => {
  const { context: c, calls } = unlockFixture("staff", "tv-exit");
  c.finishDesktopPinUnlock();
  assert.equal(c.state.page, "inventory"); assert.equal(c.state.subview, "form");
  assert.equal(calls.dashboard, 0); assert.equal(calls.sync, 1); assert.equal(calls.welcome.length, 0);
});

test("a late unlock from another owner or a non-locked screen cannot open Dashboard or welcome the user", () => {
  for (const change of [c => { c.state.firebase.uid = "another-account"; }, c => { c.state.screen = "login"; }]) {
    const { context: c, calls } = unlockFixture(); change(c); c.finishDesktopPinUnlock();
    assert.equal(calls.dashboard, 0); assert.equal(calls.sync, 0); assert.equal(calls.timer, 0); assert.equal(calls.welcome.length, 0);
  }
});
