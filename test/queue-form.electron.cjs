// Real Chromium DOM regression, isolated from clinic sessions and all network access.
// Run: node_modules/electron/dist/electron.exe test/queue-form.electron.cjs
const { app, BrowserWindow } = require("electron");
const fs = require("node:fs");
const path = require("node:path");
const assert = require("node:assert/strict");

const source = fs.readFileSync(path.join(__dirname, "../src/app.js"), "utf8");
function functionSource(name) {
  const start = source.indexOf(`function ${name}(`);
  assert.ok(start >= 0, `${name} exists`);
  const end = source.indexOf("\nfunction ", start + 1);
  return source.slice(start, end < 0 ? undefined : end);
}
const submitStart = source.indexOf('  if (e.target.id === "queueAddForm") {');
const submitEnd = source.indexOf('  if (e.target.id === "desktopAppointmentForm") {', submitStart);
assert.ok(submitStart >= 0 && submitEnd > submitStart);
let testWindow;
app.whenReady().then(async () => {
  try {
    testWindow = new BrowserWindow({ show: false, webPreferences: { sandbox: true, contextIsolation: true, partition: "queue-form-regression" } });
    testWindow.webContents.session.webRequest.onBeforeRequest((details, callback) => callback({ cancel: !details.url.startsWith("data:") }));
    await testWindow.loadURL("data:text/html,<html><body></body></html>");
    const result = await testWindow.webContents.executeJavaScript(`(async () => {
      const calls = [], messages = [], errors = [];
      const data = { patients: [], services: [], queue: [] };
      const state = { filter: 'completed', firebase: { idToken: 'synthetic-test-token' } };
      const desktopWorkspaceRole = () => 'staff';
      const patientBookingServices = ['ECG'];
      const esc = String;
      const AlphaFirebase = window.AlphaFirebase = {
        createQueueEntry: async (token, input) => { calls.push(input); return { queueEntry: { ...input, status: 'waiting', queueNo: 'A-001' } }; },
        friendlyError: error => error.message,
      };
      const showModal = modal => { document.body.innerHTML = modal.body + modal.footer; };
      const toast = message => messages.push(message);
      const closeModal = () => {};
      const setSyncStatus = () => {};
      const renewSecureDesktopSession = async () => {};
      const loadFirebaseData = async () => false;
      const render = () => {};
      const scheduleRealtimePoll = () => {};
      ${functionSource("createLocalDesktopId")}
      ${functionSource("queueAddPatientDialog")}
      ${functionSource("queuePatientForSelection")}
      ${functionSource("queuePatientNameKey")}
      ${functionSource("patientQueueVisits")}
      ${functionSource("queueAddPatientConflict")}
      ${functionSource("syncQueueAddPatientAvailability")}
      ${functionSource("applyAddedQueueEntry")}
      document.addEventListener('submit', async e => {
        e.preventDefault();
        try { ${source.slice(submitStart, submitEnd)} } catch (error) { errors.push(error.message); }
      });
      queueAddPatientDialog();
      const form = document.querySelector('#queueAddForm');
      const formIdType = typeof form.id;
      form.elements.namedItem('patientName').value = 'Synthetic test patient';
      form.elements.namedItem('serviceName').value = 'ECG';
      form.elements.namedItem('floor').value = '2nd Floor';
      form.elements.namedItem('room').value = 'Room 101';
      document.querySelector('button[form="queueAddForm"]').click();
      await new Promise(resolve => setTimeout(resolve, 50));
      return { formIdType, calls, errors, messages, queue: data.queue, filter: state.filter };
    })()`);
    assert.equal(result.formIdType, "string", "A hidden field must not shadow form.id and silently bypass submission");
    assert.deepEqual(result.errors, []);
    assert.equal(result.calls.length, 1, "A real click on Add Patient must reach the queue API once");
    assert.equal(result.calls[0].floor, "2nd Floor");
    assert.equal(result.calls[0].room, "Room 101");
    assert.ok(result.calls[0].id.startsWith("queue_"));
    assert.equal(result.queue[0].queueNo, "A-001");
    assert.equal(result.filter, "all");
    console.log("PASS: Real Electron Add Patient click submits once and displays the confirmed queue entry.");
    app.exit(0);
  } catch (error) {
    console.error(error.message);
    app.exit(1);
  }
});
