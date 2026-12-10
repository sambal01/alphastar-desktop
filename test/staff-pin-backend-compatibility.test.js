const test = require("node:test"), assert = require("node:assert/strict");
const fs = require("node:fs"), path = require("node:path"), vm = require("node:vm");
const source = fs.readFileSync(path.join(__dirname, "../src/js/firebase-service.js"), "utf8");
function service(health, status = { ok: true, configured: true, delivery: "none" }, authApi) {
  const requests = [];
  const context = vm.createContext({
    window: { alphaFirebaseConfig: { apiKey: "synthetic", projectId: "alpha-star-clinic-mobile", authDomain: "alpha-star-clinic-mobile.firebaseapp.com", databaseURL: "https://alpha-star-clinic-mobile-default-rtdb.firebaseio.com" }, alphaApiBaseUrl: "http://clinic.test/api", alphaAuthApiBaseUrl: authApi },
    AbortController, AbortSignal, structuredClone, TextDecoder, URLSearchParams, setTimeout, clearTimeout, setInterval, clearInterval,
    fetch: async (url, options = {}) => {
      requests.push({ url, options });
      return { ok: true, json: async () => url.endsWith("/health") ? health : status };
    },
  });
  vm.runInContext(fs.readFileSync(path.join(__dirname, "../src/js/live-sync.js"), "utf8"), context);
  vm.runInContext(source, context);
  return { api: context.window.AlphaFirebase, requests };
}
test("stale backend is detected before calling its old OTP-email sign-in endpoint", async () => {
  const r = service({ ok: true, service: "alphastar-desktop-backend" });
  await assert.rejects(r.api.startStaffTwoFactor("synthetic-token"), { code: "STAFF_PIN_BACKEND_OUTDATED" });
  assert.equal(r.requests.length, 1);
  assert.ok(r.requests[0].url.endsWith("/health"));
  assert.equal(r.requests[0].options.cache, "no-store");
});

