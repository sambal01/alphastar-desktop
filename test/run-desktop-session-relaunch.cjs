const { spawnSync } = require("node:child_process"), fs = require("node:fs"), os = require("node:os"), path = require("node:path");
const temporaryRoot = path.resolve(os.tmpdir()), taskRoot = fs.mkdtempSync(path.join(temporaryRoot, "alphastar-session-relaunch-"));
const profile = path.join(taskRoot, "profile"), env = { ...process.env }; delete env.ELECTRON_RUN_AS_NODE;
let status = 0;
try {
  for (const phase of ["signin", "unlock", "logout", "after-logout", "signin", "workspace-logout", "after-logout", "signin", "revoked", "after-logout"]) {
    const result = spawnSync(require("electron"), [path.join(__dirname, "desktop-session-relaunch.electron.cjs"), profile, phase], { env, stdio: "inherit", windowsHide: true, timeout: 45000 });
    if (result.error) console.error(result.error.message);
    if (result.status !== 0) { status = result.status ?? 1; break; }
  }
} finally {
  // The runner created this exact temporary tree; never remove the repo or a user profile.
  if (path.dirname(path.resolve(taskRoot)) !== temporaryRoot || !path.basename(taskRoot).startsWith("alphastar-session-relaunch-")) throw new Error("Unsafe test cleanup target.");
  fs.rmSync(taskRoot, { recursive: true, force: true, maxRetries: 5, retryDelay: 100 });
}
process.exit(status);
