"use strict";

const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const test = require("node:test");
const vm = require("node:vm");

const source = fs.readFileSync(path.join(__dirname, "../../app.js"), "utf8");
const navigation = source.match(/const navByRole = \{[\s\S]*?\n\};/)[0];

function functionSource(name) {
  const match = [...source.matchAll(new RegExp(`^(?:async )?function ${name}\\(`, "gm"))].at(-1);
  assert.ok(match, `${name} exists`);
  const remaining = source.slice(match.index);
  const end = remaining.slice(1).search(/\n(?:async )?function /);
  return end < 0 ? remaining : remaining.slice(0, end + 1);
}

function workspace() {
  const calls = { render: 0, toast: [], confirm: [], persist: 0, clear: 0, close: [], manage: [] };
  const context = vm.createContext({
    state: {
      screen: "app", role: "admin", page: "dashboard", inventoryView: "medicine", inventoryMenuOpen: false,
      formDirty: false, search: "", filter: "all", subview: "list", selectedId: null,
      recordsMenuOpen: false, queueMenuOpen: false, appointmentsMenuOpen: false,
      scheduleMenuOpen: false, accessMenuOpen: false, profileOpen: false, sidebarOpen: false,
    },
    activeProfile: () => ({ accountType: "Staff", accountRole: "staff" }),
    data: { inventory: [{ id: "MED-SYNTHETIC" }], supplies: [{ id: "SUP-SYNTHETIC" }] },
    inventoryDetailDialog: id => { calls.manage.push(id); return true; },
    supplyDetailDialog: id => { calls.manage.push(id); return true; },
    renderAtWorkspaceTop: () => { calls.render++; },
    toast: (...args) => calls.toast.push(args),
    confirmAction: (...args) => calls.confirm.push(args),
    persistVisibleFormDrafts: () => calls.persist++,
    clearVisibleFormDrafts: () => calls.clear++,
    closeModal: options => calls.close.push(options),
    document: { querySelector: () => null, querySelectorAll: () => [] },
    calls,
  });
  vm.runInContext(`${navigation}\nthis.navByRole = navByRole;`, context);
  for (const name of ["clinicAccountTypeLabel", "desktopWorkspaceRole", "isAccountAccessPage", "canAccessDesktopPage", "inventoryViewOptions", "openInventoryView", "returnFromSupplyView", "returnToMedicineManage", "handleConfirm", "workspacePageMeta", "sidebarNavItem"]) {
    vm.runInContext(functionSource(name), context);
  }
  return context;
}

test("Admin and Staff get one Medicines & Supplies menu with two inventory sections", () => {
  const context = workspace();
  for (const role of ["admin", "staff"]) {
    context.state.role = role;
    const menu = context.navByRole[role];
    const entry = menu.find(([id]) => id === "inventory");
    assert.equal(entry[2], "Medicines & Supplies");
    assert.deepEqual(Array.from(context.inventoryViewOptions(), ([id, , label]) => [id, label]), [
      ["medicine", "Medicine Inventory"], ["supplies", "Supply Inventory"],
    ]);
    const html = context.sidebarNavItem(entry);
    assert.match(html, /Medicines & Supplies/);
    assert.match(html, /aria-label="Medicines & Supplies sections"/);
    assert.doesNotMatch(html, /Inventory Management/i);
    assert.match(html, /data-inventory-section="medicine"[^>]*>[\s\S]*?Medicine Inventory/);
    assert.match(html, /data-inventory-section="supplies"[^>]*>[\s\S]*?Supply Inventory/);
    assert.equal(menu.filter(([id]) => id === "inventory").length, 1);
  }
});

