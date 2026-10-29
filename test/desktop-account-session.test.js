const assert = require("node:assert/strict"), fs = require("node:fs"), os = require("node:os"), path = require("node:path"), vm = require("node:vm"), test = require("node:test");
const { createCipheriv, createDecipheriv, randomBytes } = require("node:crypto");
const { pathToFileURL } = require("node:url");
const { FILE_NAME, MAX_BYTES, lockedAccount, createAccountSessionStore, registerAccountSession } = require("../desktop-account-session");
const source = fs.readFileSync(path.join(__dirname, "../src/app.js"), "utf8");
const account = { uid: "synthetic-staff", email: " Staff@Example.invalid ", role: "staff", name: "Synthetic Staff", refreshToken: "synthetic-refresh-secret", idToken: "synthetic-id-secret",
  desktopTwoFactor: true, desktopPinConfigured: true, desktopSessionId: "unlocked-session", password: "NeverSaveThisPassword!", pin: "012345" };
function fixture(t) {
  const directory = fs.mkdtempSync(path.join(os.tmpdir(), "alphastar-encrypted-session-unit-")), filePath = path.join(directory, FILE_NAME), key = randomBytes(32);
  const safeStorage = { isEncryptionAvailable: () => true, getSelectedStorageBackend: () => "gnome_libsecret",
    encryptString(text) {
      const nonce = randomBytes(12), cipher = createCipheriv("aes-256-gcm", key, nonce);
      const encrypted = Buffer.concat([cipher.update(text, "utf8"), cipher.final()]);
      return Buffer.concat([nonce, cipher.getAuthTag(), encrypted]);
    },
    decryptString(bytes) { const cipher = createDecipheriv("aes-256-gcm", key, bytes.subarray(0, 12)); cipher.setAuthTag(bytes.subarray(12, 28)); return Buffer.concat([cipher.update(bytes.subarray(28)), cipher.final()]).toString("utf8"); } };
  const store = createAccountSessionStore({ filePath, safeStorage, platform: "win32" });
  t.after(() => { for (const file of fs.readdirSync(directory)) fs.unlinkSync(path.join(directory, file)); fs.rmdirSync(directory); });
  return { store, safeStorage, filePath, directory };
}
test("encrypted saved accounts survive a new store instance only as locked PIN accounts", t => {
  const f = fixture(t); assert.equal(f.store.read(), null); f.store.save(account);
  const bytes = fs.readFileSync(f.filePath);
  for (const secret of [account.refreshToken, account.idToken, account.password, account.pin, account.email.trim()]) assert.equal(bytes.includes(Buffer.from(secret)), false);
  const reopened = createAccountSessionStore({ filePath: f.filePath, safeStorage: f.safeStorage, platform: "win32" }).read();
  assert.equal(reopened.email, "staff@example.invalid"); assert.equal(reopened.refreshToken, account.refreshToken);
  assert.equal(reopened.desktopTwoFactor, false); assert.equal(reopened.expiresAt, 0); assert.equal(reopened.desktopPinConfigured, true);
  for (const name of ["idToken", "password", "pin", "desktopSessionId", "desktopDeviceId"]) assert.equal(name in reopened, false);
  assert.deepEqual(fs.readdirSync(f.directory), [FILE_NAME]);
});
test("invalid and oversized inputs never replace a valid encrypted account", t => {
  const f = fixture(t); f.store.save(account); const original = fs.readFileSync(f.filePath);
  for (const value of [null, [], { ...account, uid: "" }, { ...account, role: "patient" }, { ...account, refreshToken: "" }, { ...account, refreshToken: "x".repeat(16385) }, { ...account, email: "invalid" }]) {
    assert.throws(() => f.store.save(value), /Invalid/); assert.deepEqual(fs.readFileSync(f.filePath), original);
  }
  assert.equal(lockedAccount({ ...account, desktopTwoFactor: false, desktopPinConfigured: false }).desktopPinConfigured, false);
  assert.equal(lockedAccount({ ...account, desktopTwoFactor: false, desktopPinConfigured: undefined }).desktopPinConfigured, null);
});
test("encryption unavailable or Linux plaintext fallback never writes a saved account", t => {
  const f = fixture(t);
  f.safeStorage.isEncryptionAvailable = () => false;
  assert.throws(() => f.store.save(account), /unavailable/); assert.equal(fs.existsSync(f.filePath), false);
  f.safeStorage.isEncryptionAvailable = () => true; f.safeStorage.getSelectedStorageBackend = () => "basic_text";
  const linux = createAccountSessionStore({ filePath: f.filePath, safeStorage: f.safeStorage, platform: "linux" });
  assert.throws(() => linux.save(account), /unavailable/); assert.equal(fs.existsSync(f.filePath), false);
});
test("unreadable, oversized and unknown-version files do not restore an account", t => {
  const f = fixture(t);
  for (const bytes of [Buffer.from("not encrypted"), Buffer.alloc(MAX_BYTES + 1), f.safeStorage.encryptString(JSON.stringify({ version: 2, account }))]) {
    fs.writeFileSync(f.filePath, bytes); assert.throws(() => f.store.read());
  }
});
test("Logout removes only the encrypted account file and is idempotent", t => {
  const f = fixture(t), unrelated = path.join(f.directory, "unrelated-note.txt"); fs.writeFileSync(unrelated, "Keep");
  f.store.save(account); f.store.clear(); f.store.clear();
  assert.equal(f.store.read(), null); assert.equal(fs.readFileSync(unrelated, "utf8"), "Keep");
});
test("protected IPC accepts only this window's main frame at the bundled app URL", t => {
  const f = fixture(t), listeners = new Map(), hooks = new Map();
  const url = pathToFileURL(path.join(__dirname, "../src/index.html")).href;
  const frame = { url }, webContents = { mainFrame: frame, getURL: () => url };
  const electron = { app: { getPath: name => { assert.equal(name, "userData"); return f.directory; } }, safeStorage: f.safeStorage,
    ipcMain: { on: (name, listener) => listeners.set(name, listener), removeListener: name => listeners.delete(name) } };
  registerAccountSession(electron, { webContents, once: (name, listener) => hooks.set(name, listener) });
  const invoke = (name, payload, overrides = {}) => { const event = { sender: webContents, senderFrame: frame, ...overrides }; listeners.get(`desktop:pin-account:${name}`)(event, payload); return event.returnValue; };
  for (const overrides of [{ sender: {} }, { senderFrame: { url } }, { senderFrame: null }]) for (const name of ["read", "save", "clear"]) assert.equal(invoke(name, account, overrides).ok, false);
  assert.equal(invoke("save", account).ok, true); assert.equal(invoke("read").account.desktopTwoFactor, false);
  frame.url = "https://example.invalid/"; assert.equal(invoke("read").ok, false); frame.url = url;
  webContents.getURL = () => "https://example.invalid/"; assert.equal(invoke("clear").ok, false); webContents.getURL = () => url;
  f.safeStorage.encryptString = () => { throw new Error(account.refreshToken); };
  const failed = invoke("save", account); assert.equal(failed.ok, false); assert.equal(JSON.stringify(failed).includes(account.refreshToken), false);
  assert.equal(invoke("clear").ok, true); assert.equal(invoke("read").account, null);
  hooks.get("closed")(); assert.equal(listeners.size, 0);
});
function rendererFixture({ saved = lockedAccount(account), current, legacy, available = true } = {}) {
  const session = new Map(), local = new Map(), writes = [];
  const key = "auth", appKey = "app", roleKey = "role";
  if (current) session.set(key, JSON.stringify(current)); if (legacy) local.set(key, JSON.stringify(legacy));
  local.set(appKey, "active"); local.set("remembered", "Do not change"); session.set(appKey, "active");
  const storage = map => ({ getItem: name => map.get(name) ?? null, setItem: (name, value) => map.set(name, String(value)), removeItem: name => map.delete(name) });
  const context = vm.createContext({ FIREBASE_SESSION_KEY: key, APP_ROLE_KEY: roleKey,
    sessionStorage: storage(session), localStorage: storage(local), console: { warn() {} },
    clearAppSession() { session.delete(appKey); local.delete(appKey); session.delete(roleKey); local.delete(roleKey); },
    window: { desktopBridge: { readPinAccount: () => ({ ok: available, account: saved }), savePinAccount(value) { writes.push(value); saved = lockedAccount(value); return { ok: available }; } } } });
  for (const name of ["storedValue", "removeStoredValue", "readStoredJson", "readInitialDesktopAccountSession"]) {
    const start = source.indexOf(`function ${name}(`), rest = source.slice(start), end = rest.indexOf("\n}");
    vm.runInContext(rest.slice(0, end + 2), context);
  }
  return { context, session, local, writes, read: () => context.readInitialDesktopAccountSession() };
}
test("cold launch loads only the encrypted locked account and clears stale workspace grants", () => {
  const f = rendererFixture(), restored = f.read();
  assert.equal(restored.uid, account.uid); assert.equal(restored.desktopTwoFactor, false);
  assert.equal(f.local.has("auth"), false); assert.equal(f.local.has("app"), false); assert.equal(f.session.has("app"), false);
  assert.equal(f.session.get("role"), "staff"); assert.equal(f.local.get("remembered"), "Do not change");
});
test("F5 keeps the current window session without persisting browser tokens", () => {
  const f = rendererFixture({ current: account }), restored = f.read();
  assert.equal(restored.desktopTwoFactor, true); assert.equal(f.session.get("app"), "active"); assert.equal(f.local.has("auth"), false);
  assert.equal(f.writes.length, 1); assert.equal(f.local.get("remembered"), "Do not change");
});
test("old plaintext remembered accounts migrate into encrypted locked accounts", () => {
  const f = rendererFixture({ saved: null, legacy: account }), restored = f.read();
  assert.equal(restored.desktopTwoFactor, false); assert.equal(f.writes.length, 1); assert.equal(f.local.has("auth"), false); assert.equal(f.local.has("app"), false);
});
test("native storage failure never falls back to an unlocked remembered session", () => {
  const f = rendererFixture({ legacy: account, available: false }); assert.equal(f.read(), null);
  assert.equal(f.local.has("auth"), false); assert.equal(f.session.has("app"), false);
});
