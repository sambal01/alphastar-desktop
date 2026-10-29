(function (root, factory) {
  if (typeof module === "object" && module.exports) module.exports = factory();
  else root.AlphaSmpe = factory();
})(typeof window !== "undefined" ? window : globalThis, function () {
  "use strict";
  const personalFields = [
    ["lastName", "Last Name"], ["firstName", "First Name"], ["middleName", "Middle Name"], ["sex", "Sex"],
    ["age", "Age"], ["dateOfBirth", "Date of Birth (YYYY-MM-DD)"], ["placeOfBirth", "Place of Birth"], ["civilStatus", "Civil Status"],
    ["religion", "Religion"], ["school", "School"], ["emailAddress", "Email Address"], ["contactNumber", "Contact Number"],
    ["guardianName", "Guardian's Name"], ["relationship", "Guardian's Relationship to You"], ["guardianContactNumber", "Guardian's Contact Number"],
  ];
  const historyFields = [
    ["frequentSevereHeadache", "Frequent or severe headache"], ["dizzinessFaintingSpell", "Dizziness or fainting spell"],
    ["eyeVisionTrouble", "Eye or vision trouble"], ["noseEarThroatProblem", "Nose, ear or throat problem"],
    ["allergySkinDisease", "Allergy or any skin disease"], ["tuberculosis", "Tuberculosis"],
    ["asthmaLungDisease", "Asthma or any lung disease"], ["heartDiseaseHeartAttack", "Heart disease or heart attack"],
    ["highLowBloodPressure", "High or low blood pressure"], ["stomachLiverIntestinalDisease", "Stomach, liver, intestinal disease"],
    ["kidneyBladderDisease", "Kidney or bladder disease"], ["hernia", "Hernia"], ["diabetesMellitus", "Diabetes mellitus"],
    ["otherEndocrineDisease", "Other endocrine disease"], ["typhoidParatyphoidFever", "Typhoid or paratyphoid fever"],
    ["hepatitisInfectiousDisease", "Hepatitis A, B, C or other infectious disease"], ["sexuallyTransmittedDisease", "Sexually transmitted disease"],
    ["cancerTumor", "Cancer or tumor"], ["neurologicDisorders", "Neurologic disorders, epilepsy, seizures, stroke"],
    ["mentalDisorderDepressionAnxiety", "Mental disorder of any sort, depression, or anxiety"], ["arthritisRheumatismFracture", "Arthritis, rheumatism, broken bone or fracture"],
    ["previousInjuries", "Previous injuries"], ["previousOperations", "Previous operations"], ["previousHospitalization", "Previous hospitalization"],
    ["delayedMenstruation", "Delayed menstruation"],
  ];
  const physicalFields = [["height", "Height (cm)"], ["weight", "Weight (kg)"], ["bloodPressure", "Blood Pressure"],
    ["pulseRate", "Pulse Rate (bpm)"], ["respiratoryRate", "Respiratory Rate (cpm)"], ["temperature", "Temperature (°C)"], ["remarks", "Remarks"]];
  const guardianFields = new Set(["guardianName", "relationship", "guardianContactNumber"]);
  const editFields = { physicalAssessment: physicalFields };
  const escape = value => String(value ?? "").replace(/[&<>"']/g, char => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[char]));
  const text = value => String(value ?? "").trim() || "Not provided";
  const revision = record => Number.isSafeInteger(record?.revision) && record.revision > 0 ? record.revision : 1;
  const submittedAt = record => String(record?.submittedAt || record?.recordedAt || record?.createdAt || "");
  const completed = record => ["approved", "reviewed", "completed", "rejected"].includes(String(record?.status || "").toLowerCase());
  const isSmpe = record => record?.patientSubmitted === true && record.recordType === "patient_medical_record" && !record.deleted && !record.deletedAt && Boolean(record.userId);
  const versionRef = record => revision(record) + ":" + submittedAt(record);
  const array = value => Array.isArray(value) ? value.filter(Boolean) : Object.values(value || {});
  function name(record, patient) {
    const p = record.personalBackground || {};
    return [p.firstName, p.middleName, p.lastName].filter(Boolean).join(" ") || patient?.name || "Patient";
  }
  function date(value) {
    const ms = Date.parse(value);
    return Number.isFinite(ms) ? new Intl.DateTimeFormat("en-PH", { dateStyle: "medium", timeStyle: "short", timeZone: "Asia/Manila" }).format(ms) : "Not recorded";
  }
  function historyAnswer(value) {
    const answer = String(value || "").toLowerCase();
    return answer === "yes" ? "Yes" : answer === "no" ? "No" : "Not provided";
  }
  function formSnapshot(record) {
    const copy = {};
    for (const key of ["recordKey", "id", "userId", "medicalRecordId", "patientSubmitted", "recordType", "revision", "status", "source",
      "createdAt", "updatedAt", "submittedAt", "recordedAt", "reviewedAt", "reviewedBy", "reviewerName", "staffRemarks", "lastEditedAt", "lastEditedBy", "lastEditorName", "lastEditReason"]) {
      if (record[key] !== undefined) copy[key] = record[key];
    }
    for (const key of ["personalBackground", "medicalHistory", "medicalHistoryDetails", "physicalAssessment"]) {
      copy[key] = JSON.parse(JSON.stringify(record[key] || {}));
    }
    return copy;
  }
  function collect(records = [], patients = []) {
    const pending = [], history = [];
    for (const record of records.filter(isSmpe)) {
      const key = String(record.recordKey || record.id || "");
      if (!key) continue;
      const patient = patients.find(p => p.userId === record.userId);
      const base = { key, patientName: name(record, patient), patientNo: patient?.patientNo || patient?.id || "ID not assigned" };
      if (!completed(record)) pending.push({ ...base, record: formSnapshot(record), ref: versionRef(record) });
      const versions = new Map();
      // Include already-reviewed legacy revisions; prefer the immutable review
      // snapshot when present. Never infer an approval from a pending revision.
      for (const old of [...array(record.revisionHistory), ...(completed(record) ? [record] : []), ...array(record.reviewHistory)]) {
        if (!completed(old)) continue;
        const snapshot = { ...formSnapshot(old), userId: record.userId, id: key, patientSubmitted: true, recordType: "patient_medical_record",
          source: record.source || "mobile", medicalRecordId: old.medicalRecordId || record.medicalRecordId, recordKey: key };
        versions.set(versionRef(snapshot), snapshot);
      }
      for (const [ref, snapshot] of versions) history.push({ ...base, record: snapshot, patientName: name(snapshot, patient), ref });
    }
    pending.sort((a, b) => (Date.parse(submittedAt(b.record)) || 0) - (Date.parse(submittedAt(a.record)) || 0));
    history.sort((a, b) => (Date.parse(b.record.reviewedAt || submittedAt(b.record)) || 0) - (Date.parse(a.record.reviewedAt || submittedAt(a.record)) || 0));
    return { pending, history };
  }
  function submissionNotices(records, patients) {
    return records.filter(record => isSmpe(record) && !completed(record)).map(record => {
      const key = record.recordKey || record.id;
      const patient = patients.find(p => p.userId === record.userId);
      return { id: "smpe-" + key + "-r" + revision(record), userId: "desktop-staff", source: record.lastEditedBy ? "desktop" : "mobile", type: record.lastEditedBy ? "smpe_updated" : "smpe_submitted",
        referenceType: "medicalRecords", referenceId: key, revision: revision(record), createdAt: record.lastEditedAt || submittedAt(record), read: false,
        title: record.lastEditedBy ? "SMPE corrected by clinic" : revision(record) > 1 ? "SMPE updated" : "New SMPE submission",
        message: name(record, patient) + (record.lastEditedBy ? " has a clinic-corrected SMPE version ready for review." : " submitted an SMPE form. Open it to review the patient's answers.") };
    });
  }
  function sectionsHtml(record, { includeVitals = true } = {}) {
    const fieldRows = (fields, values) => '<dl class="smpe-fields">' + fields.map(([key, label]) =>
      '<div><dt>' + escape(label) + '</dt><dd>' + escape(text(values?.[key])) + '</dd></div>').join("") + "</dl>";
    const historyRows = historyFields.map(([key, label], index) => {
      const answer = historyAnswer(record.medicalHistory?.[key]);
      const detail = String(record.medicalHistoryDetails?.[key] || "").trim();
      return '<tr><td class="smpe-question">' + (index + 1) + ". " + escape(label) + '</td><td class="smpe-answer">' + escape(answer) +
        '</td><td class="smpe-note">' + escape(detail || "Not provided") + "</td></tr>";
    }).join("");
    const legacy = record.medicalHistory?.otherMedicalCondition === "yes" || record.medicalHistoryDetails?.otherMedicalCondition
      ? '<p class="smpe-legacy"><strong>Additional information from an earlier form:</strong> ' +
        escape(historyAnswer(record.medicalHistory?.otherMedicalCondition)) + " - " + escape(text(record.medicalHistoryDetails?.otherMedicalCondition)) + "</p>" : "";
    return '<section class="smpe-section"><h3>Patient Information</h3>' + fieldRows(personalFields.filter(([key]) => !guardianFields.has(key)), record.personalBackground) +
      '</section><section class="smpe-section"><h3>Guardian Information</h3>' + fieldRows(personalFields.filter(([key]) => guardianFields.has(key)), record.personalBackground) +
      '</section><section class="smpe-section"><h3>Medical History</h3><div class="smpe-history-scroll"><table class="smpe-history-table"><thead><tr><th scope="col">Question</th><th scope="col">Answer</th><th scope="col">Details</th></tr></thead><tbody>' +
      historyRows + "</tbody></table></div>" + legacy + '</section>' + (includeVitals ? '<section class="smpe-section"><h3>Vital Signs</h3>' +
      fieldRows(physicalFields, record.physicalAssessment) + "</section>" : "");
  }
  function editDraft(record) {
    return { physicalAssessment: Object.fromEntries(physicalFields.map(([key]) => [key, String(record.physicalAssessment?.[key] ?? "")])), reason: "" };
  }
  function editorHtml(draft) {
    const control = (section, key, label) => {
      const id = "smpe-" + section + "-" + key, value = draft[section]?.[key] || "";
      const data = ' data-smpe-section="' + section + '" data-smpe-field="' + key + '" name="' + section + '.' + key + '"';
      let input;
      if (key === "remarks") {
        input = '<textarea id="' + id + '"' + data + ' placeholder=" " maxlength="120" rows="3">' + escape(value) + '</textarea>';
      } else {
        const numeric = key !== "bloodPressure" ? ' inputmode="decimal"' : "";
        input = '<input id="' + id + '"' + data + ' type="text"' + numeric + ' maxlength="120" placeholder=" " value="' + escape(value) + '">';
      }
      return '<div class="smpe-edit-field' + (key === "remarks" ? " smpe-wide-field" : "") + '">' + input + '<label for="' + id + '" title="' + escape(label) + '">' + escape(label) + '</label></div>';
    };
    return '<div class="smpe-editor-grid">' + physicalFields.map(([key, label]) => control('physicalAssessment', key, label)).join("") + '</div>';
  }
  // These coordinates use the same 1397 x 1792 reference as the mobile form.
  // Keep one fixed paper geometry for both the desktop preview and native PDF.
  const formStyles = '.smpe-paper{position:relative;flex:none;width:190mm;height:' + (190 * 2768 / 2159).toFixed(5) + 'mm;background:#fff;color:#151515;box-sizing:border-box}' +
    '.smpe-paper .smpe-paper-template{position:absolute;inset:0;display:block;width:100%;height:100%;max-width:none;border:0;border-radius:0}' +
    '.smpe-paper .smpe-paper-entry{position:absolute;box-sizing:border-box;display:flex;align-items:center;margin:0;padding:0 1px;color:#151515;font:500 8.5pt/1.1 Arial,Helvetica,sans-serif;white-space:nowrap}' +
    '.smpe-paper .smpe-paper-vitals-title{position:absolute;z-index:1;left:2%;top:89%;width:57.43%;height:2.9%;display:flex;align-items:center;padding-left:1.43%;box-sizing:border-box;background:#fff;color:#087f3c;font:700 11pt/1 Arial,Helvetica,sans-serif;white-space:nowrap}' +
    '.smpe-paper .smpe-paper-mark{justify-content:center;font-weight:700;font-size:9pt}.smpe-paper .smpe-paper-vital{justify-content:center;font-weight:600}';
  function formTextFits(value, width) {
    const raw = String(value ?? '').trim();
    const units = [...raw].reduce((sum, char) => sum + (/[ilI1.,' :;!|]/.test(char) ? 0.32 : /[MW@%]/.test(char) ? 1 : char.charCodeAt(0) > 255 ? 1.1 : 0.66), 0);
    return !/[\r\n\t]/.test(raw) && units * 8.5 <= width / 1397 * 190 / 25.4 * 72 - 3;
  }
  function formHtml(record, templateSrc = './assets/smpe-form.jpg', options = {}) {
    if (templateSrc !== './assets/smpe-form.jpg' && !/^data:image\/jpeg;base64,[A-Za-z0-9+/=]+$/.test(templateSrc)) throw new Error('Invalid SMPE form image.');
    const screen = options.screen === true, draft = screen ? options.draft : null;
    const personal = record.personalBackground || {}, assessment = draft?.physicalAssessment || record.physicalAssessment || {};
    const labels = Object.fromEntries([...personalFields, ...physicalFields, ['ageSex', 'Age / Sex']]);
    const percent = (value, total) => (value / total * 100).toFixed(4) + '%';
    const entry = (value, x, y, width, height, key, kind = '') => {
      const raw = String(value ?? '').trim();
      if (!raw) return screen && labels[key] ? '<span class="smpe-screen-reader-only">' + escape(labels[key]) + ': Not provided</span>' : '';
      // A conservative Arial width estimate keeps even wide names inside the
      // printed cell. Never shrink to unreadable text or discard long answers:
      // the complete value is always retained in the following record details.
      const shown = formTextFits(raw, width) ? raw : 'See details';
      if (shown !== raw && options.overflow && labels[key]) options.overflow.push([labels[key], raw]);
      const attributes = screen && labels[key] ? ' title="' + escape(raw) + '" aria-label="' + escape(labels[key] + ': ' + raw) + '"' : '';
      const content = screen && (shown !== raw || key === 'remarks' && !draft) ? '<button type="button" class="smpe-paper-details-link" data-smpe-show-notes aria-label="Read full ' + escape(labels[key] || 'form notes') + '">' + escape(shown) + '</button>' : escape(shown);
      return '<div class="smpe-paper-entry ' + kind + '" data-form-field="' + escape(key) + '" style="left:' + percent(x, 1397) + ';top:' + percent(y, 1792) + ';width:' + percent(width, 1397) + ';height:' + percent(height, 1792) + '"' + attributes + '>' + content + '</div>';
    };
    const birthMatch = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(personal.dateOfBirth || ''));
    const birthDate = birthMatch && new Date(personal.dateOfBirth + 'T00:00:00Z');
    const birth = birthDate && Number.isFinite(birthDate.getTime()) && birthDate.toISOString().slice(0, 10) === personal.dateOfBirth
      ? new Intl.DateTimeFormat('en-US', { month: 'short', day: 'numeric', year: 'numeric', timeZone: 'UTC' }).format(birthDate) : personal.dateOfBirth;
    const fields = [
      ['lastName', personal.lastName, 51, 510, 322, 39], ['firstName', personal.firstName, 401, 510, 356, 39],
      ['middleName', personal.middleName, 784, 510, 360, 39], ['ageSex', [personal.age, personal.sex].filter(value => value !== undefined && value !== null && String(value).trim()).join(' / '), 1180, 510, 171, 39],
      ['dateOfBirth', birth, 51, 600, 322, 39], ['placeOfBirth', personal.placeOfBirth, 401, 600, 356, 39],
      ['civilStatus', personal.civilStatus, 784, 600, 360, 39], ['religion', personal.religion, 1180, 600, 171, 39],
      ['contactNumber', personal.contactNumber, 51, 691, 322, 39], ['emailAddress', personal.emailAddress, 401, 691, 356, 39],
      ['school', personal.school, 784, 691, 560, 39], ['guardianName', personal.guardianName, 51, 783, 322, 39],
      ['relationship', personal.relationship, 401, 783, 454, 39], ['guardianContactNumber', personal.guardianContactNumber, 886, 783, 466, 39],
    ];
    const values = fields.map(([key, value, ...box]) => entry(value, ...box, key)).join('');
    const marks = historyFields.map(([key], index) => {
      const answer = String(record.medicalHistory?.[key] || '').trim().toLowerCase();
      if (!['yes', 'no'].includes(answer)) return '';
      const right = index >= 13, row = right ? index - 13 : index;
      const center = answer === 'yes' ? right ? 724 : 73 : right ? 793 : 143;
      return entry('X', center - 17, 972 + row * 45.1, 34, 37, key, 'smpe-paper-mark');
    }).join('');
    const vitalBoxes = [['height', 48, 181], ['weight', 249, 188], ['bloodPressure', 457, 241], ['pulseRate', 718, 174], ['respiratoryRate', 912, 221], ['temperature', 1153, 200]];
    const vitals = vitalBoxes.map(([key, x, width]) => {
      if (!draft) return entry(assessment[key], x, 1728, width, 43, key, 'smpe-paper-vital');
      const id = 'smpe-physicalAssessment-' + key;
      return '<div class="smpe-paper-input-cell" style="left:' + percent(x, 1397) + ';top:' + percent(1728, 1792) + ';width:' + percent(width, 1397) + ';height:' + percent(43, 1792) + '"><label class="smpe-screen-reader-only" for="' + id + '">' + escape(labels[key]) + '</label><input id="' + id + '" name="physicalAssessment.' + key + '" data-smpe-section="physicalAssessment" data-smpe-field="' + key + '" type="text"' + (key === 'bloodPressure' ? '' : ' inputmode="decimal"') + ' maxlength="120" autocomplete="off" value="' + escape(assessment[key] ?? '') + '"></div>';
    }).join('');
    const hasNotes = String(assessment.remarks || '').trim() || Object.values(record.medicalHistoryDetails || {}).some(value => String(value || '').trim()) || record.medicalHistory?.otherMedicalCondition === 'yes';
    // Leave the preprinted REMARKS label clear; it extends beyond the mobile
    // app's old remarks origin. Full notes remain on the detail pages.
    const notesText = typeof options.remarksText === 'string' ? options.remarksText : !draft && hasNotes ? 'See details' : '';
    const notes = notesText ? entry(notesText, 1090, 1510, 263, 43, 'remarks') : '';
    const accessibleHistory = screen ? '<ol class="smpe-accessible-history smpe-screen-reader-only" aria-label="Read-only medical history answers">' + historyFields.map(([key, label]) => '<li>' + escape(label) + ': ' + escape(historyAnswer(record.medicalHistory?.[key])) + (record.medicalHistoryDetails?.[key] ? '. ' + escape(record.medicalHistoryDetails[key]) : '') + '</li>').join('') + '</ol>' : '';
    const vitalTitle = '<div class="smpe-paper-vitals-title" aria-hidden="true">III. VITAL SIGN</div>';
    return '<div class="smpe-paper" role="' + (screen ? 'group' : 'img') + '" aria-label="' + (screen ? 'Patient SMPE form; patient answers are read-only' : 'Alphastar SMPE form. Complete readable answers are listed in the record details.') + '"><img class="smpe-paper-template" src="' + templateSrc + '" alt="' + (screen ? '' : 'Original Alphastar SMPE form') + '">' + vitalTitle + values + marks + notes + vitals + accessibleHistory + '</div>';
  }
  function recordFormHtml(record, { draft = null, showEditAction = false, editDisabled = false } = {}) {
    const overflow = [];
    const paper = formHtml(record, './assets/smpe-form.jpg', { screen: true, draft, overflow });
    const notes = [...overflow];
    for (const [key, label] of historyFields) {
      const detail = String(record.medicalHistoryDetails?.[key] || '').trim();
      if (detail) notes.push([label + ' (' + historyAnswer(record.medicalHistory?.[key]) + ')', detail]);
    }
    if (record.medicalHistory?.otherMedicalCondition === 'yes' || record.medicalHistoryDetails?.otherMedicalCondition) notes.push(['Additional information from an earlier form', historyAnswer(record.medicalHistory?.otherMedicalCondition) + ' - ' + text(record.medicalHistoryDetails?.otherMedicalCondition)]);
    if (!draft && String(record.physicalAssessment?.remarks || '').trim()) notes.push(['Assessment remarks', record.physicalAssessment.remarks]);
    const fullNotes = notes.length ? '<details id="smpeFormNotes" class="smpe-form-notes"><summary>Form notes and full answers (' + notes.length + ')</summary><dl>' + notes.map(([label, value]) => '<div><dt>' + escape(label) + '</dt><dd>' + escape(value) + '</dd></div>').join('') + '</dl></details>' : '';
    const editAction = !draft && showEditAction ? '<div class="smpe-vitals-actions"><button type="button" class="btn btn-sm smpe-vitals-edit-action" data-smpe-edit ' + (editDisabled ? 'disabled ' : '') + 'aria-label="Edit vital signs"><span>Edit Vital Signs</span></button></div>' : '';
    return '<style>' + formStyles + '</style><div class="smpe-paper-frame" role="group" aria-label="SMPE record">' + paper + editAction + '</div>' + fullNotes + (draft ?
      '<div class="smpe-inline-edit-notes"><div class="smpe-edit-reason"><label for="smpe-physicalAssessment-remarks">Assessment remarks</label><textarea id="smpe-physicalAssessment-remarks" name="physicalAssessment.remarks" data-smpe-section="physicalAssessment" data-smpe-field="remarks" maxlength="120" rows="2">' + escape(draft.physicalAssessment?.remarks || '') + '</textarea></div>' +
      '<div class="smpe-edit-reason"><label for="smpeEditReason">Reason for update <span class="muted">(optional)</span></label><textarea id="smpeEditReason" name="reason" maxlength="500" rows="2">' + escape(draft.reason || '') + '</textarea></div></div>' : '');
  }
  function buildPdfHtml({ record, patient = {}, templateDataUrl }) {
    // The download is the filled form, not a second report of every answer.
    // Only actual notes or values too large for a cell receive continuation pages.
    const notes = [];
    formHtml(record, templateDataUrl, { overflow: notes, remarksText: '' });
    for (const [key, label] of historyFields) {
      const detail = String(record.medicalHistoryDetails?.[key] || '').trim();
      if (detail) notes.push([label, historyAnswer(record.medicalHistory?.[key]) + ' - ' + detail]);
    }
    if (record.medicalHistory?.otherMedicalCondition === 'yes' || record.medicalHistoryDetails?.otherMedicalCondition) notes.push(['Additional information from an earlier form', historyAnswer(record.medicalHistory?.otherMedicalCondition) + ' - ' + text(record.medicalHistoryDetails?.otherMedicalCondition)]);
    const compact = (label, value, limit = 24) => {
      const raw = String(value ?? '').trim();
      if (!raw) return 'Not provided';
      if (raw.length > limit || /[\r\n\t]/.test(raw)) { notes.push([label, raw]); return 'See notes'; }
      return raw;
    };
    const recordId = compact('Record ID', record.medicalRecordId || record.recordKey || record.id);
    const patientId = compact('Patient ID', patient.patientNo || patient.id, 20);
    const status = compact('Status', record.status || 'Pending Review', 18);
    const hasReview = Boolean(record.reviewedAt || record.reviewerName || record.staffRemarks);
    const reviewer = hasReview ? compact('Reviewed by', record.reviewerName) : '';
    const reviewRemarks = record.staffRemarks ? compact('Review remarks', record.staffRemarks, 50) : '';
    const editor = record.lastEditedBy ? compact('Clinic correction saved by', record.lastEditorName || 'Clinic staff') : '';
    const assessmentRemarks = String(record.physicalAssessment?.remarks || '').trim();
    if (assessmentRemarks && (notes.length || !formTextFits(assessmentRemarks, 263))) notes.push(['Assessment remarks', assessmentRemarks]);
    const remarksText = notes.length ? 'See notes' : assessmentRemarks;
    const paper = formHtml(record, templateDataUrl, { remarksText });
    const metadata = '<div class="smpe-pdf-meta"><p><strong>Record ID:</strong> ' + escape(recordId) + ' | <strong>Revision:</strong> ' + revision(record) + ' | <strong>Status:</strong> ' + escape(status) +
      '</p><p><strong>Patient ID:</strong> ' + escape(patientId) + ' | <strong>Submitted:</strong> ' + escape(date(submittedAt(record))) + ' (Philippine time)</p>' +
      (hasReview ? '<p><strong>Reviewed by:</strong> ' + escape(reviewer) + ' | <strong>Reviewed:</strong> ' + escape(date(record.reviewedAt)) + '</p>' : '') +
      (reviewRemarks ? '<p><strong>Review remarks:</strong> ' + escape(reviewRemarks) + '</p>' : '') +
      (editor ? '<p><strong>Clinic correction saved by:</strong> ' + escape(editor) + ' | ' + escape(date(record.lastEditedAt)) + '</p>' : '') + '</div>';
    const continuation = notes.length ? '<section class="smpe-continuation"><header><div class="brand">ALPHASTAR</div><h1>SMPE Notes &amp; Continuation</h1><p>Record: ' + escape(recordId) + ' | Revision: ' + revision(record) + ' | Patient: ' + escape(patientId) + '</p></header><dl>' +
      notes.map(([label, value]) => '<div class="smpe-pdf-note"><dt>' + escape(label) + '</dt><dd>' + escape(value) + '</dd></div>').join('') + '</dl></section>' : '';
    return '<!DOCTYPE html><html lang="en"><head><meta charset="UTF-8"><meta http-equiv="Content-Security-Policy" content="default-src \'none\'; style-src \'unsafe-inline\'; img-src data:"><title>Alphastar SMPE</title><style>' +
      '@page{size:A4;margin:10mm 10mm 14mm}*{box-sizing:border-box}body{font-family:Arial,sans-serif;font-size:10pt;color:#153f37;margin:0;line-height:1.4}' + formStyles +
      '.smpe-paper{break-inside:avoid}.smpe-pdf-meta{margin-top:2mm;font-size:7.5pt;line-height:1.15}.smpe-pdf-meta p{margin:0;overflow-wrap:anywhere}' +
      '.smpe-pdf-disclaimer{margin:1mm 0 0;color:#48615b;font-size:7pt;line-height:1.2}.smpe-continuation{break-before:page}.smpe-continuation header{margin-bottom:16px;border-bottom:1px solid #baded6;padding-bottom:10px}' +
      '.brand{color:#087f76;font-size:18pt;font-weight:700}h1{margin:4px 0;font-size:15pt}.smpe-continuation header p{margin:6px 0 0;font-size:9pt;overflow-wrap:anywhere}.smpe-continuation dl{margin:0}.smpe-pdf-note{break-inside:avoid;border-bottom:1px solid #d7e7e2;padding:10px 0}' +
      '.smpe-pdf-note dt{font-size:10pt;font-weight:700;break-after:avoid}.smpe-pdf-note dd{margin:5px 0 0;font-size:10pt;line-height:1.5;white-space:pre-wrap;overflow-wrap:anywhere}</style></head><body>' +
      '<main class="smpe-cover">' + paper + metadata + '<p class="smpe-pdf-disclaimer">Confidential patient record. An unmarked Yes/No box means no answer was provided. Approval records clinic review; it is not a signed medical clearance.' +
      (record.lastEditedBy ? ' Original versions are retained in record history.' : '') + '</p></main>' + continuation + '</body></html>';
  }
  return { personalFields, historyFields, physicalFields, guardianFields, editFields, editDraft, editorHtml, escape, text, revision, submittedAt, completed, isSmpe, versionRef, name, date, historyAnswer, formSnapshot, collect, submissionNotices, sectionsHtml, formStyles, formHtml, recordFormHtml, buildPdfHtml };
});
