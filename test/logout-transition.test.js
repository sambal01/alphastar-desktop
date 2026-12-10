const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const test = require("node:test");
const vm = require("node:vm");
const source = fs.readFileSync(path.join(__dirname, "../src/app.js"), "utf8");

function functionSource(name) {
  const start = source.search(new RegExp(`^(?:async )?function ${name}\\(`, "m"));
  assert.ok(start >= 0, `${name} exists`);
  const remaining = source.slice(start);
  const end = remaining.slice(1).search(/\n(?:async )?function /);
  return end < 0 ? remaining : remaining.slice(0, end + 1);
}

function runtime({ saveProfile = true, dirty = false, syncSucceeds = true, logout = async () => {} } = {}) {
  const calls = [];
  const context = vm.createContext({
    state: { screen: "app", screenTransition: "workspace-enter", firebase: { idToken: "synthetic-token" }, profileOpen: true,
      tvDisplayOpen: true, accessMenuOpen: true, scheduleMenuOpen: true, appointmentsMenuOpen: true, recordsMenuOpen: true, queueMenuOpen: true, inventoryMenuOpen: true,
      sidebarOpen: true, page: "records", filter: "background", search: "Synthetic Patient", subview: "detail", selectedId: "PAT-SYNTHETIC",
      medicalRecordsView: "history", smpeSelection: { key: "synthetic-smpe" }, smpeBackRequest: {}, smpeDeleteRequest: {}, formDirty: true, pendingNav: "inventory", localChangesPending: dirty },
    lastRenderedPage: "records",
    clearAppSession: () => calls.push("clear-app"),
    clearFirebaseSession: () => { calls.push("clear-firebase"); context.state.firebase = null; },
    document: { querySelectorAll: selector => {
      assert.equal(selector, ".workspace-transition-cover");
      return [1, 2].map(index => ({ remove: () => calls.push(`remove-cover-${index}`) }));
    } },
    render: () => {
      calls.push("render");
      assert.equal(context.state.screen, "login");
      assert.equal(context.state.screenTransition, "");
      assert.equal(context.state.firebase, null);
      for (const key of ["profileOpen", "tvDisplayOpen", "sidebarOpen", "accessMenuOpen", "scheduleMenuOpen", "appointmentsMenuOpen", "recordsMenuOpen", "queueMenuOpen", "inventoryMenuOpen", "formDirty"]) assert.equal(context.state[key], false, key);
      for (const [key,value] of Object.entries({ page: "dashboard", filter: "all", search: "", subview: "list", selectedId: null, pendingNav: null, medicalRecordsView: "approval", smpeSelection: null })) assert.equal(context.state[key], value, key);
      assert.equal(context.state.smpeBackRequest, undefined);
      assert.equal(context.state.smpeDeleteRequest, undefined);
    },
    persistVisibleFormDrafts: () => calls.push("drafts"),
    closeModal: () => calls.push("close-modal"),
    saveDirtyProfileBeforeLogout: async () => { calls.push("save-profile"); return saveProfile; },
    clearTimeout: () => calls.push("clear-save-timer"),
    remoteSaveTimer: 1,
    syncFirebaseData: async () => { calls.push("sync"); if (syncSucceeds) context.state.localChangesPending = false; },
    currentDesktopSession: () => ({ deviceId: "synthetic-device", sessionId: "synthetic-session" }),
    toast: () => calls.push("sync-warning"),
    console: { warn: () => calls.push("logout-warning") },
    setTimeout: () => { throw new Error("Logout must not schedule a delay"); },
    requestAnimationFrame: () => { throw new Error("Logout must not wait for a paint frame"); },
    transitionScreen: () => { throw new Error("Logout must not animate"); },
  });
  context.AlphaFirebase = { logoutStaffSession: (...args) => { calls.push("logout-api"); return logout(...args); } };
  context.window = { AlphaFirebase: context.AlphaFirebase };
  for (const name of ["updateRenderedWorkspacePage", "resetWorkspaceNavigation", "completeDesktopLogout", "handleConfirm", "desktopPinAction"]) vm.runInContext(functionSource(name), context);
  return { context, calls };
}

