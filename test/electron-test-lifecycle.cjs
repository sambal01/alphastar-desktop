"use strict";
// Test failures must exit nonzero, never show an interactive Electron dialog
// or leave a test running after its launcher has closed.
const fs = require("node:fs");
function safeWrite(fd, message, write = fs.writeSync) {
  try { write(fd, String(message)); return true; }
  catch { return false; } // Reporting failure must not create a second crash.
}
function installTestLifecycle(app, {
  processRef = process, timers = globalThis, timeoutMs = 75000,
  report = message => safeWrite(2, message + "\n"),
} = {}) {
  let ending = false;
  const fail = error => {
    if (ending) return;
    ending = true;
    const detail = error?.stack || error?.message || String(error);
    try { report("Offline Electron test failed: " + detail); }
    catch { /* Still exit if the report destination is closed. */ }
    dispose(); app.exit(1);
  };
  const parentPid = Number(processRef.env?.ALPHASTAR_UI_TEST_PARENT_PID || processRef.ppid);
  const parentCheck = timers.setInterval(() => {
    if (!Number.isSafeInteger(parentPid) || parentPid <= 0 || parentPid === processRef.pid) return;
    try { processRef.kill(parentPid, 0); }
    catch (error) { if (error.code === "ESRCH") fail(new Error("The test launcher closed; stopping the offline test.")); }
  }, 1000);
  const timeout = timers.setTimeout(() => fail(new Error("The offline test exceeded its time limit.")), timeoutMs);
  parentCheck.unref?.(); timeout.unref?.();
  function dispose() {
    timers.clearInterval(parentCheck); timers.clearTimeout(timeout);
    processRef.stdout?.off("error", fail); processRef.stderr?.off("error", fail);
    processRef.off("uncaughtException", fail); processRef.off("unhandledRejection", fail);
    processRef.off("exit", dispose);
  }
  processRef.stdout?.on("error", fail); processRef.stderr?.on("error", fail);
  processRef.on("uncaughtException", fail); processRef.on("unhandledRejection", fail);
  processRef.once("exit", dispose);
  return { dispose };
}
module.exports = { safeWrite, installTestLifecycle };
