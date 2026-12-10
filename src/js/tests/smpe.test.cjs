const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const smpe = require("../smpe");
const pdf = require("../../../smpe-pdf");
function record(extra = {}) {
  return { recordKey: "canonical", id: "different", medicalRecordId: "SMPE-TEST", userId: "patient",
    patientSubmitted: true, recordType: "patient_medical_record", revision: 2, status: "Pending Review", submittedAt: "2026-10-13T03:00:00Z",
    personalBackground: { firstName: "Synthetic", lastName: "Patient", sex: "Female" }, medicalHistory: { tuberculosis: "yes" },
    medicalHistoryDetails: { tuberculosis: "<script>private detail</script>" }, physicalAssessment: { height: "158", remarks: "Measured at home" }, ...extra };
}
test("SMAPE grouping shows pending current forms and distinct completed history versions", () => {
  const previous = { revision: 1, status: "Approved", submittedAt: "2026-10-12T03:00:00Z", personalBackground: { firstName: "Before edit" }, reviewedBy: "staff" };
  const form = record({ reviewHistory: [previous], revisionHistory: [previous, { ...previous, revision: 2, status: "Pending Review" }] });
  const grouped = smpe.collect([form, { ...form, patientSubmitted: false }, { ...form, recordKey: "deleted", deletedAt: "date" }], [{ userId: "patient", id: "PAT-1" }]);
  assert.equal(grouped.pending.length, 1); assert.equal(grouped.history.length, 1);
  assert.equal(grouped.history[0].record.personalBackground.firstName, "Before edit");
  assert.equal(grouped.history[0].patientNo, "PAT-1");
  assert.equal(grouped.history[0].record.userId, "patient");
  assert.equal(pdf.validatePayload({ record: grouped.history[0].record }).record.recordType, "patient_medical_record");
});
test("approved current version goes only to history; legacy reviewed versions are not lost", () => {
  const forms = smpe.collect([record({ status: "Approved", reviewHistory: { old: { revision: 1, status: "Reviewed", submittedAt: "2026-10-12T03:00:00Z" } } })]);
  assert.equal(forms.pending.length, 0); assert.equal(forms.history.length, 2);
});
test("a selected form contains only that version, not every historical patient's data", () => {
  const form = record({ revisionHistory: [{ status: "Pending Review", oldPrivateField: "x".repeat(300000) }], reviewHistory: [] });
  const selected = smpe.collect([form]).pending[0].record;
  assert.equal(selected.revisionHistory, undefined); assert.equal(selected.reviewHistory, undefined);
  assert.equal(selected.medicalHistory.tuberculosis, "yes");
  assert.ok(JSON.stringify(selected).length < 2000);
  assert.equal(pdf.validatePayload({ record: selected }).record.revision, 2);
});
test("missing answers are never shown as No; yes details and sex are present, with 25 current questions", () => {
  assert.equal(smpe.historyFields.length, 25);
  assert.equal(smpe.historyAnswer(undefined), "Not provided"); assert.equal(smpe.historyAnswer("no"), "No");
  const html = smpe.sectionsHtml(record());
  assert.match(html, /Sex/); assert.match(html, /Female/); assert.match(html, /Not provided/); assert.match(html, /&lt;script&gt;/);
  assert.doesNotMatch(html, /26\.|<script>/);
  assert.match(smpe.sectionsHtml(record({ medicalHistory: { otherMedicalCondition: "yes" }, medicalHistoryDetails: { otherMedicalCondition: "Older detail" } })), /Older detail/);
});
test("notices use canonical keys and version IDs, never include patient answers", () => {
  const notices = smpe.submissionNotices([record()], []);
  assert.equal(notices[0].id, "smpe-canonical-r2"); assert.equal(notices[0].referenceId, "canonical");
  assert.ok(!JSON.stringify(notices).includes("private detail"));
  assert.equal(smpe.submissionNotices([record({ revision: 3 })], [])[0].id, "smpe-canonical-r3");
});
test("PDF contains only the filled form, escaping patient answers without metadata or extra comments",()=>{
 const html=filledPdf({record:record({reviewerName:"Do not export reviewer",reviewedAt:"2026-10-13T04:00:00Z",staffRemarks:"Do not export review notes"}),patient:{id:"PAT-PRIVATE"}});
 assert.match(html,/Measured at home/);assert.match(html,/&lt;script&gt;private detail/);
 assert.doesNotMatch(html,/<script>|https?:|SMPE-TEST|PAT-PRIVATE|Revision:|Do not export|Confidential|Page [0-9]|See notes|Notes &amp; Continuation/);
});

