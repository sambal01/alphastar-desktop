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
        profile: { name: "Synthetic Staff", accountType: "Staff" }, adminProfile: { name: "Synthetic Admin" },
        supplies: [
          { id: "SUP-IN", name: "Synthetic Cotton", stock: 20, reorder: 5, unit: "Packs" },
          { id: "SUP-LOW", name: "Synthetic Gauze", stock: 2, reorder: 5, unit: "Boxes" },
          { id: "SUP-OUT", name: "Synthetic Gloves", stock: 0, reorder: 5, unit: "Boxes" },
        ],
        queue: [queue("001", "waiting"), queue("002", "called"), queue("003", "in_service"), queue("004", "in_consultation"), queue("005", "completed", { completedAt: today + "T01:00:00Z" }), queue("006", "done", { completedAt: today + "T02:00:00Z" }), queue("007", "completed", { appointmentInternalId: "clinic-internal" }), queue("008", "completed", { updatedAt: today + "T03:00:00Z" }), queue("009", "cancelled"), queue("010", "waiting", { deleted: true }), queue("011", "skipped")],
        appointments: [home("HOME-2", "09:00", { status: "pending" }), home("HOME-1", "07:00"), home("HOME-3", "08:00", { status: "cancelled" }), home("HOME-FUTURE", "07:00", { date: tomorrow, status: "pending" }), home("HOME-WEBSITE", "07:00", { bookingSource: "website" }), { id: "CLINIC-PUBLIC", ref: "CLINIC-PUBLIC", recordKey: "clinic-internal", bookingSource: "desktop", status: "completed", completedAt: yesterday + "T03:00:00Z", date: yesterday }],
        medicalRecords: [form("SMPE-1", { revision: 2, reviewHistory: [form("SMPE-1")] }), form("SMPE-2", { reviewedAt: yesterday + "T02:00:00Z" }), form("SMPE-PENDING", { status: "Pending Review", reviewedAt: "" }),
          form("MAPE-1", { examinationType: "mape" }), form("MAPE-PENDING", { examinationType: "mape", status: "Pending Review", reviewedAt: "" })],
        inventory: [
          { id: "MED-IN", name: "Synthetic Medicine", generic: "Synthetic Generic", stock: 25, reorder: 10, unit: "Tablets", expiry: AlphaHistoryActivity.shiftDay(today, 200) },
          { id: "MED-LOW", name: "Synthetic Low Stock", stock: 5, reorder: 10, unit: "Bottles", expiry: AlphaHistoryActivity.shiftDay(today, 200) },
          { id: "MED-OUT", name: "Synthetic Out of Stock", stock: 0, reorder: 10, unit: "Capsules", expiry: yesterday },
          { id: "MED-EXPIRED", name: "Synthetic Expired Medicine With A Long Name", stock: 20, reorder: 10, unit: "Ampoules", expiry: yesterday, sampleData: true },
          { id: "MED-EXPIRING", name: "Synthetic Expiring Medicine", stock: 20, reorder: 10, unit: "Vials", expiry: today },
          { id: "MED-UNKNOWN", name: "Synthetic Unknown Stock", stock: "", reorder: 10, unit: "Tablets" },
        ],
      });
      data.patients = [14, 18, 24, 20, 26, 30, 35, 28, 32, 42, 38, 0].flatMap((count, index) => Array.from({ length: count }, (_, patient) => ({
        id: "PAT-QA-" + index + "-" + patient, clinicRecordId: "CLINIC-QA-" + index + "-" + patient,
        clinicRegisteredAt: today.slice(0, 4) + "-" + String(index + 1).padStart(2, "0") + "-01T00:00:00+08:00", name: "Synthetic Patient " + index + " " + patient,
      })));
      window.__dashboardSource = JSON.stringify({ queue: data.queue, appointments: data.appointments, inventory: data.inventory, medicalRecords: data.medicalRecords });
      window.__openOverviewDashboard = role => { Object.assign(state, { role, page: "dashboard", subview: "list", formDirty: false, filter: "all", search: "" }); renderAtWorkspaceTop(); };
      window.__monthlyActivityTotalsMatch = () => {
        const groups = [...document.querySelectorAll('.dashboard-monthly-group')], total = document.querySelector('[data-dashboard-monthly-total]');
        const counts = groups.map(group => [...group.querySelectorAll('.dashboard-monthly-bar')].reduce((sum, bar) => sum + Number(bar.dataset.count), 0));
        return groups.length === 12 && groups.every((group, index) => Number(group.querySelector('[data-dashboard-month-total]')?.dataset.totalCount) === counts[index]) &&
          Number(total?.dataset.totalCount) === counts.reduce((sum, count) => sum + count, 0) &&
          total.querySelector('strong').textContent === new Intl.NumberFormat('en-PH').format(Number(total.dataset.totalCount)) &&
          total.getAttribute('aria-label').includes(document.querySelector('[data-dashboard-analytics-year]').value);
      };
      window.__openOverviewDashboard("admin");
    });
    await evaluate(() => {
      const check = (okay, message) => { if (!okay) throw Error(message); };
      const model = dashboardOverviewModel();
      check(!window.Chart && document.querySelectorAll("[data-overview-card]").length === 4, "All four current-module charts render offline");
      check(window.__monthlyActivityTotalsMatch(), "The selected-year and twelve monthly activity totals reconcile with all three chart series");
      check(model.active.length === 0 && model.homes.length === 0, "Removed queue and home-service modules do not drive current totals");
      check(model.currentForms.length === 5 && model.pendingForms === 2, "Only the current patient forms contribute to pending counts");
      check(JSON.stringify(model.formGroups.map(group => group.counts.map(row => row.count))) === "[[1,2,0],[1,1,0]]", "SMAPE and MAPE have separate saved-status totals");
      check(model.reviewed.length === 3 && model.supplyStock.length === 3 && model.supplyAlerts.length === 2, "Today's reviews and both inventory alerts match source data");
      check(model.stock.length === 6 && model.alerts.length === 5 && model.alerts[0].id === "MED-EXPIRED", "Medicine balances and expiry alerts remain accurate");
      check(!/Queue Distribution|Home Service|Available Doctors|Daily Consultations/.test(document.querySelector('#pageContent').textContent), "Removed dashboard modules stay hidden");
      check(document.querySelectorAll('.dashboard-scroll-content > .metrics-grid > article').length === 6, "All summary columns are populated");
      check(!document.querySelector('.dashboard-page .patient-month-toolbar, .dashboard-page [data-patient-archive-month]') && document.querySelector('.dashboard-scroll-content').firstElementChild.matches('.metrics-grid'), "Dashboard removes the registration-month box and its background without leaving a gap");
      check(!document.querySelector('.dashboard-shortcuts, [data-dashboard-inventory]'), "Dashboard shortcut buttons and Inventory overview are removed");
      check(JSON.stringify({ queue: data.queue, appointments: data.appointments, inventory: data.inventory, medicalRecords: data.medicalRecords }) === window.__dashboardSource, "Dashboard reads without modifying clinic data");
      const date = document.querySelector("[data-dashboard-analytics-year]"), page = document.querySelector(".dashboard-page");
      date.focus(); data.inventory[0].stock = 0; data.supplies[0].stock = 0; refreshDashboardBlocksInPlace();
      check(page === document.querySelector(".dashboard-page") && date.isConnected && document.activeElement === date, "Live refresh preserves the shell and focused analytics year");
      for (const key of ["stock", "supplies"]) check(document.querySelector('[data-dashboard-chart="' + key + '"] [data-overview-status="out_of_stock"]').dataset.count === "2", key + " chart refreshes immediately");
      check(!document.querySelector('.dashboard-shortcuts, [data-dashboard-inventory]'), "Live refresh keeps the removed dashboard sections hidden");
      data.inventory[0].stock = 25; data.supplies[0].stock = 20; refreshDashboardBlocksInPlace();
      for (const [selector, target] of [
        ['[data-overview-card="smape"] [data-medical-records-view]', "approval"], ['[data-overview-card="mape"] [data-medical-records-view]', "mape"],
        ['[data-overview-card="stock"] [data-inventory-section]', "medicine"], ['[data-overview-card="supplies"] [data-inventory-section]', "supplies"],
      ]) {
        window.__openOverviewDashboard("staff"); document.querySelector(selector).click();
        const actual = ["approval", "mape"].includes(target) ? state.medicalRecordsView : ["medicine", "supplies"].includes(target) ? state.inventoryView : state.page;
        check(actual === target, "Shortcut opens " + target);
      }
      for (const kind of ["patients", "smape", "mape"]) {
        window.__openOverviewDashboard("admin");
        const month = AlphaClinical.month(), view = kind === "mape" ? "mape_history" : "history";
        document.querySelector('[data-dashboard-month-kind="' + kind + '"][data-dashboard-month="' + month + '"]').click();
        check(kind === "patients" ? state.page === "patient-records" && (state.patientRecordsMonth || AlphaClinical.month()) === month : state.page === "records" && state.medicalRecordsView === view && (state.patientFormHistoryMonth || AlphaClinical.month()) === month && !state[AlphaSmpe.dateFilterKey(view)], "Monthly bar opens the matching patient/form archive without a stale day filter");
        if (kind === "patients") check(document.querySelectorAll('[data-patient-view]').length === monthlyPatientRecords(month).length, "Patient graph count reconciles with its directory");
      }
      window.__openOverviewDashboard("admin");
      check(document.querySelectorAll('[data-dashboard-month]').length === 36 && !document.querySelector('[data-dashboard-history-end]'), "All twelve months and three series replace daily activity");
      check(document.querySelector('.metrics-grid .metric-note').textContent === "Registered this month", "Patient metric explains its monthly scope");
      check(!/\b(?:SMAPE|MAPE|SMPE)\b/.test([...document.querySelectorAll('.dashboard-performance h3, .dashboard-today-activity h3, .dashboard-monthly-stat-title')].map(node => node.textContent).join(' ')), "No examination acronym is exposed in dashboard labels");
      const source = JSON.stringify(data.patients), year = Number(AlphaClinical.month().slice(0, 4));
      document.querySelector('[data-dashboard-year-shift="' + (year - 1) + '"]').click();
      check(document.querySelector('[data-dashboard-analytics-year]').value === String(year - 1) && document.querySelectorAll('[data-dashboard-month][data-count="0"]').length === 36 && document.querySelector('.dashboard-monthly-empty'), "Previous-year navigation shows honest empty totals");
      check(window.__monthlyActivityTotalsMatch() && document.querySelector('[data-dashboard-monthly-total]').dataset.totalCount === '0', "Changing the year updates its grand total and every monthly total to zero");
      check(!document.querySelector('[data-dashboard-this-year], .dashboard-monthly-note'), "This year button/background and long monthly explanation are removed");
      const yearSelect=document.querySelector('[data-dashboard-analytics-year]');yearSelect.value=String(year);yearSelect.dispatchEvent(new Event('change',{bubbles:true}));
      check(document.querySelector('[data-dashboard-analytics-year]').value === String(year) && !document.querySelector('.dashboard-monthly-empty') && JSON.stringify(data.patients) === source, "The year selector restores current-year records without rewriting patient data");
      check(window.__monthlyActivityTotalsMatch(), "Restoring the year restores all activity totals");
      const month = AlphaClinical.month(), before = monthlyPatientRecords(month).length;
      const totalBefore = Number(document.querySelector('[data-dashboard-monthly-total]').dataset.totalCount);
      data.patients.push({ id: "PAT-LIVE-QA", clinicRecordId: "CLINIC-LIVE-QA", clinicRegisteredAt: AlphaHistoryActivity.today() + "T01:00:00+08:00", name: "Synthetic Live Registration" });
      refreshDashboardBlocksInPlace();
      check(document.querySelector('[data-dashboard-month-kind="patients"][data-dashboard-month="' + month + '"]').dataset.count === String(before + 1) && document.querySelector('.metric-value').textContent === String(before + 1), "A newly registered patient updates the graph and current-month metric together");
      check(window.__monthlyActivityTotalsMatch() && Number(document.querySelector('[data-dashboard-monthly-total]').dataset.totalCount) === totalBefore + 1, "A live registration updates both its month total and the annual total");
      data.patients.pop(); refreshDashboardBlocksInPlace();
      const originalMonth = AlphaClinical.month;
      AlphaClinical.month = () => String(year + 1) + "-01"; state.clinicalCalendarMonth = month;
      refreshClinicalRecordMonth();
      check(document.querySelector('[data-dashboard-analytics-year]').value === String(year + 1) && document.querySelector('.metric-value').textContent === "0", "The live year transition defaults to January without carrying over old registration counts");
      check(window.__monthlyActivityTotalsMatch() && document.querySelector('[data-dashboard-monthly-total]').dataset.totalCount === '0', "Calendar rollover resets the displayed total without deleting the archive");
      AlphaClinical.month = originalMonth; refreshClinicalRecordMonth();
      check(document.querySelector('[data-dashboard-analytics-year]').value === String(year) && JSON.stringify(data.patients) === source, "Previous-year registrations remain archived after rollover");
      check(window.__dashboardErrors.length === 0, "No runtime errors: " + window.__dashboardErrors.join(", "));
    });
    await evaluate(async () => {
      window.__openOverviewDashboard("admin");
      await new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)));
    });
    for (const selector of [
      '[data-dashboard-chart="smape"] path[data-chart-key="pending"]',
      '[data-dashboard-chart="mape"] path[data-chart-key="pending"]',
      '[data-dashboard-chart="supplies"] path[data-chart-key="in_stock"]',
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
      if (selector.includes('chart="smape"')) fs.writeFileSync(path.join(output, "pie-hover-1280.png"), (await win.webContents.capturePage()).toPNG());
      win.webContents.sendInputEvent({ type: "mouseMove", x: 280, y: 35 });
      assert.equal(await evaluate(async () => {
        await new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)));
        return !document.querySelector(".dashboard-chart-tooltip:not([hidden]), [data-chart-active]");
      }), true, "Leaving a chart clears the tooltip and highlight");
    }
    await evaluate(async () => {
      const target = document.querySelector('[data-dashboard-chart="smape"] .dashboard-donut-legend-item');
      target.closest("article").scrollIntoView({ block: "center", behavior: "instant" });
      await new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)));
      target.focus({ preventScroll: true });
      if (!document.hasFocus()) target.dispatchEvent(new FocusEvent("focusin", { bubbles: true }));
      const tip = document.querySelector("#dashboard-smape-chart-tooltip");
      if (tip.hidden || !target.hasAttribute("data-chart-active") || !document.querySelector('[data-dashboard-chart="smape"] path[data-chart-active]')) throw Error("Keyboard focus must show the tooltip and paired slice highlight: " + JSON.stringify({ hasFocus: document.hasFocus(), selected: document.activeElement?.outerHTML.slice(0, 400), tip: tip.outerHTML, active: target.hasAttribute("data-chart-active") }));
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
    await evaluate(async () => {
      const bar = document.querySelector('[data-dashboard-month-kind="patients"][data-dashboard-month="' + AlphaClinical.month() + '"]');
      bar.scrollIntoView({ block: "center", inline: "center", behavior: "instant" });
      bar.focus({ preventScroll: true });
      if (!document.hasFocus()) bar.dispatchEvent(new FocusEvent("focusin", { bubbles: true }));
      const tip = document.querySelector('#dashboard-monthly-chart-tooltip');
      if (tip.hidden || !tip.textContent.includes('new patients') || !tip.textContent.includes(bar.dataset.count)) throw Error('Monthly bars provide exact keyboard-accessible totals');
      refreshDashboardBlocksInPlace();
      const current = document.activeElement;
      if (current.dataset.dashboardMonthKind !== 'patients' || current.dataset.dashboardMonth !== AlphaClinical.month()) throw Error('Live monthly refresh preserves focused month');
      current.blur();
      if (!document.hasFocus()) current.dispatchEvent(new FocusEvent('focusout', { bubbles: true }));
    });
    for (const [role, selector, name] of [["admin", "[data-dashboard-performance]", "performance"], ["staff", "[data-dashboard-performance]", "staff-performance"], ["admin", "[data-dashboard-monthly]", "monthly"], ["staff", "[data-dashboard-monthly]", "staff-monthly"]]) for (const width of [1600, 1280, 960, 390]) for (const theme of ["light", "dark"]) {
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
          noRegistrationMonthBox: !document.querySelector('.dashboard-page .patient-month-toolbar, .dashboard-page [data-patient-archive-month]') && document.querySelector('.dashboard-scroll-content').firstElementChild.matches('.metrics-grid'),
          compactMetrics: [...document.querySelectorAll('.dashboard-page .metric-card')].every(card => card.getBoundingClientRect().height <= 165),
          straightDesktopMetrics: innerWidth <= 1150 || new Set([...document.querySelectorAll('.dashboard-page .metric-card')].map(card => Math.round(card.getBoundingClientRect().top))).size === 1,
          noOuterOverflow: document.documentElement.scrollWidth <= innerWidth,
          noTodayReviews: !document.querySelector('[data-dashboard-today]') && !document.querySelector('#pageContent').textContent.includes("Today's form reviews"),
          noEmptyRightColumns: [".dashboard-scroll-content > .metrics-grid", ".dashboard-performance-grid", ".dashboard-monthly-summary"].every(selector => {
            const grid = document.querySelector(selector), right = grid.getBoundingClientRect().right, rows = new Map();
            for (const card of grid.children) { const rect = card.getBoundingClientRect(); rows.set(Math.round(rect.top), Math.max(rows.get(Math.round(rect.top)) || 0, rect.right)); }
            return [...rows.values()].every(edge => Math.abs(edge - right) <= 1);
          }),
          cardsFit: cards.every(card => { const rect = card.getBoundingClientRect(); return rect.width > 0 && rect.left >= box.left && rect.right <= box.right && card.scrollWidth <= card.clientWidth + 1; }),
          equalSizes: cards.every(card => cards.every(other => Math.abs(card.getBoundingClientRect().top - other.getBoundingClientRect().top) >= 1 || Math.abs(card.getBoundingClientRect().height - other.getBoundingClientRect().height) < 1)),
          noHorizontalListScroll: [...section.querySelectorAll(".dashboard-overview-list")].every(list => list.scrollWidth <= list.clientWidth + 1),
          labelsFit: [...section.querySelectorAll("header, .dashboard-donut-legend, .dashboard-donut-legend-item, .dashboard-consult-day")].every(element => element.scrollWidth <= element.clientWidth + 1),
          readable: cards.every(card => getComputedStyle(card.querySelector("h3")).color === getComputedStyle(document.body).color),
          normalCharts: [...document.querySelectorAll('.dashboard-donut-graphic')].every(chart => {const width=chart.getBoundingClientRect().width;return width>=140&&width<=177;}),
          performanceFirst: [...document.querySelector('.dashboard-scroll-content').children].filter(node=>node.matches('[data-dashboard-performance], [data-dashboard-monthly]')).map(node=>node.hasAttribute('data-dashboard-performance')?'performance':'monthly').join('|')==='performance|monthly',
          compactMonthly: [...document.querySelectorAll('.dashboard-monthly-bars')].every(plot=>plot.getBoundingClientRect().height===180),
          conciseMonthly: !document.querySelector('[data-dashboard-this-year], .dashboard-monthly-note'),
          uppercaseLabels: [...document.querySelectorAll('.dashboard-performance h3, .dashboard-monthly-stat-title')].every(title=>title.textContent===title.textContent.toUpperCase()),
          yearControlsFit: [...document.querySelectorAll('.dashboard-monthly-controls button, .dashboard-monthly-controls select')].every(control => { const box = control.getBoundingClientRect(), section = document.querySelector('[data-dashboard-monthly]').getBoundingClientRect(); return box.left >= section.left && box.right <= section.right; }),
          monthlyCountsFit: [...document.querySelectorAll('.dashboard-monthly-bar-count')].every(label => label.getBoundingClientRect().width < 32),
          activityTotalsMatch: window.__monthlyActivityTotalsMatch(),
          activityTotalsFit: [...document.querySelectorAll('.dashboard-monthly-total, .dashboard-monthly-month-total')].every(total => { const box = total.getBoundingClientRect(), parent = total.parentElement.getBoundingClientRect(); return total.scrollWidth <= total.clientWidth + 1 && box.left >= parent.left - 1 && box.right <= parent.right + 1; }),
        };
      }, { role, selector, theme });
      for (const [key, okay] of Object.entries(result)) assert.equal(okay, true, name + " " + key + " " + width + " " + theme);
      if (theme === "light" || name === "monthly" || name === "performance") {
        await new Promise(resolve => setTimeout(resolve, 180));
        fs.writeFileSync(path.join(output, name + "-" + width + (theme === "dark" ? "-dark" : "") + ".png"), (await win.webContents.capturePage()).toPNG());
      }
      if (theme === "light" && [1280, 390].includes(width) && ["performance", "staff-today"].includes(name)) {
        await evaluate(async () => { resetWorkspaceScroll(); await new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve))); });
        fs.writeFileSync(path.join(output, role + "-welcome-" + width + ".png"), (await win.webContents.capturePage()).toPNG());
      }
    }
    win.setContentSize(390, 940);
    await evaluate(async () => {
      window.__openOverviewDashboard('admin');
      await new Promise(resolve => setTimeout(resolve, 100));
      const viewport = document.querySelector('.dashboard-monthly-scroll'), current = viewport.querySelector('[data-current-month]');
      const box = viewport.getBoundingClientRect(), month = current.getBoundingClientRect();
      if (month.left < box.left || month.right > box.right) throw Error('Current month must be visible on narrow screens without vertical page scrolling');
      viewport.scrollLeft = 55; refreshDashboardBlocksInPlace();
      if (document.querySelector('.dashboard-monthly-scroll').scrollLeft !== 55) throw Error('Live refresh preserves a manually scrolled archive comparison');
    });
    for (const width of [1280, 650, 390]) for (const theme of ["light", "dark"]) for (const role of ['staff', 'doctor']) {
      win.setContentSize(width, 940);
      const doctor = await evaluate(async ({ theme, role }) => {
        state.role = role; state.page = "dashboard"; state.subview = "list"; state.formDirty = false; state.firebase = null;
        data.profile.accountType = "Doctor"; document.documentElement.dataset.theme = theme; renderAtWorkspaceTop();
        await new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)));
        const performance = document.querySelector('[data-dashboard-performance]');
        return Boolean(document.querySelector('[data-dashboard-role="doctor"]')) && Boolean(performance) && !document.querySelector('.dashboard-page .metrics-grid, [data-dashboard-monthly], [data-dashboard-today]') &&
          !document.querySelector('.dashboard-page .patient-month-toolbar, .dashboard-page [data-patient-archive-month]') &&
          document.documentElement.scrollWidth <= innerWidth && performance.querySelectorAll('.dashboard-overview-card').length === 4 &&
          [...document.querySelectorAll('.nav-list [data-nav]')].map(node => node.dataset.nav).join(",") === "dashboard,records,patient-records,inventory";
      }, { theme, role });
      assert.equal(doctor, true, "Doctor sees only Clinic performance with the requested workspace " + width + "/" + theme + "/" + role);
      fs.writeFileSync(path.join(output, 'doctor-performance-' + role + '-' + width + '-' + theme + '.png'), (await win.webContents.capturePage()).toPNG());
    }
    await evaluate(() => {
      data.profile.accountType = "Staff"; window.__openOverviewDashboard("admin");
      data.inventory = []; data.supplies = []; data.medicalRecords = []; data.patients = []; data.staff = []; refreshDashboardBlocksInPlace();
      if ([...document.querySelectorAll(".metric-value")].some(node => node.textContent !== "0") || document.querySelector(".dashboard-donut-segment")) throw Error("Empty data must show zero totals and empty chart rings");
      if (!window.__monthlyActivityTotalsMatch() || document.querySelector('[data-dashboard-monthly-total]').dataset.totalCount !== '0') throw Error('Empty data must show zero combined activity totals');
    });
    await evaluate(() => { state.firebase = null; stopRealtimeSync(); clearTimeout(formDraftSaveTimer); });
    safeWrite(1, "PASS: Full examination names, normal-sized pies with exact status/percentage tooltips, monthly patient/form analytics and combined totals, no Today's form reviews, year/archive drilldown, live registration/year rollover, keyboard focus, 32 Admin/Staff layouts and 12 Doctor-only-performance layouts with the requested workspace. Synthetic data only; no live clinic writes.\nQA output: " + output + "\n");
  } finally { if (!win.isDestroyed()) win.destroy(); }
}).then(() => app.quit()).catch(error => { safeWrite(2, String(error.stack || error) + "\n"); app.exit(1); });
