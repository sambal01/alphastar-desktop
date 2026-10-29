"use strict";
const { app, BrowserWindow } = require("electron"), assert = require("node:assert/strict"), fs = require("node:fs"), path = require("node:path");
const { installTestLifecycle, safeWrite } = require("./electron-test-lifecycle.cjs");
installTestLifecycle(app); app.disableHardwareAcceleration();
const output = path.join(__dirname, "../out/home-service-slots-qa"); fs.mkdirSync(output, { recursive: true });
app.whenReady().then(async () => {
  const win = new BrowserWindow({ show: false, width: 1280, height: 1000, webPreferences: { sandbox: true, contextIsolation: true, nodeIntegration: false, backgroundThrottling: false, offscreen: true, partition: "home-slots-offline-" + process.pid } });
  win.webContents.session.webRequest.onBeforeRequest((details, done) => done({ cancel: !/^(file|data):/.test(details.url) }));
  const evaluate = (fn, value) => win.webContents.executeJavaScript("(" + fn.toString() + ")(" + JSON.stringify(value) + ")");
  try {
    await win.loadFile(path.join(__dirname, "../src/index.html"));
    await win.webContents.insertCSS("*,*::before,*::after{transition:none!important;animation:none!important}");
    await evaluate(async () => {
      document.querySelector("#introSplash")?.remove(); stopRealtimeSync(); scheduleRealtimePoll = () => {}; ensureFirebaseSession = async () => true;
      Object.assign(state, { screen: "app", page: "appointments", role: "admin", appointmentView: "slots", appointmentListView: "ongoing", subview: "list", formDirty: false, filter: "all", search: "", charts: [], chartMap: {}, pendingRemoteData: null,
        firebase: { uid: "synthetic-admin", idToken: "synthetic-token" } });
      Object.assign(data, { queue: [], services: [], appointments: [], patients: [], medicalRecords: [], inventory: [], notifications: [], auditLogs: [], transactions: [], staff: [], schedules: [], adminProfile: { name: "Synthetic Admin" } });
      window.__slotRequests = []; window.__savedSchedules = []; window.__calendarRequests = [];
      AlphaFirebase.loadBookingCalendar = async (_token, serviceName, month) => { window.__calendarRequests.push({ serviceName, month }); return { serviceName, month, days: Array.from({length: new Date(Number(month.slice(0,4)), Number(month.slice(5)), 0).getDate()}, (_, i) => {
        const date = month + "-" + String(i + 1).padStart(2, "0"); return { date, status: date.endsWith("-10") ? "full" : "available", bookedCount: date.endsWith("-10") ? 3 : 0, remaining: date.endsWith("-10") ? 0 : 3 };
      }) }; };
      AlphaFirebase.loadBookingSlots = async (_token, serviceName, date, home) => {
        window.__slotRequests.push({ serviceName, date, home }); if (window.__slotFailure) throw Error("Synthetic availability failure");
        if (window.__slotHold) await new Promise(resolve => { window.__releaseSlots = resolve; });
        const booked = date.endsWith("-10") ? 3 : 0;
        return { serviceName, date, mode: "home_service", revision: 0, dailyBookedCount: booked, dailyRemaining: 3 - booked,
          slots: [["07:00","09:00"],["09:00","11:00"],["13:00","15:00"]].map(([startTime,endTime])=>({id:startTime+'-'+endTime,startTime,endTime,capacity:1,bookedCount:booked?1:0,remaining:booked?0:1,status:booked?'full':'available',closed:false,isBreak:false})) };
      };
      AlphaFirebase.saveBookingSchedule = async (_token, body) => { window.__savedSchedules.push(body); if (window.__saveFailure) throw Error("Synthetic save failure");
        return { ...await AlphaFirebase.loadBookingSlots("", body.serviceName, body.date, true), revision: body.revision + 1, slots: body.slots.map(slot => ({ ...slot, bookedCount: 1, remaining: 0 })) };
      };
      const editor = bookingScheduleState(); editor.date = "2027-02-10"; editor.calendarMonth = "2027-02"; render(); await loadBookingSchedule();
      if (document.querySelector(".page-heading h1")?.textContent !== "Edit Appointment Schedule") throw Error("Schedule page heading uses the new name");
      if (document.querySelector('[data-appointment-section="slots"]')?.textContent.trim() !== "Edit Appointment Schedule") throw Error("Schedule menu uses the new name");
      if (document.querySelector("#serviceSlotScheduleForm")?.getAttribute("aria-label") !== "Edit appointment schedule") throw Error("Schedule form has the matching accessible name");
    });
    const checks = await evaluate(async () => {
      let count = 0; const check = (value, message) => { if (!value) throw Error(message); count++; }, settle = () => new Promise(resolve => setTimeout(resolve, 80));
      const form = () => document.querySelector("#serviceSlotScheduleForm");
      check(state.bookingSchedule.dailyBookedCount === 3 && state.bookingSchedule.dailyRemaining === 0 && JSON.stringify(state.bookingSchedule.rows.map(row=>[row.startTime,row.endTime]))==='[["07:00","09:00"],["09:00","11:00"],["13:00","15:00"]]', "Three fixed two-hour windows show accurate daily availability");
      check(window.__slotRequests.at(-1).home === true, "Admin loads home-service availability, not clinic times");
      const full = form().querySelector('[data-booking-calendar-day="2027-02-10"]');
      check(getComputedStyle(full).backgroundColor === "rgb(229, 233, 232)" && !full.disabled, "Full day is gray but Admin may review it");
      check(!form().querySelector('[data-booking-slot-field], [data-booking-slot-add]') && form().querySelectorAll("thead th").length === 4 && form().querySelectorAll("tbody tr").length === 3, "Fixed windows use clear read-only times and one Close/Reopen action, without obsolete controls");
      const sameDateRequests = window.__slotRequests.length;
      full.click(); await settle();
      check(state.bookingSchedule.date === "2027-02-10" && state.bookingSchedule.rows[0].bookedCount === 1, "Opening full date preserves reservations");
      check(window.__slotRequests.length === sameDateRequests, "Selecting the same date does not reload or flicker the calendar");
      const calendarRequests = window.__calendarRequests.length;
      form().querySelector('[data-booking-calendar-day="2027-02-11"]').click(); await settle();
      check(state.bookingSchedule.date === "2027-02-11" && state.bookingSchedule.dailyBookedCount === 0 && state.bookingSchedule.dailyRemaining === 3, "Different date loads correct availability");
      check(window.__calendarRequests.length === calendarRequests, "Same-month date changes reuse the calendar and refresh only the selected day's windows");
      form().querySelector('[data-booking-calendar-day="2027-02-10"]').click(); await settle();
      form().querySelector("[data-booking-slot-toggle]").click();
      check(state.bookingSchedule.dirty && form().querySelector('[data-booking-calendar-day="2027-02-11"]').disabled, "Unsaved changes block accidental date switching");
      state.bookingSchedule.rows[0].capacity = 4;
      await saveBookingSchedule(); check(window.__savedSchedules.length === 0 && /one patient per slot/.test(form().textContent), "Forced invalid capacity does not save");
      state.bookingSchedule.rows[0].capacity = 1;
      window.__saveFailure = true; await saveBookingSchedule();
      check(state.bookingSchedule.dirty && /Synthetic save failure/.test(form().textContent) && !form().querySelector("[data-booking-slot-save]").disabled, "Failed save keeps draft, truthful error and a usable retry button");
      window.__saveFailure = false; await saveBookingSchedule();
      check(!state.bookingSchedule.dirty && window.__savedSchedules.at(-1).mode === "home_service" && window.__savedSchedules.at(-1).slots[0].closed, "Successful save uses home-only policy and retains booked closed slot");
      form().querySelector('[data-booking-calendar-month="1"]').click(); await settle();
      check(state.bookingSchedule.calendar.month === "2027-03" && form().textContent.includes("March 2027"), "Month navigation loads its matching availability");
      check(state.bookingSchedule.date === "2027-03-10" && window.__slotRequests.at(-1).date === "2027-03-10", "Calendar month, selected date and loaded slots always match");
      const writes = window.__savedSchedules.length; state.role = "staff"; state.bookingSchedule.dirty = true; await saveBookingSchedule();
      check(window.__savedSchedules.length === writes, "Staff cannot save Admin-only slot configuration");
      state.role = "admin"; state.bookingSchedule.dirty = false;
      const serviceSelect = form().querySelector("#bookingScheduleService"); serviceSelect.value = "all"; serviceSelect.dispatchEvent(new Event("change", { bubbles: true })); await settle();
      check(state.bookingSchedule.serviceName === "all" && form().querySelectorAll("tbody tr").length === 12 && !form().querySelector("[data-booking-slot-save]"), "All services is a read-only overview of the shared windows");
      check(form().querySelector(".service-slot-summary").textContent.includes("3 / 3"), "All services does not add the shared daily reservations four times");
      const link = form().querySelector("[data-booking-edit-service]"), service = link.dataset.bookingEditService; link.click(); await settle();
      check(state.bookingSchedule.serviceName === service && form().querySelectorAll("tbody tr").length === 3, "A service link opens that service's editable booking windows");
      window.__slotHold = true; handleRealtimeChange(["appointments"]);
      check(state.bookingSchedule.loading && form().querySelectorAll("tbody tr").length === 3, "A live availability refresh retains the current table instead of flashing it empty");
      await settle(); window.__slotHold = false; window.__releaseSlots(); await settle();
      check(!state.bookingSchedule.loading, "Live availability refresh finishes without changing appointments");
      form().querySelector("[data-booking-slot-toggle]").click(); const dirtyRequests = window.__slotRequests.length;
      handleRealtimeChange(["appointments"]);
      check(state.bookingSchedule.dirty && state.bookingSchedule.refreshPending && window.__slotRequests.length === dirtyRequests, "Live updates do not overwrite unsaved window changes");
      form().querySelector("[data-booking-slot-reload]").click(); await settle();
      check(!state.bookingSchedule.dirty && !state.bookingSchedule.refreshPending, "Explicit reload discards the draft and reads latest availability");
      const chosenDate = state.bookingSchedule.date, chosenService = state.bookingSchedule.serviceName;
      form().querySelector("[data-booking-view-appointments]").click();
      check(state.appointmentView === "mobile" && state.appointmentDateMode === "custom_date" && state.appointmentDateFrom === chosenDate && state.appointmentServiceFilter === chosenService, "View appointments opens Home Service Appointments for the chosen date and service");
      check(data.appointments.length === 0, "Editing availability never creates or approves a patient appointment");
      openAppointmentsView("slots");
      return count;
    });
    assert.equal(checks, 24);
    for (const width of [1280, 860, 390]) for (const theme of ["light", "dark"]) for (const mode of ["single", "all"]) {
      win.setContentSize(width, 1000);
      assert.equal(await evaluate(async ({ theme, mode }) => {
        state.theme = theme; document.documentElement.dataset.theme = theme; toastRegion.innerHTML = "";
        const editor = bookingScheduleState(); editor.date = "2027-02-10"; editor.calendarMonth = "2027-02"; editor.serviceName = mode === "all" ? "all" : mobileHomeServiceOffers[0].name;
        render(); await loadBookingSchedule();
        const calendar = document.querySelector(".service-slot-calendar"), box = calendar.getBoundingClientRect();
        const table = document.querySelector(".service-slot-table"), wrap = document.querySelector(".service-slot-table-wrap");
        return state.bookingSchedule.serviceName === (mode === "all" ? "all" : mobileHomeServiceOffers[0].name) && table.querySelectorAll("tbody tr").length === (mode === "all" ? 12 : 3) && box.left >= 0 && box.right <= innerWidth && calendar.scrollWidth <= calendar.clientWidth && document.documentElement.scrollWidth <= innerWidth && table.scrollWidth <= table.clientWidth && wrap.scrollWidth <= wrap.clientWidth;
      }, { theme, mode }), true, "Calendar and table fit " + width + " " + theme + " " + mode);
      await evaluate(() => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve))));
      await new Promise(resolve => { win.webContents.once("paint", resolve); win.webContents.invalidate(); });
      let shot;
      try { shot = await win.webContents.capturePage(undefined, { stayHidden: true }); }
      catch (error) {
        if (!String(error).includes("UnknownVizError")) throw error;
        await new Promise(resolve => { win.webContents.once("paint", resolve); win.webContents.invalidate(); });
        shot = await win.webContents.capturePage(undefined, { stayHidden: true });
      }
      fs.writeFileSync(path.join(output, "home-slots-" + width + "-" + theme + "-" + mode + ".png"), shot.toPNG());
    }
    await evaluate(() => { state.firebase = null; stopRealtimeSync(); clearTimeout(formDraftSaveTimer); });
    safeWrite(1, "PASS: 24 home-service Admin slot workflow checks and 12 responsive/theme layouts. Shared counts, matching calendar/date/slots, same-date stability, calendar reuse, live refresh, draft protection, All services, appointment navigation and save/retry/role guards. No live network/data.\nQA output: " + output + "\n");
  } finally { if (!win.isDestroyed()) win.destroy(); }
}).then(() => app.quit()).catch(error => { safeWrite(2, String(error.stack || error) + "\n"); app.exit(1); });
