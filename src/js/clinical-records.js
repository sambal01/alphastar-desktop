(function(root, factory) {
  const api = factory();
  if (typeof module === "object" && module.exports) module.exports = api;
  else root.AlphaClinical = api;
})(typeof window === "undefined" ? globalThis : window, function() {
  "use strict";
  const array = value => Object.values(value || {}).filter(Boolean);
  const approved = row => /^(approved|completed|reviewed)$/i.test(String(row?.status || ""));
  const monthFormatter = new Intl.DateTimeFormat("en", { timeZone: "Asia/Manila", year: "numeric", month: "2-digit" });
  const time = value => typeof value === "string" && Number.isFinite(Date.parse(value)) ? new Date(value).toISOString() : "";
  function month(value = Date.now()) {
    const date = new Date(value);
    if (!Number.isFinite(date.getTime())) return "";
    const parts = monthFormatter.formatToParts(date);
    return parts.find(p=>p.type==="year").value + "-" + parts.find(p=>p.type==="month").value;
  }
  function inMonth(value, selected = month()) {
    const recordedMonth = value ? month(value) : "";
    return selected === "all" || (selected === "undated" ? !recordedMonth : Boolean(recordedMonth) && recordedMonth === selected);
  }
  function registration(patient, records) {
    if (patient.desktopRecordRemovedAt) return { eligible: false, at: "" };
    if (patient.clinicRecordId) return { eligible: true, at: time(patient.clinicRegisteredAt) };
    if (!patient.userId) return { eligible: true, at: "" }; // Retain legacy local records in an explicit undated archive.
    const forms = records.filter(row => row.userId === patient.userId && row.patientSubmitted === true && row.recordType === "patient_medical_record" && !row.deleted && !row.deletedAt);
    const versions = forms.flatMap(row => [row, ...array(row.reviewHistory), ...array(row.revisionHistory)]);
    const dates = [patient.firstApprovedAt, ...forms.map(row=>row.firstApprovedAt), ...versions.filter(approved).map(row=>row.reviewedAt)].map(time).filter(Boolean).sort();
    const legacy = records.some(row => row.userId === patient.userId && row.patientSubmitted !== true && !row.deleted && !row.deletedAt);
    return { eligible: dates.length > 0 || versions.some(approved) || legacy, at: dates[0] || "" };
  }
  function directory(patients = [], records = [], selected = month()) {
    const seen = new Set();
    return patients.filter(patient => {
      const id = patient.userId ? "u:"+patient.userId : patient.clinicRecordId ? "c:"+patient.clinicRecordId : "l:"+patient.id;
      if (seen.has(id)) return false;
      const registrationInfo = registration(patient, records);
      if (!registrationInfo.eligible) return false;
      seen.add(id);
      return inMonth(registrationInfo.at, selected);
    });
  }
  function months(patients, records, now = Date.now()) {
    return [...new Set([month(now), ...patients.map(p=>registration(p,records).at).filter(Boolean).map(month)])].sort().reverse();
  }
  function monthLabel(value) {
    if (value === "all") return "All months";
    if (value === "undated") return "Legacy / undated records";
    return new Intl.DateTimeFormat("en-PH", { month:"long", year:"numeric", timeZone:"Asia/Manila" }).format(new Date(value+"-01T00:00:00+08:00"));
  }
  const vitals = { height:"Height (cm)", weight:"Weight (kg)", bloodPressure:"Blood pressure (mmHg)", pulseRate:"Pulse (bpm)", respiratoryRate:"Respiratory rate (/min)", temperature:"Temperature (°C)" };
  const notes = { concern:"Presenting concern", findings:"Findings / results", assessment:"Clinical assessment", treatment:"Treatment / instructions", followUp:"Follow-up instructions" };
  const vitalsOnlyServices = new Set(["completelaboratory", "digitalxray", "ecg", "2decho", "twodecho", "drugtest", "ultrasoundtransvaginal", "ultrasoundwithtransvaginal", "bloodchemistrypromo8tests", "bloodchemistrypromopackage8tests"]);
  function documentationMode(value = {}) {
    if (Object.values(value.notes || {}).some(note => typeof note === "string" && note.trim())) return "clinical_notes";
    if (["clinical_notes", "vitals_only"].includes(value.documentationMode)) return value.documentationMode;
    const service = String(value.serviceName || value.service_name || value.name || value.serviceId || value.service_id || "").toLowerCase().replace(/[^a-z0-9]/g, "");
    return vitalsOnlyServices.has(service) ? "vitals_only" : "clinical_notes";
  }
  function services(record = {}) {
    return Array.isArray(record.services) && record.services.length ? record.services : [{ id: record.serviceId, name: record.serviceName || "Clinic visit", department: record.department || "", documentationMode: documentationMode(record) }];
  }
  return { month, inMonth, monthLabel, months, registration, directory, vitals, notes, documentationMode, services };
});