test("PDF requests reject oversized, object-valued, non-SMAPE records; filename stays inside a simple basename", () => {
  assert.throws(() => pdf.validatePayload({ record: { id: "other" } }));
  assert.throws(() => pdf.validatePayload({ record: record({ personalBackground: { firstName: { arbitrary: true } } }) }));
  assert.throws(() => pdf.validatePayload({ record: record({ staffRemarks: "x".repeat(256001) }) }));
  assert.equal(pdf.filename({ record: record({ medicalRecordId: "../../Unsafe:Record" }) }), "------Unsafe-Record-revision-2.pdf");
});
test("desktop service preserves the RTDB key, review endpoint uses staff token, native export is sandboxed", () => {
  const service = fs.readFileSync(path.join(__dirname, "../firebase-service.js"), "utf8");
  assert.match(service, /rows\(medicalRecordValues, \{ preserveRecordKey: true \}\)/);
  assert.match(service, /approveSmpeRecord: \(token, key, input\)/);
  assert.match(service, /updateSmpeRecord: \(token, key, input\)/);
  assert.match(service, /\/assessment/);
  const source = fs.readFileSync(path.join(__dirname, "../../../smpe-pdf.js"), "utf8");
  assert.match(source, /event\.sender !== mainWindow\.webContents/);
  assert.match(source, /event\.senderFrame !== mainWindow\.webContents\.mainFrame/);
  assert.match(source, /javascript: false/);
});

