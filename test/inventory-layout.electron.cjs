"use strict";
const { app, BrowserWindow } = require("electron"), assert = require("node:assert/strict"), fs = require("node:fs"), path = require("node:path");
const { installTestLifecycle, safeWrite } = require("./electron-test-lifecycle.cjs");
const { SAMPLE_DETAILS } = require("../backend/scripts/complete-sample-medicine-details");
const { buildWorkbook, createPdf } = require("../inventory-stock-export");
installTestLifecycle(app); app.disableHardwareAcceleration();
const output = path.join(__dirname, "../out/inventory-layout-qa"); fs.mkdirSync(output, { recursive: true });
app.whenReady().then(async () => {
  const win = new BrowserWindow({ show: false, width: 1600, height: 1000, webPreferences: {
    sandbox: true, contextIsolation: true, nodeIntegration: false, backgroundThrottling: false, offscreen: true, partition: "inventory-offline-" + process.pid
  } });
  win.webContents.session.webRequest.onBeforeRequest((details, done) => done({ cancel: !/^(file|data):/.test(details.url) }));
  win.webContents.on("console-message", event => { if (event.level === "error") safeWrite(2, "Inventory QA renderer: " + event.message + "\n"); });
  const evaluate = (fn, value) => win.webContents.executeJavaScript("(" + fn.toString() + ")(" + JSON.stringify(value) + ")");
  const capture = async filename => {
    await win.webContents.executeJavaScript('new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve)))');
    await new Promise(resolve=>setTimeout(resolve,180));
    fs.writeFileSync(path.join(output,filename),(await win.webContents.capturePage()).toPNG());
  };
  try {
    await win.loadFile(path.join(__dirname, "../src/index.html"));
    await win.webContents.insertCSS("*,*::before,*::after{transition:none!important;animation:none!important;scroll-behavior:auto!important}");
    await evaluate(samples => {
      document.querySelector("#introSplash")?.remove(); stopRealtimeSync(); scheduleRealtimePoll = () => {};
      renewSecureDesktopSession = async () => {}; loadFirebaseData = async () => false;
      ensureFirebaseSession = async () => true;
      window.__samples = samples; window.__saves = 0; window.__notices = [];
      saveLocalData = () => { window.__saves++; return true; }; firebaseSyncPaused = () => true;
      markFormDraftCommitted = () => {}; toast = (...args) => window.__notices.push(args);
      window.__prepareInventory = (role = "admin") => {
        closeModal({ preserveDraft: false });
        if (state.inventoryStockAction) cancelInventoryStockAction({ force: true }); closeModal(); Object.assign(state, { screen: "app", page: "inventory", inventoryView: "medicine", role, filter: "all", subview: "list", search: "", selectedId: null,
          formDirty: false, charts: [], chartMap: {}, pendingRemoteData: null, syncGeneration: 1,
          firebase: { uid: "synthetic-" + role, idToken: "synthetic-token", expiresAt: Date.now() + 3600000 } });
        Object.assign(data, { inventory: structuredClone(window.__samples), supplies: [], patients: [], queue: [], services: [], appointments: [], medicalRecords: [], staff: [],
          schedules: [], transactions: [], auditLogs: [], notifications: [], profile: { name: "Synthetic Staff" }, adminProfile: { name: "Synthetic Admin" } });
        window.__stockServer = structuredClone(data.inventory); window.__stockReceipts = new Map(); window.__stockCalls = []; window.__stockFailure = false;
        render();
      };
      AlphaFirebase.updateInventoryStock = async (_token, id, input) => {
        window.__stockCalls.push({ id, ...input });
        if (window.__stockFailure) throw Error("Synthetic stock save failure");
        if (window.__stockPause) await new Promise(resolve => { window.__stockResume = resolve; });
        const item = window.__stockServer.find(row => row.id === id);
        if (window.__stockReceipts.has(input.requestId)) return { ...window.__stockReceipts.get(input.requestId), item: { ...item } };
        const change = input.mode === "add" ? input.quantity : -input.quantity;
        if (item.stock + change < 0) throw Error("Not enough stock");
        item.stock += change;
        const result = { ok: true, item: { ...item }, transaction: { id: "transaction_" + input.requestId, requestId: input.requestId, medicineId: id, medicine: item.name, quantity: change, type: input.mode === "add" ? "restock" : "removed" } };
        window.__stockReceipts.set(input.requestId, result); return result;
      };
      window.__prepareInventory();
      AlphaFirebase.saveMedicineItem = async (_token, id, patch) => ({ ok: true, item: { ...data.inventory.find(row => row.id === id), ...patch, id } });
      AlphaFirebase.createMedicineItem = async (_token, requestId, patch) => ({ ok: true, requestId, item: { id: 'MED-006', ...patch } });
    }, Object.values(SAMPLE_DETAILS));
    if (process.argv.includes('--manage-only')) {
      const lifecycleChecks = await evaluate(require('./inventory-lifecycle-renderer.cjs'));
      safeWrite(1, 'PASS: ' + lifecycleChecks + ' inventory lifecycle checks, including explicit and saved-type Doctor deletion.\n');
      for (const width of [1280, 390]) for (const theme of ['light', 'dark']) for (const role of ['admin', 'staff', 'doctor', 'saved-doctor']) for (const kind of ['medicine', 'supply']) {
        win.setContentSize(width, width === 390 ? 844 : 720);
        const geometry = await evaluate(async ({ role, kind, theme }) => {
          window.__prepareInventory(role === 'saved-doctor' ? 'staff' : role);
          if (role === 'saved-doctor') data.profile.accountType = 'Doctor';
          if (kind === 'supply') data.supplies = [{ id: 'SUP-0042', name: 'Synthetic gauze', unit: 'Boxes', category: 'First aid', stock: 12, reorder: 3, supplier: 'Synthetic supplier', location: 'Cabinet A, second shelf' }];
          document.documentElement.dataset.theme = theme;
          openInventoryView(kind === 'supply' ? 'supplies' : 'medicine');
          document.querySelector(kind === 'supply' ? '[data-supply-manage]' : '[data-inventory-view]').click();
          await document.fonts.ready; await new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)));
          const modal = document.querySelector('.inventory-detail-modal'), body = modal.querySelector('.modal-body'), rect = modal.getBoundingClientRect();
          const boxes = [...modal.querySelectorAll('.info-block')].map(box => box.getBoundingClientRect());
          const controls = [...modal.querySelectorAll('.modal-footer button')];
          modal.parentElement.scrollTop = modal.parentElement.scrollHeight;
          const reachable = controls.at(-1).getBoundingClientRect().bottom <= innerHeight + 1;
          modal.parentElement.scrollTop = 0;
          return {
            fits: rect.left >= 0 && rect.right <= innerWidth + 1 && modal.scrollWidth <= modal.clientWidth + 1 && reachable,
            even: boxes.length === 3 && boxes.every(box => Math.abs(box.width - boxes[0].width) < 1 && Math.abs(box.height - boxes[0].height) < 1),
            noInnerScroll: body.scrollHeight <= body.clientHeight + 1 && getComputedStyle(body).overflowY === 'visible',
            icons: controls.every(button => { const icon = getComputedStyle(button, '::before'); return icon.content === '\"\"' && icon.maskImage !== 'none' && parseFloat(icon.width) === 14 && button.scrollWidth <= button.clientWidth + 1; }),
            deleteAllowed: Boolean(modal.querySelector('[data-inventory-delete], [data-supply-delete]')) === (role !== 'staff'),
            editAllowed: Boolean(modal.querySelector('[data-inventory-edit], [data-supply-edit]')) === (role === 'admin'),
            labels: [...modal.querySelectorAll('.info-row')].every(row => row.querySelector('span')?.textContent.trim() && row.querySelector('strong')?.textContent.trim()),
          };
        }, { role, kind, theme });
        if (Object.values(geometry).some(value => !value)) await capture('manage-debug-' + width + '-' + theme + '-' + role + '-' + kind + '.png');
        assert.ok(Object.values(geometry).every(Boolean), 'Manage layout ' + width + '/' + theme + '/' + role + '/' + kind + ': ' + JSON.stringify(geometry));
        if (role === 'saved-doctor' && theme === 'light') await capture('doctor-manage-' + kind + '-' + width + '.png');
      }
      safeWrite(1, 'PASS: 32 Manage Medicine/Supply layouts with labeled icons, equal information boxes and Doctor permissions.\n');
      app.exit(0); return;
    }
    for (const [width, height] of [[1600, 844], [1240, 844], [1024, 844], [860, 620], [390, 620]]) for (const theme of ["light", "dark"]) for (const kind of ["medicine", "supply"]) {
      win.setContentSize(width, height);
      const scrollChecks = await evaluate(async ({ theme, kind }) => {
        window.__prepareInventory(theme === "dark" ? "staff" : "admin");
        const supplies = kind === "supply", collection = supplies ? "supplies" : "inventory";
        data[collection] = Array.from({ length: 45 }, (_, index) => ({
          id: (supplies ? "SUP-" : "MED-") + String(index + 1).padStart(4, "0"),
          name: (supplies ? "Supply " : "Medicine ") + String(index + 1).padStart(3, "0") + (index === 0 ? " with a long descriptive inventory name" : ""),
          generic: "Synthetic generic", category: "Test category", unit: supplies ? "Boxes" : "Tablets",
          stock: 12, reorder: 3, expiry: "2030-12-31", supplier: index === 0 ? "Synthetic supplier with a long company name" : "Synthetic supplier", location: index === 0 ? "Cabinet A, shelf two, clinic supply storage" : "Cabinet A",
        }));
        const before = JSON.stringify(data[collection]);
        state.inventoryView = supplies ? "supplies" : "medicine"; document.documentElement.dataset.theme = theme;
        renderAtWorkspaceTop(); await document.fonts.ready;
        const frame = () => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)));
        await frame();
        const area = document.querySelector(supplies ? ".supply-table-card .table-scroll" : ".inventory-table-card .table-scroll");
        area.scrollIntoView({ block: "nearest", behavior: "instant" }); area.focus({ preventScroll: true }); await frame();
        const style = getComputedStyle(area), headers = [...area.querySelectorAll("thead th")];
        const hasHeaders = getComputedStyle(area.querySelector("thead")).display !== "none";
        const firstRow = area.querySelector("tbody tr"), firstCell = firstRow.querySelector("td");
        const layout = {
          width: area.getBoundingClientRect().width, height: area.getBoundingClientRect().height,
          hasHeaders, headerHeight: hasHeaders ? area.querySelector("thead").getBoundingClientRect().height : 0,
          rowHeight: hasHeaders ? firstRow.getBoundingClientRect().height : 0,
          cellPadding: getComputedStyle(firstCell).padding,
          manageHeight: area.querySelector("button").getBoundingClientRect().height,
          manageWidth: area.querySelector("button").getBoundingClientRect().width,
        };
        if (!supplies) window.__medicineListLayout = layout;
        const medicineLayout = window.__medicineListLayout;
        const headerTops = headers.map(header => header.getBoundingClientRect().top - area.getBoundingClientRect().top);
        const main = document.querySelector(".app-main"), page = document.querySelector("#pageContent");
        const fixedControls = page.querySelectorAll(".inventory-metrics, .inventory-section-head, .toolbar");
        const controlsTops = Array.from(fixedControls, control => control.getBoundingClientRect().top);
        const toolbarBottom = page.querySelector(".toolbar").getBoundingClientRect().bottom;
        const pageInset = parseFloat(getComputedStyle(page).paddingBottom);
        area.scrollTop = Math.round((area.scrollHeight - area.clientHeight) / 2); await frame();
        const staysPinned = !hasHeaders || headers.every((header, index) => getComputedStyle(header).position === "sticky" && Math.abs(header.getBoundingClientRect().top - area.getBoundingClientRect().top - headerTops[index]) < 1);
        const moves = area.scrollTop > 0 && area.scrollHeight > area.clientHeight;
        area.scrollTop = area.scrollHeight; await frame();
        const buttons = [...area.querySelectorAll(supplies ? "[data-supply-manage]" : "[data-inventory-view]")];
        const last = buttons.at(-1), buttonBox = last.getBoundingClientRect(), box = area.getBoundingClientRect();
        const reachable = buttonBox.top >= box.top && buttonBox.bottom <= box.bottom && buttonBox.left >= box.left && buttonBox.right <= box.right;
        const results = {
          fillsRemainingSpace: style.overflowY === "auto" && moves && area.clientHeight >= 100 && box.top >= toolbarBottom && Math.abs(box.bottom + pageInset - innerHeight) < 3,
          visibleTrack: style.scrollbarWidth === "auto" && style.scrollbarGutter === "stable",
          keyboardAccess: area.tabIndex === 0 && document.activeElement === area,
          pinnedHeaders: staysPinned,
          independentScroll: [document.scrollingElement, main, page].every(node => node.scrollTop === 0 && node.scrollHeight <= node.clientHeight + 1) && Array.from(fixedControls).every((control, index) => Math.abs(control.getBoundingClientRect().top - controlsTops[index]) < 1),
          allRows: buttons.length === 45 && reachable,
          reseededIdColumn: !area.querySelector('.record-row-number') && [...area.querySelectorAll('tbody .inventory-id-cell strong, tbody .supply-id-cell strong')].every((cell, index) => cell.textContent === (supplies ? 'SUP ' : 'MED-') + String(index + 1).padStart(3, '0')) && area.querySelectorAll('tbody .inventory-id-cell, tbody .supply-id-cell').length === 45,
          cleanManageControls: buttons.every(button => button.closest('td').textContent.trim() === 'Manage' && button.parentElement.classList.contains('actions')),
          cleanSupplyStatus: !supplies || [...area.querySelectorAll('.supply-status-cell')].every(cell => cell.textContent.trim() === 'In Stock' && cell.children.length === 1 && cell.firstElementChild.classList.contains('supply-status-control')),
          rowEdgeDividers: !supplies || !hasHeaders || [...area.querySelectorAll('.supply-status-cell, .supply-actions-cell')].every(cell => getComputedStyle(cell).borderBottomWidth === '0px'),
          noSidewaysOverflow: area.scrollWidth <= area.clientWidth + 1 && document.documentElement.scrollWidth <= innerWidth + 1,
          matchingMedicineLayout: !supplies || Object.entries(layout).every(([key, value]) => typeof value === "number" ? Math.abs(value - medicineLayout[key]) <= 1 : value === medicineLayout[key]),
          consistentRows: !hasHeaders || [...area.querySelectorAll("tbody tr")].every(row => Math.abs(row.getBoundingClientRect().height - layout.rowHeight) <= 1),
          untouchedData: JSON.stringify(data[collection]) === before,
        };
        const expectedId = data[collection].at(-1).id;
        if (!staysPinned) window.__inventoryScrollDebug = { area: area.getBoundingClientRect().toJSON(), headers: headers.map((header, index) => ({ text: header.textContent, position: getComputedStyle(header).position, before: headerTops[index], after: header.getBoundingClientRect().top })) };
        last.click();
        results.lastManageWorks = (supplies ? state.supplyDetailView : state.inventoryDetailView)?.id === expectedId;
        closeModal();
        area.focus({ preventScroll: true });
        return results;
      }, { theme, kind });
      if (Object.values(scrollChecks).some(passed => !passed)) {
        await capture(kind + "-list-scroll-debug-" + width + "-" + theme + ".png");
        safeWrite(1, JSON.stringify(await evaluate(() => window.__inventoryScrollDebug || {})) + "\n");
      }
      for (const [name, passed] of Object.entries(scrollChecks)) assert.equal(passed, true, kind + " scroll " + name + " " + width + "/" + theme);
      await evaluate(async () => {
        const area = document.querySelector(".inventory-table-card .table-scroll, .supply-table-card .table-scroll");
        area.scrollTop = 0; area.scrollIntoView({ block: "end", behavior: "instant" }); area.focus({ preventScroll: true });
        await new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)));
      });
      win.webContents.sendInputEvent({ type: "keyDown", keyCode: "PageDown" });
      win.webContents.sendInputEvent({ type: "keyUp", keyCode: "PageDown" });
      await new Promise(resolve => setTimeout(resolve, 200));
      assert.equal(await evaluate(() => document.querySelector(".inventory-table-card .table-scroll, .supply-table-card .table-scroll").scrollTop > 0), true, kind + " keyboard PageDown " + width + "/" + theme);
      if (width === 1600 || width === 390) {
        await evaluate(() => { document.querySelector(".inventory-table-card .table-scroll, .supply-table-card .table-scroll").scrollTop = 0; });
        await capture(kind + "-list-scroll-" + width + "-" + theme + ".png");
      }
    }
    win.setContentSize(1600, 844);
    for (const length of [0, 1]) {
      const sizes = await evaluate(async length => {
        const result = [];
        for (const supplies of [false, true]) {
          window.__prepareInventory();
          document.documentElement.dataset.theme = "light";
          const collection = supplies ? "supplies" : "inventory";
          data[collection] = length ? [{ id: supplies ? "SUP-0001" : "MED-0001", name: "Synthetic item", generic: "Generic", stock: 12, reorder: 3, unit: "Boxes" }] : [];
          state.inventoryView = supplies ? "supplies" : "medicine"; render();
          await new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)));
          const area = document.querySelector(".inventory-table-card .table-scroll, .supply-table-card .table-scroll");
          result.push({ height: area.clientHeight, width: area.clientWidth, noOverflow: area.scrollHeight <= area.clientHeight + 1 && area.scrollWidth <= area.clientWidth + 1, controls: area.querySelectorAll("button").length });
        }
        return result;
      }, length);
      assert.equal(sizes.every(size => size.noOverflow && size.controls === length), true, "Short/empty inventory fits without unnecessary scrolling");
      assert.equal(Math.abs(sizes[0].height - sizes[1].height) <= 1 && sizes[0].width === sizes[1].width, true, "Medicine/Supply same fitted size with " + length + " rows");
    }
    safeWrite(1, "PASS: Medicine/Supply tables fill the viewport below fixed search controls, with pinned headers, keyboard scrolling and final-row Manage at five window sizes in both themes. All 45 records preserved.\n");
    if (process.argv.includes("--controls-only")) { app.exit(0); return; }
    await evaluate(() => { document.documentElement.dataset.theme = "light"; window.__prepareInventory(); });
    const checks = await evaluate(async () => {
      let count = 0;
      const check = (value, message) => { if (!value) throw Error(message); count++; };
      const settle = () => new Promise(resolve => setTimeout(resolve, 75));
      const open = async () => { if (!document.querySelector(".inventory-detail-modal")) document.querySelector("[data-inventory-view]").click(); await settle(); };
      await settle();
      check(document.querySelectorAll(".inventory-table tbody tr").length === 5 && data.inventory.every(item => item.stock > 0), "Five sample stock rows render");
      const firstStock = data.inventory[0].stock;
      data.inventory[0].stock = 0; render(); await settle();
      const exportAppearance = buttons => buttons.map(button => {
        const box = button.getBoundingClientRect(), icon = button.querySelector("svg"), iconBox = icon.getBoundingClientRect(), style = getComputedStyle(button);
        return { className: button.className, label: button.textContent.trim(), icon: icon.outerHTML, minHeight: style.minHeight, height: Math.round(box.height), width: Math.round(box.width), iconWidth: Math.round(iconBox.width), iconHeight: Math.round(iconBox.height) };
      });
      const medicineExports = [...document.querySelectorAll("[data-inventory-stock-export]")];
      const medicineExportAppearance = exportAppearance(medicineExports);
      check(medicineExports.length === 2 && medicineExports.every(button => !button.disabled && button.classList.contains("system-log-export-button")) && medicineExports.every(button => button.querySelector("svg")), "Medicine Excel/PDF controls use the System Logs icon and button style");
      data.inventory[0].stock = firstStock;
      render(); await settle();
      check([...document.querySelectorAll("[data-inventory-stock-export]")].every(button => !button.disabled) && inventoryStockExportPayload("xlsx").rows.length === data.inventory.length, "In-stock medicines can be exported without any critical-stock rows");
      check(document.querySelector('.inventory-page-actions').lastElementChild.matches('[data-inventory-add]'), "Add Medicine is after the export controls on the right");
      data.supplies = [
        { id: "SUP-LOW-01", name: "Synthetic Gauze", category: "First Aid", stock: 2, unit: "packs", reorder: 5, supplier: "Sample Supplier", location: "Cabinet A" },
        { id: "SUP-OUT-02", name: "Synthetic Gloves", category: "PPE", stock: 0, unit: "boxes", reorder: 3, supplier: "", location: "" },
        { id: "SUP-OK-03", name: "Synthetic Cotton", category: "First Aid", stock: 20, unit: "packs", reorder: 5, supplier: "", location: "" },
      ];
      state.inventoryView = "supplies"; state.filter = "low_stock"; state.search = ""; render(); await settle();
      const supplyExports = [...document.querySelectorAll("[data-supply-stock-export]")];
      check(supplyExports.length === 2 && supplyExports.every(button => !button.disabled && button.classList.contains("system-log-export-button")) && supplyExports.every(button => button.querySelector("svg")), "Supply Excel/PDF controls are enabled for critical stock and use the same style");
      check(JSON.stringify(exportAppearance(supplyExports)) === JSON.stringify(medicineExportAppearance), "Medicine and Supply export buttons have matching icon, size, and alignment");
      check(document.querySelector('.inventory-page-actions').lastElementChild.matches('[data-supply-add]'), "Add Supply is after the export controls on the right");
      check(document.querySelector(".supply-id-cell").textContent === "SUP 001" && inventoryStockExportPayload("pdf", "supply").rows.map(row => row.supplyId + " " + row.supply).join(",") === "SUP 001 Synthetic Gauze", "Supply export matches the selected low-stock rows and numbering");
      const bridgeBeforeExport = window.desktopBridge;
      window.__inventoryExportPayload = null;
      window.desktopBridge = { exportInventoryStock: async payload => { window.__inventoryExportPayload = structuredClone(payload); return { canceled: true }; } };
      await exportInventoryStock("pdf", "supply");
      check(window.__inventoryExportPayload.kind === "supply" && window.__inventoryExportPayload.stockFilter === "low_stock" && window.__inventoryExportPayload.rows.length === 1 && window.__inventoryExportPayload.rows[0].supply === "Synthetic Gauze", "Supply export sends only low-stock items to the save flow");
      state.search = "no matching supply"; render(); await settle();
      check([...document.querySelectorAll("[data-supply-stock-export]")].every(button => button.disabled), "Supply exports are disabled when the current view has no matches");
      state.search = ""; state.filter = "all";
      const allSupplies = data.supplies;
      data.supplies = [allSupplies[2]]; render(); syncInventoryStockExportControls();
      check([...document.querySelectorAll("[data-supply-stock-export]")].every(button => !button.disabled), "Supply exports stay enabled when every supply is in stock");
      data.supplies = []; render(); syncInventoryStockExportControls();
      check([...document.querySelectorAll("[data-supply-stock-export]")].every(button => button.disabled), "Empty supply inventory disables export controls");
      data.supplies = allSupplies;
      window.desktopBridge = bridgeBeforeExport;
      state.inventoryView = "medicine"; state.filter = "all"; state.search = ""; render(); await settle();
      check(document.querySelectorAll('.metrics-grid .queue-stat').length === 4 && !document.querySelector('#pageContent').textContent.includes('Total Value'), "Total Value card is removed without changing stock counts");
      check(!document.querySelector('[data-inventory-calculator]') && typeof window.AlphaInventoryCalculator === "undefined", "Calculator is absent and cannot open from the inventory list");
      check(document.querySelectorAll(".inventory-table th").length === 11 && document.querySelector(".inventory-table th").textContent === "Medicine ID" && document.querySelector(".inventory-id-cell").textContent === "MED-001" && document.querySelector(".inventory-id-cell strong").title === data.inventory[0].id, "Medicine ID contains the reseeded display number while preserving its saved identifier");
      check([...document.querySelectorAll(".inventory-location-name")].every((node, index) => node.textContent === data.inventory[index].location && node.title === data.inventory[index].location), "Each location shows its saved value");
      check(!document.querySelector("[data-transactions]") && !document.querySelector(".inventory-section-head").textContent.includes("Transactions"), "Transactions text and button background are both removed");
      check([...document.querySelectorAll(".inventory-actions-cell")].every(cell => cell.querySelectorAll("button").length === 1 && cell.textContent.trim() === "Manage" && !cell.querySelector("i,svg")), "Each row has one icon-free Manage");
      check(!document.querySelector(".inventory-medicine-name i, .inventory-medicine-name svg, [data-transactions] i"), "Medicine row and removed Transactions icons remain absent");
      check(document.querySelector('[data-inventory-add] .account-add-icon[aria-hidden="true"]')?.textContent === '+', "Add Medicine uses the Add Account decorative plus");
      const before = JSON.stringify(data.inventory); await open();
      check(!!document.querySelector(".inventory-detail-modal") && document.querySelectorAll(".inventory-dialog-actions button").length === 4 && document.querySelector("[data-inventory-delete]"), "Admin controls include confirmed Delete in Manage");
      check(!/Stock and pricing|Selling price|Cost/.test(document.querySelector(".inventory-detail-modal").textContent) && document.querySelector(".inventory-detail-modal").textContent.includes("Storage Location"), "Manage shows storage but not prices");
      document.querySelector(".inventory-detail-modal [data-stock][data-mode=add]").click(); await settle();
      const originalManage = document.querySelector(".inventory-detail-modal");
      check(document.querySelector("#inventoryStockTitle").textContent === "Add Stock" && originalManage.querySelector(".inventory-stock-layer") && !document.querySelector("#stockRemarks"), "Add Stock stays inside Manage without Remarks");
      document.querySelector("[data-inventory-stock-cancel]").click(); check(JSON.stringify(data.inventory) === before && window.__saves === 0 && document.querySelector(".inventory-detail-modal") === originalManage && !document.querySelector(".inventory-stock-layer"), "X returns to the same Manage without changing stock");
      await open(); document.querySelector(".inventory-detail-modal [data-mode=add]").click(); await settle();
      document.querySelector("#stockQty").value = "5";
      await handleConfirm("stock", data.inventory[0].id + "|add");
      check(data.inventory[0].stock === 105 && data.transactions[0].quantity === 5 && window.__saves === 1, "Add Stock retains its action contract");
      await open(); document.querySelector(".inventory-detail-modal [data-mode=remove]").click(); await settle();
      for (const quantity of ["-1", "0", "1.5", "99999"]) {
        document.querySelector("#stockQty").value = quantity; await handleConfirm("stock", data.inventory[0].id + "|remove");
        check(data.inventory[0].stock === 105 && window.__saves === 1, "Invalid stock quantity never saves: " + quantity);
      }
      document.querySelector("#stockQty").value = "3";
      await handleConfirm("stock", data.inventory[0].id + "|remove");
      check(data.inventory[0].stock === 102 && data.transactions[0].quantity === -3, "Remove Stock keeps its action contract");
      const manageAfterRemoval = document.querySelector(".inventory-detail-modal");
      manageAfterRemoval.querySelector('[data-mode="add"]').click(); await settle(); document.querySelector("#stockQty").value = "4";
      window.__stockFailure = true; await submitInventoryStockAction();
      const retryId = state.inventoryStockAction.requestId;
      check(data.inventory[0].stock === 102 && document.querySelector("#stockQty").value === "4" && document.querySelector(".queue-action-error").textContent.includes("Synthetic stock save failure") && document.querySelector(".inventory-detail-modal") === manageAfterRemoval, "Failed stock save keeps the exact quantity inside the original Manage and never changes the displayed balance");
      window.__stockFailure = false; await submitInventoryStockAction();
      check(data.inventory[0].stock === 106 && window.__stockCalls.at(-1).requestId === retryId && !document.querySelector(".inventory-stock-layer") && document.querySelector(".inventory-detail-modal") === manageAfterRemoval, "Retry uses the same request and returns to updated Manage");
      manageAfterRemoval.querySelector('[data-mode="remove"]').click(); await settle(); document.querySelector("#stockQty").value = "2";
      window.__stockPause = true; const saving = submitInventoryStockAction(); await settle();
      const pendingCalls = window.__stockCalls.length;
      check(await submitInventoryStockAction() === false && window.__stockCalls.length === pendingCalls && [...document.querySelectorAll(".inventory-stock-layer button")].every(button => button.disabled), "Repeated clicks and X cannot interrupt or duplicate a pending stock change");
      window.__stockPause = false; window.__stockResume(); await saving;
      check(data.inventory[0].stock === 104 && document.querySelector(".inventory-detail-modal") === manageAfterRemoval, "Pending save completes once inside Manage");
      manageAfterRemoval.querySelector('[data-mode="add"]').click(); await settle();
      document.querySelector("#stockQty").dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", bubbles: true }));
      check(!document.querySelector(".inventory-stock-layer") && document.querySelector(".inventory-detail-modal") === manageAfterRemoval, "Escape closes only the stock form, not Manage");
      manageAfterRemoval.querySelector('[data-mode="add"]').click(); await settle(); document.querySelector(".inventory-stock-layer").click();
      check(!document.querySelector(".inventory-stock-layer") && document.querySelector(".inventory-detail-modal") === manageAfterRemoval, "The inner backdrop returns to Manage");
      await open(); document.querySelector("[data-inventory-edit]").click(); await settle();
      check(!document.querySelector(".inventory-detail-modal") && !!document.querySelector("#inventoryForm"), "Edit leaves Manage and opens medicine form");
      check(!document.querySelector('[data-inventory-calculator]') && typeof window.AlphaInventoryCalculator === "undefined", "Edit Medicine does not expose the add-only calculator");
      check(!document.querySelector("#pageContent").textContent.includes("Stock status is calculated automatically"), "Removed explanatory copy stays absent");
      check(document.querySelector("#medicineSupplier").value === "Sample supplier (not real stock)", "Sample supplier retained when editing");
      document.querySelector("[data-back-list]").click(); await settle();
      check(document.querySelector('.inventory-detail-modal') && state.inventoryDetailView.id === data.inventory[0].id, "Edit Medicine Back returns directly to the same Manage dialog");
      await open();
      await handleConfirm("deleteInventory", data.inventory[0].id);
      check(document.querySelector("[data-inventory-delete]") && !document.querySelector('.inventory-delete-layer') && data.inventory.length === 5, "Admin has Delete, but an unconfirmed stale command cannot remove medicine");
      closeModal();
      window.__prepareInventory("staff"); await settle(); check(!document.querySelector("[data-inventory-add]"), "Staff cannot add medicine metadata"); await open();
      check(document.querySelectorAll(".inventory-dialog-actions button").length === 2 && !!document.querySelector('[data-mode="remove"]') && !!document.querySelector('[data-mode="add"]') && !document.querySelector("[data-inventory-edit], [data-inventory-delete]"), "Staff has Add/Remove Stock but cannot edit medicine metadata or delete");
      document.querySelector('[data-mode="remove"]').click(); await settle(); document.querySelector("#stockQty").value = "2";
      await handleConfirm("stock", data.inventory[0].id + "|remove"); check(data.inventory[0].stock === 98 && !!document.querySelector(".inventory-detail-modal") && !document.querySelector(".inventory-stock-layer"), "Staff removal returns to updated Manage");
      data.inventory[0].stock = 0; closeModal(); render(); await open(); check(document.querySelector('[data-mode="remove"]').disabled, "Out-of-stock removal is disabled"); closeModal();
      window.__prepareInventory(); await settle();
      const snapshot = JSON.stringify(data.inventory);
      for (const item of data.inventory) {
        closeModal();
        document.querySelector(`[data-inventory-view="${item.id}"]`).click(); await settle();
        document.querySelector("[data-inventory-edit]").click(); await settle();
        const form = document.querySelector("#inventoryForm");
        check(form.querySelector(".inventory-sample-note")?.textContent.includes("fictional sample values"), "Sample price and expiry notice stays visible for " + item.id);
        check(form.checkValidity() && [...form.querySelectorAll("input,select")].every(control => control.value !== ""), "Every saved field is filled for " + item.id);
        check(form.elements.stock.value === String(item.stock) && !form.elements.cost && !form.elements.price && form.elements.expiry.value === "2027-12-31" && form.elements.location.value === item.location, "Sample form keeps stock, expiry and storage without price controls for " + item.id);
        document.querySelector("[data-back-list]").click(); await settle();
        check(document.querySelector('.inventory-detail-modal') && state.inventoryDetailView.id === item.id, "Each completed edit returns to its own Manage Medicine");
      }
      check(JSON.stringify(data.inventory) === snapshot && data.inventory.length === 5, "Opening all five completed forms creates no duplicates or writes");
      closeModal();
      await open(); document.querySelector("[data-inventory-edit]").click(); await settle();
      const previousPrices = { cost: data.inventory[0].cost, price: data.inventory[0].price };
      document.querySelector("#medicineLocation").value = "Synthetic Cabinet B";
      document.querySelector("#inventoryForm").requestSubmit(); await settle();
      check(data.inventory[0].location === "Synthetic Cabinet B" && data.inventory[0].cost === previousPrices.cost && data.inventory[0].price === previousPrices.price, "Saving storage preserves hidden legacy prices without NaN or resets");
      check(document.querySelector(".inventory-location-name").textContent === "Synthetic Cabinet B", "Saved storage appears immediately in the table");
      check(document.querySelector('.inventory-detail-modal')?.textContent.includes('Synthetic Cabinet B') && !document.querySelector('#inventoryForm'), "Saving an edit returns to updated Manage Medicine");
      window.__prepareInventory(); await settle();
      const originalInventory = JSON.stringify(data.inventory), saves = window.__saves;
      document.querySelector('[data-inventory-add]').click(); await settle();
      check(document.querySelector('.inventory-section-head h2').textContent === 'Add Medicine', "Add Medicine heading is preserved");
      check(!document.querySelector('[data-inventory-calculator], .inventory-calculator') && typeof window.AlphaInventoryCalculator === 'undefined', "Calculator button, popup and runtime are absent");
      document.querySelector('#medicineName').value = 'Synthetic unsaved medicine';
      document.querySelector('#inventoryForm [data-back-list]').click(); await settle();
      check(JSON.stringify(data.inventory) === originalInventory && window.__saves === saves, "Cancelling Add Medicine leaves stock and saved inventory unchanged");
      document.querySelector('[data-inventory-add]').click(); await settle();
      const addForm = document.querySelector('#inventoryForm');
      addForm.elements.name.value = 'Synthetic new medicine'; addForm.elements.generic.value = 'Synthetic generic'; addForm.elements.expiry.value = '2030-12-31';
      check(addForm.checkValidity(), "New medicine can keep optional supplier and location blank");
      addForm.requestSubmit(); await settle();
      check(!document.querySelector(".inventory-calculator") && !document.querySelector('#inventoryForm') && data.inventory.some(item => item.name === 'Synthetic new medicine'), "Saving the new medicine returns to inventory without a calculator");
      const newMedicine = data.inventory.find(item => item.name === "Synthetic new medicine");
      check(!Object.hasOwn(newMedicine, "cost") && !Object.hasOwn(newMedicine, "price"), "New medicine saves without inventing prices or writing invalid numbers");
      check([...document.querySelectorAll(".inventory-location-name")].some(node => node.textContent === "Not recorded"), "Blank storage remains allowed and displays truthfully");
      window.__prepareInventory();
      return count;
    });
    assert.ok(checks >= 20);
    const lifecycleChecks = await evaluate(require('./inventory-lifecycle-renderer.cjs'));
    safeWrite(1, 'PASS: ' + lifecycleChecks + ' inventory creation/edit/deletion UI checks.\n');
    const unsavedChecks = await evaluate(async () => {
      let count = 0;
      const check = (condition, message) => { if (!condition) throw Error(message); count++; };
      const settle = () => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)));
      const edit = (input, value, event = 'input') => { input.value = value; input.dispatchEvent(new Event(event, { bubbles: true })); };
      for (const from of ['medicine', 'supplies']) for (const target of ['medicine', 'supplies']) {
        window.__prepareInventory(); openInventoryView(from);
        document.querySelector(from === 'medicine' ? '[data-inventory-add]' : '[data-supply-add]').click(); await settle();
        const form = document.querySelector(from === 'medicine' ? '#inventoryForm' : '#supplyForm');
        const input = form.elements.name, draftKey = formDraftKey(form), original = JSON.stringify([data.inventory, data.supplies]), saves = window.__saves;
        edit(input, 'Earlier synthetic draft', 'change'); edit(input, 'Latest unsaved synthetic edit');
        const parent = document.querySelector('[data-nav="inventory"]');
        if (parent.getAttribute('aria-expanded') === 'true') parent.click(); parent.click();
        check(parent.getAttribute('aria-expanded') === 'true' && form.isConnected && state.formDirty, 'Expanding inventory preserves a dirty ' + from + ' form');
        document.querySelector('[data-inventory-section="' + target + '"]').click(); await settle();
        check(document.querySelector('#activeModalTitle')?.textContent === 'Discard unsaved changes?' && document.querySelector('[data-confirm="inventoryViewDiscard"]')?.dataset.id === target, 'Both destination links confirm before leaving');
        check(input.value === 'Latest unsaved synthetic edit' && form.isConnected && state.inventoryView === from && state.formDirty, 'Confirmation never restores an older draft or resets the form');
        document.querySelector('.modal-footer [data-close-modal]').click(); await settle();
        check(!document.querySelector('[role="dialog"]') && form.isConnected && input.value === 'Latest unsaved synthetic edit' && state.formDirty, 'Cancel keeps the exact form and latest input');
        document.querySelector('[data-inventory-section="' + target + '"]').click(); await settle();
        document.querySelector('[data-confirm="inventoryViewDiscard"]').click(); await settle();
        check(state.inventoryView === target && state.subview === 'list' && !state.formDirty && state.selectedId === null && !document.querySelector('[role="dialog"]'), 'Discard opens the requested inventory including the same section');
        await new Promise(resolve => setTimeout(resolve, 230));
        check(!readFormDraftStore()[draftKey], 'Discard clears the draft and pending timer cannot recreate it');
        check(JSON.stringify([data.inventory, data.supplies]) === original && window.__saves === saves, 'Discard never saves an item or changes stock');
        openInventoryView(from); document.querySelector(from === 'medicine' ? '[data-inventory-add]' : '[data-supply-add]').click(); await settle();
        check(document.querySelector(from === 'medicine' ? '#inventoryForm' : '#supplyForm').elements.name.value === '', 'Discarded values do not return when Add reopens');
        document.querySelector(from === 'medicine' ? '#inventoryForm [data-back-list]' : '#supplyForm [data-supply-back]').click(); await settle();
        check(state.subview === 'list' && !document.querySelector('[role="dialog"]'), 'Untouched Add forms leave without a prompt');
      }
      for (const backSelector of ['.section-head [data-back-list]', '#inventoryForm [data-back-list]']) {
        window.__prepareInventory();
        const id = data.inventory[1].id, original = JSON.stringify(data.inventory), saves = window.__saves;
        document.querySelector('[data-inventory-view="' + id + '"]').click(); document.querySelector('[data-inventory-edit]').click(); await settle();
        const form = document.querySelector('#inventoryForm'), draftKey = formDraftKey(form);
        edit(form.elements.name, 'Latest unsaved medicine edit');
        document.querySelector(backSelector).click(); await settle();
        check(document.querySelector('[data-confirm="medicineBackDiscard"]')?.dataset.id === id && form.isConnected, 'Both edit Back and Cancel confirm before leaving');
        document.querySelector('.modal-footer [data-close-modal]').click(); await settle();
        check(form.elements.name.value === 'Latest unsaved medicine edit' && state.formDirty && form.isConnected, 'Canceling the discard keeps the exact medicine form and values');
        document.querySelector(backSelector).click(); await settle(); document.querySelector('[data-confirm="medicineBackDiscard"]').click(); await settle();
        check(document.querySelector('.inventory-detail-modal') && state.inventoryDetailView.id === id && !state.formDirty && !document.querySelector('#inventoryForm'), 'Confirmed discard returns to the original Manage Medicine');
        check(JSON.stringify(data.inventory) === original && window.__saves === saves, 'Returning never silently saves edits or changes stock');
        await new Promise(resolve=>setTimeout(resolve,230));
        check(!readFormDraftStore()[draftKey], 'A discarded medicine draft cannot reappear after its timer fires');
        closeModal();
      }
      for (const editing of [false, true]) {
        window.__prepareInventory(); data.supplies = [{ id: 'SUP-DISCARD', name: 'Synthetic Gauze', unit: 'packs', stock: 12, reorder: 3 }];
        const original = JSON.stringify(data.supplies); openInventoryView('supplies');
        if (editing) { document.querySelector('[data-supply-manage]').click(); document.querySelector('[data-supply-edit]').click(); }
        else document.querySelector('[data-supply-add]').click();
        await settle();
        const form = document.querySelector('#supplyForm'); edit(form.elements.name, 'Unsaved supply change');
        document.querySelector('#supplyForm [data-supply-back]').click(); await settle();
        check(document.querySelector('[data-confirm="supplyBackDiscard"]') && form.isConnected, 'Supply Cancel asks before leaving add or edit');
        document.querySelector('.modal-footer [data-close-modal]').click(); await settle();
        check(form.elements.name.value === 'Unsaved supply change' && form.isConnected && state.formDirty, 'Supply popup cancellation keeps changes');
        document.querySelector('.section-head [data-supply-back]').click(); await settle();
        document.querySelector('[data-confirm="supplyBackDiscard"]').click(); await settle();
        check(state.subview === 'list' && Boolean(document.querySelector('.supply-detail-modal')) === editing && JSON.stringify(data.supplies) === original && !state.formDirty, 'Supply Back discards only the draft and returns to the list or Manage popup');
      }
      window.__prepareInventory('staff'); data.supplies = [{ id: 'SUP-STAFF', name: 'Synthetic Cotton', stock: 12, reorder: 3, unit: 'packs' }];
      openInventoryView('supplies'); check(!document.querySelector('[data-supply-add]'), 'Staff do not gain supply creation rights');
      document.querySelector('[data-supply-manage]').click(); document.querySelector('[data-supply-stock="add"]').click();
      const stockForm = document.querySelector('#supplyStockForm'), originalStock = JSON.stringify(data.supplies);
      edit(stockForm.elements.quantity, '3'); document.querySelector('[data-inventory-section="medicine"]').click(); await settle();
      check(document.querySelector('[data-confirm="inventoryViewDiscard"]') && stockForm.isConnected, 'Staff stock form gets the same workspace confirmation');
      document.querySelector('.modal-footer [data-close-modal]').click(); await settle();
      check(stockForm.isConnected && stockForm.elements.quantity.value === '3', 'Staff cancellation preserves stock input');
      document.querySelector('[data-supply-back]').click(); await settle();
      check(document.querySelector('[data-confirm="supplyBackDiscard"]'), 'Staff stock Back also protects input');
      document.querySelector('[data-confirm="supplyBackDiscard"]').click(); await settle();
      check(state.subview === 'list' && document.querySelector('.supply-detail-modal') && JSON.stringify(data.supplies) === originalStock && !state.formDirty, 'Staff discard returns to Manage without adjusting saved stock');
      window.__prepareInventory(); return count;
    });
    safeWrite(1, 'PASS: ' + unsavedChecks + ' unsaved-inventory checks: latest input retained on Cancel, requested navigation on Discard, cleared drafts, Supply Back and Staff stock forms. No saved stock changes.\n');
    for (const [width, height] of [[1366, 768], [1280, 720], [1024, 600], [800, 600], [390, 844]]) for (const role of ["admin", "staff"]) {
      win.setContentSize(width, height);
      const medicineFit = await evaluate(async role => {
        window.__prepareInventory(role); resetWorkspaceScroll();
        document.querySelector('[data-inventory-view]').click();
        await document.fonts.ready; await new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)));
        const modal = document.querySelector('.inventory-detail-modal'), body = modal.querySelector('.modal-body'), rect = modal.getBoundingClientRect();
        const controls = [...modal.querySelectorAll('.modal-footer button')].filter(button => button.getClientRects().length);
        const boxes = [...modal.querySelectorAll('.info-block')].map(box => box.getBoundingClientRect());
        const evenBoxes = boxes.length === 3 && boxes.every(box => Math.abs(box.width - boxes[0].width) < 1 && Math.abs(box.height - boxes[0].height) < 1);
        const backdrop = modal.parentElement; let reachable = rect.bottom <= innerHeight;
        if (!reachable && (innerWidth <= 900 || innerHeight <= 600) && getComputedStyle(backdrop).overflowY === 'auto') {
          backdrop.scrollTop = backdrop.scrollHeight; reachable = controls.at(-1).getBoundingClientRect().bottom <= innerHeight; backdrop.scrollTop = 0;
        }
        return evenBoxes && rect.top >= 0 && reachable && body.scrollHeight <= body.clientHeight + 1 && getComputedStyle(body).overflowY === 'visible' && modal.scrollWidth <= modal.clientWidth + 1 &&
          getComputedStyle(document.documentElement).overflowY === 'hidden' && getComputedStyle(modal).borderRadius === '16px' &&
          controls.every(button => { const box = button.getBoundingClientRect(); return box.top >= rect.top && box.bottom <= rect.bottom && box.right <= rect.right; });
      }, role);
      if (!medicineFit) {
        await capture('medicine-manage-debug-' + width + 'x' + height + '.png');
        safeWrite(1, JSON.stringify(await evaluate(() => { const modal = document.querySelector('.inventory-detail-modal'), body = modal.querySelector('.modal-body'); return { modal: modal.getBoundingClientRect().toJSON(), body: body.getBoundingClientRect().toJSON(), innerHeight, scrollHeight: body.scrollHeight, clientHeight: body.clientHeight }; })) + '\n');
      }
      assert.equal(medicineFit, true, `Medicine Manage has equal boxes and reachable controls without internal scrolling ${width}x${height}/${role}`);
      if (role === 'admin') await capture(`medicine-manage-fit-${width}x${height}.png`);
      const supplyFit = await evaluate(async role => {
        closeModal(); state.inventoryView = 'supplies'; state.subview = 'list';
        data.supplies = [{ id: 'SUP-FIT-01', name: 'Synthetic Gauze', category: 'First aid', unit: 'Boxes', stock: 12, reorder: 5, supplier: 'Synthetic supplier', location: 'Cabinet A, second shelf' }];
        renderAtWorkspaceTop(); document.querySelector('[data-supply-manage]').click();
        await document.fonts.ready; await new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)));
        const manage = document.querySelector('.supply-detail-modal'), rect = manage.getBoundingClientRect();
        const boxes = [...manage.querySelectorAll('.info-block')].map(box => box.getBoundingClientRect());
        const evenBoxes = boxes.every(box => Math.abs(box.width - boxes[0].width) < 1 && Math.abs(box.height - boxes[0].height) < 1);
        let reachable = rect.bottom <= innerHeight;
        if (!reachable && (innerWidth <= 900 || innerHeight <= 600) && getComputedStyle(manage.parentElement).overflowY === 'auto') {
          manage.parentElement.scrollTop = manage.parentElement.scrollHeight; reachable = manage.querySelector('[data-supply-delete], [data-supply-stock="remove"]').getBoundingClientRect().bottom <= innerHeight; manage.parentElement.scrollTop = 0;
        }
        const fits = evenBoxes && rect.top >= 0 && reachable && manage.scrollWidth <= manage.clientWidth + 1 && getComputedStyle(document.documentElement).overflowY === 'hidden';
        const complete = manage.textContent.includes('Synthetic supplier') && manage.textContent.includes('Cabinet A, second shelf') && manage.querySelectorAll('.info-block').length === 3;
        const permissions = Boolean(manage.querySelector('[data-supply-edit]')) === (role === 'admin');
        manage.querySelector('[data-supply-stock="add"]').click();
        const stockOpens = Boolean(document.querySelector('#supplyStockForm')); document.querySelector('[data-supply-back]').click();
        const returnsToManage = Boolean(document.querySelector('.supply-detail-modal'));
        return {fits,complete,permissions,stockOpens,returnsToManage,top:rect.top,bottom:rect.bottom,height:innerHeight,pageHeight:document.documentElement.scrollHeight};
      }, role);
      if (!supplyFit.fits) await capture(`supply-fit-debug-${width}.png`);
      assert.ok(supplyFit.fits && supplyFit.complete && supplyFit.permissions && supplyFit.stockOpens && supplyFit.returnsToManage, `Supply Manage fits and keeps stock actions working ${width}x${height}/${role}: ` + JSON.stringify(supplyFit));
      if (role === 'admin') await capture(`supply-manage-fit-${width}x${height}.png`);
    }
    for (const width of [1600, 1280, 1042, 960, 390]) for (const theme of ["light", "dark"]) {
      win.setContentSize(width, 1000);
      const geometry = await evaluate(async ({ theme }) => {
        window.__prepareInventory(); document.documentElement.dataset.theme = theme; await document.fonts.ready; await new Promise(resolve => setTimeout(resolve, 100));
        const area = document.querySelector(".inventory-table-card .table-scroll"), box = area.getBoundingClientRect();
        const contained = box.left >= 0 && box.right <= innerWidth + 1 && getComputedStyle(area).overflowX === "auto";
        const initialButton = document.querySelector("[data-inventory-view]").getBoundingClientRect();
        const visibleBeforeScroll = initialButton.left >= box.left && initialButton.right <= box.right + 1;
        area.scrollLeft = area.scrollWidth;
        const manage = document.querySelector("[data-inventory-view]"), button = manage.getBoundingClientRect();
        const actionFits = button.left >= box.left && button.right <= box.right + 1 && manage.scrollWidth <= manage.clientWidth;
        const toolbarFits = [...document.querySelectorAll(".inventory-page-actions button")].every(node => { const b = node.getBoundingClientRect(); return b.left >= 0 && b.right <= innerWidth + 1; });
        const addBox = document.querySelector('[data-inventory-add]').getBoundingClientRect(), actionsBox = document.querySelector('.inventory-page-actions').getBoundingClientRect();
        const addOnRight = Math.abs(addBox.right - actionsBox.right) <= 1;
        const headsFit = [...document.querySelectorAll(".inventory-table th")].every(node => node.scrollWidth <= node.clientWidth + 1);
        const noHorizontalScroll = area.scrollWidth <= area.clientWidth + 1 && area.scrollLeft === 0 && document.documentElement.scrollWidth <= innerWidth + 1;
        const statusFits = [...document.querySelectorAll(".inventory-status-cell .badge")].every(node => { const b = node.getBoundingClientRect(); return b.left >= box.left && b.right <= box.right + 1 && node.scrollWidth <= node.clientWidth + 1; });
        const rowsEven = new Set([...document.querySelectorAll(".inventory-table tbody tr")].map(row=>Math.round(row.getBoundingClientRect().height))).size === 1;
        const headerColorsEven = new Set([...document.querySelectorAll('.inventory-table th')].map(node => getComputedStyle(node).backgroundColor)).size === 1;
        const supplierFits = [...document.querySelectorAll('.inventory-supplier-name')].every((node, index) => { const r = node.getBoundingClientRect(), c = node.closest('td').getBoundingClientRect(); return node.title === (data.inventory[index].supplier || 'Not recorded') && r.left >= c.left && r.right <= c.right + 1 && r.bottom <= c.bottom + 1 && (getComputedStyle(document.querySelector('.inventory-table')).display !== 'table' || Math.abs(r.top + r.height / 2 - c.top - c.height / 2) < 1); });
        const locationFits = [...document.querySelectorAll(".inventory-location-name")].every((node, index) => { const r = node.getBoundingClientRect(), c = node.closest("td").getBoundingClientRect(); return node.title === (data.inventory[index].location || "Not recorded") && r.left >= c.left && r.right <= c.right + 1 && r.bottom <= c.bottom + 1; });
        return { contained, actionFits, toolbarFits, addOnRight, visibleBeforeScroll, headsFit, rowsEven, noHorizontalScroll, statusFits, headerColorsEven, supplierFits, locationFits };
      }, { theme });
      assert.deepEqual(geometry, { contained: true, actionFits: true, toolbarFits: true, addOnRight: true, visibleBeforeScroll: true, headsFit: true, rowsEven: true, noHorizontalScroll: true, statusFits: true, headerColorsEven: true, supplierFits: true, locationFits: true }, `inventory table ${width}/${theme}`);
      await new Promise(resolve=>setTimeout(resolve,120));
      await capture(`inventory-${width}-${theme}.png`);
      const modalFits = await evaluate(async () => {
        document.querySelector("[data-inventory-view]").click(); await new Promise(resolve => setTimeout(resolve, 100));
        const modal = document.querySelector(".inventory-detail-modal"), box = modal.getBoundingClientRect();
        return box.left >= 0 && box.right <= innerWidth + 1 && modal.scrollWidth <= modal.clientWidth && [...modal.querySelectorAll(".modal-footer button")].filter(node => node.getClientRects().length).every(node => {
          const b = node.getBoundingClientRect(); return b.left >= box.left && b.right <= box.right + 1 && node.scrollWidth <= node.clientWidth;
        });
      });
      assert.equal(modalFits, true, `inventory dialog ${width}/${theme}`);
      await capture(`inventory-manage-${width}-${theme}.png`);
      const stockFits = await evaluate(async () => {
        const modal = document.querySelector(".inventory-detail-modal");
        modal.querySelector('[data-mode="add"]').click();
        await new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)));
        const popup = modal.querySelector(".inventory-stock-confirmation"), rect = popup.getBoundingClientRect(), parent = modal.getBoundingClientRect();
        const contained = rect.left >= parent.left && rect.right <= parent.right && rect.top >= parent.top && rect.bottom <= parent.bottom && popup.scrollWidth <= popup.clientWidth && [...popup.querySelectorAll("button,input")].every(node => {
          const box = node.getBoundingClientRect(); return box.left >= rect.left && box.right <= rect.right && box.bottom <= rect.bottom;
        });
        if (!contained || popup.querySelector("#stockRemarks")) return false;
        return true;
      });
      assert.equal(stockFits, true, `nested stock form fits Manage ${width}/${theme}`);
      await capture(`inventory-stock-${width}-${theme}.png`);
      assert.equal(await evaluate(() => { const modal = document.querySelector(".inventory-detail-modal"); modal.querySelector("[data-inventory-stock-cancel]").click(); return document.querySelector(".inventory-detail-modal") === modal && !modal.querySelector(".inventory-stock-layer"); }), true, "Nested X returns to the same responsive Manage");
      const formFits = await evaluate(async () => {
        const blocks = [...document.querySelectorAll(".inventory-detail-grid .info-block")];
        const evenDetails = blocks.length === 3 && blocks[0].parentElement === blocks[1].parentElement && blocks[1].getBoundingClientRect().top >= blocks[0].getBoundingClientRect().bottom;
        closeModal(); document.querySelector("[data-inventory-add]").click();
        await new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)));
        const form = document.querySelector("#inventoryForm"), controls = [...form.querySelectorAll("input,select")];
        const first = controls[0].getBoundingClientRect(), box = form.getBoundingClientRect();
        return evenDetails && controls.length === 9 && !form.elements.cost && !form.elements.price && controls.every(control => {
          const rect = control.getBoundingClientRect();
          return Math.abs(rect.width - first.width) < 1 && rect.height === 60 && rect.left >= box.left && rect.right <= box.right + 1 && control.labels.length === 1 && control.labels[0].scrollWidth <= control.labels[0].clientWidth + 1;
        }) && form.scrollWidth <= form.clientWidth;
      });
      assert.equal(formFits, true, `medicine fields align evenly without prices ${width}/${theme}`);
      await new Promise(resolve => setTimeout(resolve, 100));
      await capture(`inventory-form-${width}-${theme}.png`);
    }
    for (const width of [1600, 1366, 1280, 1042, 960, 390]) for (const theme of ["light", "dark"]) {
      win.setContentSize(width, 1000);
      const supplyLabels = await evaluate(async theme => {
        closeModal();
        Object.assign(state, { role: "admin", inventoryView: "supplies", subview: "list", selectedId: null, search: "", filter: "all", formDirty: false });
        document.documentElement.dataset.theme = theme; data.supplies = []; renderAtWorkspaceTop();
        await document.fonts.ready; await new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)));
        const table = document.querySelector('.supply-inventory-table'), headers = [...table.querySelectorAll('th')];
        if (getComputedStyle(table.querySelector('thead')).display !== 'none') for (const header of headers) {
          const box = header.getBoundingClientRect(), range = document.createRange(); range.selectNodeContents(header);
          if (header.scrollWidth > header.clientWidth + 1 || [...range.getClientRects()].some(text => text.left < box.left - 1 || text.right > box.right + 1 || text.bottom > box.bottom + 1)) throw Error('Clipped supply header: ' + header.textContent);
          if (header !== headers[0] && getComputedStyle(header).whiteSpace === 'nowrap') throw Error('Supply header cannot wrap');
        }
        if (headers.length !== 10 || headers[0].textContent !== 'Supply ID' || headers[7].textContent !== 'Storage Location') throw Error('Supply columns changed');
        window.__supplyHeaderChecked = true;
        document.querySelector('[data-supply-add]').click();
        await new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)));
        const form = document.querySelector('#supplyForm'), fields = [...form.querySelectorAll('input')], inside = field => {
          const box = field.getBoundingClientRect(), label = field.labels[0], text = label.getBoundingClientRect();
          return box.height === 60 && getComputedStyle(label).position === 'absolute' && text.left >= box.left && text.right <= box.right + 1 && text.top >= box.top && text.bottom <= box.bottom && label.scrollWidth <= label.clientWidth + 1;
        };
        if (fields.length !== 7 || !fields.every(inside)) throw Error('Blank Supply labels are outside their inputs');
        if (fields[0].getBoundingClientRect().top - form.getBoundingClientRect().top < 20) throw Error('Supply first row touches the card border');
        const back = document.querySelector('[data-supply-back]');
        if (back.textContent.trim() !== 'Back' || !back.querySelector('.fa-arrow-left[aria-hidden="true"]')) throw Error('Supply Back needs its short label and decorative arrow');
        for (const field of fields) if (!field.value) field.value = 'Synthetic supply detail';
        fields[0].focus(); await new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)));
        if (!fields.every(inside) || form.scrollWidth > form.clientWidth + 1) throw Error('Filled Supply labels overflow');
        return true;
      }, theme);
      assert.equal(supplyLabels, true, `Supply labels and headers fit ${width}/${theme}`);
      await capture(`supply-form-${width}-${theme}.png`);
    }
    safeWrite(1, 'PASS: Supply floating labels, short Back and uncut headers at six widths in both themes.\n');
    for (const kind of ["medicine", "supply"]) {
      const payload = await evaluate(kind => {
        state.filter = "all";
        state.search = "";
        data[kind === "medicine" ? "inventory" : "supplies"] = Array.from({ length: 24 }, (_, index) => ({
          id: `saved-${kind}-${index + 101}`,
          name: index === 0 ? "Synthetic item with a longer name for wrapping" : "Synthetic " + kind + " " + (index + 1),
          generic: "Synthetic generic name", category: kind === "medicine" ? "Analgesic" : "First aid", stock: [20, 2, 0][index % 3],
          unit: kind === "medicine" ? "tablets" : "boxes", reorder: 5, expiry: "2027-12-31", supplier: "Synthetic supplier with a longer company name", location: "Cabinet A, second shelf",
        }));
        return inventoryStockExportPayload("xlsx", kind);
      }, kind);
      const now = new Date("2026-11-10T01:00:00Z");
      fs.writeFileSync(path.join(output, kind + "-stock.xlsx"), buildWorkbook(payload, now));
      fs.writeFileSync(path.join(output, kind + "-stock.pdf"), await createPdf(BrowserWindow, { ...payload, format: "pdf" }, now));
    }
    safeWrite(1, `PASS: ${checks} real inventory workflow checks, calculator removal, table/Manage/form layouts at 1600/1280/1042/960/390px in light/dark themes. All external requests blocked; no live clinic writes.\n`);
    safeWrite(1, "PASS: Full Medicine and Supply Inventory PDF/XLSX specimens generated with all three stock states.\nQA output: " + output + "\n");
    win.destroy(); app.exit(0);
  } catch (error) { safeWrite(2, error.stack + "\n"); win.destroy(); app.exit(1); }
});
