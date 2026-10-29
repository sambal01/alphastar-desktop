"use strict";
const test = require("node:test"), assert = require("node:assert/strict");
const fs = require("node:fs"), path = require("node:path"), vm = require("node:vm");
function client(capabilities) {
  const requests = [], context = vm.createContext({
    window: { alphaFirebaseConfig: { apiKey: "synthetic", projectId: "alpha-star-clinic-mobile", authDomain: "alpha-star-clinic-mobile.firebaseapp.com", databaseURL: "https://alpha-star-clinic-mobile-default-rtdb.firebaseio.com" }, alphaApiBaseUrl: "https://clinic.invalid/api" },
    AbortController, structuredClone, TextDecoder, URLSearchParams, setTimeout, clearTimeout, setInterval, clearInterval,
    fetch: async (url, options = {}) => { requests.push({ url, options }); return { ok: true, json: async () => url.endsWith("/health") ? { service: "alphastar-desktop-backend", capabilities } : { ok: true } }; },
  });
  vm.runInContext(fs.readFileSync(path.join(__dirname, "../live-sync.js"), "utf8"), context);
  vm.runInContext(fs.readFileSync(path.join(__dirname, "../firebase-service.js"), "utf8"), context);
  return { requests, api: context.window.AlphaFirebase };
}
test("Add Account fails closed against a backend without email-verification support", async () => {
  const f = client({ staffAccountPin: 1 });
  for (const operation of [() => f.api.startStaffAccountVerification("synthetic", { email: "new@example.invalid" }), () => f.api.createStaffAccount("synthetic", { password: "Synthetic-private-password", pin: "012345" })]) {
    await assert.rejects(operation(), { code: "STAFF_ACCOUNT_VERIFICATION_BACKEND_OUTDATED" });
  }
  assert.ok(f.requests.every(request => request.url.endsWith("/health") && !request.options.body));
});
test("OTP requests send only the new email details; creation carries the server-issued proof", async () => {
  const f = client({ staffAccountPin: 1, staffAccountVerification: 1 });
  await f.api.startStaffAccountVerification("synthetic-admin-token", { accountType: "Doctor", email: "new@example.invalid", name: "Synthetic Doctor", pin: "not-for-otp", password: "not-for-otp" });
  const start = f.requests.at(-1);
  assert.ok(start.url.endsWith("/staff-auth/account-verification/start"));
  assert.deepEqual(JSON.parse(start.options.body), { accountType: "Doctor", email: "new@example.invalid", name: "Synthetic Doctor" });
  await f.api.verifyStaffAccountVerification("synthetic-admin-token", { email: "new@example.invalid", challengeToken: "synthetic-challenge", code: "123456", uid: "not-allowed" });
  assert.deepEqual(JSON.parse(f.requests.at(-1).options.body), { email: "new@example.invalid", challengeToken: "synthetic-challenge", code: "123456" });
  await f.api.createStaffAccount("synthetic-admin-token", { email: "new@example.invalid", registrationToken: "synthetic-proof" });
  assert.ok(f.requests.at(-1).url.endsWith("/staff/accounts"));
  assert.equal(JSON.parse(f.requests.at(-1).options.body).registrationToken, "synthetic-proof");
  assert.ok(f.requests.filter(request => request.options.body).every(request => request.options.headers.Authorization === "Bearer synthetic-admin-token"));
});