test("only vital signs and assessment remarks appear in staff edit drafts and controls", () => {
  const draft = smpe.editDraft(record());
  assert.deepEqual(Object.keys(draft).sort(), ["physicalAssessment", "reason"]);
  assert.deepEqual(Object.keys(smpe.editFields), ["physicalAssessment"]);
  const html = smpe.editorHtml(draft);
  for (const [key, label] of smpe.physicalFields) {
    assert.ok(html.includes('name="physicalAssessment.' + key + '"'), key);
    assert.ok(html.includes('for="smpe-physicalAssessment-' + key + '"'), label);
  }
  assert.doesNotMatch(html, /name="(?:personalBackground|medicalHistory|medicalHistoryDetails)\./);
  assert.equal((html.match(/<input /g) || []).length, 6);
  assert.match(html, /maxlength="120"/);
  draft.physicalAssessment.remarks = '<img src=x onerror="alert(1)">';
  assert.doesNotMatch(smpe.editorHtml(draft), /<img/);
  const readOnly = smpe.sectionsHtml(record(), { includeVitals: false });
  for (const title of ["Patient Information", "Guardian Information", "Medical History"]) assert.ok(readOnly.includes(title));
  assert.doesNotMatch(readOnly, /<input|<select|<textarea|<h3>Vital Signs/);
  assert.match(readOnly, /&lt;script&gt;private detail/);
});

test("clinic correction provenance stays on saved snapshots and notices never impersonate patient submissions", () => {
  const edited = record({ lastEditedBy: "staff", lastEditorName: "Fictional Staff", lastEditedAt: "2026-10-19T04:00:00Z", lastEditReason: "Checked a fictional measurement" });
  assert.equal(smpe.formSnapshot(edited).lastEditedBy, "staff");
  const notice = smpe.submissionNotices([edited], [])[0];
  assert.equal(notice.type, "smpe_updated"); assert.equal(notice.source, "desktop");
  assert.equal(notice.createdAt, edited.lastEditedAt);
  assert.doesNotMatch(JSON.stringify(notice), /submitted an SMAPE|private detail|Checked a fictional/);
  const html = filledPdf({ record: edited });
  assert.doesNotMatch(html, /Fictional Staff|Original versions are retained|Checked a fictional/);
});

test("long names and remarks expand the matching original form rows without continuation pages",()=>{
 const long='TEST ONLY - Full answer '.repeat(30)+'END OF FULL ANSWER';
 const html=filledPdf({record:record({personalBackground:{firstName:long},physicalAssessment:{remarks:long}})});
 assert.ok(html.includes(long));assert.match(html,/class="extension"/);assert.match(html,/END OF FULL ANSWER/);
 assert.doesNotMatch(html,/See details|See notes|continuation|Confidential|break-before:page/);
});

test("ordinary SMAPE exports just its supplied image and filled answers",()=>{
 const html=filledPdf({record:record({medicalHistoryDetails:{},physicalAssessment:{height:'158',remarks:'No concerns'},status:'Approved',reviewerName:'Private Reviewer',reviewedAt:'2026-10-20T01:00:00Z',staffRemarks:'Private review'})});
 assert.equal((html.match(/<main /g)||[]).length,1);assert.match(html,/No concerns/);assert.match(html,/data-form-field="height"/);
 assert.doesNotMatch(html,/Private Reviewer|Private review|smpe-pdf-meta|smpe-continuation|See notes|break-after:page/);
});

test("history details and long measurements stay on their form without metadata or editable controls",()=>{
 const full='TEST ONLY - Full value '.repeat(35)+'END-OF-VALUE';
 const html=filledPdf({record:record({medicalRecordId:'PRIVATE-ID',reviewerName:'PRIVATE-REVIEWER',staffRemarks:'PRIVATE-REMARK',physicalAssessment:{bloodPressure:full,remarks:full},medicalHistory:{tuberculosis:'no',otherMedicalCondition:'yes'},medicalHistoryDetails:{tuberculosis:'Important saved note',otherMedicalCondition:'Earlier form detail'}})});
 for(const text of [full,'Important saved note','Earlier form detail'])assert.ok(html.includes(text));
 assert.doesNotMatch(html,/PRIVATE-|<input|<textarea|<button|See notes|class="notes"/);
});

test("form uses all 25 matching Yes/No marks, no invented answers and correct mobile positions", () => {
  const form = smpe.formHtml(record({ medicalHistory: Object.fromEntries(smpe.historyFields.map(([key], index) => [key, index % 2 ? 'no' : 'yes'])), personalBackground: { age: 0, sex: 'Female', firstName: 'Test' } }));
  assert.equal((form.match(/smpe-paper-mark/g) || []).length, 25);
  assert.match(form, /data-form-field="ageSex"[^>]*>0 \/ Female<\/div>/);
  assert.match(form, /data-form-field="firstName" style="left:28\.2353%;top:29\.8828%/);
  assert.equal((smpe.formHtml(record({ medicalHistory: {} })).match(/smpe-paper-mark/g) || []).length, 0);
  assert.match(smpe.recordFormHtml(record()), /class="smpe-paper-frame" role="group" aria-label="Medical examination record"/);
  assert.throws(() => smpe.formHtml(record(), 'https://example.test/form.jpg'), /Invalid/);
  assert.throws(() => smpe.formHtml(record(), 'data:image/svg+xml,<svg onload=alert(1)>'), /Invalid/);
});

test("SMAPE and MAPE retain the genuine image heading without painting an old mask over it", () => {
  for (const examinationType of ["smape","mape"]) {
    const current=record({examinationType}),screen=smpe.recordFormHtml(current),pdf=filledPdf({record:current});
    assert.ok(screen.includes('./assets/'+examinationType.toUpperCase()+'.jpg'));
    for(const html of [screen,pdf])assert.doesNotMatch(html,/class="smpe-paper-vitals-title"/);
  }
});

test("the record is one integrated form with inline vital inputs, not a preview and duplicate sections", () => {
  const original = record(), draft = smpe.editDraft(original);
  draft.physicalAssessment.height = '160';
  const html = smpe.recordFormHtml(original, { draft });
  assert.equal((html.match(/class="smpe-paper"/g) || []).length, 1);
  assert.equal((html.match(/class="smpe-paper-input-cell"/g) || []).length, 6);
  assert.equal((html.match(/<input /g) || []).length, 6);
  assert.match(html, /name="physicalAssessment.height"[^>]*value="160"/);
  assert.match(html, /name="physicalAssessment.remarks"/);
  assert.doesNotMatch(html, /Reason for update|smpeEditReason|name="reason"/);
  assert.doesNotMatch(html, /Edit below/);
  assert.doesNotMatch(html, /SMAPE form preview|smpe-history-table|smpe-fields|role="img"|name="(?:personalBackground|medicalHistory|medicalHistoryDetails)\./);
  assert.match(html, /aria-label="Alphastar SMAPE form; patient answers are read-only"/);
  assert.equal((html.match(/<li>/g) || []).length, 25, 'All history answers remain accessible');
  const view = smpe.recordFormHtml(original);
  assert.doesNotMatch(view, /<input|<textarea/); assert.match(view, /Measured at home/);
  assert.equal(original.physicalAssessment.height, '158', 'Rendering never changes the saved record');
});

test("full student and non-student form editors omit the update reason while retaining editable clinical information", () => {
  for (const examinationType of ['smape', 'mape']) {
    const original = record({ examinationType }), before = JSON.stringify(original);
    const html = smpe.fullEditorHtml(original, smpe.fullEditDraft(original));
    assert.doesNotMatch(html, /Reason for update|smpeEditReason|name="reason"/);
    for (const name of ['personalBackground.firstName', 'medicalHistory.tuberculosis', 'physicalAssessment.weight', 'physicalAssessment.remarks']) assert.ok(html.includes('name="' + name + '"'), name);
    assert.equal(JSON.stringify(original), before);
  }
});

test("the edit action follows the form in a spaced action row only when saved vital signs are editable", () => {
  const editable = smpe.recordFormHtml(record(), { showEditAction: true });
  assert.equal((editable.match(/data-smpe-edit/g) || []).length, 1);
  assert.match(editable, /class="btn btn-sm smpe-vitals-edit-action"[^>]*aria-label="Edit vital signs"/);
  assert.doesNotMatch(editable, /smpe-vitals-edit-action[^>]*btn-secondary|fa-pen/);
  assert.ok(editable.indexOf('class="smpe-paper"') < editable.indexOf('smpe-vitals-edit-action'));
  assert.match(editable, /<\/div><div class="smpe-vitals-actions"><button[^>]*smpe-vitals-edit-action[^>]*>[\s\S]*<\/button><\/div><\/div>/);
  const css = fs.readFileSync(path.join(__dirname, '../../styles.css'), 'utf8');
  assert.match(css, /\.smpe-vitals-actions\s*\{[^}]*justify-content:\s*flex-end;[^}]*padding:\s*4px 2\.1% 0/);
  assert.match(css, /\.smpe-vitals-edit-action\s*\{[^}]*position:\s*static/);
  assert.match(smpe.recordFormHtml(record(), { showEditAction: true, editDisabled: true }), /data-smpe-edit disabled aria-label="Edit vital signs"/);
  assert.doesNotMatch(smpe.recordFormHtml(record()), /data-smpe-edit/);
  assert.doesNotMatch(smpe.recordFormHtml(record()), /smpe-vitals-actions/);
  assert.doesNotMatch(smpe.recordFormHtml(record(), { draft: smpe.editDraft(record()), showEditAction: true }), /data-smpe-edit/);
});

test("integrated form keeps full long answers in an on-demand template without a visible notes panel", () => {
  const full = 'Fictional long name '.repeat(30) + '<script>not executable</script>';
  const html = smpe.recordFormHtml(record({ personalBackground: { firstName: full } }));
  assert.match(html, /<template id="smpeFormNotes"><dl class="smpe-note-list">/); assert.match(html, /data-smpe-show-notes/);
  assert.ok(html.includes(smpe.escape(full))); assert.match(html, /&lt;script&gt;private detail/);
  assert.doesNotMatch(html, /<script>|smpe-history-table|SMAPE form preview|<details|<summary|Form notes and full answers|class="smpe-form-notes"/);
});

test("screen form uses a centered compact natural-height layout without a nested scroll region or colored frame", () => {
  const html = smpe.recordFormHtml(record());
  assert.match(html, /smpe-paper-frame/);
  assert.doesNotMatch(html, /smpe-paper-scroll|Scrollable SMAPE record|tabindex="0"/);
  const css = fs.readFileSync(path.join(__dirname, '../../styles.css'), 'utf8');
  assert.match(css, /\.smpe-document\s*\{[^}]*width:\s*100%;\s*max-width:\s*900px;\s*margin-inline:\s*auto/);
  assert.match(css, /\.smpe-form-record\s*\{[^}]*width:\s*100%;\s*max-width:\s*840px;[^}]*margin:\s*0 auto 16px/);
  assert.match(css, /\.smpe-record-shell\s*\{[^}]*padding:\s*22px;[^}]*border:\s*1px solid var\(--smpe-outline\)[^}]*background:\s*var\(--white\)/);
  assert.match(css, /\.smpe-review-summary \.form-group\s*\{[^}]*border-top:\s*1px solid var\(--smpe-outline\)/);
  assert.match(css, /\.smpe-paper-frame\s*\{[^}]*max-height:\s*none[^}]*overflow:\s*visible[^}]*background:\s*transparent/);
  assert.match(css, /\.smpe-document \.smpe-paper\s*\{[^}]*width:\s*100%;\s*height:\s*auto;[^}]*aspect-ratio:\s*765\s*\/\s*1024/);
  assert.match(css, /\.smpe-document \.smpe-paper \.smpe-paper-entry\s*\{\s*font-size:\s*1\.5782cqw/);
  assert.match(css, /\.smpe-document \.smpe-paper \.smpe-paper-vitals-title\s*\{\s*font-size:\s*2\.05cqw/);
  assert.doesNotMatch(css, /\.smpe-paper-scroll/);
  const pdfHtml = filledPdf({ record: record() });
  assert.match(pdfHtml, /@page\{size:595\.27559pt/);
  assert.doesNotMatch(pdfHtml, /cqw|smpe-paper-frame/);
});

function filledPdf(input){ return smpe.buildPdfHtml({templateDataUrl:"data:image/jpeg;base64,/9j/2Q==",...input}); }