test("PIN verification, recovery and all PIN writers stay on the sign-in backend with a separate workspace API", async () => {
  const cloud = "https://alphastar-staff-api.onrender.com/api";
  const health = { ok: true, service: "alphastar-desktop-backend", capabilities: { staffAccountPin: 1, staffPinRecovery: 1, staffAccountVerification: 1 } };
  const { api, requests } = service(health, undefined, cloud);
  const token = "synthetic-token", pin = "012345", updatedPin = "654321";
  await api.startStaffTwoFactor(token);
  await api.createStaffPin(token, pin, pin);
  await api.verifyStaffTwoFactor(token, "", pin, "device-1");
  await api.verifyStaffTwoFactor(token, "", pin, "device-2", "unlock");
  await api.verifyStaffPin(token, pin);
  await api.changeStaffPin(token, pin, updatedPin, updatedPin);
  for (const step of ["send", "verify", "confirm"]) await api.recoverStaffPin(token, step);
  await api.startStaffAccountVerification(token, { email: "new@example.invalid" });
  await api.verifyStaffAccountVerification(token, { code: "123456" });
  await api.createStaffAccount(token, { pin, confirmPin: pin });
  await api.resetStaffAccountPin(token, "staff-2", pin, updatedPin, updatedPin);
  await api.renewStaffSession(token, { deviceId: "device-1", sessionId: "session-1" });
  await api.logoutStaffSession(token, { deviceId: "device-1", sessionId: "session-1" });
  assert.ok(requests.every(({ url, options }) => url.startsWith(cloud + "/") && options.signal));
  assert.deepEqual(requests.filter(({ url }) => !url.endsWith("/health")).map(({ url, options }) => {
    assert.equal(options.headers.Authorization, `Bearer ${token}`);
    return url.slice(cloud.length);
  }), ["/staff-auth/start", "/staff-auth/pin/create", "/staff-auth/verify", "/staff-auth/verify",
    "/staff-auth/pin/check", "/staff-auth/pin/change", "/staff-auth/pin/recovery/send", "/staff-auth/pin/recovery/verify",
    "/staff-auth/pin/recovery/confirm", "/staff-auth/account-verification/start", "/staff-auth/account-verification/verify",
    "/staff/accounts", "/staff/accounts/staff-2/pin", "/staff-auth/session/renew", "/staff-auth/session/logout"]);
});
test("stale backend never receives PIN creation, verification or account-management credentials", async () => {
  const r = service({ ok: true, service: "alphastar-desktop-backend" });
  const tasks = [
    () => r.api.createStaffPin("synthetic-token", "012345", "012345"),
    () => r.api.verifyStaffTwoFactor("synthetic-token", "", "012345", "device"),
    () => r.api.changeStaffPin("synthetic-token", "012345", "654321", "654321"),
    () => r.api.resetStaffAccountPin("synthetic-token", "target", "012345", "654321", "654321"),
    () => r.api.createStaffAccount("synthetic-token", { pin: "012345", password: "synthetic-password" }),
  ];
  for (const task of tasks) await assert.rejects(task(), { code: "STAFF_PIN_BACKEND_OUTDATED" });
  assert.ok(r.requests.every(request => request.url.endsWith("/health") && !request.options.body));
});
test("another backend cannot silently be used as the desktop PIN backend", async () => {
  const r = service({ ok: true, service: "alphastar-mobile-backend", capabilities: { staffAccountPin: 1 } });
  await assert.rejects(r.api.startStaffTwoFactor("synthetic-token"), { code: "STAFF_PIN_BACKEND_MISMATCH" });
  assert.equal(r.requests.length, 1);
});
test("updated backend returns existing PIN status, not a new-PIN or email-code prompt", async () => {
  const r = service({ ok: true, service: "alphastar-desktop-backend", capabilities: { staffAccountPin: 1 } });
  const result = await r.api.startStaffTwoFactor("synthetic-token");
  assert.equal(result.configured, true); assert.equal(result.delivery, "none");
  assert.ok(r.requests[1].url.endsWith("/staff-auth/start"));
  assert.equal(r.requests[1].options.headers.Authorization, "Bearer synthetic-token");
});
test("Forgot PIN requires its own backend capability before sending recovery secrets", async () => {
  const r = service({ ok: true, service: "alphastar-desktop-backend", capabilities: { staffAccountPin: 1 } });
  for (const step of ["send", "verify", "confirm"]) {
    await assert.rejects(r.api.recoverStaffPin("synthetic-token", step, { code: "012345", pin: "654321" }), { code: "STAFF_PIN_RECOVERY_BACKEND_OUTDATED" });
  }
  assert.ok(r.requests.every(request => request.url.endsWith("/health") && !request.options.body));
});
test("Forgot PIN sends only allowed fields to authenticated recovery routes", async () => {
  const r = service({ ok: true, service: "alphastar-desktop-backend", capabilities: { staffAccountPin: 1, staffPinRecovery: 1 } });
  const inputs = {
    send: { email: "synthetic@example.invalid" },
    verify: { email: "synthetic@example.invalid", challengeToken: "synthetic-challenge", code: "012345" },
    confirm: { email: "synthetic@example.invalid", resetToken: "synthetic-grant", pin: "654321", confirmPin: "654321" },
  };
  for (const [step, input] of Object.entries(inputs)) {
    await r.api.recoverStaffPin("synthetic-token", step, { ...input, uid: "not-allowed", password: "not-allowed" });
    const sent = r.requests.at(-1);
    assert.ok(sent.url.endsWith(`/staff-auth/pin/recovery/${step}`));
    assert.equal(sent.options.method, "POST");
    assert.equal(sent.options.headers.Authorization, "Bearer synthetic-token");
    assert.deepEqual(JSON.parse(sent.options.body), input);
  }
  const count = r.requests.length;
  await assert.rejects(r.api.recoverStaffPin("synthetic-token", "../start"), /valid PIN recovery step/);
  assert.equal(r.requests.length, count);
});
