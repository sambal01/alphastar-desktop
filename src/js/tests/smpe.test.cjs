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
test("PDF HTML escapes patient data, includes full metadata, answers and review details", () => {
  const html = smpe.buildPdfHtml({ record: record({ reviewerName: "Test Reviewer", reviewedAt: "2026-10-13T04:00:00Z", staffRemarks: "Review notes" }), patient: { id: "PAT-1" } });
  for (const expected of ["SMPE-TEST", "PAT-1", "Revision:", "Measured at home", "Review notes", "Test Reviewer", "Philippine time", "Confidential patient record"]) assert.ok(html.includes(expected), expected);
  assert.ok(!html.includes("<script>")); assert.ok(!html.includes("https://")); assert.doesNotMatch(html, /class="smpe-question">26\./);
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
  const html = smpe.buildPdfHtml({ record: edited });
  assert.match(html, /Fictional Staff/); assert.match(html, /Original versions are retained/);
});

test("PDF starts with the original mobile form and puts only overflowing answers on continuation pages", () => {
  const long = 'TEST ONLY - Full answer '.repeat(30) + 'END OF FULL ANSWER';
  const html = smpe.buildPdfHtml({ record: record({ personalBackground: { firstName: long }, physicalAssessment: { remarks: long } }), templateDataUrl: 'data:image/jpeg;base64,/9j/2Q==' });
  assert.ok(html.indexOf('class="smpe-cover"') < html.indexOf('class="smpe-continuation"'));
  assert.match(html, /@page\{size:A4/); assert.match(html, /break-before:page/);
  assert.match(html, /src="data:image\/jpeg;base64,\/9j\/2Q=="/);
  assert.match(html, /data-form-field="firstName"[^>]*>See details<\/div>/);
  assert.ok(html.includes(long), 'The complete answer is not shortened on the continuation page');
  assert.match(html, /data-form-field="remarks" style="left:73\.8562%/); assert.match(html, /unmarked Yes\/No box means no answer/);
});

test("ordinary SMAPE PDF contains just the filled form without a duplicate report or forced extra page", () => {
  const html = smpe.buildPdfHtml({ record: record({ medicalHistoryDetails: {}, physicalAssessment: { height: '158', remarks: 'No concerns' },
    status: 'Approved', reviewerName: 'Fictional Reviewer', reviewedAt: '2026-10-20T01:00:00Z', staffRemarks: 'Reviewed.' }), patient: { id: 'PAT-TEST' } });
  assert.equal((html.match(/class="smpe-paper"/g) || []).length, 1);
  assert.doesNotMatch(html, /class="smpe-continuation"|SMAPE Record Details|smpe-history-table|smpe-fields|smpe-cover-meta|break-after:page/);
  assert.match(html, /data-form-field="remarks"[^>]*>No concerns<\/div>/);
  assert.match(html, /Fictional Reviewer/); assert.match(html, /Reviewed\./);
  assert.ok(html.indexOf('class="smpe-paper"') < html.indexOf('class="smpe-pdf-meta"'), 'The clinic header and filled form come first');
});

test("continuations preserve all history notes, long measurements and metadata without exporting unsaved controls", () => {
  const full = 'TEST ONLY - Full value '.repeat(35) + 'END-OF-VALUE';
  const html = smpe.buildPdfHtml({ record: record({ medicalRecordId: full, reviewerName: full, staffRemarks: full,
    physicalAssessment: { bloodPressure: full, remarks: full }, medicalHistory: { tuberculosis: 'no', otherMedicalCondition: 'yes' },
    medicalHistoryDetails: { tuberculosis: 'Important saved note', otherMedicalCondition: 'Earlier form detail' } }) });
  assert.match(html, /class="smpe-continuation"/); assert.match(html, /No - Important saved note/);
  assert.match(html, /Earlier form detail/); assert.ok(html.includes(full));
  assert.match(html, /data-form-field="bloodPressure"[^>]*>See details<\/div>/);
  assert.doesNotMatch(html, /<input|<textarea|<button/);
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
    const current=record({examinationType}),screen=smpe.recordFormHtml(current),pdf=smpe.buildPdfHtml({record:current});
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
  assert.match(html, /name="physicalAssessment.remarks"/); assert.match(html, /name="reason"/);
  assert.match(html, /Reason for update <span class="muted">\(optional\)<\/span>/);
  assert.doesNotMatch(html, /name="reason"[^>]*(?:required|placeholder)/);
  assert.doesNotMatch(html, /Edit below/);
  assert.doesNotMatch(html, /SMAPE form preview|smpe-history-table|smpe-fields|role="img"|name="(?:personalBackground|medicalHistory|medicalHistoryDetails)\./);
  assert.match(html, /aria-label="Alphastar SMAPE form; patient answers are read-only"/);
  assert.equal((html.match(/<li>/g) || []).length, 25, 'All history answers remain accessible');
  const view = smpe.recordFormHtml(original);
  assert.doesNotMatch(view, /<input|<textarea/); assert.match(view, /Measured at home/);
  assert.equal(original.physicalAssessment.height, '158', 'Rendering never changes the saved record');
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

test("integrated form keeps full long answers and patient notes readable without the old duplicate tables", () => {
  const full = 'Fictional long name '.repeat(30) + '<script>not executable</script>';
  const html = smpe.recordFormHtml(record({ personalBackground: { firstName: full } }));
  assert.match(html, /id="smpeFormNotes"/); assert.match(html, /data-smpe-show-notes/);
  assert.ok(html.includes(smpe.escape(full))); assert.match(html, /&lt;script&gt;private detail/);
  assert.doesNotMatch(html, /<script>|smpe-history-table|SMAPE form preview/);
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
  const pdfHtml = smpe.buildPdfHtml({ record: record() });
  assert.match(pdfHtml, /\.smpe-paper\{[^}]*width:190mm;height:/);
  assert.doesNotMatch(pdfHtml, /cqw|smpe-paper-frame/);
});
