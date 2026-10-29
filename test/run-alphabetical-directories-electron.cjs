'use strict';
const { spawnSync } = require('node:child_process');
const fs = require('node:fs'), path = require('node:path'), os = require('node:os');
const { safeWrite } = require('./electron-test-lifecycle.cjs');
const env = { ...process.env, ALPHASTAR_UI_TEST_PARENT_PID: String(process.pid) }; delete env.ELECTRON_RUN_AS_NODE;
const logDir = fs.mkdtempSync(path.join(os.tmpdir(), 'alphastar-alphabetical-test-'));
const logPath = path.join(logDir, 'output.log'), fd = fs.openSync(logPath, 'wx');
let result;
try { result = spawnSync(require('electron'), [path.join(__dirname, 'alphabetical-directories.electron.cjs')], { env, stdio: ['ignore', fd, fd], windowsHide: true, timeout: 60000 }); }
finally { fs.closeSync(fd); }
safeWrite(1, fs.readFileSync(logPath, 'utf8'));
if (result.error) safeWrite(2, result.error.message + '\n');
if (result.status === 0 && !result.error) { fs.unlinkSync(logPath); fs.rmdirSync(logDir); }
else safeWrite(2, 'Offline test log: ' + logPath + '\n');
process.exit(result.status ?? 1);
