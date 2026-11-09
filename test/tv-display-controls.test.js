"use strict";
const test = require("node:test"), assert = require("node:assert/strict"), fs = require("node:fs"), path = require("node:path"), vm = require("node:vm");
const source = fs.readFileSync(path.join(__dirname, "../src/app.js"), "utf8");
const { create, IDLE_MS } = require("../src/js/desktop-pin-lock");
const AlphaTvQueueDisplay = require("../src/js/tv-queue-display");
function appFunction(name) {
  const matches = [...source.matchAll(new RegExp("^function " + name + "\\(", "gm"))];
  const rest = source.slice(matches.at(-1).index); return rest.slice(0, rest.indexOf("\n}") + 2);
}
function fixture() {
  let now = 1000, nextId = 0, present = false, button; const timers = new Map(), saved = new Map(), locks = [], pin = {};
  const classes = () => { const values = new Set(); return { add: value => values.add(value), contains: value => values.has(value), toggle(value, active) { if (active) values.add(value); else values.delete(value); } }; };
  const document = { activeElement: null, querySelector(selector) {
    if (selector === "[data-tv-display]") return opener;
    if (!present) return null;
    return selector === ".tv-display" ? display : selector === ".tv-display [data-exit-tv]" ? button : null;
  } };
  const opener = { focus() { document.activeElement = opener; } };
  const display = { querySelector: () => button, contains: node => node === display || node === button, focus() { document.activeElement = display; }, remove() { present = false; } };
  const replaceButton = () => { button = { classList: classes(), attributes: {}, tabIndex: 0, setAttribute(key, value) { this.attributes[key] = value; }, focus() { document.activeElement = button; } }; };
  replaceButton();
  const c = vm.createContext({ document, AlphaTvQueueDisplay, tvCalledDisplay: AlphaTvQueueDisplay.create(), state: { screen: "app", role: "staff", tvDisplayOpen: false, firebase: { uid: "synthetic-staff", desktopTwoFactor: true } }, Date: { now: () => now },
    setTimeout(fn, delay) { const id = ++nextId; timers.set(id, { fn, at: now + delay }); return id; }, clearTimeout: id => timers.delete(id), updateClock() {},
    DESKTOP_ACTIVITY_KEY_BASE: "synthetic-activity", storedValue: key => saved.get(key), setAuthenticationValue: (key, value) => saved.set(key, value), removeStoredValue: key => saved.delete(key),
    lockDesktopWorkspace() { locks.push(c.state.firebase.uid); c.state.screen = "pin-lock"; c.desktopIdleGuard.stop(); saved.delete("synthetic-activity:" + c.state.firebase.uid); document.activeElement = pin; },
    render() { present = c.state.tvDisplayOpen; replaceButton(); c.syncTvExitControls(); },
    data: { queue: [] }, desktopWorkspaceRole: () => "staff", isQueueEntryServing: () => false, nextAvailableQueueEntry: () => null, esc: String, appLogoSrc: () => "synthetic.png", statusBadge: () => "",
  });
  c.desktopIdleGuard = create({ now: () => now, setTimer: c.setTimeout, clearTimer: c.clearTimeout, onLock: () => c.lockDesktopWorkspace() });
  vm.runInContext("const TV_EXIT_IDLE_MS = 3000; let tvExitHideTimer = null; let tvExitVisibleUntil = 0; let tvIdleResumeContext = null; let tvQueuePageStartedAt = 0;", c);
  for (const name of ["dashboardLogoSrc", "isQueueEntryCalled", "queueDestinationKey", "isQueueDestinationOccupied", "startDesktopIdleTimer", "resetTvExitControls", "syncTvExitControls", "revealTvExitControls", "showTvDisplay", "closeTvDisplay", "tvQueueGroups", "tvQueueDisplayModel", "tvQueueTicketMarkup", "renderTvDisplayMarkup"]) vm.runInContext(appFunction(name), c);
  c.startDesktopIdleTimer({ verified: true });
  const advance = amount => {
    const end = now + amount;
    for (;;) { const next = [...timers].filter(([, timer]) => timer.at <= end).sort((a, b) => a[1].at - b[1].at)[0]; if (!next) break; now = next[1].at; timers.delete(next[0]); next[1].fn(); }
    now = end;
  };
  const event = (type = "mousemove", key = "") => ({ type, key, prevented: false, stopped: false, preventDefault() { this.prevented = true; }, stopPropagation() { this.stopped = true; } });
  return { c, document, display, opener, timers, saved, locks, pin, advance, event, button: () => button, present: () => present, replaceButton };
}
test("TV exit is a labelled X-only button; clock/date and live queue content remain present", () => {
  const f = fixture(), html = f.c.renderTvDisplayMarkup(), button = html.match(/<button[^>]*data-exit-tv[^>]*>([\s\S]*?)<\/button>/);
  assert.match(button[0], /aria-label="Exit TV display"/); assert.match(button[1], /&times;/); assert.doesNotMatch(button[1], /Exit|Display|fa-/);
  assert.match(html, /id="tvClock"/); assert.match(html, /id="tvDate"/); assert.match(html, /Patients Waiting/); assert.match(html, /tabindex="-1"/);
});
test("opening shows X immediately, then hides it exactly 3 seconds later and removes it from keyboard/accessibility navigation", () => {
  const f = fixture(); f.c.showTvDisplay();
  assert.equal(f.button().classList.contains("is-idle-hidden"), false); assert.equal(f.document.activeElement, f.display); assert.equal(f.timers.size, 1);
  f.advance(2999); assert.equal(f.button().classList.contains("is-idle-hidden"), false);
  f.advance(1); assert.equal(f.button().classList.contains("is-idle-hidden"), true); assert.equal(f.button().tabIndex, -1); assert.equal(f.button().attributes["aria-hidden"], "true"); assert.equal(f.timers.size, 0);
});
test("mouse movement reveals X and every activity restarts a single 3-second inactivity timer", () => {
  const f = fixture(); f.c.showTvDisplay(); f.advance(3000); f.c.revealTvExitControls(f.event());
  assert.equal(f.button().classList.contains("is-idle-hidden"), false); assert.equal(f.button().tabIndex, 0); assert.equal(f.button().attributes["aria-hidden"], "false");
  f.advance(2000); for (let i = 0; i < 20; i++) f.c.revealTvExitControls(f.event()); assert.equal(f.timers.size, 1);
  f.advance(2999); assert.equal(f.button().classList.contains("is-idle-hidden"), false); f.advance(1); assert.equal(f.button().classList.contains("is-idle-hidden"), true);
});
test("queue rerenders retain the deadline and never re-show an idle exit", () => {
  const f = fixture(); f.c.showTvDisplay(); f.advance(2000); f.c.render();
  f.advance(1000); assert.equal(f.button().classList.contains("is-idle-hidden"), true);
  for (let i = 0; i < 5; i++) { f.c.render(); assert.equal(f.button().classList.contains("is-idle-hidden"), true); assert.equal(f.timers.size, 0); }
});
test("a hidden Enter only wakes/focuses X; Tab cannot navigate behind the TV overlay", () => {
  const f = fixture(); f.c.showTvDisplay(); f.advance(3000);
  const wake = f.event("keydown", "Enter"); f.c.revealTvExitControls(wake);
  assert.equal(wake.prevented, true); assert.equal(wake.stopped, true); assert.equal(f.document.activeElement, f.button()); assert.equal(f.c.state.tvDisplayOpen, true);
  const tab = f.event("keydown", "Tab"); f.c.revealTvExitControls(tab); assert.equal(tab.prevented, true); assert.equal(f.document.activeElement, f.button());
  const repeated = { ...f.event("keydown", "Enter"), repeat: true }; f.c.revealTvExitControls(repeated); assert.equal(f.c.state.tvDisplayOpen, true, "Holding the wake key must not exit");
  const enter = f.event("keydown", "Enter"); f.c.revealTvExitControls(enter); assert.equal(enter.prevented, true); assert.equal(f.c.state.tvDisplayOpen, false, "A deliberate second Enter activates X");
});
test("focused X moves focus to the TV root when hidden; activity outside the TV is ignored", () => {
  const f = fixture(); f.c.showTvDisplay(); f.button().focus(); f.advance(3000); assert.equal(f.document.activeElement, f.display);
  f.c.state.screen = "pin-lock"; f.c.revealTvExitControls(f.event("keydown", "Enter")); assert.equal(f.button().classList.contains("is-idle-hidden"), true); assert.equal(f.timers.size, 0);
});
test("short TV exit clears its controls and returns without PIN, retaining the original inactivity deadline", () => {
  const f = fixture(); f.c.showTvDisplay(); f.advance(500); f.c.closeTvDisplay();
  assert.equal(f.present(), false); assert.equal(f.c.state.tvDisplayOpen, false); assert.equal(f.document.activeElement, f.opener);
  assert.equal(f.c.state.screen, "app"); assert.deepEqual(f.locks, []); assert.equal(f.c.desktopIdleGuard.active, true);
  assert.equal(f.saved.get("synthetic-activity:synthetic-staff"), "1000", "Exit must not record fake staff activity");
  assert.equal(f.c.closeTvDisplay(), false); assert.equal(f.timers.size, 1);
  f.advance(IDLE_MS - 501); assert.equal(f.c.state.screen, "app");
  f.advance(1); assert.equal(f.c.state.screen, "pin-lock"); assert.equal(f.c.showTvDisplay(), false);
});

