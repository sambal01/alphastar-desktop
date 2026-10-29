const test = require("node:test"), assert = require("node:assert/strict");
const fs = require("node:fs"), path = require("node:path"), vm = require("node:vm");
const source = fs.readFileSync(path.join(__dirname, "../src/app.js"), "utf8");
const key = "alpha-remembered-login";
function functionSource(name) {
  const start = source.search(new RegExp("^function " + name + "\\(", "m"));
  assert.ok(start >= 0, name);
  const rest = source.slice(start); return rest.slice(0, rest.indexOf("\n}") + 2);
}
function fixture(stored) {
  const local = new Map(stored === undefined ? [] : [[key, JSON.stringify(stored)]]), session = new Map();
  const storage = map => ({ getItem: name => map.get(name) ?? null, setItem: (name, value) => map.set(name, String(value)), removeItem: name => map.delete(name) });
  const warnings = [];
  const context = vm.createContext({ REMEMBERED_LOGIN_KEY: key, localStorage: storage(local), sessionStorage: storage(session),
    state: { loginMode: "staff", rememberMe: false, rememberedLoginEmail: "" },
    normalizeEmail: value => String(value || "").trim().toLowerCase(), console: { warn: (...args) => warnings.push(args) } });
  for (const name of ["normalizeDesktopRole", "storedValue", "removeStoredValue", "readStoredJson", "readRememberedLogin", "writeRememberedLoginPreference", "initialRememberedLogin", "saveRememberedLogin", "selectRememberedLoginMode"]) vm.runInContext(functionSource(name), context);
  return { context, local, session, warnings, store: () => JSON.parse(local.get(key) || "null"),
    read: mode => JSON.parse(JSON.stringify(context.readRememberedLogin(mode))) };
}

test("a remembered staff email never fills Admin Login", () => {
  const f = fixture(); f.context.saveRememberedLogin(" Staff@Example.invalid ", true);
  assert.deepEqual(f.read("staff"), { enabled: true, email: "staff@example.invalid" });
  f.context.selectRememberedLoginMode("admin");
  assert.equal(f.context.state.rememberMe, false); assert.equal(f.context.state.rememberedLoginEmail, "");
  assert.deepEqual(f.read("staff"), { enabled: true, email: "staff@example.invalid" });
});

test("both portals keep independent remembered emails and checkbox settings", () => {
  const f = fixture(); f.context.saveRememberedLogin("staff@example.invalid", true);
  f.context.selectRememberedLoginMode("admin"); f.context.saveRememberedLogin("admin@example.invalid", true);
  f.context.selectRememberedLoginMode("staff");
  assert.equal(f.context.state.rememberedLoginEmail, "staff@example.invalid"); assert.equal(f.context.state.rememberMe, true);
  f.context.selectRememberedLoginMode("admin");
  assert.equal(f.context.state.rememberedLoginEmail, "admin@example.invalid"); assert.equal(f.context.state.rememberMe, true);
});

test("unchecking Staff Remember Me does not erase Admin's saved email", () => {
  const f = fixture(); f.context.saveRememberedLogin("staff@example.invalid", true);
  f.context.selectRememberedLoginMode("admin"); f.context.saveRememberedLogin("admin@example.invalid", true);
  f.context.selectRememberedLoginMode("staff"); f.context.saveRememberedLogin("staff@example.invalid", false);
  assert.deepEqual(f.read("staff"), { enabled: false, email: "" });
  assert.deepEqual(f.read("admin"), { enabled: true, email: "admin@example.invalid" });
  f.context.selectRememberedLoginMode("admin"); f.context.saveRememberedLogin("admin@example.invalid", false);
  assert.deepEqual(f.read("admin"), { enabled: false, email: "" });
});

test("reload restores the selected portal without borrowing another portal's preference", () => {
  const f = fixture(); f.context.saveRememberedLogin("staff@example.invalid", true);
  f.context.selectRememberedLoginMode("admin");
  const restored = f.context.initialRememberedLogin(null, false);
  assert.equal(restored.mode, "admin"); assert.equal(restored.enabled, false); assert.equal(restored.email, "");
  assert.equal(f.read("staff").email, "staff@example.invalid");
});

test("an ambiguous old shared email is not guessed into either role", () => {
  const f = fixture({ enabled: true, email: "old-shared@example.invalid" });
  for (const mode of ["staff", "admin"]) assert.deepEqual(f.read(mode), { enabled: false, email: "" });
  const restored = f.context.initialRememberedLogin(null, false);
  assert.equal(restored.enabled, false); assert.equal(restored.email, "");
});

test("an existing remembered session migrates only its known role and canonical email", () => {
  const f = fixture({ enabled: true, email: "unrelated@example.invalid" });
  const restored = f.context.initialRememberedLogin({ role: "admin", email: "Admin@Example.invalid" }, true);
  assert.equal(restored.mode, "admin"); assert.equal(restored.email, "admin@example.invalid");
  assert.equal(f.read("staff").enabled, false); assert.equal(f.read("admin").enabled, true);
  const mismatched = fixture({ enabled: true, email: "unrelated@example.invalid" });
  const wrongRole = mismatched.context.initialRememberedLogin({ role: "admin", email: "admin@example.invalid" }, true, "staff");
  assert.equal(wrongRole.email, ""); assert.equal(wrongRole.enabled, false);
});

test("session-only accounts do not silently acquire remembered email preferences", () => {
  const f = fixture();
  const restored = f.context.initialRememberedLogin({ role: "staff", email: "staff@example.invalid" }, false);
  assert.equal(restored.enabled, false); assert.equal(f.local.has(key), false);
});

test("preference storage contains only mode, enabled flags and emails, not authentication data", () => {
  const f = fixture(); f.context.saveRememberedLogin("staff@example.invalid", true);
  f.context.selectRememberedLoginMode("admin"); f.context.saveRememberedLogin("admin@example.invalid", true);
  assert.deepEqual(Object.keys(f.store()).sort(), ["admin", "lastMode", "staff", "version"]);
  for (const role of ["staff", "admin"]) assert.deepEqual(Object.keys(f.store()[role]).sort(), ["email", "enabled"]);
  assert.deepEqual([...f.local.keys()], [key]); assert.equal(f.session.size, 0);
  assert.doesNotMatch(JSON.stringify(f.store()), /password|pin|token|secret/i);
});

test("invalid preference data cannot share an email across portals", () => {
  const f = fixture({ version: 2, lastMode: "admin", staff: { enabled: true, email: { invalid: true } }, admin: { enabled: "true", email: "admin@example.invalid" } });
  assert.equal(f.read("staff").email, ""); assert.deepEqual(f.read("admin"), { enabled: false, email: "" });
  f.local.set(key, "invalid-json"); assert.deepEqual(f.read("staff"), { enabled: false, email: "" });
});