test("logout clears session, menus and old login covers before one synchronous render", () => {
  for (const screen of ["app", "pin-lock", "otp"]) {
    const { context, calls } = runtime();
    context.state.screen = screen;
    assert.equal(context.completeDesktopLogout(), undefined);
    assert.deepEqual(calls, ["clear-app", "clear-firebase", "remove-cover-1", "remove-cover-2", "render"]);
  }
});

test("leaving Medical Forms clears the old selection but a refresh of the form keeps it", () => {
  for (const destination of ["dashboard", "inventory", "reports", "access"]) {
    const { context } = runtime();
    assert.equal(context.updateRenderedWorkspacePage(), false);
    assert.equal(context.state.smpeSelection.key, "synthetic-smpe");
    context.state.page = destination;
    assert.equal(context.updateRenderedWorkspacePage(), true);
    assert.equal(context.state.smpeSelection, null);
    assert.equal(context.state.smpeBackRequest, undefined);
    assert.equal(context.state.smpeDeleteRequest, undefined);
    context.state.page = "records";
    context.updateRenderedWorkspacePage();
    assert.equal(context.state.smpeSelection, null);
  }
});

test("workspace confirmation preserves saving and waits only for session logout before immediate render", async () => {
  let release, started;
  const apiStarted = new Promise(resolve => { started = resolve; });
  const pending = new Promise(resolve => { release = resolve; });
  const { context, calls } = runtime({ dirty: true, logout: (token, session) => {
    assert.equal(token, "synthetic-token");
    assert.equal(session.sessionId, "synthetic-session");
    started(); return pending;
  } });
  const result = context.handleConfirm("logout");
  await apiStarted;
  assert.equal(context.state.screen, "app");
  assert.deepEqual(calls, ["drafts", "close-modal", "save-profile", "clear-save-timer", "sync", "logout-api"]);
  release(); await result;
  assert.deepEqual(calls.slice(-5), ["clear-app", "clear-firebase", "remove-cover-1", "remove-cover-2", "render"]);
});

test("failed profile saving or outstanding sync keeps the workspace session", async () => {
  for (const options of [{ saveProfile: false }, { dirty: true, syncSucceeds: false }]) {
    const { context, calls } = runtime(options);
    await context.handleConfirm("logout");
    assert.equal(context.state.screen, "app");
    assert.ok(context.state.firebase);
    assert.ok(calls.includes("drafts") && calls.includes("save-profile"));
    assert.ok(!calls.includes("logout-api") && !calls.includes("clear-app") && !calls.includes("render"));
    assert.equal(context.state.recordsMenuOpen, true);assert.equal(context.state.queueMenuOpen, true);
    assert.equal(context.state.selectedId, "PAT-SYNTHETIC");assert.equal(context.state.subview, "detail");
    if (options.dirty) assert.ok(calls.includes("sync-warning"));
  }
});

test("session logout API failure retains existing local logout behavior", async () => {
  const { context, calls } = runtime({ logout: async () => { throw new Error("Synthetic offline response"); } });
  await context.handleConfirm("logout");
  assert.equal(context.state.screen, "login");
  assert.ok(calls.indexOf("logout-warning") < calls.indexOf("clear-app"));
  assert.equal(calls.at(-1), "render");
});

test("PIN Yes saves drafts and renders login synchronously before its background logout request", () => {
  let finish;
  const pending = new Promise(resolve => { finish = resolve; });
  const { context, calls } = runtime({ logout: (token, session) => {
    assert.equal(context.state.screen, "login");
    assert.equal(token, "synthetic-token");
    assert.equal(session.sessionId, "synthetic-session");
    return pending;
  } });
  context.state.screen = "pin-lock";
  const dialog = { contains: () => true, close: () => calls.push("close-dialog") };
  const help = { querySelector: () => dialog };
  const button = { matches: selector => selector === "[data-pin-logout-confirm]", closest: () => ({ querySelector: () => help }) };
  assert.equal(context.desktopPinAction(button), true);
  assert.deepEqual(calls, ["close-dialog", "drafts", "clear-app", "clear-firebase", "remove-cover-1", "remove-cover-2", "render", "logout-api"]);
  finish();
});
