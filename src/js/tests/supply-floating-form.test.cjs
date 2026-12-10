"use strict";
const assert = require("node:assert/strict"), fs = require("node:fs"), path = require("node:path"), test = require("node:test"), vm = require("node:vm");
const source = fs.readFileSync(path.join(__dirname, "../../app.js"), "utf8");
const start = source.indexOf("function renderSupplyForm()"), rest = source.slice(start), end = rest.slice(1).search(/\n(?:async )?function /);
function render(item, role = "admin") {
  const context = vm.createContext({ state: { role, selectedId: item?.id || null }, data: { supplies: item ? [item] : [] },
    esc: value => String(value ?? "").replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll('"', "&quot;") });
  vm.runInContext(rest.slice(0, end + 1), context); return context.renderSupplyForm();
}
test("Add Supply keeps all seven labelled fields and uses a short Back button", () => {
  const html = render(); assert.match(html, /data-supply-back><i class="fa-solid fa-arrow-left" aria-hidden="true"><\/i> Back<\/button>/); assert.doesNotMatch(html, /Back to Supply Inventory/);
  assert.match(html, />Add Supply<\/h2>/); assert.equal((html.match(/account-floating-field/g) || []).length, 7);
  for (const [id, label] of [["supplyName", "Supply name"], ["supplyCategory", "Category"], ["supplyUnit", "Unit (optional)"], ["supplyReorder", "Reorder level"], ["supplyStock", "Starting stock"], ["supplySupplier", "Supplier"], ["supplyLocation", "Storage location"]]) {
    assert.match(html, new RegExp('<input id="' + id + '"')); assert.ok(html.includes(`<label for="${id}">${label}</label>`));
  }
});
test("Edit Supply keeps saved details and stock read-only instead of offering a starting-stock reset", () => {
  const html = render({ id: "SUP-QA", name: 'Synthetic "Gauze"', unit: "packs", stock: 12, reorder: 0, supplier: "Sample & Supplier", location: "Cabinet A" });
  assert.match(html, />Edit Supply<\/h2>/); assert.match(html, /value="Synthetic &quot;Gauze&quot;"/); assert.match(html, /value="Sample &amp; Supplier"/);
  assert.match(html, /data-supply-back><i class="fa-solid fa-arrow-left" aria-hidden="true"><\/i> Back<\/button>/); assert.doesNotMatch(html, /Back to Manage/);
  assert.match(html, /name="reorder"[^>]*value="0"/); assert.match(html, /<strong>12 packs<\/strong>/); assert.doesNotMatch(html, /id="supplyStock"/);
});
test("Supply form permissions and required/minimum numeric validation remain unchanged", () => {
  assert.doesNotMatch(render(null, "staff"), /<form/); const html = render();
  for (const name of ["name", "reorder", "stock"]) assert.match(html, new RegExp('name="' + name + '"[^>]*required'));
  assert.doesNotMatch(html, /name="unit"[^>]*required/);
  for (const name of ["reorder", "stock"]) assert.match(html, new RegExp('name="' + name + '" type="number" min="0" step="1"'));
});