test("Selecting a child opens the matching section and keeps the workspace menu expanded", () => {
  const context = workspace();
  for (const [view, expectedTitle] of [["medicine", "Medicine Inventory"], ["supplies", "Supply Inventory"]]) {
    context.state.page = "dashboard";
    assert.equal(context.openInventoryView(view), undefined);
    assert.equal(context.state.page, "inventory");
    assert.equal(context.state.inventoryView, view);
    assert.equal(context.state.inventoryMenuOpen, true);
    assert.equal(context.state.subview, "list");
    assert.equal(context.state.selectedId, null);
    assert.equal(context.workspacePageMeta("inventory")[0], expectedTitle);
    assert.match(context.sidebarNavItem(["inventory", "fa-boxes-stacked", "Medicines & Supplies"]), new RegExp(`data-inventory-section="${view}" aria-current="page"`));
  }
  assert.equal(context.calls.render, 2);
});

test("dirty Medicine and Supply forms ask before either workspace destination, including the current section", async () => {
  for (const role of ["admin", "staff"]) for (const from of ["medicine", "supplies"]) for (const target of ["medicine", "supplies"]) {
    const c = workspace();
    Object.assign(c.state, { role, page: "inventory", inventoryView: from, subview: from === "medicine" ? "form" : "supply_form", selectedId: "SYNTHETIC", formDirty: true });
    const before = JSON.stringify(c.state);
    c.openInventoryView(target);
    assert.equal(JSON.stringify(c.state), before, "A prompt never resets the form");
    assert.equal(c.calls.render, 0); assert.equal(c.calls.clear, 0); assert.equal(c.calls.persist, 1);
    assert.deepEqual(c.calls.confirm[0], ["Discard unsaved changes?", "Your changes have not been saved. Discard them and open " + (target === "medicine" ? "Medicine Inventory" : "Supply Inventory") + "?", "inventoryViewDiscard", target, "Discard", true]);
    await c.handleConfirm("inventoryViewDiscard", target);
    assert.equal(c.state.inventoryView, target); assert.equal(c.state.subview, "list");
    assert.equal(c.state.selectedId, null); assert.equal(c.state.formDirty, false);
    assert.equal(c.calls.clear, 1); assert.equal(c.calls.render, 1);
    assert.equal(c.calls.close[0].preserveDraft, false, "Discarded drafts must not be recreated when closing the prompt");
  }
});

test("Edit Medicine Back returns to the same Manage dialog without changing saved data or filters", () => {
  const c = workspace();
  Object.assign(c.state, {page:"inventory",subview:"form",selectedId:"MED-SYNTHETIC",search:"Synthetic",filter:"low_stock"});
  const before = JSON.stringify(c.data);
  assert.equal(c.returnToMedicineManage(),true);
  assert.deepEqual(c.calls.manage,["MED-SYNTHETIC"]);
  assert.equal(c.calls.render,1);assert.equal(c.state.subview,"list");assert.equal(c.state.selectedId,null);
  assert.equal(c.state.search,"Synthetic");assert.equal(c.state.filter,"low_stock");
  assert.equal(JSON.stringify(c.data),before);assert.equal(c.calls.confirm.length,0);
});
test("discarded medicine edits return to Manage while stale confirmations cannot redirect a different item", async () => {
  const c = workspace();
  Object.assign(c.state,{page:"inventory",subview:"form",selectedId:"MED-SYNTHETIC",formDirty:true});
  const before=JSON.stringify(c.state);
  c.returnToMedicineManage();
  assert.equal(JSON.stringify(c.state),before);assert.equal(c.calls.persist,1);assert.equal(c.calls.manage.length,0);
  assert.equal(c.calls.confirm[0][2],"medicineBackDiscard");assert.equal(c.calls.confirm[0][3],"MED-SYNTHETIC");
  await c.handleConfirm("medicineBackDiscard","different-item");assert.equal(c.calls.clear,0);assert.equal(c.state.formDirty,true);
  await c.handleConfirm("medicineBackDiscard","MED-SYNTHETIC");
  assert.equal(c.calls.clear,1);assert.equal(c.calls.close[0].preserveDraft,false);
  assert.deepEqual(c.calls.manage,["MED-SYNTHETIC"]);assert.equal(c.state.formDirty,false);
});
test("medicine return rejects stale roles, screens and destinations; deleted items fall back to the list", () => {
  for (const extra of [{role:"staff"},{screen:"pin-lock"},{page:"dashboard"},{inventoryView:"supplies"},{subview:"list"},{selectedId:null}]) {
    const c=workspace();Object.assign(c.state,{page:"inventory",subview:"form",selectedId:"MED-SYNTHETIC",...extra});
    assert.equal(c.returnToMedicineManage(),false);assert.equal(c.calls.manage.length,0);assert.equal(c.calls.render,0);
  }
  const c=workspace();Object.assign(c.state,{page:"inventory",subview:"form",selectedId:"deleted-item"});
  assert.equal(c.returnToMedicineManage(),false);assert.equal(c.calls.render,1);assert.equal(c.calls.manage.length,0);assert.equal(c.state.subview,"list");assert.equal(c.calls.toast.length,1);
});

