"use strict";
const test = require("node:test"), assert = require("node:assert/strict"), fs = require("node:fs"), path = require("node:path"), vm = require("node:vm");
const source = fs.readFileSync(path.join(__dirname, "../../app.js"), "utf8");
function extract(name) {
  const start = source.lastIndexOf("\nfunction " + name + "("); assert.ok(start >= 0, name);
  const rest = source.slice(start + 1), end = rest.slice(1).search(/\n(?:async )?function /);
  return end < 0 ? rest : rest.slice(0, end + 1);
}
function fixture(role = "admin", stock = 12) {
  const item = { id: 'MED-001', name: 'Test "Medicine"', generic: "Synthetic generic", category: "Analgesic", unit: "Tablets", stock, reorder: 5, cost: 2.5, price: 5, location: "<Shelf>", supplier: 'Sample "supplier"', expiry: "2027-10-25" };
  const dialogs = [], notices = [];
  const c = vm.createContext({ state: { screen: "app", page: "inventory", role, subview: "list", filter: "all", search: "", selectedId: item.id, firebase: { uid: "synthetic", idToken: "synthetic-token" } }, data: { inventory: [item] }, modalRoot: { querySelector: () => null },
    esc: value => String(value ?? "").replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll('"', "&quot;"),
    cap: value => value, money: value => "PHP " + value, fmtDate: value => value || "Not recorded", queueMetric: () => "",
    statusBadge: value => `<span>${value}</span>`, showModal: options => dialogs.push(options), toast: (...args) => notices.push(args) });
  for (const name of ["stockStatus", "inventoryActions", "inventoryCalculatorButton", "renderInventory", "renderInventoryForm", "inventoryDetailDialog", "stockDialog", "infoBlock", "infoRow"]) vm.runInContext(extract(name), c);
  return { c, dialogs, notices };
}
test("inventory has one consistent icon-free Manage action and removes the Transactions button completely", () => {
  for (const role of ["admin", "staff"]) {
    const { c } = fixture(role), html = c.renderInventory();
    assert.equal((html.match(/data-inventory-view=/g) || []).length, 1); assert.match(html, />Manage<\/button>/);
    assert.doesNotMatch(html, /fa-pills|fa-plus|fa-clock-rotate-left|data-stock=|data-inventory-edit=|data-inventory-delete=/);
    assert.match(html, /inventory-table/); assert.match(html, /aria-label="Search medicine inventory"/);
    assert.doesNotMatch(html, /data-transactions|Transactions/);
    assert.doesNotMatch(html, /data-inventory-calculator|Total Value|fa-peso-sign/);
    assert.match(html, /Test &quot;Medicine&quot;/); assert.equal(html.includes("data-inventory-add"), role === "admin");
  }
});

test("inventory searches supplier/category/storage as well as medicine names and IDs, with truthful empty results", () => {
  const { c } = fixture(), before = JSON.stringify(c.data.inventory);
  for (const search of ['sample "supplier"', 'analgesic', '<shelf>', 'synthetic generic', 'med-001']) {
    c.state.search = search; assert.match(c.renderInventory(), /data-inventory-view="MED-001"/, search);
  }
  c.state.search = 'missing medicine'; assert.match(c.renderInventory(), /No medicines match your search or stock filter/);
  assert.doesNotMatch(c.renderInventory(), /No medicines yet/);
  c.state.search = ''; c.state.filter = 'out_of_stock'; assert.match(c.renderInventory(), /No medicines match your search or stock filter/);
  assert.equal(JSON.stringify(c.data.inventory), before);
});

