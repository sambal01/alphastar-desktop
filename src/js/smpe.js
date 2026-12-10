(function (root, factory) {
  if (typeof module === "object" && module.exports) module.exports = factory(require("./examination-forms"), require("./examination-export"));
  else root.AlphaSmpe = factory(root.AlphaExaminationForms, root.AlphaExaminationExport);
})(typeof window !== "undefined" ? window : globalThis, function (forms, exporter) {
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
  // The form template determines which measurements are required for approval.
  const requiredPhysicalFields = physicalFields.filter(([key]) => key !== "remarks");
  const guardianFields = new Set(["guardianName", "relationship", "guardianContactNumber", "emergencyContactName", "emergencyContactNumber"]);
  const formType = record => record?.examinationType === "mape" ? "mape" : "smape";
  const formMeta = record => forms[formType(record)];
  const viewType = view => ["mape", "mape_history"].includes(view) ? "mape" : "smape";
  const historyView = view => ["history", "mape_history"].includes(view);
  const viewFor = (type, history = false) => type === "mape" ? history ? "mape_history" : "mape" : history ? "history" : "approval";
  const directoryType = (view, filter) => filter === "all" ? "all" : viewType(view);
  const dateFilterKey = (view, filter) => (directoryType(view, filter) === "all" ? "allForms" : viewType(view) === "mape" ? "mape" : "smpe") + (historyView(view) ? "History" : "Approval") + "DateFilter";
  const personalFieldsFor = record => formType(record) === "mape" ? [["lastName","Last Name"],["firstName","First Name"],["middleName","Middle Name"],["presentAddress","Present Address"],["age","Age"],["sex","Sex"],["civilStatus","Civil Status"],["contactNumber","Contact Number"],["requestedBy","Requested By"],["lastMenstrualPeriod","Last Menstrual Period"],...[["companyOccupation","Company / Occupation"],["emergencyContactName","Emergency Contact Name"],["emergencyContactNumber","Emergency Contact Number"]].filter(([key])=>record.personalBackground?.[key])] : personalFields.map(([key,label]) => {
    if (formType(record) !== "mape") return [key,label];
    return ({school:["companyOccupation","Company / Occupation"],guardianName:["emergencyContactName","Emergency Contact Name"],relationship:["relationship","Relationship to You"],guardianContactNumber:["emergencyContactNumber","Emergency Contact Number"]})[key] || [key,label];
  });
  const editFields = { physicalAssessment: physicalFields };
  const escape = value => String(value ?? "").replace(/[&<>"']/g, char => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[char]));
  const text = value => String(value ?? "").trim() || "Not provided";
  const displayReference = value => String(value ?? "").replace(/^SMPE-/i, "SMAPE-");
  const revision = record => Number.isSafeInteger(record?.revision) && record.revision > 0 ? record.revision : 1;
  const submittedAt = record => String(record?.submittedAt || record?.recordedAt || record?.createdAt || "");
  function clinicReceivedDate(record) {
    const value = record?.clinicReceivedDate;
    if (typeof value !== "string" || !/^(?!0000)\d{4}-\d{2}-\d{2}$/.test(value)) return "";
    const parsed = new Date(value);
    return Number.isFinite(parsed.getTime()) && parsed.toISOString().slice(0, 10) === value ? value : "";
  }
  const completed = record => ["approved", "reviewed", "completed", "rejected"].includes(String(record?.status || "").toLowerCase());
  function approvalIssue(record) {
    const assessment = record?.physicalAssessment || {};
    const templateFields = new Set(formMeta(record).vitals.map(([key]) => key));
    for (const [key, label] of requiredPhysicalFields) {
      if (!templateFields.has(key)) continue;
      const value = String(assessment[key] ?? "").trim();
      if (!value) return { field: key, message: "Enter " + label + " before approving this form." };
      if (key === "bloodPressure" && !/^\d{1,3}\s*\/\s*\d{1,3}$/.test(value)) {
        return { field: key, message: "Enter blood pressure as two numbers, for example 120/80." };
      }
      if (key !== "bloodPressure" && (!/^\d+(\.\d+)?$/.test(value) || Number(value) <= 0 || Number(value) > 1000)) {
        return { field: key, message: "Enter a valid " + label + " before approving this form." };
      }
    }
    return null;
  }
  const isSmpe = record => (record?.patientSubmitted === true || record?.clinicEntered === true) && record.recordType === "patient_medical_record" && (!record.examinationType || ["smpe","smape","mape"].includes(record.examinationType)) && !record.deleted && !record.deletedAt && Boolean(record.userId) !== Boolean(record.clinicRecordId);
  const belongsTo = (record, patient) => Boolean(patient && (patient.userId ? record.userId === patient.userId && !record.clinicRecordId : patient.clinicRecordId && record.clinicRecordId === patient.clinicRecordId && !record.userId));
  const versionRef = record => revision(record) + ":" + submittedAt(record);
  const array = value => Array.isArray(value) ? value.filter(Boolean) : Object.values(value || {});
  function name(record, patient) {
    const p = record.personalBackground || {};
    return [p.firstName, p.middleName, p.lastName].filter(Boolean).join(" ") || patient?.name || "Patient";
  }
  function date(value) {
    const ms = Date.parse(value);
    if (!Number.isFinite(ms)) return "Not recorded";
    const timeStyle = /^\d{4}-\d{2}-\d{2}$/.test(value) ? {} : { timeStyle: "short" };
    return new Intl.DateTimeFormat("en-PH", { dateStyle: "medium", ...timeStyle, timeZone: "Asia/Manila" }).format(ms);
  }
  function historyAnswer(value) {
    const answer = String(value || "").toLowerCase();
    return answer === "yes" ? "Yes" : answer === "no" ? "No" : "Not provided";
  }
  function formSnapshot(record) {
    const copy = {};
    if (record.patientPhoto) copy.patientPhoto = record.patientPhoto;
    if (record.schoolIdPhoto) copy.schoolIdPhoto = record.schoolIdPhoto;
    for (const key of ["recordKey", "id", "userId", "clinicRecordId", "clinicEntered", "createdBy", "medicalRecordId", "examinationType", "patientSubmitted", "recordType", "revision", "status", "source",
      "createdAt", "updatedAt", "submittedAt", "recordedAt", "clinicReceivedDate", "reviewedAt", "reviewedBy", "reviewerName", "staffRemarks", "lastEditedAt", "lastEditedBy", "lastEditorName", "lastEditReason"]) {
      if (record[key] !== undefined) copy[key] = record[key];
    }
    for (const key of ["personalBackground", "medicalHistory", "medicalHistoryDetails", "physicalAssessment"]) {
      copy[key] = JSON.parse(JSON.stringify(record[key] || {}));
    }
    if (copy.medicalRecordId) copy.medicalRecordId = displayReference(copy.medicalRecordId);
    return copy;
  }
  function collect(records = [], patients = []) {
    const pending = [], history = [];
    for (const record of records.filter(isSmpe)) {
      const key = String(record.recordKey || record.id || "");
      if (!key) continue;
      const patient = patients.find(p => belongsTo(record, p));
      const base = { key, patientName: name(record, patient), patientNo: patient?.patientNo || patient?.id || "ID not assigned" };
      if (!completed(record)) pending.push({ ...base, record: formSnapshot(record), ref: versionRef(record) });
      const versions = new Map();
      // Include already-reviewed legacy revisions; prefer the immutable review
      // snapshot when present. Never infer an approval from a pending revision.
      for (const old of [...array(record.revisionHistory), ...(completed(record) ? [record] : []), ...array(record.reviewHistory)]) {
        if (!completed(old)) continue;
        if ((old.userId && old.userId !== record.userId) || (old.clinicRecordId && old.clinicRecordId !== record.clinicRecordId)) continue;
        if (old.examinationType && formType(old) !== formType(record)) continue;
        const snapshot = { ...formSnapshot(old), ...(record.userId ? { userId: record.userId } : { clinicRecordId: record.clinicRecordId, clinicEntered: true }), id: key, patientSubmitted: Boolean(record.userId), recordType: "patient_medical_record",
          source: record.source || "mobile", examinationType: old.examinationType || formType(record), medicalRecordId: displayReference(old.medicalRecordId || record.medicalRecordId), recordKey: key };
        versions.set(versionRef(snapshot), snapshot);
      }
      for (const [ref, snapshot] of versions) history.push({ ...base, record: snapshot, patientName: name(snapshot, patient), ref });
    }
    pending.sort((a, b) => (Date.parse(submittedAt(b.record)) || 0) - (Date.parse(submittedAt(a.record)) || 0));
    history.sort((a, b) => (Date.parse(b.record.reviewedAt || submittedAt(b.record)) || 0) - (Date.parse(a.record.reviewedAt || submittedAt(a.record)) || 0));
    return { pending, history };
  }
  function previousForms(records = [], selected = {}) {
    const record = selected.record || selected;
    if (!record.userId && !record.clinicRecordId) return [];
    const scoped = records.filter(row => isSmpe(row) && belongsTo(row, record) && formType(row) === formType(record));
    const latest = [...scoped].sort((a, b) => (Date.parse(submittedAt(b)) || 0) - (Date.parse(submittedAt(a)) || 0) ||
      (Date.parse(b.updatedAt) || 0) - (Date.parse(a.updatedAt) || 0))[0];
    const key = String(latest?.recordKey || latest?.id || "");
    return collect(scoped).history.filter(item => formType(item.record) === formType(record) &&
      !(item.key === key && item.ref === versionRef(latest)));
  }
  function submissionNotices(records, patients) {
    return records.filter(record => isSmpe(record) && !completed(record)).map(record => {
      const key = record.recordKey || record.id;
      const patient = patients.find(p => p.userId === record.userId);
      const label = formMeta(record).label;
      return { id: "smpe-" + key + "-r" + revision(record), userId: "desktop-staff", source: record.lastEditedBy ? "desktop" : "mobile", type: record.lastEditedBy ? "smpe_updated" : "smpe_submitted",
        examinationType: formType(record),
        referenceType: "medicalRecords", referenceId: key, revision: revision(record), createdAt: record.lastEditedAt || submittedAt(record), read: false,
        title: record.lastEditedBy ? label + " corrected by clinic" : revision(record) > 1 ? label + " updated" : "New " + label + " submission",
        message: name(record, patient) + (record.lastEditedBy ? " has a clinic-corrected " + label + " version ready for review." : " submitted a " + label + " form. Open it to review the patient's answers.") };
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
    return '<section class="smpe-section"><h3>Patient Information</h3>' + fieldRows(personalFieldsFor(record).filter(([key]) => !guardianFields.has(key)), record.personalBackground) +
      '</section><section class="smpe-section"><h3>' + (formType(record) === "mape" ? "Emergency Contact" : "Guardian Information") + '</h3>' + fieldRows(personalFieldsFor(record).filter(([key]) => guardianFields.has(key)), record.personalBackground) +
      '</section><section class="smpe-section"><h3>Medical History</h3><div class="smpe-history-scroll"><table class="smpe-history-table"><thead><tr><th scope="col">Question</th><th scope="col">Answer</th><th scope="col">Details</th></tr></thead><tbody>' +
      historyRows + "</tbody></table></div>" + legacy + '</section>' + (includeVitals ? '<section class="smpe-section"><h3>Vital Signs</h3>' +
      fieldRows(physicalFields, record.physicalAssessment) + "</section>" : "");
  }
  function editDraft(record) {
    return { physicalAssessment: Object.fromEntries(physicalFields.map(([key]) => [key, String(record.physicalAssessment?.[key] ?? "")])), reason: "" };
  }
  function fullEditFields(record) {
    const personal = [...personalFieldsFor(record)];
    for (const field of [["presentAddress", "Present Address"], ["dateOfBirth", "Date of Birth"], ["placeOfBirth", "Place of Birth"], ["religion", "Religion"], ["emailAddress", "Email Address"], ["relationship", "Relationship to You"], ...(formType(record) === "mape" ? [["companyOccupation", "Company / Occupation"], ["emergencyContactName", "Emergency Contact Name"], ["emergencyContactNumber", "Emergency Contact Number"]] : [])]) if (!personal.some(([key]) => key === field[0])) personal.push(field);
    return { personalBackground: personal, medicalHistory: [...historyFields, ["otherMedicalCondition", "Other medical condition (earlier forms)"]], physicalAssessment: physicalFields };
  }
  function fullEditDraft(record) {
    const fields = fullEditFields(record), result = { reason: "", patientPhoto: record.patientPhoto || "" };
    for (const [section, list] of Object.entries(fields)) result[section] = Object.fromEntries(list.map(([key]) => [key, String(record[section]?.[key] ?? "")]));
    result.medicalHistoryDetails = Object.fromEntries(fields.medicalHistory.map(([key]) => [key, String(record.medicalHistoryDetails?.[key] ?? "")]));
    return result;
  }
  function fullEditIssue(draft, now = Date.now(), { vitalsOnly = false } = {}) {
    const issue = (section, field, message) => ({ name: section + '.' + field, message });
    for (const section of ['personalBackground', 'medicalHistory', 'medicalHistoryDetails', 'physicalAssessment']) {
      for (const [field, value] of Object.entries(draft[section] || {})) {
        const limit = section === 'medicalHistoryDetails' ? 2000 : section === 'physicalAssessment' ? 120 : 500;
        if (typeof value !== 'string' || value.length > limit) return issue(section, field, 'This field must contain no more than ' + limit + ' characters.');
        if (section === 'medicalHistory' && !['', 'yes', 'no'].includes(value)) return issue(section, field, 'Choose Yes or No, or leave this answer blank.');
      }
    }
    const p = draft.personalBackground || {}, v = draft.physicalAssessment || {};
    for (const [field, title] of [['firstName', 'first name'], ['lastName', 'last name']]) if (!vitalsOnly && !String(p[field] || '').trim()) return issue('personalBackground', field, "Enter the patient's " + title + '.');
    if (p.age && (!/^\d{1,3}$/.test(p.age) || +p.age < 1 || +p.age > 120)) return issue('personalBackground', 'age', 'Enter an age from 1 to 120.');
    if (p.dateOfBirth) {
      const birth = new Date(p.dateOfBirth + 'T00:00:00Z');
      const today = new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Manila', year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date(now));
      if (!/^\d{4}-\d{2}-\d{2}$/.test(p.dateOfBirth) || !Number.isFinite(birth.getTime()) || birth.toISOString().slice(0, 10) !== p.dateOfBirth || p.dateOfBirth > today) return issue('personalBackground', 'dateOfBirth', 'Enter a valid date of birth that is not in the future.');
    }
    if (p.sex && !['Female', 'Male', 'Intersex', 'Other', 'Prefer not to say'].includes(p.sex)) return issue('personalBackground', 'sex', 'Choose a valid sex.');
    if (p.emailAddress && !/^[^\s<>@]+@[^\s<>@]+\.[^\s<>@]+$/.test(p.emailAddress)) return issue('personalBackground', 'emailAddress', 'Enter a valid email address or leave it blank.');
    for (const field of ['height', 'weight', 'pulseRate', 'respiratoryRate', 'temperature']) if (v[field] && (!/^\d+(\.\d+)?$/.test(v[field]) || +v[field] <= 0 || +v[field] > 1000)) return issue('physicalAssessment', field, 'Enter a positive measurement no greater than 1000.');
    if (v.bloodPressure && !/^\d{1,3}\s*\/\s*\d{1,3}$/.test(v.bloodPressure)) return issue('physicalAssessment', 'bloodPressure', 'Enter blood pressure as two numbers, for example 120/80.');
    if (vitalsOnly && !['height', 'weight', 'bloodPressure', 'pulseRate', 'respiratoryRate', 'temperature'].some(field => v[field])) return issue('physicalAssessment', 'height', 'Enter at least one vital sign for the new form.');
    return null;
  }
  function fullEditorHtml(record, draft, { photoBusy = false } = {}) {
    const fields = fullEditFields(record);
    const choices = { sex: ["Female", "Male", "Intersex", "Other", "Prefer not to say"], civilStatus: ["Single", "Married", "Widowed", "Separated", "Divorced"], relationship: ["Mother", "Father", "Spouse", "Sibling", "Guardian", "Relative", "Other"] };
    const control = (section, key, label) => {
      const id = 'smpe-' + section + '-' + key, value = draft[section]?.[key] || '';
      const attr = ' id="' + id + '" name="' + section + '.' + key + '" data-smpe-section="' + section + '" data-smpe-field="' + key + '"';
      let input;
      if (choices[key]) {
        const list = [...choices[key]]; if (value && !list.includes(value)) list.push(value);
        input = '<select' + attr + '><option value="">Not provided</option>' + list.map(option => '<option value="' + escape(option) + '"' + (option === value ? ' selected' : '') + '>' + escape(option) + '</option>').join('') + '</select>';
      } else if (key === 'remarks' || key === 'presentAddress') input = '<textarea' + attr + ' placeholder=" " rows="3" maxlength="' + (key === 'remarks' ? 120 : 500) + '">' + escape(value) + '</textarea>';
      else input = '<input' + attr + ' type="' + (key === 'dateOfBirth' ? 'date' : key === 'emailAddress' ? 'email' : 'text') + '" placeholder=" " maxlength="' + (section === 'physicalAssessment' ? 120 : 500) + '" value="' + escape(value) + '"' + (['firstName', 'lastName'].includes(key) ? ' required' : '') + (key === 'age' ? ' inputmode="numeric" pattern="[0-9]{1,3}"' : '') + '>';
      return '<div class="smpe-edit-field' + (['remarks', 'presentAddress'].includes(key) ? ' smpe-wide-field' : '') + '">' + input + '<label for="' + id + '" title="' + escape(label) + '">' + escape(label) + '</label></div>';
    };
    const group = (title, body, measurements = false) => '<section class="smpe-full-section"' + (measurements ? ' data-smpe-measurements' : '') + '><h3>' + title + '</h3>' + body + '</section>';
    const personals = fields.personalBackground.filter(([key]) => !guardianFields.has(key));
    const guardians = fields.personalBackground.filter(([key]) => guardianFields.has(key));
    const history = fields.medicalHistory.filter(([key]) => key !== 'otherMedicalCondition' || draft.medicalHistory[key] || draft.medicalHistoryDetails[key]).map(([key, label], index) => {
      const id = 'smpe-history-' + key;
      return '<div class="smpe-full-history-row"><label for="' + id + '">' + (index + 1) + '. ' + escape(label) + '</label><select id="' + id + '" name="medicalHistory.' + key + '" data-smpe-section="medicalHistory" data-smpe-field="' + key + '"><option value="">Not provided</option>' + ['yes', 'no'].map(answer => '<option value="' + answer + '"' + (draft.medicalHistory[key] === answer ? ' selected' : '') + '>' + (answer === 'yes' ? 'Yes' : 'No') + '</option>').join('') + '</select><textarea name="medicalHistoryDetails.' + key + '" data-smpe-section="medicalHistoryDetails" data-smpe-field="' + key + '" aria-label="Details for ' + escape(label) + '" placeholder="Details (optional)" rows="2" maxlength="2000">' + escape(draft.medicalHistoryDetails[key]) + '</textarea></div>';
    }).join('');
    return '<div class="smpe-full-editor">' + group('Patient Information', '<div class="smpe-editor-grid">' + personals.map(([key, label]) => control('personalBackground', key, label)).join('') + '</div>') +
      group(formType(record) === 'smape' ? 'Guardian Information' : 'Emergency Contact', '<div class="smpe-editor-grid">' + guardians.map(([key, label]) => control('personalBackground', key, label)).join('') + '</div>') +
      group('Vital Signs &amp; Physical Examination', '<p class="clinical-field-hint">Complete the measurements on this form before approval. Remarks are optional.</p><div class="smpe-editor-grid">' + fields.physicalAssessment.map(([key, label]) => control('physicalAssessment', key, label)).join('') + '</div>', true) +
      group('Medical History', history) +
      group('Patient Photo (1 × 1)', '<div class="smpe-photo-controls">' + (draft.patientPhoto ? '<img src="' + escape(draft.patientPhoto) + '" alt="Patient photo">' : '') + '<label>Choose a square JPEG or PNG photo<input type="file" accept="image/jpeg,image/png" data-smpe-photo' + (photoBusy ? ' disabled' : '') + '></label>' + (draft.patientPhoto ? '<button type="button" class="btn btn-secondary btn-sm" data-smpe-photo-remove' + (photoBusy ? ' disabled' : '') + '>Remove Photo</button>' : '') + '</div><p class="muted" role="status" data-desktop-spinner data-smpe-photo-loading' + (photoBusy ? '' : ' hidden') + '>Preparing photo…</p>') +
      '</div>';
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
  // These coordinates use the same A4 PDF widget geometry as the mobile form.
  // Keep one fixed paper geometry for both the desktop preview and native PDF.
  const formStyles = '.smpe-paper{position:relative;flex:none;width:190mm;height:' + (190 * 841.8898 / 595.2756).toFixed(5) + 'mm;background:#fff;color:#151515;box-sizing:border-box}' +
    '.smpe-paper .smpe-paper-template{position:absolute;inset:0;display:block;width:100%;height:100%;max-width:none;border:0;border-radius:0}' +
    '.smpe-paper .smpe-paper-entry{position:absolute;box-sizing:border-box;display:flex;align-items:center;margin:0;padding:0 1px;color:#151515;font:500 8.5pt/1.1 Arial,Helvetica,sans-serif;white-space:nowrap}' +
    '.smpe-paper .smpe-paper-vitals-title{position:absolute;z-index:1;left:2%;top:89%;width:57.43%;height:2.9%;display:flex;align-items:center;padding-left:1.43%;box-sizing:border-box;background:#fff;color:#087f3c;font:700 11pt/1 Arial,Helvetica,sans-serif;white-space:nowrap}' +
    '.smpe-paper .smpe-paper-mark{justify-content:center;font-weight:700;font-size:9pt}.smpe-paper .smpe-paper-vital{justify-content:center;font-weight:600}';
  function formTextFits(value, width) {
    const raw = String(value ?? '').trim();
    const units = [...raw].reduce((sum, char) => sum + (/[ilI1.,' :;!|]/.test(char) ? 0.32 : /[MW@%]/.test(char) ? 1 : char.charCodeAt(0) > 255 ? 1.1 : 0.66), 0);
    return !/[\r\n\t]/.test(raw) && units * 8.5 <= width / 595.2756 * 190 / 25.4 * 72 - 3;
  }
  function formHtml(record, templateSrc, options = {}) {
    const form = formMeta(record), expected = './assets/' + form.image;
    templateSrc ||= expected;
    if (templateSrc !== expected && !/^data:image\/(?:jpeg|png);base64,[A-Za-z0-9+/=]+$/.test(templateSrc)) throw new Error('Invalid medical form preview.');
    const screen=options.screen===true,draft=screen?options.draft:null;
    const personal=record.personalBackground||{},assessment=draft?.physicalAssessment||record.physicalAssessment||{};
    const labels=Object.fromEntries([...personalFieldsFor(record),...physicalFields,['ageSex','Age / Sex']]);
    const percent=(value,total)=>(value/total*100).toFixed(4)+'%';
    const entry=(value,x,y,width,height,key,kind='')=>{
      const raw=String(value??'').trim();
      if(!raw)return screen&&labels[key]?'<span class="smpe-screen-reader-only">'+escape(labels[key])+': Not provided</span>':'';
      const shown=formTextFits(raw,width)?raw:'See details';
      if(shown!==raw&&options.overflow&&labels[key])options.overflow.push([labels[key],raw]);
      const attributes=screen&&labels[key]?' title="'+escape(raw)+'" aria-label="'+escape(labels[key]+': '+raw)+'"':'';
      const content=screen&&(shown!==raw||key==='remarks'&&!draft)?'<button type="button" class="smpe-paper-details-link" data-smpe-show-notes aria-label="Read full '+escape(labels[key]||'form notes')+'">'+escape(shown)+'</button>':escape(shown);
      return '<div class="smpe-paper-entry '+kind+'" data-form-field="'+escape(key)+'" style="'+(key==='bloodPressure'?'background:#fff;':'')+'left:'+percent(x,form.width)+';top:'+percent(y,form.height)+';width:'+percent(width,form.width)+';height:'+percent(height,form.height)+'"'+attributes+'>'+content+'</div>';
    };
    const birthDate=/^\d{4}-\d{2}-\d{2}$/.test(personal.dateOfBirth||'')?new Date(personal.dateOfBirth+'T00:00:00Z'):null;
    const values={...personal,ageSex:[personal.age,personal.sex].filter(value=>value!==undefined&&value!==null&&String(value).trim()).join(' / '),
      dateOfBirth:birthDate&&Number.isFinite(birthDate.getTime())?new Intl.DateTimeFormat('en-US',{dateStyle:'medium',timeZone:'UTC'}).format(birthDate):personal.dateOfBirth};
    const fields=form.personal.map(([key,x,y,width,height])=>entry(values[key],x,y,width,height,key)).join('');
    const marks=historyFields.map(([key],index)=>{
      const answer=String(record.medicalHistory?.[key]||'').toLowerCase();if(!['yes','no'].includes(answer))return '';
      const col=index>=13?2:0,row=index>=13?index-13:index,center=form.history.centers[col+(answer==='no'?1:0)];
      return entry('X',center-9,form.history.top+row*form.history.row,18,form.history.height,key,'smpe-paper-mark');
    }).join('');
    const vitals=form.vitals.map(([key,x,y,width,height])=>{
      if(!draft)return entry(assessment[key],x,y,width,height,key,'smpe-paper-vital');
      const id='smpe-physicalAssessment-'+key;
      return '<div class="smpe-paper-input-cell" style="left:'+percent(x,form.width)+';top:'+percent(y,form.height)+';width:'+percent(width,form.width)+';height:'+percent(height,form.height)+'"><label class="smpe-screen-reader-only" for="'+id+'">'+escape(labels[key])+'</label><input id="'+id+'" name="physicalAssessment.'+key+'" data-smpe-section="physicalAssessment" data-smpe-field="'+key+'" type="text"'+(key==='bloodPressure'?'':' inputmode="decimal"')+' maxlength="120" autocomplete="off" value="'+escape(assessment[key]??'')+'"></div>';
    }).join('');
    const hasNotes=String(assessment.remarks||'').trim()||Object.values(record.medicalHistoryDetails||{}).some(value=>String(value||'').trim())||record.medicalHistory?.otherMedicalCondition==='yes';
    const notesText=typeof options.remarksText==='string'?options.remarksText:!draft&&hasNotes?'See details':'';
    const notes=notesText?entry(notesText,...form.remarks,'remarks'):'';
    const accessibleHistory=screen?'<ol class="smpe-accessible-history smpe-screen-reader-only" aria-label="Read-only medical history answers">'+historyFields.map(([key,label])=>'<li>'+escape(label)+': '+escape(historyAnswer(record.medicalHistory?.[key]))+(record.medicalHistoryDetails?.[key]?'. '+escape(record.medicalHistoryDetails[key]):'')+'</li>').join('')+'</ol>':'';
    const photo = typeof record.patientPhoto === 'string' && record.patientPhoto.length <= 180000 && /^data:image\/(jpeg|png);base64,[A-Za-z0-9+/]+={0,2}$/.test(record.patientPhoto) ? '<img alt="Patient 1 by 1 photo" src="'+record.patientPhoto+'" style="position:absolute;left:'+percent(form.photo[0]+1,form.width)+';top:'+percent(form.photo[1]+1,form.height)+';width:'+percent(70,form.width)+';height:'+percent(70,form.height)+';object-fit:cover">' : '';
    return '<div class="smpe-paper" role="'+(screen?'group':'img')+'" aria-label="Alphastar '+form.label+' form; patient answers are read-only"><img class="smpe-paper-template" src="'+templateSrc+'" alt="'+(screen?'':'Original Alphastar '+form.label+' form')+'">'+photo+fields+marks+notes+vitals+accessibleHistory+'</div>';
  }
  function recordFormHtml(record, { draft = null, showEditAction = false, editDisabled = false } = {}) {
    const overflow = [];
    const paper = formHtml(record, undefined, { screen: true, draft, overflow });
    const notes = [...overflow];
    for (const [key, label] of historyFields) {
      const detail = String(record.medicalHistoryDetails?.[key] || '').trim();
      if (detail) notes.push([label + ' (' + historyAnswer(record.medicalHistory?.[key]) + ')', detail]);
    }
    if (record.medicalHistory?.otherMedicalCondition === 'yes' || record.medicalHistoryDetails?.otherMedicalCondition) notes.push(['Additional information from an earlier form', historyAnswer(record.medicalHistory?.otherMedicalCondition) + ' - ' + text(record.medicalHistoryDetails?.otherMedicalCondition)]);
    if (!draft && String(record.physicalAssessment?.remarks || '').trim()) notes.push(['Assessment remarks', record.physicalAssessment.remarks]);
    const fullNotes = notes.length ? '<template id="smpeFormNotes"><dl class="smpe-note-list">' + notes.map(([label, value]) => '<div><dt>' + escape(label) + '</dt><dd>' + escape(value) + '</dd></div>').join('') + '</dl></template>' : '';
    const editAction = !draft && showEditAction ? '<div class="smpe-vitals-actions"><button type="button" class="btn btn-sm smpe-vitals-edit-action" data-smpe-edit ' + (editDisabled ? 'disabled ' : '') + 'aria-label="Edit vital signs"><span>Edit Vital Signs</span></button></div>' : '';
    const schoolProof = formType(record) === 'smape' && typeof record.schoolIdPhoto === 'string' && record.schoolIdPhoto.length <= 580000 && /^data:image\/(jpeg|png);base64,[A-Za-z0-9+/]+={0,2}$/.test(record.schoolIdPhoto)
      ? '<section class="smpe-school-id" aria-label="School ID proof of student status" style="margin-top:16px;padding:16px;border:1px solid #c8e6dd;border-radius:14px;background:#fff"><h3 style="margin:0 0 8px;color:#111827">School ID</h3><p style="margin:0 0 12px">Proof of student status submitted for clinic review.</p><img src="' + record.schoolIdPhoto + '" alt="Submitted school ID" style="display:block;width:100%;max-width:640px;max-height:420px;object-fit:contain;margin:auto"></section>' : '';
    return '<style>' + formStyles + '</style><div class="smpe-paper-frame" role="group" aria-label="Medical examination record">' + paper + editAction + '</div>' + schoolProof + fullNotes + (draft ?
      '<div class="smpe-inline-edit-notes"><div class="smpe-edit-reason"><label for="smpe-physicalAssessment-remarks">Assessment remarks</label><textarea id="smpe-physicalAssessment-remarks" name="physicalAssessment.remarks" data-smpe-section="physicalAssessment" data-smpe-field="remarks" maxlength="120" rows="2">' + escape(draft.physicalAssessment?.remarks || '') + '</textarea></div></div>' : '');
  }
  function buildPdfHtml({ record, templateDataUrl }) {
    return exporter.buildHtml(record, templateDataUrl, historyFields);
  }
  return { displayReference, formType, formMeta, viewType, historyView, viewFor, directoryType, dateFilterKey, personalFieldsFor, personalFields, historyFields, physicalFields, requiredPhysicalFields, guardianFields, editFields, editDraft, fullEditDraft, fullEditFields, fullEditIssue, approvalIssue, fullEditorHtml, editorHtml, escape, text, revision, submittedAt, clinicReceivedDate, completed, isSmpe, belongsTo, versionRef, name, date, historyAnswer, formSnapshot, collect, previousForms, submissionNotices, sectionsHtml, formStyles, formHtml, recordFormHtml, buildPdfHtml };
});
