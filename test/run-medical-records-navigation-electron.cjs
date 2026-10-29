const { spawnSync } = require("node:child_process");
const path = require("node:path");
const fs = require("node:fs");
const os = require("node:os");
const { safeWrite } = require("./electron-test-lifecycle.cjs");
const env = { ...process.env };
delete env.ELECTRON_RUN_AS_NODE;
env.ALPHASTAR_UI_TEST_PARENT_PID = String(process.pid);
// A regular log file cannot break like a terminal pipe when the parent exits.
const logDir = fs.mkdtempSync(path.join(os.tmpdir(), "alphastar-records-test-"));
const logPath = path.join(logDir, "output.log"), logFd = fs.openSync(logPath, "wx");
let result;
try {
  result = spawnSync(require("electron"), [path.join(__dirname, "medical-records-navigation.electron.cjs")], {
    env, stdio: ["ignore", logFd, logFd], windowsHide: true, timeout: 90000,
  });
} finally { fs.closeSync(logFd); }
safeWrite(1, fs.readFileSync(logPath, "utf8"));
if (result.error) safeWrite(2, result.error.message + "\n");
if (result.status === 0 && !result.error) { fs.unlinkSync(logPath); fs.rmdirSync(logDir); }
else safeWrite(2, "Offline test log: " + logPath + "\n");
process.exit(result.status ?? 1);
