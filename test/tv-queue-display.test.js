"use strict";
const test = require("node:test"), assert = require("node:assert/strict");
const { create, page, CALLED_MS } = require("../src/js/tv-queue-display");
const start = Date.parse("2026-11-01T07:00:00+08:00");
const ticket = (id, extras = {}) => ({ id, queueNo: id, updatedAt: new Date(start).toISOString(), ...extras });

test("called announcement expires at exactly one minute without changing or completing its queue record", () => {
  const display = create(), row = ticket("A-001"), before = JSON.stringify(row);
  assert.deepEqual(display.select([row], "staff", start), [row]);
  assert.deepEqual(display.select([row], "staff", start + CALLED_MS - 1), [row]);
  assert.deepEqual(display.select([row], "staff", start + CALLED_MS), []);
  assert.deepEqual(display.select([row], "staff", start + CALLED_MS * 5), []);
  assert.equal(JSON.stringify(row), before);
});

test("unrelated saved updates, polling and object replacement never restart a called announcement", () => {
  const display = create(), row = ticket("A"); display.select([row], "staff", start);
  assert.deepEqual(display.select([{ ...row, updatedAt: new Date(start + 50000).toISOString(), estimatedWaitMinutes: 5 }], "staff", start + 60000), []);
});

test("saved call time wins over update time; already-old calls stay hidden and future times cannot run indefinitely", () => {
  const display = create();
  assert.deepEqual(display.select([ticket("A", { calledAt: start, updatedAt: start + 59999 })], "staff", start + 60000), []);
  const row = ticket("future", { calledAt: start + 3600000 });
  assert.deepEqual(display.select([row], "staff", start), [row]);
  assert.deepEqual(display.select([row], "staff", start + 60000), []);
});

test("new legacy call without timestamps gets one minute from observation, not every redraw", () => {
  const display = create(), row = ticket("A", { updatedAt: undefined });
  assert.deepEqual(display.select([row], "staff", start), [row]);
  assert.deepEqual(display.select([{ ...row }], "staff", start + 60000), []);
});

test("moving through waiting to a new service/call gets a fresh announcement; explicit recall time also restarts it", () => {
  const display = create(), row = ticket("A"); display.select([row], "staff", start);
  display.select([], "staff", start + 60000);
  const recalled = { ...row, updatedAt: start + 65000 };
  assert.deepEqual(display.select([recalled], "staff", start + 65000), [recalled]);
  const nextService = { ...row, appointmentServiceId: "step-2", updatedAt: start + 130000 };
  assert.deepEqual(display.select([nextService], "staff", start + 130000), [nextService]);
  const explicit = { ...nextService, calledAt: start + 200000 };
  assert.deepEqual(display.select([explicit], "staff", start + 200000), [explicit]);
});

test("reload retains expiry with only IDs/timestamps cached separately per staff account", () => {
  const saved = new Map(), options = { read: owner => saved.get(owner), write: (owner, value) => saved.set(owner, value) };
  const row = ticket("A", { patientName: "Private Patient", serviceName: "Private Service", room: "Private Room" });
  create(options).select([row], "staff-a", start);
  assert.doesNotMatch(saved.get("staff-a"), /Private|Patient|Service|Room/);
  assert.deepEqual(create(options).select([row], "staff-a", start + 60000), []);
  assert.equal(saved.has("staff-b"), false);
  assert.deepEqual(create(options).select([ticket("B")], "staff-b", start), [ticket("B")]);
});

test("blocked or corrupt storage cannot break the TV or reset its in-memory expiry", () => {
  for (const read of [() => "{bad", () => '{"unexpected":true}', () => { throw Error("blocked"); }]) {
    const display = create({ read, write() { throw Error("blocked"); } }), row = ticket("A");
    assert.deepEqual(display.select([row], "staff", start), [row]);
    assert.deepEqual(display.select([row], "staff", start + 60000), []);
  }
});

test("fifteen is a display-only limit; all 31 waiting records appear on pages without loss, reordering or mutation", () => {
  const rows = Array.from({ length: 31 }, (_, i) => ticket(String(i))), before = JSON.stringify(rows);
  assert.deepEqual([0, 1, 2].map(tick => page(rows, tick).rows.length), [15, 15, 1]);
  assert.deepEqual([0, 1, 2].flatMap(tick => page(rows, tick).rows), rows);
  assert.equal(page(rows, 3).index, 0); assert.equal(page(rows, 0, 100).size, 15);
  assert.equal(page(rows, 0, 4).rows.length, 4); assert.equal(JSON.stringify(rows), before);
});
