"use strict";
const test = require("node:test"), assert = require("node:assert/strict"), fs = require("node:fs"), vm = require("node:vm");
const AlphaSmpe = require("../src/js/smpe");
const source = fs.readFileSync(require.resolve("../src/app.js"), "utf8");
function body(name) { const start = source.search(new RegExp("^(?:async )?function " + name + "\\(", "m")), rest = source.slice(start); assert.ok(start >= 0); return rest.slice(0, rest.indexOf("\n}") + 2); }
const old = (type = "smape", uid = "patient", id = "form") => ({ id, recordKey: id, userId: uid, examinationType: type, recordType: "patient_medical_record", patientSubmitted: true,
  medicalRecordId: type.toUpperCase() + "-TEST", revision: 1, status: "Approved", submittedAt: "2025-11-13T01:00:00Z", reviewedAt: "2025-11-13T02:00:00Z", updatedAt: "2025-11-13T02:00:00Z",
  personalBackground: { firstName: "Synthetic", lastName: "Patient" }, physicalAssessment: { weight: "60" } });
function fixture(type = "smape") {
  const original = old(type), current = { ...old(type), status: "Pending", revision: 3, submittedAt: "2026-11-13T01:00:00Z", updatedAt: "2026-11-13T02:00:00Z", physicalAssessment: { weight: "65" },
    reviewHistory: [original], revisionHistory: [original, { ...old(type), status: "Pending", revision: 2 }] };
  const data = { medicalRecords: [current, old(type, "other-patient", "other"), old(type === "smape" ? "mape" : "smape", "patient", "other-type")], patients: [] };
  const state = { screen: "app", page: "records", role: "staff", subview: "list", firebase: { idToken: "synthetic" }, medicalRecordsView: type === "mape" ? "mape" : "approval", search: "" };
  const calls = { renders: 0, modals: [] };
  const c = vm.createContext({ AlphaSmpe, data, state, console, Date, JSON, esc: AlphaSmpe.escape, toast() {}, showModal: value => calls.modals.push(value), closeModal() {}, renderAtWorkspaceTop: () => calls.renders++, renderRecords() {}, renderWorkspacePageInPlace() {} });
  for (const name of ["smpeData", "smpeStatusBadge", "smpeDirectoryDateKey", "filteredSmpeDirectory", "renderSmpeDirectory", "openSmpeForm", "showPreviousSmpeForms", "openPreviousSmpeForm", "returnFromPreviousSmpeForm", "renderSmpeDetail", "startSmpeEdit"]) vm.runInContext(body(name), c);
  c.openSmpeForm("form");
  return { c, state, data, calls, original };
}
for (const type of ["smape", "mape"]) {
  test(type + " pending lists and review screens show save dates, not Revision 2/3", () => {
    const f = fixture(type), detail = f.c.renderSmpeDetail(), directory = f.c.renderSmpeDirectory();
    assert.match(detail, /data-smpe-edit[^>]*>Edit Form<\/button>/); assert.match(detail, /Last saved/);
    assert.doesNotMatch(detail, /data-smpe-previous|>Edit Vital Signs</);
    assert.doesNotMatch(detail + directory, /Revision [0-9]|form, revision/);
    assert.match(detail, /data-smpe-edit/);
  });
  test(type + " Previous Forms is patient/type-scoped, read-only and returns to the original review draft", () => {
    const f = fixture(type), before = JSON.stringify(f.data);
    f.state.smpeSelection.reviewRemarks = "Synthetic unfinished review note"; f.state.smpeSelection.reviewConfirmed = true;
    f.c.showPreviousSmpeForms();
    const modal = f.calls.modals.at(-1);
    assert.equal((modal.body.match(/data-smpe-previous-open=/g) || []).length, 1);
    assert.doesNotMatch(modal.body, /other-patient|other-type/);
    f.c.openPreviousSmpeForm("form", AlphaSmpe.versionRef(f.original));
    assert.equal(f.state.smpeSelection.record.physicalAssessment.weight, "60");
    const html = f.c.renderSmpeDetail(); assert.match(html, /Back to Current Form/); assert.doesNotMatch(html, /data-smpe-edit(?:\s|>)/);
    assert.doesNotMatch(html, /Completed Review|Reviewed by:|Review remarks:|saved version at the time of review|smpe-review-summary|Form notes and full answers/);
    assert.match(html, /data-smpe-pdf/);
    f.c.startSmpeEdit(); assert.equal(f.state.smpeSelection.editDraft, undefined);
    f.c.returnFromPreviousSmpeForm();
    assert.equal(f.state.smpeSelection.record.physicalAssessment.weight, "65");
    assert.equal(f.state.smpeSelection.reviewRemarks, "Synthetic unfinished review note");
    assert.equal(f.state.smpeSelection.reviewConfirmed, true); assert.equal(f.state.formDirty, true);
    assert.equal(JSON.stringify(f.data), before);
  });
}
test("previous-form controls cannot discard an active vital-sign edit or open another patient/type", () => {
  const f = fixture(), selected = f.state.smpeSelection;
  f.c.openPreviousSmpeForm("other", AlphaSmpe.versionRef(old())); assert.equal(f.state.smpeSelection, selected);
  selected.editDraft = { physicalAssessment: { weight: "70" } };
  f.c.showPreviousSmpeForms(); assert.equal(f.calls.modals.length, 0);
  f.c.openPreviousSmpeForm("form", AlphaSmpe.versionRef(f.original)); assert.equal(f.state.smpeSelection, selected);
});
test("older separate record keys remain available while incomplete copies and current approved snapshots do not", () => {
  const previous = old(), current = { ...old(), id: "current", recordKey: "current", submittedAt: "2026-11-13T01:00:00Z" };
  const rows = AlphaSmpe.previousForms([previous, current], current);
  assert.equal(rows.length, 1); assert.equal(rows[0].key, "form");
});