test("supplier and storage values remain escaped and available in full-value tooltips; blank legacy fields are explicit", () => {
  const { c } = fixture(); let html = c.renderInventory();
  assert.match(html, /inventory-supplier-cell/); assert.match(html, /inventory-supplier-name" title="Sample &quot;supplier&quot;"/);
  assert.match(html, /<th scope="col">Storage Location<\/th>/);
  assert.match(html, /data-label="Storage Location"><span class="inventory-location-name" title="&lt;Shelf>">&lt;Shelf><\/span>/);
  assert.equal((html.match(/<th scope="col">/g) || []).length, 11);
  assert.match(html, /data-label="Medicine ID"><strong title="MED-001">MED-001/);
  c.data.inventory[0].supplier = ''; c.data.inventory[0].category = ''; c.data.inventory[0].location = '';
  html = c.renderInventory(); assert.match(html, /title="Not recorded">Not recorded<\/span>/); assert.match(html, /data-label="Category">None<\/td>/);
  assert.match(html, /data-label="Storage Location"><span class="inventory-location-name" title="Not recorded">Not recorded<\/span>/);
});

test("calculator opens only on the authenticated admin's add form and its access ends on Back, edit, navigation or account change", () => {
  let options, calls = 0, hasForm = true;
  const c = vm.createContext({ state: { screen: 'app', page: 'inventory', role: 'admin', subview: 'form', selectedId: null, firebase: { uid: 'synthetic-admin' } }, document: { querySelector: () => hasForm ? {} : null }, window: { AlphaInventoryCalculator: { open: value => { options = value; calls++; return true; } } } });
  vm.runInContext(extract('openInventoryCalculator'), c);
  assert.equal(c.openInventoryCalculator(), true); assert.equal(options.canUse(), true);
  for (const [key, value] of [['subview', 'list'], ['selectedId', 'MED-001'], ['page', 'patients'], ['role', 'staff'], ['screen', 'pin-lock']]) {
    const previous = c.state[key]; c.state[key] = value; assert.equal(options.canUse(), false, key); assert.equal(c.openInventoryCalculator(), false, key); c.state[key] = previous;
  }
  c.state.firebase.uid = 'another-account'; assert.equal(options.canUse(), false); c.state.firebase.uid = 'synthetic-admin';
  hasForm = false; assert.equal(options.canUse(), false); assert.equal(c.openInventoryCalculator(), false); assert.equal(calls, 1);
});
test("medicine form has no removed sentence or Back icon and retains custom sample supplier on edit", () => {
  const { c } = fixture(), html = c.renderInventoryForm();
  assert.doesNotMatch(html, /Stock status is calculated automatically|<i\b/);
  assert.match(html, /<input id="medicineSupplier" name="supplier"[^>]*value="Sample &quot;supplier&quot;"/);
  assert.equal((html.match(/account-floating-field/g) || []).length, 9);
  assert.doesNotMatch(html, /medicineCost|medicinePrice|Cost Price|Selling Price/);
});
test("Manage has Add/Remove Stock for Admin and Staff, Admin-only Edit, and no Delete", () => {
  for (const role of ["admin", "staff"]) for (const stock of [12, 0]) {
    const { c, dialogs } = fixture(role, stock); c.inventoryDetailDialog("MED-001"); const dialog = dialogs[0];
    assert.equal(dialog.className, "inventory-detail-modal"); assert.doesNotMatch(dialog.footer, /<i\b|<svg\b/);
    assert.equal(dialog.title, "Manage Medicine"); assert.match(dialog.body, /Test &quot;Medicine&quot;/); assert.match(dialog.body, /&lt;Shelf>/);
    assert.match(dialog.body, /Storage Location/);
    assert.doesNotMatch(dialog.body, /Stock and pricing|Selling price|PHP |Cost/);
    assert.equal(dialog.footer.includes("data-inventory-edit"), role === "admin"); assert.equal(dialog.footer.includes("data-inventory-delete"), false);
    assert.equal(dialog.footer.includes('data-mode="add"'), true); assert.equal(dialog.footer.includes('data-mode="remove"'), true);
    assert.equal(dialog.footer.includes('disabled title="Out of stock"'), stock === 0);
  }
});
test("stock actions cannot open outside Manage and reject stale references, unsupported modes and unauthorized accounts", () => {
  for (const role of ["admin", "staff"]) { const f = fixture(role); assert.equal(f.c.stockDialog("MED-001", "add"), false); assert.equal(f.dialogs.length, 0); }
  for (const [role, stock, id, mode] of [["admin", 12, "missing", "add"], ["staff", 0, "MED-001", "dispense"], ["patient", 12, "MED-001", "add"], ["admin", 12, "MED-001", "unknown"]]) {
    const { c, dialogs, notices } = fixture(role, stock); c.stockDialog(id, mode); assert.equal(dialogs.length, 0); assert.equal(notices.length, 1);
  }
});
