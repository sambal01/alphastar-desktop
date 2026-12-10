const assert = require("node:assert/strict");
const fs = require("node:fs");
const vm = require("node:vm");
const { test } = require("node:test");

const cloudApi = "https://alphastar-staff-api.onrender.com/api";
const source = fs.readFileSync(require.resolve("../src/js/firebase-service"), "utf8");
const liveSync = fs.readFileSync(require.resolve("../src/js/live-sync"), "utf8");

function connectionFixture(api, response, authApi) {
  const requests = [];
  const window = {
    alphaApiBaseUrl: api,
    alphaAuthApiBaseUrl: authApi,
    alphaFirebaseConfig: {
      apiKey: "synthetic",
      projectId: "alpha-star-clinic-mobile",
      authDomain: "alpha-star-clinic-mobile.firebaseapp.com",
      databaseURL: "https://alpha-star-clinic-mobile-default-rtdb.firebaseio.com",
    },
  };
  const context = vm.createContext({
    window,
    AbortSignal,
    fetch: async (url, options) => {
      requests.push(url);
      assert.ok(options.signal);
      return response;
    },
  });
  vm.runInContext(liveSync, context);
  vm.runInContext(source, context);
  return { api: window.AlphaFirebase, requests };
}

test("checks Firebase readiness on the shared cloud service", async () => {
  const app = connectionFixture(cloudApi, {
    ok: true,
    json: async () => ({ ok: true, realtimeDatabase: true, firestore: true }),
  });
  assert.equal(app.api.loginConnectionLabel, "Cloud sign-in");
  const [result] = await Promise.all([app.api.checkLoginConnection(), app.api.checkLoginConnection()]);
  assert.equal(result.ready, true);
  assert.deepEqual(app.requests, [cloudApi + "/ready/firebase"]);
});

test("reports a cloud outage even though the server responded", async () => {
  const app = connectionFixture(cloudApi, {
    ok: false,
    status: 503,
    json: async () => ({ ok: false, realtimeDatabase: true, firestore: false }),
  });
  const result = await app.api.checkLoginConnection();
  assert.equal(result.ready, false);
  assert.equal(result.message, "Firebase is temporarily unavailable");
  assert.equal(result.retryable, true);
});

test("the login screen recovers from a temporary readiness failure without resubmitting credentials", async () => {
  const appSource = fs.readFileSync(require.resolve("../src/app"), "utf8");
  const retryCode = appSource.slice(appSource.indexOf("const loginConnectionRetryDelays"), appSource.indexOf("let desktopPasswordReset ="));
  const status = { dataset: {}, isConnected: true };
  const checks = [{ ready: false, message: "Connection check timed out", retryable: true }, { ready: true, message: "Connection ready" }];
  const scheduled = [];
  const context = vm.createContext({
    document: { querySelector: () => status },
    window: {
      addEventListener() {},
      AlphaFirebase: { loginConnectionLabel: "Cloud sign-in", checkLoginConnection: async () => checks.shift() },
    },
    clearTimeout() {},
    setTimeout(callback, delay) { scheduled.push({ callback, delay }); },
  });

  await vm.runInContext(`${retryCode}\nupdateLoginConnection()`, context);
  assert.equal(status.textContent, "Cloud sign-in · Connection check timed out. Retrying…");
  assert.equal(scheduled.length, 1);
  assert.equal(scheduled[0].delay, 5000);

  scheduled.shift().callback();
  await new Promise(setImmediate);
  assert.equal(status.textContent, "Cloud sign-in · Connection ready");
  assert.equal(status.dataset.connection, "ready");
  assert.equal(scheduled.length, 0);
});

test("checks an explicitly configured local API without using Render", async () => {
  const local = "http://127.0.0.1:4100/api";
  const app = connectionFixture(local, { ok: true, json: async () => ({ ok: true }) });
  assert.equal(app.api.loginConnectionLabel, "Local sign-in");
  assert.equal((await app.api.checkLoginConnection()).ready, true);
  assert.deepEqual(app.requests, [local + "/health"]);
});

test("uses the same cloud password endpoint when the workspace has a local API", async () => {
  const app = connectionFixture("http://127.0.0.1:4100/api", {
    ok: false,
    status: 401,
    json: async () => ({ error: "Invalid credentials" }),
  }, cloudApi);
  await assert.rejects(app.api.signIn("staff@example.invalid", "synthetic", "staff"), /Invalid credentials/);
  await assert.rejects(app.api.passwordResetOtp("send", { email: "staff@example.invalid" }));
  assert.deepEqual(app.requests, [cloudApi + "/auth/login", cloudApi + "/password-reset/otp/send"]);
});


test("account deletion starts and confirms on the same auth backend when workspace data is local", async () => {
  const app = connectionFixture("http://127.0.0.1:4100/api", {
    ok: true,
    json: async () => ({ ok: true, challengeToken: "synthetic-deletion-proof" }),
  }, cloudApi);
  const result = await app.api.startStaffAccountDeletion("synthetic-token", "selected-account");
  await app.api.deleteStaffAccount("synthetic-token", "selected-account", { challengeToken: result.challengeToken, code: "123456" });
  assert.deepEqual(app.requests, [
    cloudApi + "/staff/accounts/selected-account/deletion-code",
    cloudApi + "/staff/accounts/selected-account",
  ]);
});
