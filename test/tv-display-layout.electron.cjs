"use strict";
// Read-only, offline rendering checks. All queue identities are synthetic.
const { app, BrowserWindow } = require("electron"), assert = require("node:assert/strict"), fs = require("node:fs"), path = require("node:path");
const { installTestLifecycle, safeWrite } = require("./electron-test-lifecycle.cjs");
installTestLifecycle(app); app.disableHardwareAcceleration();
const output = path.join(__dirname, "../out/tv-display-layout-qa"); fs.mkdirSync(output, { recursive: true });
app.whenReady().then(async () => {
  const win = new BrowserWindow({ show: false, width: 1366, height: 768, webPreferences: { sandbox: true, contextIsolation: true, nodeIntegration: false, backgroundThrottling: false, offscreen: true, partition: "tv-five-offline-" + process.pid } });
  win.webContents.session.webRequest.onBeforeRequest((details, done) => done({ cancel: !/^(file|data):/.test(details.url) }));
  const evaluate = (fn, value) => win.webContents.executeJavaScript("(" + fn.toString() + ")(" + JSON.stringify(value) + ")");
  const paint = () => new Promise(resolve => { win.webContents.once("paint", resolve); win.webContents.invalidate(); });
  const screenshot = async name => {
    await paint(); let shot;
    try { shot = await win.webContents.capturePage(undefined, { stayHidden: true }); }
    catch (error) { if (!String(error).includes("UnknownVizError")) throw error; await paint(); shot = await win.webContents.capturePage(undefined, { stayHidden: true }); }
    fs.writeFileSync(path.join(output, name + ".png"), shot.toPNG());
  };
  try {
    await win.loadFile(path.join(__dirname, "../src/index.html"));
    await win.webContents.insertCSS("*,*::before,*::after{transition:none!important;animation:none!important}");
    await evaluate(() => {
      document.querySelector("#introSplash")?.remove(); stopRealtimeSync(); scheduleRealtimePoll = () => {}; ensureFirebaseSession = async () => true;
      Object.assign(state, { screen: "app", role: "staff", page: "queue", queueView: "ongoing", subview: "list", filter: "ongoing", search: "", firebase: { uid: "synthetic-staff", desktopTwoFactor: true }, formDirty: false, pendingRemoteData: null, charts: [], chartMap: {}, tvDisplayOpen: false });
      Object.assign(data, { queue: [], appointments: [], patients: [], medicalRecords: [], notifications: [], auditLogs: [], inventory: [], transactions: [], staff: [], schedules: [], profile: { name: "Synthetic Staff" } });
      window.__tvFixture = (serving, called, waiting, long = false) => {
        const row = (kind, i, status) => ({ id: kind + i, queueNo: (kind === "S" ? "A" : kind === "C" ? "B" : "C") + "-" + String(i + 1).padStart(3, "0"), patientName: long && i === 1 ? "Synthetic Alexandra Long Patient Name For Layout Check" : "Synthetic Patient " + (i + 1), serviceName: "Clinic service", floor: ["1st Floor", "2nd Floor", "3rd Floor"][i % 3], room: "Room " + kind + i, status });
        data.queue = Array.from({ length: serving }, (_, i) => row("S", i, "in_consultation"))
          .concat(Array.from({ length: waiting }, (_, i) => row("W", i, "waiting")), Array.from({ length: called }, (_, i) => row("C", i, "called")));
        render(); updateClock();
      };
      render(); startDesktopIdleTimer({ verified: true }); showTvDisplay();
    });
    let scenarioCount = 0;
    for (const counts of [[0, 0, 0], [1, 0, 1], [5, 2, 5], [7, 3, 8]]) {
      const result = await evaluate(([serving, called, waiting]) => {
        window.__tvFixture(serving, called, waiting);
        return { serving: document.querySelectorAll(".tv-serving-item").length, called: document.querySelectorAll(".tv-called-item").length,
          waiting: document.querySelectorAll(".tv-waiting-section .waiting-item").length, total: data.queue.length,
          floors: [...document.querySelectorAll("[data-tv-floor]")].map(node => node.dataset.tvFloor) };
      }, counts);
      assert.equal(result.serving, counts[0]); assert.equal(result.called, counts[1]); assert.equal(result.waiting, counts[2]);
      assert.equal(result.total, counts.reduce((a, b) => a + b, 0));
      assert.deepEqual(result.floors, ["1st Floor", "2nd Floor", "3rd Floor"]);
      scenarioCount++;
    }
    assert.equal(await evaluate(() => {
      window.__tvFixture(1, 1, 1); const called = data.queue.find(row => row.id === "C0"); called.status = "in_consultation"; render();
      return !!document.querySelector('.tv-serving-list [data-tv-queue-id="C0"]') && !document.querySelector('.tv-called-item[data-tv-queue-id="C0"]');
    }), true, "Server-fed status updates move patients between panels on rerender");
    const rotation = await evaluate(() => {
      window.__tvFixture(7, 4, 13);
      const before = JSON.stringify(data.queue), seen = new Set();
      let limited = true;
      for (let page = 0; page < 6; page++) {
        updateTvQueuePages(tvQueuePageStartedAt + page * 10000);
        for (const list of document.querySelectorAll("[data-tv-page-size]")) {
          const shown = [...list.children].filter(node => node.hasAttribute("data-tv-queue-id") && !node.hidden);
          limited &&= shown.length <= Number(list.dataset.tvPageSize);
          shown.forEach(node => seen.add(node.dataset.tvQueueId));
        }
      }
      return { seen: seen.size, total: data.queue.length, unchanged: before === JSON.stringify(data.queue), limited };
    });
    assert.deepEqual(rotation, { seen: 24, total: 24, unchanged: true, limited: true }, "Automatic page rotation shows every patient without changing any queue record");
    assert.equal(await evaluate(() => {
      window.__tvFixture(1, 1, 1);
      Object.assign(data.queue.find(row => row.id === "S0"), { status: "waiting", journeyStatus: "transferred_to_next_service", floor: "3rd Floor", room: "Next department" });
      render();
      return !!document.querySelector('[data-tv-floor="3rd Floor"] .waiting-item[data-tv-queue-id="S0"]') && !document.querySelector('[data-tv-floor="1st Floor"] [data-tv-queue-id="S0"]');
    }), true, "Same ticket moves from the completed floor to the saved next destination");
    let layoutCount = 0;
    for (const [width, height, theme] of [[1920, 1080, "light"], [1366, 768, "light"], [1280, 720, "light"], [1024, 768, "light"], [1366, 768, "dark"], [860, 900, "light"], [390, 844, "light"]]) {
      win.setContentSize(width, height);
      const geometry = await evaluate(({ theme }) => {
        state.theme = theme; document.documentElement.dataset.theme = theme; window.__tvFixture(5, 2, 5, true);
        const root = document.querySelector(".tv-display"), grid = root.querySelector(".tv-grid"); grid.scrollTop = 0;
        const panels = [...grid.children].map(panel => {
          const box = panel.getBoundingClientRect();
          return { width: box.width, height: box.height, bottom: box.bottom,
            fits: panel.scrollWidth <= panel.clientWidth && panel.scrollHeight <= panel.clientHeight,
            childrenFit: [...panel.querySelectorAll(".tv-serving-item, .waiting-item, .tv-called-item")].filter(card => !card.hidden).every(card => {
              const rect = card.getBoundingClientRect(); return card.scrollWidth <= card.clientWidth && rect.left >= box.left && rect.right <= box.right;
            }) };
        });
        const listsAccessible = [...root.querySelectorAll(".tv-floor-body")].every(list => list.scrollWidth <= list.clientWidth &&
          (list.scrollHeight <= list.clientHeight || ["auto", "scroll"].includes(getComputedStyle(list).overflowY)));
        const header = root.querySelector(".tv-top").getBoundingClientRect(), exit = root.querySelector("[data-exit-tv]").getBoundingClientRect(), date = root.querySelector("#tvDate").getBoundingClientRect(), clock = root.querySelector("#tvClock").getBoundingClientRect(), brand = root.querySelector(".tv-brand-logo").getBoundingClientRect();
        return { viewport: [innerWidth, innerHeight], rootFits: root.scrollWidth <= root.clientWidth && root.scrollHeight <= root.clientHeight, gridFits: grid.scrollWidth <= grid.clientWidth,
          headerFits: brand.left >= header.left && date.right <= header.right && exit.right <= header.right && brand.right < exit.left && (clock.right <= date.left || clock.bottom <= date.top) && !!root.querySelector("#tvClock").textContent && !!root.querySelector("#tvDate").textContent,
          panels, listsAccessible, noTvScroll: [...root.querySelectorAll(".tv-floor-body")].every(node => node.scrollHeight <= node.clientHeight),
          circles: [...root.querySelectorAll(".tv-serving-number")].every(node => getComputedStyle(node).borderRadius === "50%"),
          floorLayout: root.querySelectorAll(".tv-floor-panel").length === 3 && !root.querySelector(".tv-next"), verticalScroll: grid.scrollHeight > grid.clientHeight };
      }, { theme });
      const label = width + "x" + height + "-" + theme;
      await screenshot("tv-floors-" + label);
      assert.equal(geometry.rootFits, true, "TV root fits " + label); assert.equal(geometry.gridFits, true, "No horizontal list scrolling " + label); assert.equal(geometry.headerFits, true, "Logo, clock, date and X fit " + label);
      assert.equal(geometry.floorLayout, true, "Three independent floor panels " + label);
      assert.equal(geometry.circles, true, "Circular serving tickets " + label);
      assert.equal(geometry.listsAccessible, true, "Long lists remain scrollable " + label);
      for (const panel of geometry.panels) { assert.equal(panel.fits, true, "Panel fits " + label); assert.equal(panel.childrenFit, true, "Row contents fit " + label); }
      if (width >= 1024) {
        assert.equal(geometry.noTvScroll, true, "TV pages fit without manual scrolling " + label);
        assert.ok(Math.abs(geometry.panels[0].width - geometry.panels[1].width) < 2, "Equal floor panel widths " + label);
        assert.equal(geometry.verticalScroll, false, "All three panels visible without scrolling " + label);
        assert.ok(geometry.panels.every(panel => panel.bottom < height), "All panels fit screen " + label);
      } else assert.equal(geometry.verticalScroll, true, "Small screens retain accessible vertical scrolling " + label);
      layoutCount++;
    }
    await evaluate(() => { state.firebase = null; stopRealtimeSync(); clearTimeout(formDraftSaveTimer); resetTvExitControls(); });
    safeWrite(1, `PASS: Floor-by-floor TV, ${scenarioCount} queue-count scenarios, live status movement and ${layoutCount} actual Electron layouts. Called patients, circular serving tickets, complete waiting lists and no live network/data.\nQA output: ${output}\n`);
  } finally { if (!win.isDestroyed()) win.destroy(); }
}).then(() => app.quit()).catch(error => { safeWrite(2, String(error.stack || error) + "\n"); app.exit(1); });
