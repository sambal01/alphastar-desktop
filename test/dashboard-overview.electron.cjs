"use strict";
const { app, BrowserWindow } = require("electron"), assert = require("node:assert/strict"), fs = require("node:fs"), path = require("node:path");
const { installTestLifecycle, safeWrite } = require("./electron-test-lifecycle.cjs");
installTestLifecycle(app); app.disableHardwareAcceleration();
const output = path.join(__dirname, "../out/dashboard-overview-qa"); fs.mkdirSync(output, { recursive: true });
app.whenReady().then(async () => {
  const win = new BrowserWindow({ show: false, width: 1280, height: 940, webPreferences: { sandbox: true, contextIsolation: true, nodeIntegration: false, offscreen: true, backgroundThrottling: false, partition: "dashboard-overview-offline-" + process.pid } });
  win.webContents.on("console-message", event => {
    if (event.level === "error") safeWrite(2, event.message + "\n");
  });
  win.webContents.session.webRequest.onBeforeRequest((details, done) => done({ cancel: !/^(file|data):/.test(details.url) }));
  const evaluate = (fn, arg) => win.webContents.executeJavaScript("(" + fn.toString() + ")(" + JSON.stringify(arg) + ")");
  try {
    await win.loadFile(path.join(__dirname, "../src/index.html"));
    await win.webContents.insertCSS("*,*::before,*::after{animation:none!important;transition:none!important;scroll-behavior:auto!important}");
    await evaluate(() => {
      document.querySelector("#introSplash")?.remove(); stopRealtimeSync(); scheduleRealtimePoll = () => {}; loadFirebaseData = async () => true;
      window.__dashboardErrors = []; window.addEventListener("error", event => window.__dashboardErrors.push(event.message));
      const today = AlphaHistoryActivity.today(), yesterday = AlphaHistoryActivity.shiftDay(today, -1), tomorrow = AlphaHistoryActivity.shiftDay(today, 1);
      const queue = (id, status, extra = {}) => ({ id, queueNo: "A-" + id, status, patientName: "Synthetic " + id, queueDate: today, serviceName: "Clinic Service", ...extra });
      const home = (id, startTime, extra = {}) => ({ id, ref: id, bookingSource: "mobile", serviceName: "Vaccination Services", status: "scheduled", date: today, startTime, endTime: "10:00", patientName: "Synthetic " + id, ...extra });
      const form = (id, extra = {}) => ({ id, recordKey: id, medicalRecordId: id, userId: "synthetic-patient", patientSubmitted: true, recordType: "patient_medical_record", status: "Approved", revision: 1, submittedAt: yesterday + "T02:00:00Z", reviewedAt: today + "T02:00:00Z", personalBackground: { firstName: "Synthetic", lastName: id }, ...extra });
      Object.assign(state, { screen: "app", page: "dashboard", role: "admin", subview: "list", formDirty: false, filter: "all", search: "", firebase: null, charts: [], chartMap: {}, tvDisplayOpen: false, selectedId: null });
      Object.assign(data, { staff: [], patients: [], schedules: [], services: [], notifications: [], auditLogs: [], transactions: [],
        queue: [queue("001", "waiting"), queue("002", "called"), queue("003", "in_service"), queue("004", "in_consultation"), queue("005", "completed", { completedAt: today + "T01:00:00Z" }), queue("006", "done", { completedAt: today + "T02:00:00Z" }), queue("007", "completed", { appointmentInternalId: "clinic-internal" }), queue("008", "completed", { updatedAt: today + "T03:00:00Z" }), queue("009", "cancelled"), queue("010", "waiting", { deleted: true }), queue("011", "skipped")],
        appointments: [home("HOME-2", "09:00", { status: "pending" }), home("HOME-1", "07:00"), home("HOME-3", "08:00", { status: "cancelled" }), home("HOME-FUTURE", "07:00", { date: tomorrow, status: "pending" }), home("HOME-WEBSITE", "07:00", { bookingSource: "website" }), { id: "CLINIC-PUBLIC", ref: "CLINIC-PUBLIC", recordKey: "clinic-internal", bookingSource: "desktop", status: "completed", completedAt: yesterday + "T03:00:00Z", date: yesterday }],
        medicalRecords: [form("SMPE-1", { revision: 2, reviewHistory: [form("SMPE-1")] }), form("SMPE-2", { reviewedAt: yesterday + "T02:00:00Z" }), form("SMPE-PENDING", { status: "Pending Review", reviewedAt: "" })],
        inventory: [
          { id: "MED-IN", name: "Synthetic Medicine", generic: "Synthetic Generic", stock: 25, reorder: 10, unit: "Tablets", expiry: AlphaHistoryActivity.shiftDay(today, 200) },
          { id: "MED-LOW", name: "Synthetic Low Stock", stock: 5, reorder: 10, unit: "Bottles", expiry: AlphaHistoryActivity.shiftDay(today, 200) },
          { id: "MED-OUT", name: "Synthetic Out of Stock", stock: 0, reorder: 10, unit: "Capsules", expiry: yesterday },
          { id: "MED-EXPIRED", name: "Synthetic Expired Medicine With A Long Name", stock: 20, reorder: 10, unit: "Ampoules", expiry: yesterday, sampleData: true },
          { id: "MED-EXPIRING", name: "Synthetic Expiring Medicine", stock: 20, reorder: 10, unit: "Vials", expiry: today },
          { id: "MED-UNKNOWN", name: "Synthetic Unknown Stock", stock: "", reorder: 10, unit: "Tablets" },
        ],
      });
      window.__dashboardSource = JSON.stringify({ queue: data.queue, appointments: data.appointments, inventory: data.inventory, medicalRecords: data.medicalRecords });
      window.__openOverviewDashboard = role => { Object.assign(state, { role, page: "dashboard", subview: "list", formDirty: false, filter: "all", search: "" }); renderAtWorkspaceTop(); };
      window.__openOverviewDashboard("admin");
    });
    await evaluate(() => {
      const check = (okay, message) => { if (!okay) throw Error(message); };
      const model = dashboardOverviewModel();
      check(!window.Chart && document.querySelectorAll("[data-overview-card]").length === 2, "Remaining performance charts render offline without a CDN");
      check(document.querySelectorAll(".dashboard-donut svg").length === 2 && document.querySelectorAll(".dashboard-donut-segment").length === 7, "Queue and stock pie charts use actual status proportions");
      check(AlphaDashboardOverview.installChartInteractions(document) === false, "Delegated chart handlers install only once");
      check(model.active.length === 4 && model.consultations.total === 3 && model.consultations.all.undated === 1, "Actual queue aliases and recorded completion dates drive totals");
      check(model.homes.length === 3 && model.pending === 2 && model.reviewed.length === 2, "Today's appointments and reviewed versions match their exact source dates");
      check(model.stock.length === 6 && model.alerts.length === 5 && model.alerts[0].id === "MED-EXPIRED", "Stock counts and alert priority are accurate");
      const selected = ["[data-dashboard-performance]", "[data-dashboard-inventory]", "[data-dashboard-today]"];
      check(selected.every(selector => !document.querySelector(selector).querySelector("p, canvas")), "Only essential titles, labels and values are present");
      check(!document.querySelector('[data-overview-card="consultations"], .dashboard-consult-chart'), "Daily Consultations and its chart are removed");
      check(document.querySelector("[data-dashboard-today] .dashboard-today-row strong").textContent === "Synthetic 003", "Serving patients appear ahead of called and waiting tickets");
      check(JSON.stringify({ queue: data.queue, appointments: data.appointments, inventory: data.inventory, medicalRecords: data.medicalRecords }) === window.__dashboardSource, "Dashboard is read-only");
      const date = document.querySelector("[data-dashboard-history-end]"); date.focus();
      data.inventory[0].stock = 0;
      data.queue[2].status = "completed"; data.queue[2].completedAt = AlphaHistoryActivity.today() + "T04:00:00Z";
      refreshDashboardBlocksInPlace();
      check(date.isConnected && document.activeElement === date, "Live updates preserve the existing history date field");
      check(document.querySelector('[data-overview-card="queue"] .dashboard-overview-total > strong').textContent === "3", "Queue graph refreshes immediately");
      check(!document.querySelector('[data-overview-card="consultations"]'), "Live refresh does not restore Daily Consultations");
      check(document.querySelector('[data-overview-card="stock"] [data-overview-status="out_of_stock"]').dataset.count === "2", "Stock graph refreshes immediately");
      check(document.querySelector('[data-dashboard-inventory] [data-overview-medicine="MED-IN"]').textContent.includes("Out of Stock"), "Inventory overview refreshes with the graph");
      data.inventory[0].stock = 25; data.queue[2].status = "in_service"; delete data.queue[2].completedAt; refreshDashboardBlocksInPlace();
      document.querySelector('[data-overview-card="queue"] [data-queue-view="ongoing"]').click();
      check(state.page === "queue" && state.filter === "ongoing", "Queue shortcut opens the real queue");
      window.__openOverviewDashboard("admin"); document.querySelector('[data-dashboard-inventory] [data-nav="inventory"]').click();
      check(state.page === "inventory" && state.subview === "list", "Inventory shortcut opens the real inventory");
      window.__openOverviewDashboard("staff");
      check(!document.querySelector("[data-dashboard-performance], [data-dashboard-inventory]") && document.querySelector("[data-dashboard-today]"), "Existing Admin-only analytics boundary is unchanged");
      check(window.__dashboardErrors.length === 0, "No runtime errors: " + window.__dashboardErrors.join(", "));
    });
    await evaluate(async () => {
      window.__openOverviewDashboard("admin");
      await new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)));
    });
    for (const selector of [
      '[data-dashboard-chart="queue"] path[data-chart-key="serving"]',
      '[data-dashboard-chart="stock"] path[data-chart-key="in_stock"]',
    ]) {
      const cursor = await evaluate(async selector => {
        const target = document.querySelector(selector);
        target.closest("article").scrollIntoView({ block: "center", behavior: "instant" });
        await new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)));
        let x, y;
        if (target.tagName.toLowerCase() === "path") {
          const angle = Number(target.dataset.chartMidAngle);
          const position = new DOMPoint(100 + 64 * Math.sin(angle), 100 - 64 * Math.cos(angle)).matrixTransform(target.getScreenCTM());
          x = position.x; y = position.y;
        } else {
          const box = target.getBoundingClientRect();
          x = box.left + box.width / 2; y = box.top + box.height / 2;
        }
        if (document.elementFromPoint(x, y)?.closest("[data-dashboard-chart-point]") !== target) throw Error("Native pointer must hit the visible chart point: " + JSON.stringify({ selector, x, y, target: target.getBoundingClientRect().toJSON(), actual: document.elementFromPoint(x, y)?.outerHTML.slice(0, 350) }));
        return { x: Math.round(x), y: Math.round(y), label: target.dataset.chartLabel, value: target.dataset.chartValue, percent: target.dataset.chartPercent };
      }, selector);
      win.webContents.sendInputEvent({ type: "mouseMove", x: cursor.x, y: cursor.y });
      const hover = await evaluate(async ({ selector, cursor }) => {
        await new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)));
        const target = document.querySelector(selector), host = target.closest("[data-dashboard-chart]"), tip = host.querySelector(".dashboard-chart-tooltip");
        const box = host.getBoundingClientRect(), tooltip = tip.getBoundingClientRect(), style = getComputedStyle(target);
        return {
          highlighted: target.hasAttribute("data-chart-active"),
          tooltip: !tip.hidden && tip.textContent.includes(cursor.label) && tip.textContent.includes(cursor.value) && (cursor.percent === "" || tip.textContent.includes(cursor.percent + "%")),
          described: target.getAttribute("aria-describedby") === tip.id,
          visibleEffect: target.tagName.toLowerCase() === "path" ? style.transform !== "none" : getComputedStyle(target.querySelector(".dashboard-consult-column > span")).filter !== "none",
          contained: tooltip.left >= box.left && tooltip.right <= box.right + 1 && tooltip.top >= box.top && tooltip.bottom <= box.bottom + 1,
          pairedLegend: target.tagName.toLowerCase() !== "path" || [...host.querySelectorAll(".dashboard-donut-legend-item")].some(item => item.dataset.chartKey === target.dataset.chartKey && item.hasAttribute("data-chart-active")),
        };
      }, { selector, cursor });
      for (const [key, okay] of Object.entries(hover)) assert.equal(okay, true, selector + " " + key);
      if (selector.includes('chart="queue"')) fs.writeFileSync(path.join(output, "pie-hover-1280.png"), (await win.webContents.capturePage()).toPNG());
      win.webContents.sendInputEvent({ type: "mouseMove", x: 280, y: 35 });
      assert.equal(await evaluate(async () => {
        await new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)));
        return !document.querySelector(".dashboard-chart-tooltip:not([hidden]), [data-chart-active]");
      }), true, "Leaving a chart clears the tooltip and highlight");
    }
    await evaluate(async () => {
      const target = document.querySelector('[data-dashboard-chart="queue"] .dashboard-donut-legend-item');
      target.closest("article").scrollIntoView({ block: "center", behavior: "instant" });
      await new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)));
      target.focus({ preventScroll: true });
      if (!document.hasFocus()) target.dispatchEvent(new FocusEvent("focusin", { bubbles: true }));
      const tip = document.querySelector("#dashboard-queue-chart-tooltip");
      if (tip.hidden || !target.hasAttribute("data-chart-active") || !document.querySelector('[data-dashboard-chart="queue"] path[data-chart-active]')) throw Error("Keyboard focus must show the tooltip and paired slice highlight: " + JSON.stringify({ hasFocus: document.hasFocus(), selected: document.activeElement?.outerHTML.slice(0, 400), tip: tip.outerHTML, active: target.hasAttribute("data-chart-active") }));
    });
    await evaluate(() => document.activeElement.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", bubbles: true })));
    assert.equal(await evaluate(async () => {
      await new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)));
      return !document.querySelector(".dashboard-chart-tooltip:not([hidden]), [data-chart-active]");
    }), true, "Escape dismisses the chart details");
    await evaluate(() => {
      const previous = document.querySelector('[data-dashboard-chart="stock"] .dashboard-donut-legend-item');
      previous.focus({ preventScroll: true });
      if (!document.hasFocus()) previous.dispatchEvent(new FocusEvent("focusin", { bubbles: true }));
      refreshDashboardBlocksInPlace();
      if (document.querySelector(".dashboard-chart-tooltip:not([hidden])")) throw Error("Live refresh must not retain stale tooltips");
      const target = document.querySelector('[data-dashboard-chart="stock"] .dashboard-donut-legend-item');
      target.focus({ preventScroll: true });
      if (!document.hasFocus()) target.dispatchEvent(new FocusEvent("focusin", { bubbles: true }));
      if (document.querySelector("#dashboard-stock-chart-tooltip").hidden) throw Error("Hover handlers must still work on refreshed charts");
      target.blur();
      if (!document.hasFocus()) target.dispatchEvent(new FocusEvent("focusout", { bubbles: true }));
      if (window.__dashboardErrors.length) throw Error(window.__dashboardErrors.join(", "));
    });
    for (const [role, selector, name] of [["admin", "[data-dashboard-performance]", "performance"], ["admin", "[data-dashboard-inventory]", "inventory"], ["admin", "[data-dashboard-today]", "today"], ["staff", "[data-dashboard-today]", "staff-today"]]) for (const width of [1280, 860, 390]) for (const theme of ["light", "dark"]) {
      win.setContentSize(width, 940);
      const result = await evaluate(async ({ role, selector, theme }) => {
        window.__openOverviewDashboard(role); document.documentElement.dataset.theme = theme;
        await document.fonts.ready; await new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)));
        const welcome = document.querySelector('.welcome-copy');
        const welcomeOrganized = welcome.children.length === 3 && welcome.children[0].matches('.portal-kicker') && welcome.children[1].matches('h2') && welcome.children[2].matches('.portal-pills') && !welcome.querySelector('p');
        const welcomeFits = [...document.querySelectorAll('.welcome-copy, .portal-pills, .portal-pills span, .welcome-brand')].every(element => element.scrollWidth <= element.clientWidth + 1);
        const section = document.querySelector(selector); section.style.scrollMarginTop = "86px"; section.scrollIntoView({ block: "start", behavior: "instant" });
        await new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)));
        const cards = [...section.querySelectorAll(".dashboard-overview-card")], box = section.getBoundingClientRect();
        return {
          welcomeOrganized, welcomeFits,
          noOuterOverflow: document.documentElement.scrollWidth <= innerWidth,
          cardsFit: cards.every(card => { const rect = card.getBoundingClientRect(); return rect.width > 0 && rect.left >= box.left && rect.right <= box.right && card.scrollWidth <= card.clientWidth + 1; }),
          equalSizes: cards.every(card => Math.abs(card.getBoundingClientRect().height - cards[0].getBoundingClientRect().height) < 1),
          noHorizontalListScroll: [...section.querySelectorAll(".dashboard-overview-list")].every(list => list.scrollWidth <= list.clientWidth + 1),
          labelsFit: [...section.querySelectorAll("header, .dashboard-donut-legend, .dashboard-donut-legend-item, .dashboard-consult-day")].every(element => element.scrollWidth <= element.clientWidth + 1),
          readable: cards.every(card => getComputedStyle(card.querySelector("h3")).color === getComputedStyle(document.body).color),
        };
      }, { role, selector, theme });
      for (const [key, okay] of Object.entries(result)) assert.equal(okay, true, name + " " + key + " " + width + " " + theme);
      if (theme === "light") fs.writeFileSync(path.join(output, name + "-" + width + ".png"), (await win.webContents.capturePage()).toPNG());
      if (theme === "light" && [1280, 390].includes(width) && ["performance", "staff-today"].includes(name)) {
        await evaluate(async () => { resetWorkspaceScroll(); await new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve))); });
        fs.writeFileSync(path.join(output, role + "-welcome-" + width + ".png"), (await win.webContents.capturePage()).toPNG());
      }
    }
    for (const width of [1280, 1024, 650, 390]) for (const theme of ["light", "dark"]) {
      win.setContentSize(width, 940);
      const doctor = await evaluate(async theme => {
        state.role = "staff"; state.page = "dashboard"; state.subview = "list"; state.formDirty = false; state.firebase = null;
        Object.assign(data.profile, { name: "Synthetic Doctor", accountType: "Doctor", accountRole: "staff", accountId: "DOC-TEST" });
        document.documentElement.dataset.theme = theme; render();
        resetWorkspaceScroll();
        await document.fonts.ready; await new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)));
        const charts = document.querySelectorAll('[data-dashboard-chart="queue"]');
        const fit = [...document.querySelectorAll('.metric-card, .dashboard-overview-card, .dashboard-history-card')].every(node => node.scrollWidth <= node.clientWidth + 1);
        return {
          menu: [...document.querySelectorAll('.nav-list [data-nav]')].map(node => node.dataset.nav),
          labels: [...document.querySelectorAll('.nav-list [data-nav]')].map(node => node.textContent.trim()),
          doctorPortal: Boolean(document.querySelector('.dashboard-page[data-dashboard-role="doctor"]')),
          queueOnly: charts.length === 1 && !document.querySelector('[data-dashboard-chart="stock"], [data-dashboard-history="home"], [data-dashboard-history="smpe"], [data-dashboard-inventory]'),
          noAvailableDoctors: !document.querySelector('#pageContent').textContent.includes('Available Doctors'),
          queueHistory: document.querySelectorAll('[data-dashboard-history="queue"]').length === 1,
          counts: [...charts[0].querySelectorAll('[data-overview-status]')].map(node => Number(node.dataset.count)),
          fit: fit && document.documentElement.scrollWidth <= innerWidth,
        };
      }, theme);
      assert.deepEqual(doctor.menu, ["dashboard", "queue", "records"]);
      assert.deepEqual(doctor.labels, ["Dashboard", "Queue Monitoring", "Patient Records"]);
      for (const key of ["doctorPortal", "queueOnly", "noAvailableDoctors", "queueHistory", "fit"]) assert.equal(doctor[key], true, "Doctor " + key + " " + width + " " + theme);
      assert.deepEqual(doctor.counts, [1, 1, 2]);
      if (theme === "light") {
        fs.writeFileSync(path.join(output, "doctor-dashboard-" + width + ".png"), (await win.webContents.capturePage()).toPNG());
        await evaluate(async () => { document.querySelector('.dashboard-doctor-overview').scrollIntoView({ block: 'start', behavior: 'instant' }); await new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve))); });
        fs.writeFileSync(path.join(output, "doctor-queue-analytics-" + width + ".png"), (await win.webContents.capturePage()).toPNG());
      }
    }
    await evaluate(async () => {
      const check = (okay, message) => { if (!okay) throw Error(message); };
      document.querySelector('.nav-list [data-nav="records"]').click();
      check(state.page === 'records' && state.medicalRecordsView === 'patients' && document.querySelector('.patient-records-table'), 'Doctor opens Patient Records directly');
      check(!document.querySelector('[data-medical-records-view="approval"], [data-medical-records-view="history"]'), 'Doctor has no approval/history submenu');
      document.querySelector('.nav-list [data-nav="queue"]').click();
      document.querySelector('[data-queue-view="ongoing"]').click();
      check(state.page === 'queue', 'Doctor opens Ongoing Queue');
      document.querySelector('.nav-list [data-nav="dashboard"]').click();
      const forbidden = document.createElement('button'); forbidden.dataset.nav = 'inventory'; document.body.append(forbidden); forbidden.click(); forbidden.remove();
      check(state.page === 'dashboard' && document.querySelector('.dashboard-page[data-dashboard-role="doctor"]'), 'Hidden workspace route cannot be opened by a forged click');
      const form = document.querySelector('.dashboard-page'), sidebar = document.querySelector('.nav-list');
      const previous = data.queue[0].status; data.queue[0].status = 'called'; render();
      check(document.querySelector('.dashboard-page') === form && document.querySelector('.nav-list') === sidebar, 'Doctor queue data refresh does not rebuild the shell');
      const legend = document.querySelector('[data-dashboard-chart="queue"] [data-overview-status="called"]');
      check(legend.dataset.count === '2', 'Doctor pie chart refreshes from saved queue statuses');
      legend.scrollIntoView({ block: 'center', behavior: 'instant' });
      await new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)));
      legend.focus({ preventScroll: true });
      if (!document.hasFocus()) legend.dispatchEvent(new FocusEvent('focusin', { bubbles: true }));
      check(document.querySelector('.dashboard-chart-tooltip:not([hidden])')?.textContent.includes('Called'), 'Doctor pie chart retains keyboard/hover tooltip interactions');
      data.queue[0].status = previous;
      for (const role of ['admin', 'staff']) {
        state.role = role; data.profile.accountType = 'Staff'; render();
        check(!document.querySelector('#pageContent').textContent.includes('Available Doctors'), 'Available Doctors is absent for ' + role);
      }
    });
    await evaluate(() => { state.firebase = null; stopRealtimeSync(); clearTimeout(formDraftSaveTimer); });
    safeWrite(1, "PASS: Real-data dashboard totals, pie/hover/keyboard interactions, live refresh and 24 Admin/Staff layouts. Doctor workspace has exactly three destinations, queue-only metrics/history/pie/activity, working clinical navigation and 8 responsive/theme layouts. Available Doctors is absent for all roles.\nQA output: " + output + "\n");
  } finally { if (!win.isDestroyed()) win.destroy(); }
}).then(() => app.quit()).catch(error => { safeWrite(2, String(error.stack || error) + "\n"); app.exit(1); });
