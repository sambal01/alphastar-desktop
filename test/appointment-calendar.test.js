const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const path = require('node:path');

test('calendar displays saved appointments in the selected week and links their IDs', () => {
  const source = fs.readFileSync(path.join(__dirname, '../src/app.js'), 'utf8');
  const calendar = source.slice(source.indexOf('function appointmentCalendar()'), source.indexOf('// Service and date availability'));
  const context = vm.createContext({
    state: { calendarOffset: 0 },
    data: { appointments: [
      { id: 'real-id', date: '2026-09-13', time: '09:30', patientName: 'Test Patient', status: 'pending' },
      { id: 'next-week', date: '2026-09-14', time: '10:00', patientName: 'Next Patient', status: 'approved' },
    ] },
    bookingScheduleToday: () => '2026-09-13', esc: String,
    normalizeClockInput: (value) => value,
    appointmentStartTime: (row) => row.time,
    appointmentPatientDisplay: (row) => row,
    appointmentTimeSlotLabel: (row) => row.time,
    appointmentStatus: (row) => row.status,
  });
  vm.runInContext(calendar, context);
  const current = vm.runInContext('appointmentCalendar()', context);
  assert.match(current, /data-appointment-view="real-id"/);
  assert.match(current, /09:30/);
  assert.doesNotMatch(current, /data-appointment-view="next-week"/);
  context.state.calendarOffset = 1;
  const next = vm.runInContext('appointmentCalendar()', context);
  assert.match(next, /data-appointment-view="next-week"/);
  assert.doesNotMatch(next, /data-appointment-view="real-id"/);
});
