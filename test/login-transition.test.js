const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const test = require("node:test");
const vm = require("node:vm");
const source = fs.readFileSync(path.join(__dirname, "../src/app.js"), "utf8");

function functionSource(name) {
  const start = source.search(new RegExp(`^function ${name}\\(`, "m"));
  assert.ok(start >= 0, `${name} exists`);
  const remaining = source.slice(start);
  const end = remaining.slice(1).search(/\n(?:async )?function /);
  return end < 0 ? remaining : remaining.slice(0, end + 1);
}

function runtime({ reducedMotion = false, hasAuth = true } = {}) {
  const calls = { render: 0, persisted: [], live: 0, messages: [], frames: [], timers: [], covers: [], removed: 0 };
  const authClasses = new Set(["screen-fade-in"]);
  const auth = { classList: { remove: (...names) => names.forEach(name => authClasses.delete(name)) }, cloneNode() { throw new Error("Credential fields must not be cloned"); } };
  const context = vm.createContext({
    state: { screen: "otp", page: "records", role: "admin", filter: "background", screenTransition: "", accessMenuOpen: true,
      recordsMenuOpen: true, queueMenuOpen: true, appointmentsMenuOpen: true, scheduleMenuOpen: true, sidebarOpen: true, profileOpen: true,
      tvDisplayOpen: true, search: "Synthetic Patient", subview: "detail", selectedId: "PAT-SYNTHETIC", medicalRecordsView: "history",
      smpeSelection: { key: "synthetic-smpe" }, pendingNav: "inventory", formDirty: true },
    window: { matchMedia: () => ({ matches: reducedMotion }) },
    app: { querySelector: () => hasAuth ? auth : null },
    document: {
      querySelector: () => auth,
      body: { append: cover => { cover.isConnected = true; } },
      createElement: () => {
        const cover = { attributes: {}, classes: new Set(), children: [], isConnected: false, setAttribute(name, value) { this.attributes[name] = value; }, append(child) { this.children.push(child); }, addEventListener(name, callback) { this[name] = callback; }, remove() { this.isConnected = false; calls.removed++; } };
        cover.classList = { add: name => cover.classes.add(name) };
        calls.covers.push(cover);
        return cover;
      },
    },
    render: () => calls.render++,
    renderAtWorkspaceTop: () => calls.render++,
    persistAppSession: role => calls.persisted.push(role),
    startRealtimeSync: () => calls.live++,
    startDesktopIdleTimer: () => {},
    toast: message => calls.messages.push(message),
    welcomeUserName: () => "Test",
    requestAnimationFrame: callback => calls.frames.push(callback),
    setTimeout: (callback, delay) => { calls.timers.push({ callback, delay }); return calls.timers.length; },
    clearTimeout: () => {},
  });
  for (const name of ["renderWithScreenTransition", "enterWorkspaceSmoothly", "transitionScreen", "resetWorkspaceNavigation", "startSession"]) vm.runInContext(functionSource(name), context);
  return { context, calls, auth, authClasses };
}

test("verified Admin and Staff entry renders an opaque workspace without changing session callbacks", () => {
  for (const role of ["admin", "staff"]) {
    const { context, calls, auth, authClasses } = runtime();
    context.state.role = role;
    context.startSession();
    assert.equal(context.state.screen, "app");
    assert.equal(context.state.page, "dashboard");
    assert.equal(context.state.filter, "all");
    for (const key of ["recordsMenuOpen", "inventoryMenuOpen", "queueMenuOpen", "appointmentsMenuOpen", "accessMenuOpen", "scheduleMenuOpen", "sidebarOpen", "profileOpen", "tvDisplayOpen", "formDirty"]) assert.equal(context.state[key], false, key);
    for (const [key,value] of Object.entries({ search: "", subview: "list", selectedId: null, medicalRecordsView: "approval", smpeSelection: null, pendingNav: null })) assert.equal(context.state[key], value, key);
    assert.equal(context.state.screenTransition, "workspace-enter");
    assert.equal(calls.render, 1);
    assert.deepEqual(calls.persisted, [role]);
    assert.equal(calls.live, 1);
    assert.equal(calls.messages.length, 1);
    assert.equal(calls.covers[0].children[0], auth);
    assert.equal(calls.covers[0].attributes["aria-hidden"], "true");
    assert.ok("inert" in calls.covers[0].attributes);
    assert.ok(!authClasses.has("screen-fade-in"));
    assert.equal(calls.timers[0].delay, 500);
  }
});

test("login cover fades only after two paint frames and ignores descendant transition events", () => {
  const { context, calls, auth } = runtime();
  context.startSession();
  const cover = calls.covers[0];
  assert.ok(!cover.classes.has("is-leaving"));
  calls.frames.shift()();
  assert.ok(!cover.classes.has("is-leaving"));
  calls.frames.shift()();
  assert.ok(cover.classes.has("is-leaving"));
  cover.transitionend({ target: auth });
  assert.equal(calls.removed, 0);
  cover.transitionend({ target: cover });
  assert.equal(calls.removed, 1);
});

test("minimized windows cannot leave a stuck transition cover", () => {
  const { context, calls } = runtime();
  context.startSession();
  calls.timers[0].callback();
  assert.equal(calls.covers[0].isConnected, false);
  while (calls.frames.length) calls.frames.shift()();
  assert.ok(!calls.covers[0].classes.has("is-leaving"));
});

test("reduced-motion login enters immediately without a cover or animation", () => {
  const { context, calls } = runtime({ reducedMotion: true });
  context.startSession();
  assert.equal(context.state.screenTransition, "");
  assert.equal(context.state.screen, "app");
  assert.equal(calls.covers.length, 0);
  assert.equal(calls.frames.length, 0);
  assert.equal(calls.render, 1);
  assert.equal(calls.live, 1);
});

test("entry without a login surface still renders once and never leaves a cover", () => {
  const { context, calls } = runtime({ hasAuth: false });
  context.startSession();
  assert.equal(calls.render, 1);
  assert.equal(calls.covers.length, 0);
});

test("render errors remove the inert cover instead of blocking the workspace", () => {
  const { context, calls } = runtime();
  context.renderAtWorkspaceTop = () => { throw new Error("Renderer unavailable"); };
  assert.throws(() => context.startSession(), /Renderer unavailable/);
  assert.equal(calls.covers[0].isConnected, false);
});
