// Offline UI/native PDF QA: synthetic records, no clinic session or network.
const { app, BrowserWindow } = require("electron");
require('./electron-test-lifecycle.cjs').installTestLifecycle(app);
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const smpe = require("../src/js/smpe");
const { createSmpePdf } = require("../smpe-pdf");
const { submitSmpe, __test: workflow } = require("../backend/src/smpe-routes");
const source = fs.readFileSync(path.join(__dirname, "../src/app.js"), "utf8");
const moduleSource = fs.readFileSync(path.join(__dirname, "../src/js/smpe.js"), "utf8");
const layoutSource = fs.readFileSync(path.join(__dirname, "../src/js/examination-forms.js"), "utf8");
const typesSource = fs.readFileSync(path.join(__dirname, "../backend/src/examination-types.js"), "utf8");
const font = fs.readFileSync(path.join(__dirname, "../src/assets/fonts/Poppins-Medium.ttf")).toString("base64");
const logo = "data:image/png;base64," + fs.readFileSync(path.join(__dirname, "../src/assets/alphastarlogo.png")).toString("base64");
const formImage = "data:image/jpeg;base64," + fs.readFileSync(path.join(__dirname, "../src/assets/SMAPE.jpg")).toString("base64");
const css = fs.readFileSync(path.join(__dirname, "../src/styles.css"), "utf8").replace("./assets/fonts/Poppins-Medium.ttf", "data:font/ttf;base64," + font);
const output = path.join(__dirname, "../out/smpe-qa");
function functionSource(name) {
  const matches = [...source.matchAll(new RegExp("^(?:async )?function " + name + "\\(", "gm"))];
  assert.ok(matches.length, name + " exists");
  const rest = source.slice(matches.at(-1).index), end = rest.slice(1).search(/\n(?:async )?function /);
  return end < 0 ? rest : rest.slice(0, end + 1);
}
function clickBlock(startText, endText) {
  const start = source.indexOf(startText), end = source.indexOf(endText, start + startText.length);
  assert.ok(start >= 0 && end > start, startText);
  return source.slice(start, end);
}
const personal = Object.fromEntries(smpe.personalFields.map(([key]) => [key, "Test " + key]));
Object.assign(personal, { firstName: "Synthetic", middleName: "Only", lastName: "Patient", sex: "Female", age: "18", dateOfBirth: "2008-10-13", emailAddress: "synthetic@example.test", contactNumber: "09123456789" });
const payload = { personalBackground: personal, medicalHistory: Object.fromEntries(smpe.historyFields.map(([key], index) => [key, index % 4 ? "no" : "yes"])),
  medicalHistoryDetails: { tuberculosis: "TEST ONLY - patient-provided answer.", frequentSevereHeadache: "TEST ONLY - Headache details.", previousOperations: "<script>Not executable</script>" },
  physicalAssessment: { height: "158", weight: "52", bloodPressure: "120/80", pulseRate: "75", respiratoryRate: "18", temperature: "36.5", remarks: "TEST ONLY - measurements submitted by patient." } };
const NOW = Date.parse("2026-10-13T04:00:00Z");
const root = { users: { patient: { role: "patient" }, staff: { role: "staff", name: "Synthetic Reviewer" } } };
submitSmpe(root, payload, { uid: "patient" }, { recordKey: "test_form", medicalRecordId: "SMPE-TEST-001" }, NOW);
workflow.approveSmpe(root, "test_form", { expectedRevision: 1, expectedSubmittedAt: new Date(NOW).toISOString(), remarks: "TEST ONLY - reviewed first submission." }, { uid: "staff" }, NOW + 1000);
submitSmpe(root, { ...payload, personalBackground: { ...personal, firstName: "Updated Synthetic" } }, { uid: "patient" }, { recordKey: "test_form", editing: true }, NOW + 2000);
submitSmpe(root, { ...payload, personalBackground: { ...personal, firstName: "Second" } }, { uid: "patient" }, { recordKey: "second_form", medicalRecordId: "SMPE-TEST-002" }, NOW + 3000);
const records = Object.entries(root.medicalRecords).map(([recordKey, record]) => ({ ...record, recordKey }));
const functions = ["smpeDirectoryDateKey", "filteredSmpeDirectory", "smpeData", "smpeStatusBadge", "renderRecords", "renderSmpeDirectory", "renderPatientSmpeCards", "openSmpeForm", "renderSmpeDetail", "startSmpeEdit", "cancelSmpeEdit", "revealSmpeSaveAfterVitals", "updateSmpeEditDraft", "submitSmpeEdit", "submitSmpeReview", "downloadSelectedSmpePdf", "statusBadge",
  "notificationStorageId", "notificationTimestampMs", "notificationTypeMeta", "notificationDestinationPage", "visibleNotifications", "openNotificationRecord", "medicalRecordsViewOptions", "openMedicalRecordsView"];
