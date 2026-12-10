"use strict";
const test = require("node:test"), assert = require("node:assert/strict"), fs = require("node:fs"), path = require("node:path"), vm = require("node:vm");
const AlphaWorkspaceReports = require("../workspace-reports");
const source = fs.readFileSync(path.join(__dirname, "../../app.js"), "utf8");
function extract(name) {
  const start = source.lastIndexOf("\nfunction " + name + "("); assert.ok(start >= 0, name);
  const rest = source.slice(start + 1), end = rest.slice(1).search(/\n(?:async )?function /);
  return end < 0 ? rest : rest.slice(0, end + 1);
}
function fixture(role = "admin", stock = 12, accountType = "") {
  const item = { id: 'MED-001', name: 'Test "Medicine"', generic: "Synthetic generic", category: "Analgesic", unit: "Tablets", stock, reorder: 5, cost: 2.5, price: 5, location: "<Shelf>", supplier: 'Sample "supplier"', expiry: "2027-10-25" };
  const dialogs = [], notices = [];
  const c = vm.createContext({ state: { screen: "app", page: "inventory", role, subview: "list", filter: "all", search: "", selectedId: item.id, firebase: { uid: "synthetic", idToken: "synthetic-token" } }, data: { inventory: [item] }, modalRoot: { querySelector: () => null },
    esc: value => String(value ?? "").replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll('"', "&quot;"),
    cap: value => value, money: value => "PHP " + value, fmtDate: value => value || "Not recorded", queueMetric: () => "",
    statusBadge: value => `<span>${value}</span>`, showModal: options => dialogs.push(options), toast: (...args) => notices.push(args), AlphaWorkspaceReports });
  c.activeProfile = () => ({ accountType });
  for (const name of ["clinicAccountTypeLabel", "desktopWorkspaceRole", "supplyDisplayId", "stockStatus", "inventoryActions", "inventoryStockExportRows", "filteredSupplies", "renderInventory", "renderInventoryForm", "inventoryDetailDialog", "stockDialog", "infoBlock", "infoRow"]) vm.runInContext(extract(name), c);
  return { c, dialogs, notices };
}
test("inventory has one consistent labeled Manage action and removes the Transactions button completely", () => {
  for (const role of ["admin", "staff"]) {
    const { c } = fixture(role), html = c.renderInventory();
    assert.equal((html.match(/data-inventory-view=/g) || []).length, 1); assert.match(html, />Manage<\/button>/);
    assert.doesNotMatch(html, /fa-pills|fa-plus|fa-clock-rotate-left|data-stock=|data-inventory-edit=|data-inventory-delete=/);
    assert.match(html, /inventory-table/); assert.match(html, /aria-label="Search medicine inventory"/);
    assert.match(html, /role="region" aria-label="Medicine inventory" tabindex="0"/);
    assert.doesNotMatch(html, /data-transactions|Transactions/);
    assert.doesNotMatch(html, /data-inventory-calculator|Total Value|fa-peso-sign/);
    assert.match(html, /Test &quot;Medicine&quot;/); assert.equal(html.includes("data-inventory-add"), role === "admin");
    if (role === "admin") assert.match(html, /data-inventory-add><span class="account-add-icon" aria-hidden="true">\+<\/span><span>Add Medicine<\/span><\/button>/);
  }
});

test("Add Supply reuses the decorative plus from Add Account without changing permissions", () => {
  for (const role of ["admin", "staff"]) {
    const { c } = fixture(role); c.data.supplies = [];
    vm.runInContext(extract("renderSupplyInventory"), c);
    const html = c.renderSupplyInventory();
    assert.match(html, /role="region" aria-label="Supply inventory" tabindex="0"/);
    assert.equal(html.includes("data-supply-add"), role === "admin");
    if (role === "admin") assert.match(html, /data-supply-add><span class="account-add-icon" aria-hidden="true">\+<\/span><span>Add Supply<\/span><\/button>/);
  }
});

test("supply status and Manage cells contain only their controls, without dash separators", () => {
  for (const role of ["admin", "staff", "doctor"]) for (const stock of [0, 3, 12]) {
    const { c } = fixture(role);
    c.data.supplies = [{ id: "SUP-0001", name: "Gauze", unit: "Boxes", stock, reorder: 5 }];
    vm.runInContext(extract("renderSupplyInventory"), c);
    const before = JSON.stringify(c.data.supplies), html = c.renderSupplyInventory();
    const status = html.match(/<td class="supply-status-cell"[^>]*>([\s\S]*?)<\/td>/)[1];
    const actions = html.match(/<td class="supply-actions-cell"[^>]*>([\s\S]*?)<\/td>/)[1];
    assert.equal(status, '<div class="supply-status-control"><span>' + c.stockStatus(c.data.supplies[0]) + '</span></div>');
    assert.match(actions, /^<div class="actions"><button[^>]*data-supply-manage="SUP-0001">Manage<\/button><\/div>$/);
    assert.equal(JSON.stringify(c.data.supplies), before);
  }
});

