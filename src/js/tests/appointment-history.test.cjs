const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const test = require("node:test");
const vm = require("node:vm");

const source = fs.readFileSync(path.join(__dirname, "../../app.js"), "utf8");

function appFunction(name) {
  const start = source.search(new RegExp(`^function ${name}\\(`, "m"));
  assert.notEqual(start, -1, `Missing ${name}`);
  const rest = source.slice(start);
  const end = rest.slice(1).search(/\nfunction /);
  return end < 0 ? rest : rest.slice(0, end + 1);
}

test("completed, expired, cancelled, and legacy no-show bookings are appointment history", () => {
  const context = vm.createContext({
    appointmentStatus: (appointment) => appointment.status,
  });
  vm.runInContext(appFunction("isAppointmentHistoryEntry"), context);

  assert.equal(context.isAppointmentHistoryEntry({ status: "scheduled" }), false);
  assert.equal(context.isAppointmentHistoryEntry({ status: "completed" }), true);
  assert.equal(context.isAppointmentHistoryEntry({ status: "expired" }), true);
  assert.equal(context.isAppointmentHistoryEntry({ status: "cancelled" }), true);
  assert.equal(context.isAppointmentHistoryEntry({ status: "no_show" }), true);
  assert.match(source, /data-appointment-list-view="ongoing"/);
  assert.match(source, /data-appointment-list-view="history"/);
});
