const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const test = require("node:test");
const vm = require("node:vm");

const source = fs.readFileSync(path.join(__dirname, "../../app.js"), "utf8");
const start = source.indexOf("function renderInventoryForm()");
const remaining = source.slice(start);
const end = remaining.slice(1).search(/\n(?:async )?function /);
const formSource = remaining.slice(0, end + 1);

function renderer(item = null) {
  const context = vm.createContext({
    state: { role: "admin", selectedId: item?.id || null },
    data: { inventory: item ? [item] : [] },
    esc: value => String(value ?? "").replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll('"', "&quot;"),
  });
  vm.runInContext(formSource, context);
  return context.renderInventoryForm();
}

test("Add Medicine uses nine evenly grouped floating fields without price controls or asterisks", () => {
  const html = renderer();
  assert.match(html, />Add Medicine<\/h2>/);
  assert.doesNotMatch(html, />Medicine<\/h2>/);
  assert.doesNotMatch(html, /data-inventory-calculator|Calculator/);
  assert.equal((html.match(/account-floating-field/g) || []).length, 9);
  assert.match(html, /inventory-medicine-fields/);
  assert.doesNotMatch(html, /medicineCost|medicinePrice|Cost Price|Selling Price|name="cost"|name="price"/);
  assert.doesNotMatch(html, /<label\b[^>]*>[^<]*\*/);
  for (const [id, name, label] of [["medicineName", "name", "Medicine Name"], ["medicineGeneric", "generic", "Generic Name (optional)"], ["medicineCategory", "category", "Category"], ["medicineStock", "stock", "Current Stock"], ["medicineUnit", "unit", "Unit"], ["medicineReorder", "reorder", "Reorder Level"], ["medicineSupplier", "supplier", "Supplier"], ["medicineExpiry", "expiry", "Expiry Date (optional)"], ["medicineLocation", "location", "Storage Location"]]) {
    assert.match(html, new RegExp(`<(?:input|select) id="${id}" name="${name}"`));
    assert.ok(html.includes(`<label for="${id}">${label}</label>`));
  }
  assert.doesNotMatch(html, /name="(?:generic|expiry)"[^>]*required/);
  assert.match(html, /data-back-list>Cancel<\/button>/);
  assert.match(html, />Add Medicine<\/button>/);
  assert.doesNotMatch(html, />Save Medicine<\/button>/);
  assert.match(html, /data-back-list><i class="fa-solid fa-arrow-left" aria-hidden="true"><\/i> Back<\/button>/);
});

test("Edit Medicine preserves saved categories and units outside the standard choices", () => {
  const html = renderer({ id: "MED-060", name: "Test medicine", category: "Tablets & Capsules", unit: "Units" });
  assert.match(html, /<option value="Tablets &amp; Capsules" selected>Tablets &amp; Capsules<\/option>/);
  assert.match(html, /<option value="Units" selected>Units<\/option>/);
});

test("Desktop Accounts uses the short Back label while preserving its list-navigation handler", () => {
  const start = source.indexOf('function renderStaffForm()'), rest = source.slice(start), end = rest.slice(1).search(/\n(?:async )?function /);
  const form = rest.slice(0, end + 1);
  assert.match(form, /data-back-list><i class="fa-solid fa-arrow-left" aria-hidden="true"><\/i> Back<\/button>/);
  assert.doesNotMatch(form, /Back to Accounts/);
});

test("medicine requires its name and quantities and accepts blank generic name and expiry", () => {
  const html = renderer();
  for (const name of ["name", "stock", "reorder"]) assert.match(html, new RegExp(`name="${name}"[^>]*required`));
  for (const name of ["generic", "expiry", "supplier", "location"]) assert.doesNotMatch(html, new RegExp(`name="${name}"[^>]*required`));
  for (const name of ["stock", "reorder"]) assert.match(html, new RegExp(`name="${name}" type="number" min="0"`));
  assert.match(html, /name="reorder"[^>]*value="20"/);
  assert.match(html, /name="stock"[^>]*value="0"/);
  assert.match(html, /name="expiry" type="date"[^>]*value=""/);
  assert.match(html, />Analgesic<\/option>/);
  assert.match(html, />Tablets<\/option>/);
  assert.match(html, /<option value="None" selected>None<\/option>/);
  assert.match(html, /<input id="medicineSupplier" name="supplier"[^>]*value=""/);
  assert.doesNotMatch(html, /<select id="medicineSupplier"|MedSource PH|Generika Supply|Lifecare Medical/i);
});

test("Edit Medicine keeps saved values, including zero, and escapes text attributes", () => {
  const html = renderer({ id: "MED-0001", name: 'Test "Medicine"', generic: "Test & Generic", category: "Antibiotic", stock: 0, unit: "Bottles", reorder: 0, cost: 12.5, price: 25.75, supplier: "Generika Supply", expiry: "2027-10-13", location: '<Shelf "A">' });
  assert.match(html, />Edit Medicine<\/h2>/);
  assert.doesNotMatch(html, /data-inventory-calculator/);
  assert.match(html, /name="name"[^>]*value="Test &quot;Medicine&quot;"/);
  assert.match(html, /name="generic"[^>]*value="Test &amp; Generic"/);
  assert.match(html, /name="reorder"[^>]*value="0"/);
  assert.doesNotMatch(html, /name="cost"|name="price"|Cost Price|Selling Price/);
  assert.match(html, /name="expiry"[^>]*value="2027-10-13"/);
  assert.match(html, /name="location"[^>]*value="&lt;Shelf &quot;A&quot;>"/);
  for (const value of ["Antibiotic", "Bottles"]) assert.match(html, new RegExp(`<option value="${value}" selected>${value}</option>`));
  assert.match(html, /name="supplier"[^>]*value="Generika Supply"/);
});
