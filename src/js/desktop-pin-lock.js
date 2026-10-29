// Wall-clock inactivity gate. Network updates and app resume are not activity.
(function (root, factory) {
  const api = factory();
  if (typeof module === "object" && module.exports) module.exports = api;
  else root.AlphaDesktopPinLock = api;
})(typeof window === "object" ? window : globalThis, function () {
  const IDLE_MS = 10 * 60 * 1000;
  function expired(lastActivity, now = Date.now()) {
    return !Number.isSafeInteger(lastActivity) || lastActivity <= 0 ||
      now < lastActivity || now - lastActivity >= IDLE_MS;
  }
  function create({ now = Date.now, setTimer = setTimeout, clearTimer = clearTimeout, onLock, onActivity = () => {} }) {
    let timer, owner = "", lastActivity = null, running = false;
    function stop() { clearTimer(timer); timer = undefined; running = false; owner = ""; }
    function check() {
      if (!running) return false;
      if (!expired(lastActivity, now())) return true;
      const lockedOwner = owner;
      stop();
      onLock(lockedOwner);
      return false;
    }
    function schedule() {
      clearTimer(timer);
      if (running) timer = setTimer(() => { if (check()) schedule(); }, Math.max(1, IDLE_MS - (now() - lastActivity)));
    }
    function start(uid, timestamp) {
      stop();
      if (!uid) return false;
      owner = uid; lastActivity = timestamp; running = true;
      if (!check()) return false;
      schedule();
      return true;
    }
    function touch(uid) {
      // Check the old deadline BEFORE accepting an input at/after expiry.
      if (uid !== owner || !check()) return false;
      lastActivity = now(); onActivity(owner, lastActivity); schedule();
      return true;
    }
    return { start, stop, check, touch, get active() { return running; }, get owner() { return owner; },
      get lastActivity() { return running ? lastActivity : null; } };
  }
  return { IDLE_MS, expired, create };
});
