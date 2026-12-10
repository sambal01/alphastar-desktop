"use strict";

const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const test = require("node:test");
const vm = require("node:vm");

const source = fs.readFileSync(path.join(__dirname, "../src/js/desktop-loading.js"), "utf8");

function fixture() {
  const status = { hidden: true, dataset: { desktopWorkspaceLoading: "1" } };
  const context = vm.createContext({ document: { querySelector: selector => selector === "[data-desktop-workspace-loading]" ? status : null } });
  vm.runInContext(source, context);
  return { loading: context.AlphaDesktopLoading, status };
}

function control(initialBusy) {
  const attributes = new Map(initialBusy === undefined ? [] : [["aria-busy", initialBusy]]);
  return {
    isConnected: true,
    getAttribute: name => attributes.get(name) ?? null,
    setAttribute: (name, value) => attributes.set(name, value),
    removeAttribute: name => attributes.delete(name),
  };
}

test("pending controls track real promises, ignore duplicate submits and restore the previous state", async () => {
  const { loading, status } = fixture();
  const button = control("false");
  const cancellation = control();
  const form = {};
  let reject;
  const pending = loading.run(button, () => new Promise((resolve, fail) => { reject = fail; }), form);
  assert.equal(status.hidden, false);
  assert.equal(button.getAttribute("aria-busy"), "true");
  assert.equal(loading.run(cancellation, () => assert.fail("Duplicate submitted"), form), undefined);
  reject(new Error("Canceled"));
  await assert.rejects(pending, /Canceled/);
  assert.equal(status.hidden, true);
  assert.equal(button.getAttribute("aria-busy"), "false");
  assert.equal(await loading.run(cancellation, async () => "retried", form), "retried");
  assert.equal(cancellation.getAttribute("aria-busy"), null);
});

test("synchronous work and business-owned busy states keep their existing controls", async () => {
  const { loading } = fixture();
  const idle = control();
  assert.equal(loading.run(idle, () => "local"), "local");
  assert.equal(idle.getAttribute("aria-busy"), null);
  const busy = control("true");
  await loading.run(busy, async () => "complete");
  assert.equal(busy.getAttribute("aria-busy"), "true");
});

test("the workspace line waits for both a data load and action in the current session", async () => {
  const { loading, status } = fixture();
  const first = loading.beginWorkspaceLoad(1);
  assert.equal(status.hidden, false);
  status.dataset.desktopWorkspaceLoading = "2";
  assert.equal(loading.isWorkspaceLoading(2), false);
  const second = loading.beginWorkspaceLoad(2);
  let finishAction;
  const action = loading.run(control(), () => new Promise(resolve => { finishAction = resolve; }));
  first();
  second();
  second();
  assert.equal(status.hidden, false);
  finishAction();
  await action;
  assert.equal(status.hidden, true);
});

test("the profile photo action covers preparation and saving, and clears after crop cancellation", async () => {
  const appSource = fs.readFileSync(path.join(__dirname, "../src/app.js"), "utf8");
  const photoSource = appSource.match(/^async function changeProfilePhoto\([\s\S]+?(?=\nasync function saveDirtyProfileBeforeLogout)/m)[0];
  const button = control();
  const label = { textContent: "Change Profile Photo" };
  const input = { value: "photo.png" };
  const photo = "data:image/png;base64,AAAA";
  const profile = { photo };
  const state = { screen: "app", page: "access", firebase: { uid: "synthetic" }, syncStatus: "live" };
  const elements = { "[data-change-photo]": button, "[data-profile-photo-button-label]": label };
  let finishCrop, finishSave;
  const context = vm.createContext({
    state,
    document: {
      body: {}, activeElement: null,
      querySelector: selector => elements[selector],
      querySelectorAll: () => [button, input],
    },
    activeProfile: () => profile,
    profilePhotoSource: value => value,
    setSyncStatus: (status, message) => Object.assign(state, { syncStatus: status, syncMessage: message }),
    compressProfilePhoto: () => new Promise(resolve => { finishCrop = resolve; }),
    saveProfilePhoto: () => new Promise(resolve => { finishSave = resolve; }),
    toast: () => assert.fail("Unexpected photo error"),
  });
  vm.runInContext(photoSource, context);
  const result = context.changeProfilePhoto({}, input);
  assert.equal(label.textContent, "Preparing photo...");
  assert.equal(button.getAttribute("aria-busy"), "true");
  assert.equal(button.disabled, true);
  finishCrop(photo);
  await new Promise(resolve => setImmediate(resolve));
  assert.equal(label.textContent, "Saving photo...");
  finishSave(true);
  await result;
  assert.equal(button.getAttribute("aria-busy"), null);
  assert.equal(button.disabled, false);

  const canceled = context.changeProfilePhoto({}, input);
  finishCrop("");
  await canceled;
  assert.equal(label.textContent, "Change Profile Photo");
  assert.equal(button.getAttribute("aria-busy"), null);
});