test("supply table keeps accessible headers and full escaped values in its fitted cells", () => {
  const { c } = fixture();
  c.data.supplies = [{ id: "SUP-0001", name: 'Synthetic "Gauze"', supplier: '<Supplier>', location: 'Shelf "A"', stock: 12, reorder: 3 }];
  vm.runInContext(extract("renderSupplyInventory"), c);
  const before = JSON.stringify(c.data.supplies), html = c.renderSupplyInventory();
  assert.equal((html.match(/<th scope="col">/g) || []).length, 10);
  assert.match(html, /<strong title="SUP 001">SUP 001<\/strong>/);
  assert.match(html, /<strong title="Synthetic &quot;Gauze&quot;">Synthetic &quot;Gauze&quot;<\/strong>/);
  assert.match(html, /inventory-supplier-name" title="&lt;Supplier>">&lt;Supplier><\/span>/);
  assert.match(html, /inventory-location-name" title="Shelf &quot;A&quot;">Shelf &quot;A&quot;<\/span>/);
  assert.equal(JSON.stringify(c.data.supplies), before);
});

test("supply IDs display SUP 001 style in lists, Manage, stock and exports without rekeying records", () => {
  const { c } = fixture();
  c.data.supplies = [{ id: "SUP-0001", name: "Gauze", unit: "Boxes", stock: 4, reorder: 1 }];
  for (const name of ["filteredSupplies", "renderSupplyInventory", "renderSupplyManage", "renderSupplyStock", "inventoryStockExportPayload"]) vm.runInContext(extract(name), c);
  for (const [raw, expected] of [["SUP-0001", "SUP 001"], ["SUP-002", "SUP 002"], ["SUP 003", "SUP 003"], ["SUP-1024", "SUP 1024"], ["SUP-LEGACY", "SUP LEGACY"]]) assert.equal(c.supplyDisplayId(raw), expected);
  c.state.selectedId = "SUP-0001"; c.state.supplyStockMode = "add";
  const before = JSON.stringify(c.data.supplies);
  assert.match(c.renderSupplyInventory(), /data-label="Supply ID"><strong title="SUP 001">SUP 001<\/strong>/);
  assert.match(c.renderSupplyInventory(), /data-supply-manage="SUP-0001"/);
  assert.match(c.renderSupplyManage(), /<span>Supply ID:<\/span><strong>SUP 001<\/strong>/);
  assert.match(c.renderSupplyStock(), /SUP 001/);
  assert.equal(c.inventoryStockExportPayload("pdf", "supply").rows[0].supplyId, "SUP 001");
  c.state.search = "SUP 001"; assert.equal(c.filteredSupplies().length, 1);
  c.state.search = "SUP-0001"; assert.equal(c.filteredSupplies().length, 1);
  assert.equal(JSON.stringify(c.data.supplies), before);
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

test("Add and Edit Medicine do not render a calculator", () => {
  const {c}=fixture();
  for(const selectedId of [null,'MED-001']){c.state.selectedId=selectedId;const html=c.renderInventoryForm();assert.doesNotMatch(html,/Calculator|data-inventory-calculator/);assert.equal((html.match(/account-floating-field/g)||[]).length,9);}
});

test("medicine form has an accessible Back arrow and retains custom sample supplier on edit", () => {
  const { c } = fixture(), html = c.renderInventoryForm();
  assert.doesNotMatch(html, /Stock status is calculated automatically|Back to Manage/);
  assert.match(html, /data-back-list><i class="fa-solid fa-arrow-left" aria-hidden="true"><\/i> Back<\/button>/);
  assert.match(html, /<input id="medicineSupplier" name="supplier"[^>]*value="Sample &quot;supplier&quot;"/);
  assert.equal((html.match(/account-floating-field/g) || []).length, 9);
  assert.doesNotMatch(html, /medicineCost|medicinePrice|Cost Price|Selling Price/);
});
test("Manage Medicine labels every field and permits Admin/Doctor deletion without broadening edit or stock access", () => {
  for (const [role, accountType] of [["admin", ""], ["staff", ""], ["doctor", ""], ["staff", "Doctor"]]) for (const stock of [12, 0]) {
    const { c, dialogs } = fixture(role, stock, accountType); c.inventoryDetailDialog("MED-001"); const dialog = dialogs[0];
    assert.equal(dialog.className, "inventory-detail-modal"); assert.doesNotMatch(dialog.footer, /<i\b|<svg\b/);
    assert.equal(dialog.title, "Manage Medicine"); assert.match(dialog.body, /Test &quot;Medicine&quot;/); assert.match(dialog.body, /&lt;Shelf>/);
    for (const label of ["Medicine name", "Generic name", "Category", "Unit", "Supplier", "Expiration", "Storage Location", "Available", "Reorder level", "Status"]) assert.match(dialog.body, new RegExp(label));
    assert.doesNotMatch(dialog.body, /Stock and pricing|Selling price|PHP |Cost/);
    assert.equal(dialog.footer.includes("data-inventory-edit"), role === "admin"); assert.equal(dialog.footer.includes("data-inventory-delete"), role === "admin" || role === "doctor" || accountType === "Doctor");
    assert.match(dialog.body, /<span>Medicine ID:<\/span><strong>MED-001<\/strong>/);
    assert.ok(dialog.body.indexOf('Medicine information') < dialog.body.indexOf('<h4>Supply</h4>'));
    assert.ok(dialog.body.indexOf('<h4>Supply</h4>') < dialog.body.indexOf('<h4>Stock</h4>'));
    assert.equal(dialog.footer.includes('data-mode="add"'), role !== "doctor"); assert.equal(dialog.footer.includes('data-mode="remove"'), role !== "doctor");
    assert.equal(dialog.footer.includes('disabled title="Out of stock"'), stock === 0 && role !== "doctor");
  }
});
test("Manage Supply uses the medicine-style summary, three information boxes and accurate role/stock actions", () => {
  for(const [role,accountType] of [["admin",""],["staff",""],["doctor",""],["staff","Doctor"]])for(const stock of [0,12]){
    const {c,dialogs}=fixture(role,stock,accountType);
    c.data.supplies=[{id:"SUP-BOX",name:'Synthetic "Gauze"',category:"First aid",unit:"boxes",stock,reorder:5,supplier:'Sample "supplier"',location:"<Cabinet>"}];
    c.state.selectedId="SUP-BOX";c.state.inventoryView='supplies';vm.runInContext(extract("renderSupplyManage"),c);vm.runInContext(extract("supplyDetailDialog"),c);
    const before=JSON.stringify(c.data.supplies);c.supplyDetailDialog('SUP-BOX');const dialog=dialogs[0],html=dialog.body;
    assert.equal(dialog.title,'Manage Supply');assert.equal(dialog.className,'inventory-detail-modal supply-detail-modal');assert.match(html,/class="inventory-detail-hero"/);
    assert.match(html,/<h3>Synthetic &quot;Gauze&quot;<\/h3>/);assert.match(html,/<strong>SUP BOX<\/strong>/);
    assert.equal((html.match(/class="info-block"/g)||[]).length,3);
    for(const label of ["Supply name","Category","Unit","Supplier","Storage Location","Available","Reorder level","Status"])assert.match(html,new RegExp(label));
    assert.match(html,/Sample &quot;supplier&quot;/);assert.match(html,/&lt;Cabinet>/);
    assert.match(html,new RegExp(stock+" boxes"));
    assert.equal(dialog.footer.includes('data-supply-edit="SUP-BOX"'),role==="admin");
    assert.equal(dialog.footer.includes('data-supply-delete="SUP-BOX"'),role==="admin"||role==="doctor"||accountType==="Doctor");
    assert.equal(dialog.footer.includes('data-supply-stock="add"'),role!=="doctor");
    assert.equal(/data-supply-stock="remove" disabled/.test(dialog.footer),stock===0&&role!=="doctor");
    assert.ok(html.indexOf('Supply information') < html.indexOf('<h4>Storage</h4>'));
    assert.match(dialog.footer,/data-close-modal>Close<\/button>/);assert.equal(JSON.stringify(c.data.supplies),before);
  }
});
test("stock actions cannot open outside Manage and reject stale references, unsupported modes and unauthorized accounts", () => {
  for (const role of ["admin", "staff"]) { const f = fixture(role); assert.equal(f.c.stockDialog("MED-001", "add"), false); assert.equal(f.dialogs.length, 0); }
  for (const [role, stock, id, mode] of [["admin", 12, "missing", "add"], ["staff", 0, "MED-001", "dispense"], ["patient", 12, "MED-001", "add"], ["admin", 12, "MED-001", "unknown"]]) {
    const { c, dialogs, notices } = fixture(role, stock); c.stockDialog(id, mode); assert.equal(dialogs.length, 0); assert.equal(notices.length, 1);
  }
});