test("Supply Back confirms unsaved add, edit and stock forms, then returns to the correct destination", async () => {
  for (const [subview, selectedId, destination] of [["supply_form", null, "list"], ["supply_form", "SUP-SYNTHETIC", "supply_manage"], ["supply_stock", "SUP-SYNTHETIC", "supply_manage"]]) {
    const c = workspace();
    Object.assign(c.state, { page: "inventory", inventoryView: "supplies", subview, selectedId, formDirty: true });
    const before = JSON.stringify(c.state);
    c.returnFromSupplyView();
    assert.equal(JSON.stringify(c.state), before); assert.equal(c.calls.render, 0); assert.equal(c.calls.clear, 0);
    assert.equal(c.calls.confirm[0][0], "Discard unsaved changes?");
    assert.equal(c.calls.confirm[0][2], "supplyBackDiscard");
    await c.handleConfirm("supplyBackDiscard", "yes");
    assert.equal(c.state.subview, 'list'); assert.equal(c.state.formDirty, false);
    assert.equal(c.state.selectedId, null); assert.equal(c.calls.clear, 1); assert.equal(c.calls.render, 1);
    assert.deepEqual(c.calls.manage, destination === 'supply_manage' ? [selectedId] : []);
  }
});

test("pristine forms leave without a prompt and in-progress saves cannot be discarded", async () => {
  const clean = workspace();
  Object.assign(clean.state, { page: "inventory", inventoryView: "supplies", subview: "supply_form" });
  clean.returnFromSupplyView();
  assert.equal(clean.state.subview, "list"); assert.equal(clean.calls.confirm.length, 0);
  for (const saving of ["supplySaving", "supplyStockSaving"]) {
    const c = workspace();
    Object.assign(c.state, { page: "inventory", inventoryView: "supplies", subview: "supply_form", formDirty: true, [saving]: true });
    const before = JSON.stringify(c.state);
    c.openInventoryView("medicine"); c.returnFromSupplyView();
    await c.handleConfirm("inventoryViewDiscard", "medicine"); await c.handleConfirm("supplyBackDiscard", "yes");
    assert.equal(JSON.stringify(c.state), before); assert.equal(c.calls.clear, 0); assert.equal(c.calls.render, 0); assert.equal(c.calls.confirm.length, 0);
  }
});

test("invalid or unauthorized inventory destinations never discard a draft", async () => {
  for (const [role, target] of [["patient", "medicine"], ["admin", "invalid"]]) {
    const c = workspace();
    Object.assign(c.state, { role, formDirty: true });
    assert.equal(c.openInventoryView(target), false);
    await c.handleConfirm("inventoryViewDiscard", target);
    assert.equal(c.calls.persist, 0); assert.equal(c.calls.clear, 0); assert.equal(c.calls.render, 0); assert.equal(c.calls.confirm.length, 0);
  }
});