test("TV remains visible after inactivity; waking X cannot bypass the PIN required on exit", () => {
  const f = fixture(); f.c.showTvDisplay(); f.advance(IDLE_MS);
  assert.equal(f.c.state.screen, "app"); assert.equal(f.present(), true); assert.equal(f.locks.length, 0);
  f.c.revealTvExitControls(f.event()); f.c.revealTvExitControls(f.event("keydown", "Tab"));
  f.c.closeTvDisplay();
  assert.equal(f.present(), false); assert.equal(f.c.state.screen, "pin-lock"); assert.equal(f.document.activeElement, f.pin);
  assert.equal(f.timers.size, 0); assert.equal(f.c.desktopIdleGuard.active, false); assert.deepEqual(f.locks, ["synthetic-staff"]);
});

test("one millisecond before expiry exits without PIN, while the exact boundary and later require it", () => {
  for (const elapsed of [IDLE_MS - 1, IDLE_MS, IDLE_MS + 1]) {
    const f = fixture(); f.c.showTvDisplay(); f.advance(elapsed); f.c.closeTvDisplay();
    assert.equal(f.c.state.screen, elapsed < IDLE_MS ? "app" : "pin-lock", "Elapsed " + elapsed);
  }
});

test("TV refresh/reopening and timer restarts never replace the saved in-memory deadline", () => {
  const f = fixture(); f.c.showTvDisplay(); f.advance(IDLE_MS - 1000);
  f.c.render(); f.c.showTvDisplay(); f.c.startDesktopIdleTimer({ verified: true });
  f.advance(1000); assert.equal(f.c.state.screen, "app"); f.c.closeTvDisplay();
  assert.equal(f.c.state.screen, "pin-lock"); assert.equal(f.locks.length, 1);
});

