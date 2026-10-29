// The saved account can resume only at the PIN gate, never as an unlocked workspace.
const fs = require("node:fs");
const path = require("node:path");
const { randomBytes } = require("node:crypto");
const { pathToFileURL } = require("node:url");
const MAX_BYTES = 64 * 1024;
const FILE_NAME = "alphastar-pin-account.bin";

function lockedAccount(value) {
  const string = (input, limit) => typeof input === "string" && input.length <= limit && !/[\u0000-\u001f]/.test(input);
  if (!value || typeof value !== "object" || Array.isArray(value) ||
      !string(value.uid, 128) || !value.uid.trim() || !string(value.email, 254) || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value.email.trim()) ||
      !string(value.refreshToken, 16384) || !value.refreshToken.trim() || !["admin", "staff"].includes(value.role)) {
    throw new Error("Invalid saved account.");
  }
  // Strict allowlist: no password, PIN, ID token, verified-device or unlocked-session flag.
  return {
    uid: value.uid, email: value.email.trim().toLowerCase(), role: value.role,
    name: string(value.name, 200) ? value.name : "",
    refreshToken: value.refreshToken,
    desktopPinConfigured: value.desktopTwoFactor === true ? true : typeof value.desktopPinConfigured === "boolean" ? value.desktopPinConfigured : null,
    desktopTwoFactor: false, expiresAt: 0,
  };
}

function createAccountSessionStore({ filePath, safeStorage, platform = process.platform }) {
  const target = path.resolve(filePath);
  function requireEncryption() {
    if (!safeStorage.isEncryptionAvailable() || platform === "linux" && ["basic_text", "unknown"].includes(safeStorage.getSelectedStorageBackend())) {
      throw new Error("Protected account storage is unavailable.");
    }
  }
  function read() {
    if (!fs.existsSync(target)) return null;
    requireEncryption();
    const stats = fs.lstatSync(target);
    if (!stats.isFile() || stats.isSymbolicLink() || stats.size <= 0 || stats.size > MAX_BYTES) throw new Error("Invalid protected account file.");
    const envelope = JSON.parse(safeStorage.decryptString(fs.readFileSync(target)));
    if (envelope?.version !== 1) throw new Error("Unknown saved account version.");
    return lockedAccount(envelope.account);
  }
  function save(value) {
    const account = lockedAccount(value);
    requireEncryption();
    const encrypted = safeStorage.encryptString(JSON.stringify({ version: 1, account }));
    if (!Buffer.isBuffer(encrypted) || !encrypted.length || encrypted.length > MAX_BYTES) throw new Error("Account encryption failed.");
    fs.mkdirSync(path.dirname(target), { recursive: true });
    const temporary = target + ".tmp-" + randomBytes(12).toString("hex");
    let descriptor;
    try {
      descriptor = fs.openSync(temporary, "wx", 0o600);
      fs.writeFileSync(descriptor, encrypted); fs.fsyncSync(descriptor);
      fs.closeSync(descriptor); descriptor = undefined;
      fs.renameSync(temporary, target);
    } finally {
      if (descriptor !== undefined) fs.closeSync(descriptor);
      try { fs.unlinkSync(temporary); } catch (error) { if (error.code !== "ENOENT") throw error; }
    }
  }
  function clear() {
    // Only this fixed file is removed, never a directory or the user's app data.
    try { fs.unlinkSync(target); } catch (error) { if (error.code !== "ENOENT") throw error; }
  }
  return { read, save, clear };
}

function registerAccountSession({ app, ipcMain, safeStorage }, mainWindow) {
  const store = createAccountSessionStore({ filePath: path.join(app.getPath("userData"), FILE_NAME), safeStorage });
  const trustedUrl = pathToFileURL(path.join(__dirname, "src/index.html")).href;
  const operations = { read: () => ({ account: store.read() }), save: payload => { store.save(payload); return {}; }, clear: () => { store.clear(); return {}; } };
  const listeners = [];
  for (const [name, operation] of Object.entries(operations)) {
    const channel = `desktop:pin-account:${name}`;
    const listener = (event, payload) => {
      if (event.sender !== mainWindow.webContents || !event.senderFrame || event.senderFrame !== mainWindow.webContents.mainFrame ||
          event.sender.getURL().split(/[?#]/)[0] !== trustedUrl || event.senderFrame.url?.split(/[?#]/)[0] !== trustedUrl) {
        event.returnValue = { ok: false, error: "Untrusted account storage request." }; return;
      }
      try { event.returnValue = { ok: true, ...operation(payload) }; }
      catch { event.returnValue = { ok: false, error: "Your saved sign-in could not be protected. Please restart Alphastar and sign in again." }; }
    };
    ipcMain.on(channel, listener); listeners.push([channel, listener]);
  }
  const dispose = () => { for (const [channel, listener] of listeners) ipcMain.removeListener(channel, listener); };
  mainWindow.once("closed", dispose);
  return { dispose };
}
module.exports = { FILE_NAME, MAX_BYTES, lockedAccount, createAccountSessionStore, registerAccountSession };
