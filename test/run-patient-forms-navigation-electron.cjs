"use strict";
const { spawnSync } = require("node:child_process"), path = require("node:path"), fs = require("node:fs"), os = require("node:os");
const { safeWrite } = require("./electron-test-lifecycle.cjs");
const env = { ...process.env }; delete env.ELECTRON_RUN_AS_NODE; env.ALPHASTAR_UI_TEST_PARENT_PID = String(process.pid);
const folder = fs.mkdtempSync(path.join(os.tmpdir(), "alphastar-patient-forms-log-")), log = path.join(folder, "output.log"), fd = fs.openSync(log, "wx");
let result;
try { result = spawnSync(require("electron"), [path.join(__dirname, "patient-forms-navigation.electron.cjs"), ...process.argv.slice(2)], { env, stdio: ["ignore", fd, fd], windowsHide: true, timeout: 90000 }); }
finally { fs.closeSync(fd); }
safeWrite(1, fs.readFileSync(log, "utf8")); if (result.error) safeWrite(2, result.error.message + "\n");
if (result.status === 0 && !result.error) { fs.unlinkSync(log); fs.rmdirSync(folder); } else safeWrite(2, "Offline test log: " + log + "\n");
process.exit(result.status ?? 1);