function bootstrap() {
  const recordForm = AlphaSmpe.recordFormHtml;
  AlphaSmpe.recordFormHtml = (...args) => recordForm(...args).replace('src="./assets/SMAPE.jpg"', 'src="' + window.testFormImage + '"');
  const style = document.createElement("style"); style.textContent = window.testCss; document.head.append(style);
  Object.assign(window, {
    host: document.querySelector("#content"), data: { medicalRecords: window.testRecords, patients: [{ id: "PAT-TEST-001", patientNo: "PAT-TEST-001", userId: "patient", name: "Synthetic Patient" }], notifications: window.testNotices, appointments: [] },
    state: { page: "records", role: "staff", subview: "list", medicalRecordsView: "approval", search: "", firebase: { idToken: "synthetic-token", uid: "staff" }, smpeSaving: false },
    errors: [], approvals: [], downloads: [], edits: [], readIds: new Set(), failApproval: false, failEdit: false,
    NOTIFICATION_DELETED_KEY_BASE: "deleted", NOTIFICATION_READ_KEY_BASE: "read",
    desktopNotificationDismissals: () => ({ through: 0, ids: [] }),
    accountStorageKey: key => key, readStoredIdSet: key => key === "read" ? window.readIds : new Set(),
    bookingSourceForAppointment: row => row.bookingSource, notificationIsDesktopRelevant: row => row.userId === "desktop-staff",
    esc: AlphaSmpe.escape, cap: value => value[0].toUpperCase() + value.slice(1).replaceAll("_", " "),
    dashboardLogoSrc: () => window.testLogo,
    toast: (message, type) => window.errors.push({ message, type }),
    renderAtWorkspaceTop: () => { window.host.innerHTML = renderRecords(); window.scrollTo(0, 0); },
    renderWorkspacePageInPlace: () => { window.host.innerHTML = renderRecords(); },
    renderPatientRecordsDirectory: () => "<h2>Existing patient records</h2>",
    renewSecureDesktopSession: async () => true, markNotificationsReadInDesktop: rows => rows.forEach(row => window.readIds.add(row.id)),
    scheduleRealtimePoll: () => {}, loadFirebaseData: async () => true,
    desktopWorkspaceRole: () => state.role,
    canAccessDesktopPage: () => true, notificationModalIsOpen: () => true,
    modalRoot: document.querySelector("#modalRoot"), restoreVisibleFormDrafts: () => {},
    closeModal: () => { document.querySelector("#modalRoot").innerHTML = ""; }, refreshNotificationsModal: () => {}, relatedAppointmentForNotification: () => null,
  });
  window.AlphaFirebase = { invalidateClinicData: () => {}, friendlyError: error => error.message, approveSmpeRecord: async (token, key, input) => {
    approvals.push({ token, key, input });
    if (failApproval) throw Object.assign(new Error("The patient updated this form. Review the latest version."), { code: "SMPE_STALE" });
    const record = data.medicalRecords.find(record => record.recordKey === key);
    const reviewed = { ...record, status: "Approved", staffRemarks: input.remarks, reviewedAt: "2026-10-13T04:10:00Z", reviewedBy: "staff", reviewerName: "Synthetic Reviewer" };
    reviewed.reviewHistory = [...(record.reviewHistory || []), { ...reviewed, reviewHistory: undefined, revisionHistory: undefined }];
    return { ok: true, record: reviewed };
  }, updateSmpeRecord: async (token, key, input) => {
    edits.push({ token, key, input });
    if (failEdit) throw new Error("Fictional connection failure. Please retry.");
    const root = { users: { staff: { role: "staff", name: "Synthetic Reviewer" } }, medicalRecords: Object.fromEntries(data.medicalRecords.map(record => [record.recordKey, structuredClone(record)])) };
    return window.testUpdateSmpe(root, key, input, { uid: "staff" }, Date.parse("2026-10-19T04:00:00Z"));
  } };
  window.desktopBridge = { downloadSmpePdf: async payload => { downloads.push(payload); return { ok: true, filename: "test.pdf" }; } };
  document.addEventListener("submit", event => { event.preventDefault(); if (event.target.id === "smpeEditForm") void submitSmpeEdit(event.target); if (event.target.id === "smpeReviewForm") void submitSmpeReview(event.target); });
  document.addEventListener("input", event => { if (updateSmpeEditDraft(event.target)) return; if (event.target.name === "remarks") state.smpeSelection.reviewRemarks = event.target.value; });
  document.addEventListener("change", event => { if (updateSmpeEditDraft(event.target)) return; if (event.target.name === "reviewConfirmed") state.smpeSelection.reviewConfirmed = event.target.checked; });
}
async function browserTest() {
  const check = (condition, message) => { if (!condition) throw new Error(message); };
  const tick = () => new Promise(resolve => setTimeout(resolve, 0));
  renderAtWorkspaceTop();
  check(document.querySelectorAll("[data-medical-records-view]").length === 2, "Approval contains its matching nested History tab");
  check(!document.querySelector("[data-smpe-refresh]"), "SMPE Approval has no manual Refresh button");
  check(!document.querySelector(".smpe-heading") && !host.textContent.includes("Review each patient's submitted form"), "SMPE Approval description is removed");
  check(document.querySelector(".smpe-directory-toolbar") && document.querySelector(".smpe-directory-toolbar .search-box"), "SMPE directory starts with an organized search toolbar");
  check(document.querySelectorAll("[data-smpe-open]").length === 2, "Only current pending forms in approval");
  check(document.querySelectorAll(".badge-warning").length === 2, "Pending status is distinct from approved");
  check(visibleNotifications().filter(row => row.referenceId === "test_form" && row.revision === 2).length === 1, "Notifications deduplicate by version");
  const stored = data.notifications.find(row => row.id === "smpe-test_form-r2"); stored.read = true;
  check(visibleNotifications().find(row => row.id === stored.id).read, "Stored read state wins");
  readIds.add("smpe-second_form-r1"); check(visibleNotifications().find(row => row.id === "smpe-second_form-r1").read, "Local read state persists");
  const noticeLink = document.createElement("button"); noticeLink.dataset.noticeOpen = "smpe-test_form-r2"; document.body.append(noticeLink); noticeLink.click(); noticeLink.remove();
  check(state.notificationDetailId === "smpe-test_form-r2", "Notification first opens its detail rather than bypassing the notice");
  openNotificationRecord(state.notificationDetailId);
  check(state.smpeSelection.key === "test_form", "Review opens canonical patient form");
  check(document.querySelectorAll(".smpe-accessible-history li").length === 25, "All 25 history answers");
  check(document.querySelectorAll('.smpe-paper').length === 1 && !document.querySelector('.smpe-history-table, .smpe-fields, .smpe-form-preview'), 'One integrated form, without duplicate record panels');
  const recordShell = document.querySelector('.smpe-record-shell');
  const shellBox = recordShell.getBoundingClientRect();
  const shellStyle = getComputedStyle(recordShell);
  const titleBox = document.querySelector('#smpeRecordTitle').getBoundingClientRect();
  const recordOwner = document.querySelector('.smpe-record-owner');
  const ownerStyle = getComputedStyle(recordOwner);
  const approvalButtonBox = document.querySelector('#smpeReviewForm button[type="submit"]').getBoundingClientRect();
  const reviewCardStyle = getComputedStyle(document.querySelector('.smpe-review-summary'));
  const reviewGroupStyle = getComputedStyle(document.querySelector('.smpe-review-summary .form-group'));
  check(shellBox.top < titleBox.top && shellBox.bottom > approvalButtonBox.bottom, 'The visible record box runs from above the title to below approval');
  check(parseFloat(shellStyle.borderTopWidth) >= 1 && shellStyle.borderTopStyle === 'solid', 'The complete SMPE record has a visible outline');
  check(parseFloat(reviewCardStyle.borderTopWidth) >= 1 && reviewCardStyle.borderTopStyle === 'solid' && parseFloat(reviewGroupStyle.borderTopWidth) >= 1, 'Clinic Review boundaries and divider are visible');
  check(getComputedStyle(document.querySelector('#smpeRecordTitle')).textAlign === 'center' && ownerStyle.flexDirection === 'column' && ownerStyle.alignItems === 'center' && recordOwner.children.length === 2, 'SMPE title, patient name, and patient ID are centered and separated');
  check(document.querySelectorAll('[data-smpe-edit]').length === 1 && document.querySelector('.smpe-vitals-actions .smpe-vitals-edit-action'), 'One edit action follows the vital-sign section');
  const editButton = document.querySelector('.smpe-vitals-edit-action').getBoundingClientRect();
  const paper = document.querySelector('.smpe-paper').getBoundingClientRect();
  const firstVital = document.querySelector('[data-form-field="height"]').getBoundingClientRect();
  const temperature = document.querySelector('[data-form-field="temperature"]').getBoundingClientRect();
  check(!document.querySelector('.smpe-paper-vitals-title'), 'The supplied SMAPE image heading is preserved without an old-image mask');
  check(firstVital.top > paper.top && temperature.bottom <= paper.bottom, 'Vital values stay inside the supplied image');
  check(editButton.left >= temperature.left - 1 && editButton.right <= paper.right, 'Edit action is right-aligned below Temperature');
  const editButtonNode = document.querySelector('.smpe-vitals-edit-action');
  check(Math.abs(editButton.top - paper.bottom - 4) < 1 && editButton.top >= temperature.bottom + 4 && getComputedStyle(editButtonNode).position === 'static', 'Edit action sits close below Temperature with a small 4px action gap, without overlaying the table');
  check(!editButtonNode.classList.contains('btn-secondary') && !editButtonNode.querySelector('i') && getComputedStyle(editButtonNode).backgroundColor === getComputedStyle(document.querySelector('#smpeReviewForm button[type="submit"]')).backgroundColor, 'Edit Vital Signs has no icon and uses the approval color');
  check(!host.textContent.includes('SMPE form preview'), 'Separate preview heading removed');
  document.querySelector('[data-smpe-show-notes]').click();
  check(document.querySelector('#smpeFormNotes').tagName === 'TEMPLATE' && document.querySelector('.modal').textContent.includes('Form Details'), 'Notes link opens full patient notes on demand without a permanent panel');
  check(document.querySelector('.modal').textContent.includes('TEST ONLY - measurements'), 'Full assessment notes remain available on demand');
  document.querySelector('[data-close-modal]').click();
  check(host.textContent.includes("Female"), "Personal fields remain present on the form");
  check(!document.querySelector("script"), "Patient answers cannot execute markup");
  const form = document.querySelector("#smpeReviewForm"); check(!form.checkValidity(), "Approval requires acknowledgment");
  const approveButton = form.querySelector('button[type="submit"]');
  check(!document.querySelector('[data-smpe-pdf]'), "Download PDF stays hidden until the SMPE is approved");
  check(!approveButton.querySelector('.fa-check') && approveButton.textContent.trim() === 'Approve & Complete', "Approve action has no check icon");
  const confirmationText = form.querySelector('.smpe-review-check-text'); confirmationText.click();
  check(!form.elements.reviewConfirmed.checked, "Clicking acknowledgment text does not toggle the checkbox");
  const reviewRow = form.querySelector('.smpe-review-check').getBoundingClientRect();
  const reviewBox = form.elements.reviewConfirmed.getBoundingClientRect();
  const reviewText = confirmationText.getBoundingClientRect();
  const reviewBoxCenter = reviewBox.top + reviewBox.height / 2, reviewTextCenter = reviewText.top + reviewText.height / 2;
  check(reviewBox.left < reviewText.left && Math.abs(reviewBoxCenter - reviewTextCenter) <= 1 && reviewRow.width > reviewText.width, "Acknowledgment checkbox and text are vertically centered and evenly aligned");
  form.elements.remarks.value = "TEST ONLY - checked second revision."; form.elements.remarks.dispatchEvent(new Event("input", { bubbles: true }));
  form.elements.reviewConfirmed.checked = true; form.elements.reviewConfirmed.dispatchEvent(new Event("change", { bubbles: true }));
  renderAtWorkspaceTop();
  check(document.querySelector("#smpeRemarks").value.includes("second revision"), "Live render preserves remarks");
  check(document.querySelector("[name=reviewConfirmed]").checked, "Live render preserves acknowledgment");
  check(!document.querySelector("[data-smpe-pdf]") && downloads.length === 0, "Pending SMPE cannot be downloaded");
  failApproval = true; await submitSmpeReview(document.querySelector("#smpeReviewForm"));
  check(state.subview === "smpe_detail" && data.medicalRecords[0].status === "Pending Review", "Failure never falsely moves to history");
  check(document.querySelector("#smpeRemarks").value.includes("second revision"), "Failed review keeps remarks");
  data.medicalRecords[0].revision = 3; renderAtWorkspaceTop();
  check(document.querySelector(".smpe-alert") && document.querySelector("#smpeReviewForm button").disabled, "Changed version disables approval");
  check(state.smpeSelection.record.revision === 2, "Viewed answers never silently become a new form");
  document.querySelector("[data-smpe-latest]").click(); check(state.smpeSelection.record.revision === 3, "Reopen latest is explicit");
  const latest = document.querySelector("#smpeReviewForm"); latest.elements.reviewConfirmed.checked = true; latest.elements.remarks.value = "TEST ONLY - checked latest form.";
  failApproval = false; await submitSmpeReview(latest);
  check(state.medicalRecordsView === "history" && state.subview === "list", "Approval opens history");
  check(!document.querySelector("[data-smpe-refresh]"), "SMPE History has no manual Refresh button");
  check(!document.querySelector(".smpe-heading") && !host.textContent.includes("Completed reviews are kept by form version"), "SMPE History description is removed");
  check(approvals.at(-1).key === "test_form" && approvals.at(-1).input.expectedRevision === 3 && approvals.at(-1).token === "synthetic-token", "Approval sends exact reference and signed-in session");
  check(document.querySelectorAll("[data-smpe-open]").length === 2, "History preserves two reviewed versions");
  [...document.querySelectorAll("[data-smpe-open]")].find(button => button.dataset.smpeVersion.startsWith("1:")).click();
  check(state.smpeSelection.record.personalBackground.firstName === "Synthetic", "History retains old answers");
  check(!document.querySelector("#smpeReviewForm"), "History cannot be approved again");
  check(!document.querySelector("[data-smpe-edit]"), "Completed history is read-only");
  const approvedPdfButton = document.querySelector("[data-smpe-pdf]");
  check(Boolean(approvedPdfButton), "Download PDF appears after staff approval");
  approvedPdfButton.click(); await tick(); check(downloads.at(-1).record.revision === 1, "Approved history PDF uses the viewed version");
  check(renderPatientSmpeCards(data.patients[0]).includes("Reviewed revision 1"), "Per-patient history linked");
  return { approvalCalls: approvals.length, pdfClicks: downloads.length, questions: 25, historyVersions: 2 };
}
async function browserEditTest() {
  const check = (condition, message) => { if (!condition) throw new Error(message); };
  const fill = (name, value) => { const input = document.querySelector('#smpeEditForm [name="' + name + '"]'); input.value = value; input.dispatchEvent(new Event("input", { bubbles: true })); };
  const settle = () => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)));
  openSmpeForm("second_form");
  const original = structuredClone(state.smpeSelection.record);
  state.smpeSelection.reviewRemarks = "Fictional review draft"; state.smpeSelection.reviewConfirmed = true;
  const editAction = document.querySelector("[data-smpe-edit]");
  window.scrollTo(0, Math.max(0, editAction.getBoundingClientRect().top + window.scrollY - 260));
  await settle();
  const scrollBeforeEdit = window.scrollY;
  document.querySelector("[data-smpe-edit]").click();
  await settle();
  check(!document.querySelector('.smpe-edit-confirm-modal') && document.querySelector('#smpeEditForm'), 'Editing opens immediately without a confirmation popup');
  const maximumScrollAfterEdit = Math.max(0, document.documentElement.scrollHeight - innerHeight);
  const editableVitalBounds = document.querySelector('#smpeEditForm .smpe-paper-input-cell').getBoundingClientRect();
  check(window.scrollY + 2 >= Math.min(scrollBeforeEdit, maximumScrollAfterEdit) && editableVitalBounds.bottom > 0 && editableVitalBounds.top < innerHeight, 'Opening the editor preserves the available scroll position and keeps the vital row visible');
  check(!document.querySelector('.smpe-vitals-edit-action, .smpe-vitals-actions'), 'The edit action row is hidden while vital signs are being edited');
  check(document.querySelectorAll("#smpeEditForm input").length === 6, "Exactly six editable vital signs");
  check(document.querySelectorAll("#smpeEditForm .smpe-accessible-history li").length === 25, "All patient history retained during editing");
  check(document.querySelectorAll('#smpeEditForm .smpe-paper-input-cell input').length === 6, 'All vital inputs are in the original form cells');
  check(!document.querySelector('#smpeEditForm [name^="personalBackground"], #smpeEditForm [name^="medicalHistory"]'), "Patient and guardian answers remain read-only");
  check(!document.querySelector("#smpeReviewForm") && !document.querySelector("[data-smpe-pdf]"), "Pending edits cannot be approved or exported");
  const reasonInput = document.querySelector('#smpeEditForm [name="reason"]');
  check(document.querySelector("#smpeEditForm").checkValidity() && !reasonInput.required && !reasonInput.placeholder, "Correction reason is optional and has no placeholder comment");
  const noteInputs = [...document.querySelectorAll('#smpeEditForm .smpe-inline-edit-notes textarea')];
  check(noteInputs.length === 2 && noteInputs.every(node => parseFloat(getComputedStyle(node).borderTopWidth) >= 1 && getComputedStyle(node).borderTopStyle === 'solid'), "Assessment remarks and optional reason have visible borders");
  check(!document.querySelector("#smpeEditForm").textContent.includes("Edit below"), 'The editing form does not add Edit below to the saved form image');
  fill("physicalAssessment.height", "160"); fill("physicalAssessment.remarks", "Fictional clinic measurement");
  renderAtWorkspaceTop();
  check(document.querySelector('[name="physicalAssessment.height"]').value === "160", "Live rerender preserves typed measurements");
  const oldDownloads = downloads.length; await downloadSelectedSmpePdf(document.querySelector("[data-smpe-pdf]"));
  check(downloads.length === oldDownloads, "Programmatic PDF request cannot leak an unsaved draft");
  document.querySelector("[data-smpe-back]").click();
  check(Boolean(state.smpeSelection.editDraft), "Navigation cannot silently discard an edit draft");
  failEdit = true; await submitSmpeEdit(document.querySelector("#smpeEditForm"));
  check(state.smpeSelection.record.revision === original.revision, "Failed save cannot change the saved version");
  check(document.querySelector('[name="physicalAssessment.height"]').value === "160" && document.querySelector('[name="reason"]').value === "", "Failed save keeps the optional empty reason and all draft fields");
  check(document.querySelector("[data-smpe-edit-error]").textContent.includes("connection failure"), "Failed edit is visible in the editor");
  failEdit = false; await submitSmpeEdit(document.querySelector("#smpeEditForm"));
  const saved = state.smpeSelection.record;
  check(saved.revision === original.revision + 1 && saved.status === "Pending Review", "Saving creates a pending revision, not an approval");
  for (const key of ["personalBackground", "medicalHistory", "medicalHistoryDetails"]) check(JSON.stringify(saved[key]) === JSON.stringify(original[key]), key + " never changes");
  check(saved.physicalAssessment.height === "160" && saved.physicalAssessment.remarks === "Fictional clinic measurement", "Clinic measurements use the mobile record keys");
  check(!state.smpeSelection.editDraft && !document.querySelector('[name="reviewConfirmed"]').checked, "Saved revision requires a fresh review acknowledgment");
  check(document.querySelector("#smpeRemarks").value === "Fictional review draft", "Separate review remarks are preserved");
  check(Object.keys(edits.at(-1).input).sort().join() === "expectedRevision,expectedSubmittedAt,physicalAssessment,reason", "No patient-answer fields are sent to the update API");
  check(edits.at(-1).token === "synthetic-token" && edits.at(-1).key === "second_form", "Edits use verified staff token and canonical key");
  check(data.medicalRecords.find(record => record.recordKey === "second_form").revisionHistory.at(-1).physicalAssessment.height === original.physicalAssessment.height, "Original measurements retained");
  document.querySelector("[data-smpe-edit]").click(); fill("physicalAssessment.weight", "53"); fill("reason", "Another fictional correction");
  data.medicalRecords.find(record => record.recordKey === "second_form").revision++;
  renderAtWorkspaceTop();
  check(document.querySelector("#smpeEditForm fieldset").disabled && document.querySelector("[data-smpe-latest]").disabled, "Concurrent changes block saving and preserve draft until explicit cancel");
  check(state.smpeSelection.editDraft.physicalAssessment.weight === "53", "Concurrent changes never overwrite a draft");
  document.querySelector("[data-smpe-edit-cancel]").click(); document.querySelector("[data-smpe-latest]").click();
  check(state.smpeSelection.record.revision === saved.revision + 1 && !state.smpeSelection.editDraft, "Cancel then reopen latest is explicit");
  return { editCalls: edits.length, editableVitals: 6, readOnlyQuestions: 25, pendingRevision: saved.revision };
}
async function browserEditEdgeTest() {
  const check = (condition, message) => { if (!condition) throw new Error(message); };
  const savedApi = AlphaFirebase.updateSmpeRecord, savedRenew = renewSecureDesktopSession;
  const begin = () => {
    if (state.smpeSelection?.editDraft) cancelSmpeEdit();
    openSmpeForm("second_form"); startSmpeEdit();
    for (const [name, value] of [["physicalAssessment.weight", "54"], ["reason", "Fictional retry test"]]) {
      const node = document.querySelector('#smpeEditForm [name="' + name + '"]'); node.value = value; node.dispatchEvent(new Event("input", { bubbles: true }));
    }
    return document.querySelector("#smpeEditForm");
  };
  let calls = 0;
  try {
    let form = begin();
    renewSecureDesktopSession = async () => { throw new Error("Fictional session expired"); };
    AlphaFirebase.updateSmpeRecord = async () => { calls++; };
    await submitSmpeEdit(form);
    check(calls === 0 && state.smpeSelection.editDraft && !state.smpeSaving, "Expired sessions cannot update and retain their draft");
    renewSecureDesktopSession = savedRenew;
    form = begin();
    const before = JSON.stringify(data.medicalRecords);
    AlphaFirebase.updateSmpeRecord = async () => ({ record: { ...state.smpeSelection.record, recordKey: "second_form", userId: "other_patient" } });
    await submitSmpeEdit(form);
    check(JSON.stringify(data.medicalRecords) === before && state.smpeSelection.editDraft, "Mismatched owner response is never applied");
    form = begin();
    let release, started;
    const pending = new Promise(resolve => { release = resolve; }), entered = new Promise(resolve => { started = resolve; });
    AlphaFirebase.updateSmpeRecord = async (...args) => { calls++; started(); await pending; return savedApi(...args); };
    const first = submitSmpeEdit(form); await entered;
    check(form.querySelector("fieldset").disabled && [...form.querySelectorAll("button")].every(button => button.disabled), "Only this form is disabled while saving");
    await submitSmpeEdit(form); check(calls === 1, "Repeated submit while saving sends only one request");
    state.firebase.uid = "changed_account"; release(); await first;
    check(JSON.stringify(data.medicalRecords) === before && state.smpeSelection.editDraft, "Response from a previous account cannot replace current data");
    state.firebase.uid = "staff";
    form = begin();
    let releaseNavigation, startedNavigation;
    const navPending = new Promise(resolve => { releaseNavigation = resolve; }), navEntered = new Promise(resolve => { startedNavigation = resolve; });
    AlphaFirebase.updateSmpeRecord = async (...args) => { startedNavigation(); await navPending; return savedApi(...args); };
    const navigating = submitSmpeEdit(form); await navEntered;
    state.page = "dashboard"; state.smpeSelection = null; host.innerHTML = "<h2>Other workspace page</h2>";
    releaseNavigation(); await navigating;
    check(host.textContent === "Other workspace page" && state.page === "dashboard" && !state.smpeSaving, "Late responses never replace another workspace page");
    state.page = "records"; state.formDirty = false; openSmpeForm("second_form");
    return { expiredSession: true, ownerCheck: true, duplicateBlocked: true, changedSession: true, navigationSafe: true };
  } finally { AlphaFirebase.updateSmpeRecord = savedApi; renewSecureDesktopSession = savedRenew; state.firebase.uid = "staff"; }
}
app.disableHardwareAcceleration();
app.whenReady().then(async () => {
  fs.mkdirSync(output, { recursive: true });
  const win = new BrowserWindow({ show: false, width: 1280, height: 940, webPreferences: { sandbox: true, contextIsolation: true, backgroundThrottling: false, partition: "smpe-ui-test" } });
  win.webContents.session.webRequest.onBeforeRequest((details, callback) => callback({ cancel: !details.url.startsWith("data:") }));
  try {
    await win.loadURL("data:text/html,<html lang='en'><head><meta charset='UTF-8'></head><body><main id='content' style='padding:28px'></main><div id='modalRoot'></div></body></html>");
    // Execute the real pure backend correction workflow inside the isolated
    // browser, with fictional data only and no Firebase or external requests.
    const backendSource = fs.readFileSync(path.join(__dirname, "../backend/src/smpe-routes.js"), "utf8");
    const workflowBundle = 'const module={exports:{}};const require=name=>name==="./examination-types"?window.testTypes:name==="./patient-audit"?{buildPatientAudit:()=>({id:"synthetic-audit"})}:{transactionWithLiveSnapshot:()=>{throw Error("No network");}};' + backendSource + ';window.testUpdateSmpe=module.exports.__test.updateSmpe;';
    const setup = [layoutSource, fs.readFileSync(path.join(__dirname,"../src/js/examination-export.js"),"utf8"), moduleSource, 'window.testTypes=(()=>{const module={exports:{}};'+typesSource+';return module.exports;})();', "(()=>{" + workflowBundle + "})();", "window.testLogo=" + JSON.stringify(logo) + ";", "window.testFormImage=" + JSON.stringify(formImage) + ";", "window.testCss=" + JSON.stringify(css) + ";", "window.testRecords=" + JSON.stringify(records) + ";",
      "window.testNotices=" + JSON.stringify(Object.values(root.notifications)) + ";", functions.map(functionSource).join("\n"), "(" + bootstrap.toString() + ")();",
      "document.addEventListener('click',e=>{const t=e.target.closest('button');if(!t)return;if(t.matches('[data-close-modal]'))return closeModal();" +
        clickBlock('  if (t.dataset.noticeOpen) {', '  if (t.dataset.medicalRecordsView) {') +
        clickBlock('  if (t.dataset.medicalRecordsView) {', '  if (t.dataset.loginMode) {') + "});", "(" + browserTest.toString() + ")();"].join("\n");
    const result = await win.webContents.executeJavaScript(setup);
    assert.deepEqual(result, { approvalCalls: 2, pdfClicks: 1, questions: 25, historyVersions: 2 });
    const editResult = await win.webContents.executeJavaScript("(" + browserEditTest.toString() + ")();");
    assert.deepEqual(editResult, { editCalls: 2, editableVitals: 6, readOnlyQuestions: 25, pendingRevision: 2 });
    const edgeResult = await win.webContents.executeJavaScript("(" + browserEditEdgeTest.toString() + ")();");
    assert.ok(Object.values(edgeResult).every(Boolean));
    const capture = async name => {
      await win.webContents.executeJavaScript("new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve)))");
      await win.webContents.capturePage();
      await win.webContents.executeJavaScript("new Promise(resolve=>setTimeout(resolve,80))");
      fs.writeFileSync(path.join(output, name + ".png"), (await win.webContents.capturePage()).toPNG());
    };
    await win.webContents.executeJavaScript("state.subview='list';renderAtWorkspaceTop();"); await capture("history-1280");
    await win.webContents.executeJavaScript("state.medicalRecordsView='approval';renderAtWorkspaceTop();"); await capture("approval-1280");
    await win.webContents.executeJavaScript("openSmpeForm('second_form');document.documentElement.style.scrollBehavior='auto';window.scrollTo({top:document.documentElement.scrollHeight,behavior:'instant'});"); await capture("approval-actions-1280");
    await win.webContents.executeJavaScript("openSmpeForm('test_form','1:2026-10-13T04:00:00.000Z');"); await capture("review-1280");
    win.setSize(860, 900);
    assert.equal(await win.webContents.executeJavaScript("document.documentElement.scrollWidth>innerWidth"), false, "Narrow desktop must not overflow");
    await capture("review-860");
    const layouts = [];
    for (const width of [1480, 1280, 860, 390]) {
      win.setSize(width, 940);
      for (const theme of ["light", "dark"]) {
        await win.webContents.executeJavaScript("delete state.smpeSelection.editDraft;state.formDirty=false;document.documentElement.dataset.theme=" + JSON.stringify(theme) + ";openSmpeForm('second_form');");
        await capture("form-" + width + "-" + theme);
        const preview = await win.webContents.executeJavaScript(`(() => {
          const frame = document.querySelector('.smpe-paper-frame'), paper = frame.querySelector('.smpe-paper'), image = paper.querySelector('img');
          const fields = [...paper.querySelectorAll('[data-form-field]')], bounds = paper.getBoundingClientRect();
          const edit = frame.querySelector('.smpe-vitals-edit-action').getBoundingClientRect();
          const temperature = frame.querySelector('[data-form-field="temperature"]').getBoundingClientRect();
          const documentBox = document.querySelector('.smpe-document'), parent = documentBox.parentElement;
          const parentStyle = getComputedStyle(parent), parentBounds = parent.getBoundingClientRect();
          const availableWidth = parent.clientWidth - parseFloat(parentStyle.paddingLeft) - parseFloat(parentStyle.paddingRight);
          const shell = document.querySelector('.smpe-record-shell'), shellStyle = getComputedStyle(shell);
          const formAvailableWidth = shell.clientWidth - parseFloat(shellStyle.paddingLeft) - parseFloat(shellStyle.paddingRight);
          frame.scrollTop = 100; frame.scrollLeft = 100;
          const style = getComputedStyle(frame), card = getComputedStyle(frame.closest('.smpe-form-record'));
          return { width: bounds.width, height: bounds.height, frameWidth: frame.getBoundingClientRect().width,
            workspaceWidth: document.querySelector('.smpe-document').getBoundingClientRect().width,
            expectedWidth: Math.min(840, formAvailableWidth),
            expectedWorkspaceWidth: Math.min(900, availableWidth),
            expectedLeft: parentBounds.left + parseFloat(parentStyle.paddingLeft) + (availableWidth - bounds.width) / 2,
            paperLeft: bounds.left,
            editGap: edit.top - bounds.bottom, editBelowTemperature: edit.top >= temperature.bottom + 4,
            editAlignedRight: edit.right <= bounds.right && Math.abs(edit.right - (bounds.right - bounds.width * .021)) < 1,
            editFits: edit.left >= bounds.left && edit.width <= bounds.width && edit.height >= 34,
            hasInnerScroll: frame.scrollTop > 0 || frame.scrollLeft > 0 || ['auto','scroll'].includes(style.overflowY),
            frameBackground: style.backgroundColor, cardBackground: card.backgroundColor, cardShadow: card.boxShadow,
            cardPadding: card.padding, loaded: image.naturalWidth === 765,
            clipped: fields.filter(node => node.scrollWidth > node.clientWidth + 1 || node.scrollHeight > node.clientHeight + 1).map(node => node.dataset.formField),
            overflow: document.documentElement.scrollWidth > innerWidth };
        })()`);
        assert.equal(preview.loaded, true, 'Original mobile form asset loads');
        assert.equal(preview.hasInnerScroll, false, 'Full form uses normal page scrolling only');
        assert.equal(preview.overflow, false, 'Full form fits the page width');
        assert.ok(Math.abs(preview.editGap - 4) < 1 && preview.editBelowTemperature && preview.editAlignedRight && preview.editFits, 'Edit Vital Signs stays close below Temperature with a small gap at ' + width + ' ' + theme);
        assert.equal(preview.frameBackground, 'rgba(0, 0, 0, 0)'); assert.equal(preview.cardBackground, 'rgba(0, 0, 0, 0)');
        assert.equal(preview.cardShadow, 'none'); assert.equal(preview.cardPadding, '0px');
        assert.deepEqual(preview.clipped, [], 'Form overlay text must fit each cell');
        assert.ok(Math.abs(preview.width - preview.frameWidth) < 1, 'Paper fills the compact form width');
        assert.ok(Math.abs(preview.workspaceWidth - preview.expectedWorkspaceWidth) < 1, 'Record content stays centered at or below 900px');
        assert.ok(Math.abs(preview.width - preview.expectedWidth) < 1, 'Form picture stays at or below 840px and fits smaller windows');
        assert.ok(preview.width <= preview.workspaceWidth, 'The form picture never exceeds the record content width');
        assert.ok(Math.abs(preview.paperLeft - preview.expectedLeft) < 1, 'Record stays centered with equal side spacing');
        assert.ok(Math.abs(preview.height / preview.width - 1024 / 765) < 0.001);
        await win.webContents.executeJavaScript("startSmpeEdit();");
        await capture("vitals-" + width + "-" + theme);
        const layout = await win.webContents.executeJavaScript(`({
          overflow: document.documentElement.scrollWidth > innerWidth,
          heights: [...document.querySelectorAll('#smpeEditForm input')].map(node => node.getBoundingClientRect().height),
          gridColumns: getComputedStyle(document.querySelector('.smpe-inline-edit-notes')).gridTemplateColumns.split(' ').length,
          logoLoaded: document.querySelector('.smpe-paper-template').naturalWidth > 0,
          inlineVitals: document.querySelectorAll('#smpeEditForm .smpe-paper-input-cell input').length,
          expectedInputHeight: document.querySelector('.smpe-paper').getBoundingClientRect().height * 26 / 1024 - 2,
          scaledFont: parseFloat(getComputedStyle(document.querySelector('#smpeEditForm input')).fontSize),
          expectedFont: document.querySelector('.smpe-paper').getBoundingClientRect().width * 0.015782,
          scrollTop: window.scrollY,
          noInnerScroll: getComputedStyle(document.querySelector('.smpe-paper-frame')).overflowY === 'visible'
        })`);
        assert.equal(layout.overflow, false, width + " " + theme + " outer overflow");
        assert.equal(layout.logoLoaded, true, "Transparent Alphastar logo loads");
        assert.ok(layout.heights.every(height => Math.abs(height - layout.expectedInputHeight) < 1) && Math.max(...layout.heights) - Math.min(...layout.heights) < 1, "Inline vital inputs scale evenly with the full form row");
        assert.ok(Math.abs(layout.scaledFont - layout.expectedFont) < 0.1, 'Vital text scales together with the printed labels');
        assert.equal(layout.inlineVitals, 6); assert.ok(layout.scrollTop < 2, 'Opening the editor never auto-scrolls away from the current top position');
        assert.equal(layout.noInnerScroll, true);
        assert.equal(layout.gridColumns, width > 640 ? 2 : 1);
        layouts.push({ width, theme, ...layout });
      }
    }
    win.setSize(1280, 2400);
    await win.webContents.executeJavaScript("delete state.smpeSelection.editDraft;state.formDirty=false;document.documentElement.dataset.theme='light';openSmpeForm('second_form');");
    await capture('full-record-1280-light');
    await win.webContents.executeJavaScript('startSmpeEdit();window.scrollTo({top:0,behavior:"instant"});document.scrollingElement.scrollTop=0;new Promise(resolve=>setTimeout(resolve,150));');
    await capture('full-edit-1280-light');
    const historyRecord = smpe.collect(records).history[0].record;
    const ordinary = { ...historyRecord, medicalHistoryDetails: {}, physicalAssessment: { ...historyRecord.physicalAssessment, remarks: 'No concerns' }, staffRemarks: 'Reviewed.' };
    for (const sample of [
      { name: 'form-only-smpe', record: ordinary },
      { name: 'annotated-form-only-smpe', record: { ...ordinary, medicalRecordId: 'W'.repeat(24), reviewerName: 'W'.repeat(24), staffRemarks: 'W'.repeat(50),
        lastEditedBy: 'test-staff', lastEditorName: 'W'.repeat(24), lastEditedAt: '2026-10-20T01:00:00Z' } },
      { name: "completed-smpe", record: historyRecord },
      { name: "long-answer-smpe", record: { ...historyRecord, personalBackground: { ...personal, school: "TEST ONLY - Long school name ".repeat(10), guardianName: "TEST ONLY - Guardian ".repeat(8) },
        medicalHistoryDetails: Object.fromEntries(smpe.historyFields.map(([key]) => [key, "TEST ONLY - Full patient answer, no clipping. ".repeat(11)])),
        staffRemarks: "TEST ONLY - Review explanation remains readable and complete. ".repeat(30) } },
      { name: 'oversized-note-smpe', record: { ...ordinary, medicalHistoryDetails: { tuberculosis: 'TEST ONLY - Long note. '.repeat(200) + 'END-OF-LONG-NOTE' } } },
    ]) {
      const bytes = await createSmpePdf(BrowserWindow, { record: sample.record, patient: { id: "PAT-TEST-001", name: "Synthetic Patient" } });
      assert.equal(bytes.subarray(0, 4).toString(), "%PDF"); assert.ok(bytes.length > 5000);
      fs.writeFileSync(path.join(output, sample.name + ".pdf"), bytes);
    }
    console.log("SMPE UI/native PDF checks passed:", JSON.stringify(result));
    console.log("SMPE vitals-only editor checks passed:", JSON.stringify(editResult));
    console.log("SMPE save failure/session checks passed:", JSON.stringify(edgeResult));
    console.log("SMPE responsive layouts passed:", JSON.stringify(layouts));
    console.log("Synthetic visual QA saved in out/smpe-qa.");
  } finally { if (!win.isDestroyed()) win.destroy(); }
}).then(() => app.quit()).catch(error => { console.error(error); app.exit(1); });
