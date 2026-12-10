(function (root, factory) {
  if (typeof module === "object" && module.exports) module.exports = factory(require("./clinical-records"));
  else root.AlphaReports = factory(root.AlphaClinical);
})(typeof window !== "undefined" ? window : globalThis, function (clinical) {
  "use strict";
  const TIME_ZONE = "Asia/Manila";
  const dayFormat = new Intl.DateTimeFormat("en-CA", { timeZone: TIME_ZONE, year: "numeric", month: "2-digit", day: "2-digit" });
  const SCOPE = "Snapshot of loaded clinic records. Patient registrations use the first form approval or clinic-record creation date, not mobile account creation. Forms are counted once per submission, including saved history; reviews use the completed-review date. Pending statuses are current. Undated records are excluded from period counts. Current medicine and supply inventory is not a period-end balance. Stock movements count transactions, not units.";
  const stockRows = [["transactions","Stock transactions"],["restocks","Stock added"],["removals","Stock removed"],["otherTransactions","Other transactions"],["items","Items (current)"],["inStock","In-stock items (current)"],["lowStock","Low-stock items (current)"],["outOfStock","Out-of-stock items (current)"],["unknownStock","Items with unknown stock / threshold (current)"]];
  const DEFINITIONS = [
    { id: "patients", title: "Patient Records", basis: "First form approval or clinic-record creation in the selected period; each patient counted once", rows: [["registrations","New patient records"],["mobile","Registered through approved forms"],["clinic","Registered by clinic personnel"]] },
    { id: "forms", title: "Medical Forms", basis: "Unique submissions by submission date; current pending status; reviews by completed-review date", rows: [["submissions","Submitted forms"],["smape","SMAPE submissions"],["mape","MAPE submissions"],["pending","Submitted forms still pending"],["reviews","Completed reviews"],["approved","Approved / completed reviews"],["rejected","Rejected reviews"]] },
    { id: "inventory", title: "Medicine Inventory", basis: "Medicine stock transactions in the selected period; stock status at generation time", rows: stockRows },
    { id: "supplies", title: "Supply Inventory", basis: "Supply stock transactions in the selected period; stock status at generation time", rows: stockRows },
  ];
  const DAILY_COLUMNS = [["patients","New patient records"],["submissions","SMAPE / MAPE submissions"],["reviews","SMAPE / MAPE reviews"],["medicineTransactions","Medicine movements"],["supplyTransactions","Supply movements"]];
  const QUALITY_KEYS = ["patients","submissions","reviews","medicineTransactions","supplyTransactions","missingIds","duplicates"];
  function validDay(value) {
    if (typeof value !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
    const ms = Date.parse(value + "T00:00:00Z");
    return Number.isFinite(ms) && new Date(ms).toISOString().slice(0,10) === value;
  }
  function dateKey(value) {
    if (value === null || value === undefined || value === "") return "";
    if (validDay(value)) return value;
    let ms;
    if (typeof value === "number") ms = value;
    else if (value instanceof Date) ms = value.getTime();
    else if (typeof value === "object" && Number.isFinite(value.seconds ?? value._seconds)) ms = (value.seconds ?? value._seconds) * 1000;
    else if (typeof value === "string" && /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}.*(?:Z|[+-]\d{2}:\d{2})$/i.test(value) && validDay(value.slice(0,10))) ms = Date.parse(value);
    else return "";
    return Number.isFinite(ms) ? dayFormat.format(ms) : "";
  }
  function shift(day, amount) { const date = new Date(day + "T00:00:00Z"); date.setUTCDate(date.getUTCDate() + amount); return date.toISOString().slice(0,10); }
  function period(kind = "daily", anchor = dateKey(Date.now())) {
    if (!["daily","weekly","monthly"].includes(kind) || !validDay(anchor)) throw new Error("Choose a valid report type and date.");
    let start = anchor, end = anchor;
    if (kind === "weekly") { start = shift(anchor, -((new Date(anchor + "T00:00:00Z").getUTCDay() + 6) % 7)); end = shift(start,6); }
    if (kind === "monthly") { start = anchor.slice(0,7) + "-01"; const next = new Date(start + "T00:00:00Z"); next.setUTCMonth(next.getUTCMonth()+1); end = shift(next.toISOString().slice(0,10),-1); }
    const days = []; for (let day = start; day <= end; day = shift(day,1)) days.push(day);
    return { kind, anchor, start, end, days, title: ({daily:"Daily Report",weekly:"Weekly Report",monthly:"Monthly Report"})[kind] };
  }
  const status = value => String(value || "").trim().toLowerCase().replace(/[\s-]+/g,"_");
  const list = value => Array.isArray(value) ? value : Object.values(value || {});
  const removed = value => value.deleted === true || Boolean(value.deletedAt) || value.isDeleted === true;
  function unique(rows, quality, keyOf = row => row.recordKey || row.id) {
    const byId = new Map();
    for (const row of rows) {
      if (!row || typeof row !== "object") continue;
      const id = String(keyOf(row) || "");
      if (!id) { quality.missingIds++; continue; }
      if (byId.has(id)) quality.duplicates++;
      const previous = byId.get(id);
      const changed = item => Date.parse(item?.updatedAt || item?.lastEditedAt || item?.reviewedAt || item?.createdAt || "") || 0;
      if (!previous || changed(row) >= changed(previous)) byId.set(id,row);
    }
    return [...byId.values()].filter(row => !removed(row));
  }
  const formType = row => row.examinationType === "mape" ? "mape" : "smape";
  const completed = row => ["approved","reviewed","completed","rejected"].includes(status(row.status));
  const formDate = row => row.submittedAt || row.recordedAt || row.createdAt || "";
  function submittedForms(records) {
    return records.filter(row => row.patientSubmitted === true && row.recordType === "patient_medical_record" && row.userId && (!row.examinationType || ["smpe","smape","mape"].includes(row.examinationType)));
  }
  function formVersions(row) {
    const versions = new Map();
    for (const candidate of [...list(row.revisionHistory), row, ...list(row.reviewHistory)]) {
      if (!candidate || typeof candidate !== "object" || removed(candidate) || candidate.userId && candidate.userId !== row.userId || candidate.examinationType && formType(candidate) !== formType(row)) continue;
      const submitted = formDate(candidate), revision = Number.isSafeInteger(candidate.revision) && candidate.revision > 0 ? candidate.revision : 1;
      // Clinic corrections retain the original submission date. They must not
      // become extra patient submissions or duplicate the completed review.
      const timestamp = typeof submitted === "object" && Number.isFinite(submitted.seconds ?? submitted._seconds) ? (submitted.seconds ?? submitted._seconds) * 1000 : submitted;
      const key = dateKey(submitted) ? (validDay(submitted) ? submitted : new Date(timestamp).toISOString()) : "undated:" + revision;
      const previous = versions.get(key), previousRevision = Number(previous?.revision) || 1;
      if (!previous || revision >= previousRevision) versions.set(key, { ...candidate, revision, examinationType: formType(row) });
    }
    return [...versions.values()];
  }
  function build(data, kind, anchor, { now = new Date(), sourceReadAt = now } = {}) {
    for (const key of ["patients","medicalRecords","inventory","transactions","supplies","supplyTransactions"]) if (!Array.isArray(data?.[key])) throw new Error("Clinic data is not ready. Refresh before generating a report.");
    const range = period(kind,anchor), counts = Object.fromEntries(DEFINITIONS.map(section => [section.id,Object.fromEntries(section.rows.map(([key]) => [key,0]))]));
    const quality = Object.fromEntries(QUALITY_KEYS.map(key => [key,0]));
    const daily = range.days.map(date => ({date,...Object.fromEntries(DAILY_COLUMNS.map(([key]) => [key,0]))})), byDay = new Map(daily.map(row => [row.date,row]));
    const include = (key, value) => { const day = dateKey(value); if (!day) quality[key]++; if (!byDay.has(day)) return false; byDay.get(day)[key]++; return true; };
    const records = unique(data.medicalRecords, quality);
    for (const row of unique(data.patients,quality,patient => patient.userId ? "user:" + patient.userId : patient.clinicRecordId ? "clinic:" + patient.clinicRecordId : patient.recordKey || patient.id)) {
      const registration = clinical.registration(row, records);
      if (!registration.eligible || !include("patients",registration.at)) continue;
      counts.patients.registrations++; counts.patients[row.userId ? "mobile" : "clinic"]++;
    }
    for (const row of submittedForms(records)) {
      for (const version of formVersions(row)) {
        if (include("submissions",formDate(version))) {
          counts.forms.submissions++; counts.forms[formType(row)]++;
          if (!completed(version)) counts.forms.pending++;
        }
        if (!completed(version)) continue;
        if (include("reviews",version.reviewedAt)) { counts.forms.reviews++; counts.forms[status(version.status) === "rejected" ? "rejected" : "approved"]++; }
      }
    }
    for (const [section, collection, dayKey] of [["inventory","transactions","medicineTransactions"],["supplies","supplyTransactions","supplyTransactions"]]) {
      for (const row of unique(data[collection],quality)) {
        if (!include(dayKey,row.createdAt || row.date)) continue;
        const value = status(row.mode || row.type), bucket = ["restock","stock_in","add"].includes(value) ? "restocks" : ["dispensed","dispense","stock_out","remove","removed"].includes(value) ? "removals" : "otherTransactions";
        counts[section].transactions++; counts[section][bucket]++;
      }
      for (const row of unique(data[section],quality)) {
        counts[section].items++;
        const stock = typeof row.stock === "number" || typeof row.stock === "string" && row.stock.trim() ? Number(row.stock) : NaN;
        const reorder = typeof row.reorder === "number" || typeof row.reorder === "string" && row.reorder.trim() ? Number(row.reorder) : NaN;
        if (!Number.isFinite(stock) || stock < 0) counts[section].unknownStock++;
        else if (stock === 0) counts[section].outOfStock++;
        else if (!Number.isFinite(reorder) || reorder < 0) counts[section].unknownStock++;
        else counts[section][stock <= reorder ? "lowStock" : "inStock"]++;
      }
    }
    return { schema:2,kind,anchor,start:range.start,end:range.end,generatedAt:new Date(now).toISOString(),sourceReadAt:new Date(sourceReadAt).toISOString(),counts,daily,quality };
  }
  function warnings(report) {
    const messages = [];
    for (const [key,label] of [["patients","eligible patient records"],["submissions","SMAPE / MAPE submissions"],["reviews","SMAPE / MAPE reviews"],["medicineTransactions","medicine stock transactions"],["supplyTransactions","supply stock transactions"]]) if (report.quality[key]) messages.push(report.quality[key] + " " + label + " have no valid report date and are excluded from period totals.");
    if (report.quality.missingIds) messages.push(report.quality.missingIds + " records without a stable ID were excluded.");
    if (report.quality.duplicates) messages.push(report.quality.duplicates + " duplicate records were consolidated by stable ID.");
    return messages;
  }
  function validate(report) {
    if (!report || report.schema !== 2) throw new Error("Generate a report before exporting.");
    const range = period(report.kind,report.anchor), number = value => { if (!Number.isSafeInteger(value) || value < 0 || value > 1000000000) throw new Error("A report count is invalid."); return value; };
    if (report.start !== range.start || report.end !== range.end || !Array.isArray(report.daily) || report.daily.length !== range.days.length || !dateKey(report.generatedAt) || !dateKey(report.sourceReadAt)) throw new Error("The report period or snapshot is invalid.");
    const counts = Object.fromEntries(DEFINITIONS.map(section => [section.id,Object.fromEntries(section.rows.map(([key]) => [key,number(report.counts?.[section.id]?.[key])]))]));
    const quality = Object.fromEntries(QUALITY_KEYS.map(key => [key,number(report.quality?.[key])]));
    const daily = report.daily.map((row,index) => { if (row?.date !== range.days[index]) throw new Error("The report has missing or duplicate calendar days."); return {date:row.date,...Object.fromEntries(DAILY_COLUMNS.map(([key]) => [key,number(row[key])]))}; });
    const c = counts, sum = key => daily.reduce((total,row) => total + row[key],0);
    const stockValid = ["inventory","supplies"].every(key => c[key].transactions === c[key].restocks+c[key].removals+c[key].otherTransactions && c[key].inStock+c[key].lowStock+c[key].outOfStock+c[key].unknownStock === c[key].items);
    if (sum("patients") !== c.patients.registrations || c.patients.registrations !== c.patients.mobile+c.patients.clinic || sum("submissions") !== c.forms.submissions || c.forms.submissions !== c.forms.smape+c.forms.mape || c.forms.pending > c.forms.submissions || sum("reviews") !== c.forms.reviews || c.forms.reviews !== c.forms.approved+c.forms.rejected || sum("medicineTransactions") !== c.inventory.transactions || sum("supplyTransactions") !== c.supplies.transactions || !stockValid) throw new Error("The report totals do not reconcile. Generate it again.");
    return {schema:2,kind:report.kind,anchor:report.anchor,start:range.start,end:range.end,generatedAt:new Date(report.generatedAt).toISOString(),sourceReadAt:new Date(report.sourceReadAt).toISOString(),counts,daily,quality};
  }
  return { TIME_ZONE,SCOPE,DEFINITIONS,DAILY_COLUMNS,validDay,dateKey,period,build,warnings,validate };
});