test("leaving and re-entering TV without staff activity cannot reset the inactivity countdown", () => {
  const f = fixture(); f.c.showTvDisplay(); f.advance(IDLE_MS / 2); f.c.closeTvDisplay();
  assert.equal(f.c.state.screen, "app"); f.c.showTvDisplay(); f.advance(IDLE_MS / 2); f.c.closeTvDisplay();
  assert.equal(f.c.state.screen, "pin-lock"); assert.equal(f.locks.length, 1);
});

test("account changes, missing timing information and wall-clock rollback fail closed on exit", () => {
  for (const kind of ["account", "missing", "future"]) {
    const f = fixture();
    if (kind === "missing") { f.c.desktopIdleGuard.stop(); f.saved.clear(); }
    f.c.showTvDisplay();
    if (kind === "account") f.c.state.firebase.uid = "another-staff";
    if (kind === "future") f.advance(-1);
    f.c.closeTvDisplay(); assert.equal(f.c.state.screen, "pin-lock", kind); assert.equal(f.locks.length, 1);
  }
});

test("TV display stops the staff idle deadline without recording fake activity, and reload must require PIN", () => {
  const f = fixture(); f.c.startDesktopIdleTimer({ verified: true });
  assert.equal(f.c.desktopIdleGuard.active, true); assert.equal(f.saved.size, 1);
  f.advance(IDLE_MS - 1); f.c.showTvDisplay();
  assert.equal(f.c.desktopIdleGuard.active, false); assert.equal(f.saved.size, 0);
  f.advance(IDLE_MS * 4); assert.equal(f.c.state.screen, "app"); assert.equal(f.present(), true); assert.equal(f.locks.length, 0);
  f.c.startDesktopIdleTimer({ verified: true }); assert.equal(f.c.desktopIdleGuard.active, false); assert.equal(f.saved.size, 0);
  f.c.render(); assert.equal(f.present(), true); assert.equal(f.locks.length, 0);
  // Reload starts with no public display and no resumable activity timestamp.
  f.c.state.tvDisplayOpen = false; f.c.startDesktopIdleTimer();
  assert.equal(f.c.state.screen, "pin-lock"); assert.equal(f.locks.length, 1);
});

