"use strict";
const { app, BrowserWindow } = require("electron"), assert = require("node:assert/strict"), fs = require("node:fs"), path = require("node:path");
const { installTestLifecycle, safeWrite } = require("./electron-test-lifecycle.cjs");
installTestLifecycle(app); app.disableHardwareAcceleration();
const output = path.join(__dirname, "../out/tv-display-layout-qa"); fs.mkdirSync(output, { recursive: true });
app.whenReady().then(async () => {
  const win = new BrowserWindow({ show: false, width: 1366, height: 768, webPreferences: { sandbox: true, contextIsolation: true, nodeIntegration: false, backgroundThrottling: false, offscreen: true, partition: "tv-called-offline-" + process.pid } });
  win.webContents.session.webRequest.onBeforeRequest((details, done) => done({ cancel: !/^(file|data):/.test(details.url) }));
  const evaluate = (fn, value) => win.webContents.executeJavaScript("(" + fn.toString() + ")(" + JSON.stringify(value) + ")");
  const screenshot = async name => {
    await new Promise(resolve => setTimeout(resolve, 120));
    await new Promise(resolve => { win.webContents.once("paint", resolve); win.webContents.invalidate(); });
    fs.writeFileSync(path.join(output, name + ".png"), (await win.webContents.capturePage(undefined, { stayHidden: true })).toPNG());
  };
  try {
    await win.loadFile(path.join(__dirname, "../src/index.html"));
    const motionOverride = await win.webContents.insertCSS("*,*::before,*::after{transition:none!important;animation:none!important}");
    await evaluate(() => {
      document.querySelector("#introSplash")?.remove(); stopRealtimeSync(); scheduleRealtimePoll = () => {}; ensureFirebaseSession = async () => true;
      window.__tvNow = Date.now(); window.__tvShift = 0; Date.now = () => window.__tvNow + window.__tvShift;
      Object.assign(state, { screen: "app", role: "staff", page: "queue", queueView: "ongoing", subview: "list", filter: "ongoing", search: "", firebase: { uid: "synthetic-staff", desktopTwoFactor: true }, formDirty: false, pendingRemoteData: null, charts: [], chartMap: {}, tvDisplayOpen: false });
      Object.assign(data, { queue: [], appointments: [], patients: [], medicalRecords: [], notifications: [], auditLogs: [], inventory: [], transactions: [], staff: [], schedules: [], profile: { name: "Synthetic Staff" } });
      window.__tvFixture = (called, waiting, serving = 2) => {
        const row = (kind, i, status) => ({ id: kind + i, queueNo: kind + "-" + String(i + 1).padStart(3, "0"), patientName: "Synthetic Private Patient " + i, serviceName: "Confidential Service " + i,
          floor: ["1st Floor", "2nd Floor", "3rd Floor"][i % 3], room: i === 1 ? "Room 201 - North wing" : "Room " + (i + 101), status, updatedAt: Date.now() });
        data.queue = Array.from({ length: called }, (_, i) => row("C", i, "called"))
          .concat(Array.from({ length: waiting }, (_, i) => row("W", i, "waiting")), Array.from({ length: serving }, (_, i) => row("S", i, "in_consultation")));
        tvCalledDisplay.select([], state.firebase.uid); render(); updateClock();
      };
      render(); startDesktopIdleTimer({ verified: true }); showTvDisplay();
    });
    let layouts = 0;
    for (const [width, height, theme] of [[1920,1080,"light"],[1366,768,"light"],[1280,720,"light"],[1280,600,"light"],[1024,768,"light"],[1366,768,"dark"],[860,900,"light"],[390,844,"light"]]) {
      win.setContentSize(width, height);
      const result = await evaluate(theme => {
        window.__tvFixture(15, 15); document.documentElement.dataset.theme = theme;
        const root = document.querySelector(".tv-display"), content = root.querySelector(".tv-content"), grid = root.querySelector(".tv-queue-grid"), panels = [...grid.children], offers = root.querySelector('.tv-offers');
        const fits = node => node.scrollWidth <= node.clientWidth + 1 && node.scrollHeight <= node.clientHeight + 1;
        const date = root.querySelector("#tvDate").getBoundingClientRect(), clock = root.querySelector("#tvClock").getBoundingClientRect();
        const geometry = panels.map(panel => {
          const box = panel.getBoundingClientRect(), list = panel.querySelector(".tv-queue-list"), cards = [...list.querySelectorAll("[data-tv-queue-id]")];
          return { width: box.width, height: box.height, top: box.top, count: cards.length, capacity: Number(list.dataset.tvPageSize), vertical: cards.every((card, index) => !index || Math.abs(card.getBoundingClientRect().left - cards[index - 1].getBoundingClientRect().left) < 1 && card.getBoundingClientRect().top >= cards[index - 1].getBoundingClientRect().bottom), fits: fits(panel) && fits(list), cardsFit: cards.every(card => {
            const rect = card.getBoundingClientRect(), listBox = list.getBoundingClientRect();
            return fits(card) && [...card.children].every(fits) && rect.left >= listBox.left && rect.right <= listBox.right + 1 && rect.bottom <= listBox.bottom + 1;
          }) };
        });
        const queueBox = grid.getBoundingClientRect(), offerBox = offers.getBoundingClientRect(), contentBox = content.getBoundingClientRect(), frame = offers.querySelector('.tv-offer-frame'), frameBox = frame.getBoundingClientRect();
        return { fits: fits(root) && fits(content) && fits(grid), noServing: !root.querySelector(".tv-serving-section, .tv-serving-list") && !/Serving|being served/.test(root.textContent),
          private: !/Synthetic Private|Confidential Service|Provider/.test(root.outerHTML), geometry,
          positions: innerWidth > 900 ? queueBox.right < offerBox.left && Math.abs(queueBox.top - offerBox.top) < 1 && Math.abs(queueBox.height - offerBox.height) < 1 && Math.abs(queueBox.left - contentBox.left) < 1 : queueBox.bottom < offerBox.top && Math.abs(queueBox.left - offerBox.left) < 1,
          offers: fits(offers) && offers.querySelectorAll('[data-tv-offer]').length === 3 && [...offers.querySelectorAll('img')].every(img => { const box = img.getBoundingClientRect(); return getComputedStyle(img).objectFit === 'contain' && box.left >= offerBox.left && box.right <= offerBox.right && box.top >= offerBox.top && box.bottom <= offerBox.bottom; }),
          offerFrame: fits(frame) && getComputedStyle(frame).borderTopWidth === '0px' && getComputedStyle(offers).borderTopWidth === '0px' && Math.abs(frameBox.width / frameBox.height - .8) < .005 && (innerWidth > 900 ? Math.abs(frameBox.left - queueBox.right - 10) < 1 : Math.abs(frameBox.left + frameBox.width / 2 - offerBox.left - offerBox.width / 2) < 1) && Math.abs(frameBox.top + frameBox.height / 2 - offerBox.top - offerBox.height / 2) < 1 && [...frame.querySelectorAll('.tv-offer-slide')].every(slide => { const box = slide.getBoundingClientRect(), dx = new DOMMatrixReadOnly(getComputedStyle(slide).transform).m41; return Math.abs(box.left - dx - frameBox.left - (frameBox.right - box.right + dx)) < 1 && Math.abs(box.top - frameBox.top - (frameBox.bottom - box.bottom)) < 1; }),
          dateBelow: clock.bottom <= date.top && Math.abs(clock.left + clock.width / 2 - date.left - date.width / 2) < 1,
          outline: [...root.querySelectorAll(".tv-panel, .tv-queue-ticket, .tv-ticker")].every(node => getComputedStyle(node).backgroundColor === "rgba(0, 0, 0, 0)"),
          footer: (() => { const node = root.querySelector('.tv-ticker'), box = node?.getBoundingClientRect(); return !!box && node.textContent === 'Wait for your number to be called. Proceed to the floor and room shown.' && fits(node) && box.top >= content.getBoundingClientRect().bottom && box.bottom <= innerHeight; })(),
          destination: [...root.querySelectorAll(".tv-ticket-destination")].every(node => node.children.length === 2 && node.textContent.includes("Floor") && node.textContent.includes("Room")) };
      }, theme);
      const label = width + "x" + height + "-" + theme;
      await screenshot("tv-called-waiting-" + label);
      for (const key of ["fits", "noServing", "private", "positions", "offers", "offerFrame", "dateBelow", "outline", "destination"]) assert.equal(result[key], true, key + " " + label);
      assert.equal(result.footer, true, "Bottom instruction fits below both panels " + label); assert.equal(result.geometry.length, 2);
      assert.ok(Math.abs(result.geometry[0].height - result.geometry[1].height) < 2, "Even panel heights " + label);
      assert.ok(Math.abs(result.geometry[0].width - result.geometry[1].width) < 2, "Even panel widths " + label);
      for (const panel of result.geometry) { assert.equal(panel.fits, true, "Panel fits " + label); assert.equal(panel.vertical, true, "Tickets run downward in one column " + label); assert.equal(panel.cardsFit, true, "Ticket text fits " + label); assert.equal(panel.count, panel.capacity); assert.ok(panel.count <= 15 && panel.capacity <= 15 && panel.count > 0); }
      layouts++;
    }
    win.setContentSize(1366, 768);
    const flow = await evaluate(() => {
      window.__tvFixture(0, 15, 0); const row = data.queue[0];
      const initial = document.querySelector('[data-tv-kind="waiting"] [data-tv-queue-id="W0"]') !== null;
      row.status = "called"; row.updatedAt = Date.now(); render();
      const moved = !!document.querySelector('[data-tv-kind="called"] [data-tv-queue-id="W0"]') && !document.querySelector('[data-tv-kind="waiting"] [data-tv-queue-id="W0"]');
      const before = JSON.stringify(data.queue);
      window.__tvShift += 59999; updateTvQueuePages();
      const untilMinute = !!document.querySelector('[data-tv-kind="called"] [data-tv-queue-id="W0"]');
      window.__tvShift += 1; updateTvQueuePages();
      const expired = !document.querySelector('[data-tv-queue-id="W0"]');
      const ongoing = queueRowsForView("ongoing").some(item => item.id === row.id), history = queueRowsForView("history").some(item => item.id === row.id);
      const unmodified = before === JSON.stringify(data.queue) && row.status === "called";
      render(); const noReappearance = !document.querySelector('.tv-display [data-tv-queue-id="W0"]');
      row.status = "completed"; row.completedAt = new Date().toISOString(); render();
      return { initial, moved, untilMinute, expired, ongoing, history, unmodified, noReappearance,
        completedHistory: queueRowsForView("history").some(item => item.id === row.id), completedOngoing: queueRowsForView("ongoing").some(item => item.id === row.id) };
    });
    assert.deepEqual(flow, { initial:true, moved:true, untilMinute:true, expired:true, ongoing:true, history:false, unmodified:true, noReappearance:true, completedHistory:true, completedOngoing:false }, "One-minute TV expiry leaves Ongoing untouched; only staff completion reaches History");
    for (const [width,height] of [[1366,768],[390,844]]) {
      win.setContentSize(width,height);
      const rotation = await evaluate(() => {
        window.__tvFixture(0, 47, 0); const before = JSON.stringify(data.queue), seen = new Set();
        const start = Date.now(); let limit = true;
        for (let tick = 0; tick < 24; tick++) {
          // Advance the page clock only; no server or queue state changes.
          tvQueuePageStartedAt = start - tick * 10000; updateTvQueuePages(start);
          const list = document.querySelector('[data-tv-kind="waiting"] .tv-queue-list');
          const cards = [...list.querySelectorAll('[data-tv-queue-id]')]; limit &&= cards.length <= 15;
          cards.forEach(card => seen.add(card.dataset.tvQueueId));
        }
        return { seen:seen.size, limit, unchanged:before === JSON.stringify(data.queue) };
      });
      assert.deepEqual(rotation, { seen:47, limit:true, unchanged:true }, "Overflow tickets remain accessible without admitting/finishing anyone " + width);
    }
    const offerRotation = await evaluate(() => {
      window.__tvFixture(0, 0, 0); const start = Date.now(); tvQueuePageStartedAt = start;
      const active = elapsed => { updateTvQueuePages(start + elapsed); return [...document.querySelectorAll('[data-tv-offer].is-active')].map(node => node.dataset.tvOffer); };
      const sequence = [0,9999,10000,19999,20000,29999,30000].map(active);
      updateTvQueuePages(start + 20000); const node = document.querySelector('[data-tv-offer="3"]');
      window.__tvShift += 20000; render();
      return { sequence, preserved: document.querySelector('[data-tv-offer="3"]') === node && node.classList.contains('is-active'), loaded: [...document.querySelectorAll('[data-tv-offer] img')].every(img => img.complete && img.naturalWidth > 0), accessible: [...document.querySelectorAll('[data-tv-offer]')].every(node => node.getAttribute('aria-hidden') === String(!node.classList.contains('is-active'))) };
    });
    assert.deepEqual(offerRotation, { sequence:[['1'],['1'],['2'],['2'],['3'],['3'],['1']], preserved:true, loaded:true, accessible:true }, 'Local offers rotate 1/2/3 every exact 10 seconds and polling never resets the carousel');
    await win.webContents.removeInsertedCSS(motionOverride);
    win.setContentSize(1366, 768);
    await evaluate(() => { window.__tvFixture(0, 0, 0); window.__tvFixture(1, 2, 0); });
    await new Promise(resolve => setTimeout(resolve, 650));
    const movement = await evaluate(() => {
      window.__tvRoot = document.querySelector('.tv-display');
      window.__tvUnchangedCalled = document.querySelector('[data-tv-kind="called"] [data-tv-queue-id="C0"]');
      window.__tvUnchangedWaiting = document.querySelector('[data-tv-kind="waiting"] [data-tv-queue-id="W1"]');
      data.queue.find(row => row.id === 'W0').status = 'called'; render();
      window.__tvMoved = document.querySelector('[data-tv-kind="called"] [data-tv-queue-id="W0"]');
      window.__tvEntryAnimation = window.__tvMoved.getAnimations()[0];
      render(); updateClock();
      return { root: document.querySelector('.tv-display') === window.__tvRoot,
        calledKept: document.querySelector('[data-tv-kind="called"] [data-tv-queue-id="C0"]') === window.__tvUnchangedCalled,
        waitingKept: document.querySelector('[data-tv-kind="waiting"] [data-tv-queue-id="W1"]') === window.__tvUnchangedWaiting,
        moved: !!window.__tvMoved && !document.querySelector('[data-tv-kind="waiting"] [data-tv-queue-id="W0"]'),
        animation: window.__tvEntryAnimation?.animationName === 'tv-ticket-arrive',
        stable: window.__tvMoved.getAnimations()[0] === window.__tvEntryAnimation };
    });
    assert.deepEqual(movement, {root:true,calledKept:true,waitingKept:true,moved:true,animation:true,stable:true}, 'Moving to Called animates the full ticket without flashing existing rows or restarting on redraw');
    await new Promise(resolve => setTimeout(resolve, 120));
    assert.equal(await evaluate(() => { const style = getComputedStyle(window.__tvMoved); return Number(style.opacity) > 0 && Number(style.opacity) < 1 && new DOMMatrixReadOnly(style.transform).m41 < 0; }), true, 'Called ticket fades in smoothly from the left');
    await new Promise(resolve => setTimeout(resolve, 500));
    assert.equal(await evaluate(() => { const style = getComputedStyle(window.__tvMoved); return style.opacity === '1' && new DOMMatrixReadOnly(style.transform).m41 === 0; }), true, 'Called ticket settles at full opacity in its final position');
    await evaluate(() => { data.queue.push({id:'W99',queueNo:'W-099',status:'waiting',floor:'3rd Floor',room:'Room 301'}); render(); window.__tvNewWaiting = document.querySelector('[data-tv-queue-id="W99"]'); });
    await new Promise(resolve => setTimeout(resolve, 130));
    assert.equal(await evaluate(() => { const node = window.__tvNewWaiting, style = getComputedStyle(node); return node.getAnimations()[0]?.animationName === 'tv-ticket-arrive' && Number(style.opacity) > 0 && Number(style.opacity) < 1 && new DOMMatrixReadOnly(style.transform).m41 < 0; }), true, 'New Waiting tickets use the same full-card fade/slide effect');
    await screenshot('tv-vertical-motion');
    await evaluate(() => { tvQueuePageStartedAt = Date.now(); updateTvQueuePages(); });
    await new Promise(resolve => setTimeout(resolve, 700));
    await evaluate(() => { window.__tvShift += 10000; updateTvQueuePages(); });
    await new Promise(resolve => setTimeout(resolve, 180));
    assert.equal(await evaluate(() => { const node = document.querySelector('[data-tv-offer="2"]'), style = getComputedStyle(node), previous = getComputedStyle(document.querySelector('[data-tv-offer="1"]')); return node.classList.contains('is-active') && Number(style.opacity) > 0 && Number(style.opacity) < 1 && Number(previous.opacity) > 0 && Number(previous.opacity) < 1; }), true, 'Offer transitions crossfade smoothly without a blank frame');
    await new Promise(resolve => setTimeout(resolve, 700));
    assert.equal(await evaluate(() => getComputedStyle(document.querySelector('[data-tv-offer="2"]')).opacity === '1' && getComputedStyle(document.querySelector('[data-tv-offer="1"]')).opacity === '0'), true, 'Offer transition settles on the next poster');
    await screenshot('tv-offer-two');
    win.webContents.debugger.attach('1.3');
    await win.webContents.debugger.sendCommand('Emulation.setEmulatedMedia', { features: [{ name:'prefers-reduced-motion',value:'reduce' }] });
    assert.equal(await evaluate(() => { data.queue.push({id:'W100',queueNo:'W-100',status:'waiting',floor:'1st Floor',room:'Room 102'}); render(); const node = document.querySelector('[data-tv-queue-id="W100"]'); return matchMedia('(prefers-reduced-motion: reduce)').matches && node.getAnimations().length === 0 && getComputedStyle(node).opacity === '1'; }), true, 'Reduced motion disables ticket animations without hiding entries');
    assert.equal(await evaluate(() => { window.__tvShift += 10000; updateTvQueuePages(); const node = document.querySelector('[data-tv-offer].is-active'); return node.dataset.tvOffer === '3' && node.getAnimations().length === 0 && getComputedStyle(node).opacity === '1'; }), true, 'Reduced motion switches offers without animation');
    win.webContents.debugger.detach();
    await evaluate(() => { state.firebase = null; stopRealtimeSync(); clearTimeout(formDraftSaveTimer); resetTvExitControls(); });
    safeWrite(1, `PASS: Even left-side Called/Waiting panels, local offers on the right, exact 10-second offer rotation/crossfade, native ticket effects, stable rows across redraws, reduced motion, 15-ticket limits, one-minute expiry, history separation, privacy and ${layouts} layouts. Offline synthetic records only.\nQA output: ${output}\n`);
  } finally { if (!win.isDestroyed()) win.destroy(); }
}).then(() => app.quit()).catch(error => { safeWrite(2, String(error.stack || error) + "\n"); app.exit(1); });
