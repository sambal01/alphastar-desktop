const test = require("node:test"), assert = require("node:assert/strict");
const fs = require("node:fs"), path = require("node:path"), vm = require("node:vm");
function fixture(login = { localId: "staff-one", idToken: "temporary-token" }) {
  const requests = [];
  const context = vm.createContext({
    window: { alphaFirebaseConfig: { apiKey: "synthetic", projectId: "alpha-star-clinic-mobile", authDomain: "alpha-star-clinic-mobile.firebaseapp.com", databaseURL: "https://alpha-star-clinic-mobile-default-rtdb.firebaseio.com" }, alphaApiBaseUrl: "http://clinic.test/api" },
    atob, AbortController, structuredClone, TextDecoder, URLSearchParams, setTimeout, clearTimeout, setInterval, clearInterval,
    fetch: async (url, options = {}) => {
      requests.push({ url, options });
      if (url.endsWith("/auth/login") && login instanceof Error) throw login;
      return { ok: !(login.denied && url.endsWith("/auth/login")), status: login.denied ? 401 : 200,
        json: async () => url.endsWith("/health") ? { service: "alphastar-desktop-backend", capabilities: { staffAccountPin: 1 } }
          : url.endsWith("/auth/login") ? login : { ok: true, verified: true, configured: true } };
    },
  });
  vm.runInContext(fs.readFileSync(path.join(__dirname, "../src/js/live-sync.js"), "utf8"), context);
  vm.runInContext(fs.readFileSync(path.join(__dirname, "../src/js/firebase-service.js"), "utf8"), context);
  return { api: context.window.AlphaFirebase, requests };
}
test("password Confirm rejects wrong credentials, wrong UID, missing UID and network failures", async () => {
  for (const response of [{ denied: true, error: "Invalid credentials" }, { localId: "someone-else" }, {}, new Error("offline")]) {
    const f = fixture(response);
    await assert.rejects(f.api.verifyStaffPassword("staff@example.invalid", "synthetic", "staff-one"));
    assert.equal(f.requests.length, 1);
  }
});
test("password Confirm discards temporary sign-in and never updates password or renews sessions", async () => {
  const f = fixture();
  assert.equal((await f.api.verifyStaffPassword("staff@example.invalid", "synthetic", "staff-one")).verified, true);
  assert.equal(f.requests.length, 1); assert.ok(f.requests[0].url.endsWith("/auth/login"));
});
test("PIN Confirm uses the protected verification-only route and only submits the current PIN", async () => {
  const f = fixture();
  assert.equal((await f.api.verifyStaffPin("synthetic-token", "012345")).verified, true);
  const request = f.requests.at(-1);
  assert.ok(request.url.endsWith("/staff-auth/pin/check"));
  assert.deepEqual(JSON.parse(request.options.body), { currentPin: "012345" });
  assert.equal(request.options.headers.Authorization, "Bearer synthetic-token");
});

test("Save rechecks the current password and rejects another UID before session renewal or password mutation", async () => {
  const token = "header." + Buffer.from(JSON.stringify({ user_id: "staff-one" })).toString("base64url") + ".signature";
  for (const response of [{ denied: true, error: "Invalid credentials" }, { localId: "someone-else", idToken: "temporary" }]) {
    const f = fixture(response);
    await assert.rejects(f.api.changePassword("staff@example.invalid", "synthetic", "SyntheticNew123!", token));
    assert.equal(f.requests.length, 1); assert.ok(f.requests[0].url.endsWith("/auth/login"));
  }
});