test("an expired workspace cannot bypass PIN by opening TV, and unauthenticated/other roles cannot launch it", () => {
  const f = fixture(); f.c.startDesktopIdleTimer({ verified: true }); f.advance(IDLE_MS);
  assert.equal(f.c.showTvDisplay(), false); assert.equal(f.c.state.screen, "pin-lock"); assert.equal(f.present(), false);
  for (const kind of ["identity", "role", "screen"]) {
    const other = fixture();
    if (kind === "identity") other.c.state.firebase = null;
    if (kind === "role") other.c.state.role = "patient";
    if (kind === "screen") other.c.state.screen = "login";
    assert.equal(other.c.showTvDisplay(), false, kind); assert.equal(other.present(), false, kind);
  }
});
test("hidden X preserves its header footprint while preventing pointer clicks", () => {
  const css = fs.readFileSync(path.join(__dirname, "../src/styles.css"), "utf8");
  const hidden = css.match(/\.tv-exit-button\.is-idle-hidden\s*\{([^}]+)\}/)[1];
  assert.match(hidden, /visibility: hidden/); assert.match(hidden, /pointer-events: none/); assert.doesNotMatch(hidden, /display: none/);
  assert.match(css, /\.tv-actions \.tv-exit-button\s*\{[^}]*width: 38px;[^}]*height: 38px;/);
});

test("idle logo fades into the exit area without moving the date below the clock", () => {
  const html = fixture().c.renderTvDisplayMarkup();
  assert.match(html, /class="tv-datetime"><time id="tvClock"[^>]*><\/time><time id="tvDate"[^>]*><\/time><\/div>/);
  assert.match(html, /data-exit-tv[^]*?<\/button><img class="tv-idle-logo"[^>]*aria-hidden="true"/);
  assert.match(html, /class="tv-idle-logo" src="\.\/assets\/alphastarlogo\.png"/);
  assert.doesNotMatch(appFunction("syncLogoImages"), /tv-idle-logo/);
  const css = fs.readFileSync(path.join(__dirname, "../src/styles.css"), "utf8");
  assert.match(css, /\.tv-idle-logo\s*\{[^}]*width: 56px;[^}]*height: 56px;/);
  assert.match(css, /\.tv-idle-logo\s*\{[^}]*background: transparent;[^}]*opacity: 0;[^}]*pointer-events: none;[^}]*transition: opacity \.28s/);
  assert.match(css, /\.tv-exit-button\.is-idle-hidden \+ \.tv-idle-logo\s*\{[^}]*opacity: \.8/);
  assert.match(css, /@media \(prefers-reduced-motion: reduce\)[^]*?\.tv-actions \.tv-exit-button, \.tv-idle-logo \{ transition: none;/);
});

test("TV date and time agree in Asia/Manila even across the UTC date boundary", () => {
  const values = { "#tvClock": {}, "#tvDate": {} };
  const c = vm.createContext({ document: { querySelector: selector => values[selector] || null },
    Date: class extends Date { constructor() { super("2026-10-28T17:05:06Z"); } },
    refreshBookingScheduleIfNeeded() {}, updateTvQueuePages() {} });
  vm.runInContext(appFunction("updateClock"), c); c.updateClock();
  assert.match(values["#tvClock"].textContent, /01:05:06 AM/);
  assert.equal(values["#tvDate"].textContent, "DATE: Oct 29, 2026 - Thursday");
});
