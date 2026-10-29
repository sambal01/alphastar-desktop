const { spawnSync } = require("node:child_process"), path = require("node:path");
const env = { ...process.env, ALPHASTAR_UI_TEST_PARENT_PID: String(process.pid) }; delete env.ELECTRON_RUN_AS_NODE;
const result = spawnSync(require("electron"), [path.join(__dirname, "system-log-downloads.electron.cjs")], { env, stdio: "inherit", windowsHide: true, timeout: 60000 });
if (result.error) console.error(result.error.message); process.exit(result.status ?? 1);
