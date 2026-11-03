(function (root, factory) {
  if (typeof module === "object" && module.exports) module.exports = factory();
  else root.AlphaReports = factory();
})(typeof window !== "undefined" ? window : globalThis, function () {
  "use strict";
  const TIME_ZONE = "Asia/Manila";
  const SCOPE = "Snapshot of loaded clinic records. Statuses are current, not historical status snapshots. Undated records are excluded from period counts. Current inventory is not a period-end balance.";
  const DEFINITIONS = [
    { id: "appointments", title: "Appointments", basis: "Scheduled appointment date; current status", rows: [["total","Scheduled appointments"],["completed","Completed"],["cancelled","Cancelled"],["expired","Expired"],["noShow","No show"],["active","Pending / active"],["other","Other status"]] },
    { id: "queue", title: "Queue", basis: "Check-in date, or ticket creation date; current status", rows: [["total","Queue tickets"],["completed","Completed"],["cancelled","Cancelled"],["active","Waiting / serving"],["other","Other status"]] },
    { id: "smpe", title: "SMAPE / MAPE", basis: "Unique submitted versions; reviews by completed-review date", rows: [["submissions","Submitted form versions"],["reviews","Completed reviews"],["approved","Approved / completed"],["rejected","Rejected"]] },
    { id: "inventory", title: "Medicine Inventory", basis: "Stock transactions in period; item counts at generation time", rows: [["transactions","Stock transactions"],["restocks","Restock transactions"],["dispensed","Dispense transactions"],["otherTransactions","Other transactions"],["items","Medicine items (current)"],["lowStock","Low-stock items (current)"],["outOfStock","Out-of-stock items (current)"],["unknownStock","Items with unknown stock (current)"]] },
  ];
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
    return Number.isFinite(ms) ? new Intl.DateTimeFormat("en-CA", { timeZone: TIME_ZONE, year:"numeric",month:"2-digit",day:"2-digit" }).format(ms) : "";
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
  function unique(rows, quality) {
    const byId = new Map();
    for (const row of rows) {
      if (!row || typeof row !== "object") continue;
      const id = String(row.recordKey || row.id || "");
      if (!id) { quality.missingIds++; continue; }
      if (byId.has(id)) quality.duplicates++;
      const previous = byId.get(id);
      const changed = item => Date.parse(item?.updatedAt || item?.lastEditedAt || item?.reviewedAt || item?.createdAt || "") || 0;
      if (!previous || changed(row) >= changed(previous)) byId.set(id,row);
    }
    return [...byId.values()].filter(row => !removed(row));
  }
  function build(data, kind, anchor, { now = new Date(), sourceReadAt = now } = {}) {
    for (const key of ["appointments","queue","medicalRecords","inventory","transactions"]) if (!Array.isArray(data?.[key])) throw new Error("Clinic data is not ready. Refresh before generating a report.");
    const range = period(kind,anchor), counts = Object.fromEntries(DEFINITIONS.map(section => [section.id,Object.fromEntries(section.rows.map(([key]) => [key,0]))]));
    const quality = { appointments:0,queue:0,submissions:0,reviews:0,transactions:0,missingIds:0,duplicates:0 };
    const daily = range.days.map(date => ({date,appointments:0,queue:0,submissions:0,reviews:0,transactions:0})), byDay = new Map(daily.map(row => [row.date,row]));
    const include = (key, value) => { const day = dateKey(value); if (!day) quality[key]++; if (!byDay.has(day)) return false; byDay.get(day)[key]++; return true; };
    for (const row of unique(data.appointments,quality)) {
      if (!include("appointments",row.appointmentDate || row.scheduledAt || row.date)) continue;
      const value = status(row.status || row.appointmentStatus), bucket = ["done","finished","complete","completed"].includes(value) ? "completed" : ["cancelled","canceled","rejected"].includes(value) ? "cancelled" : value === "expired" ? "expired" : ["no_show","noshow"].includes(value) ? "noShow" : ["pending","approved","confirmed","scheduled","accepted","checked_in","checkedin","arrived","in_queue","in_progress","in_consultation","in_service","serving","reschedule_requested"].includes(value) ? "active" : "other";
      counts.appointments.total++; counts.appointments[bucket]++;
    }
    for (const row of unique(data.queue,quality)) {
      if (!include("queue",row.checkedInAt || row.createdAt || row.date)) continue;
      const value = status(row.status), bucket = ["done","completed","complete"].includes(value) ? "completed" : ["cancelled","canceled"].includes(value) ? "cancelled" : ["waiting","called","in_service","in_consultation","serving","checked_in"].includes(value) ? "active" : "other";
      counts.queue.total++; counts.queue[bucket]++;
    }
    for (const row of unique(data.medicalRecords,quality)) {
      if (row.patientSubmitted !== true || row.recordType !== "patient_medical_record" || !row.userId) continue;
      const versions = new Map();
      for (const candidate of [...list(row.revisionHistory),row,...list(row.reviewHistory)]) {
        if (!candidate || typeof candidate !== "object" || removed(candidate)) continue;
        const submitted = candidate.submittedAt || candidate.recordedAt || candidate.createdAt || "", revision = Number.isSafeInteger(candidate.revision) && candidate.revision > 0 ? candidate.revision : 1;
        versions.set(revision + ":" + submitted,candidate);
      }
      for (const version of versions.values()) {
        if (include("submissions",version.submittedAt || version.recordedAt || version.createdAt)) counts.smpe.submissions++;
        if (!["approved","reviewed","completed","rejected"].includes(status(version.status))) continue;
        if (include("reviews",version.reviewedAt)) { counts.smpe.reviews++; counts.smpe[status(version.status) === "rejected" ? "rejected" : "approved"]++; }
      }
    }
    for (const row of unique(data.transactions,quality)) {
      if (!include("transactions",row.createdAt || row.date)) continue;
      const value = status(row.type), bucket = ["restock","stock_in","add"].includes(value) ? "restocks" : ["dispensed","dispense","stock_out","remove"].includes(value) ? "dispensed" : "otherTransactions";
      counts.inventory.transactions++; counts.inventory[bucket]++;
    }
    for (const row of unique(data.inventory,quality)) {
      counts.inventory.items++;
      const stock = typeof row.stock === "number" || typeof row.stock === "string" && row.stock.trim() ? Number(row.stock) : NaN;
      const reorder = typeof row.reorder === "number" || typeof row.reorder === "string" && row.reorder.trim() ? Number(row.reorder) : NaN;
      if (!Number.isFinite(stock) || stock < 0) counts.inventory.unknownStock++;
      else if (stock === 0) counts.inventory.outOfStock++;
      else if (Number.isFinite(reorder) && stock <= reorder) counts.inventory.lowStock++;
    }
    return { schema:1,kind,anchor,start:range.start,end:range.end,generatedAt:new Date(now).toISOString(),sourceReadAt:new Date(sourceReadAt).toISOString(),counts,daily,quality };
  }
  function warnings(report) {
    const messages = [];
    for (const [key,label] of [["appointments","appointments"],["queue","queue tickets"],["submissions","SMAPE / MAPE form versions"],["reviews","SMAPE / MAPE reviews"],["transactions","stock transactions"]]) if (report.quality[key]) messages.push(report.quality[key] + " " + label + " have no valid report date and are excluded from period totals.");
    if (report.quality.missingIds) messages.push(report.quality.missingIds + " records without a stable ID were excluded.");
    if (report.quality.duplicates) messages.push(report.quality.duplicates + " duplicate records were consolidated by stable ID.");
    return messages;
  }
  function validate(report) {
    if (!report || report.schema !== 1) throw new Error("Generate a report before exporting.");
    const range = period(report.kind,report.anchor), number = value => { if (!Number.isSafeInteger(value) || value < 0 || value > 1000000000) throw new Error("A report count is invalid."); return value; };
    if (report.start !== range.start || report.end !== range.end || !Array.isArray(report.daily) || report.daily.length !== range.days.length || !dateKey(report.generatedAt) || !dateKey(report.sourceReadAt)) throw new Error("The report period or snapshot is invalid.");
    const counts = Object.fromEntries(DEFINITIONS.map(section => [section.id,Object.fromEntries(section.rows.map(([key]) => [key,number(report.counts?.[section.id]?.[key])]))]));
    const quality = Object.fromEntries(["appointments","queue","submissions","reviews","transactions","missingIds","duplicates"].map(key => [key,number(report.quality?.[key])]));
    const daily = report.daily.map((row,index) => { if (row?.date !== range.days[index]) throw new Error("The report has missing or duplicate calendar days."); return {date:row.date,...Object.fromEntries(["appointments","queue","submissions","reviews","transactions"].map(key => [key,number(row[key])]))}; });
    const c = counts, sum = key => daily.reduce((total,row) => total + row[key],0);
    if (sum("appointments") !== c.appointments.total || sum("queue") !== c.queue.total || sum("submissions") !== c.smpe.submissions || sum("reviews") !== c.smpe.reviews || sum("transactions") !== c.inventory.transactions || c.appointments.total !== c.appointments.completed+c.appointments.cancelled+c.appointments.expired+c.appointments.noShow+c.appointments.active+c.appointments.other || c.queue.total !== c.queue.completed+c.queue.cancelled+c.queue.active+c.queue.other || c.smpe.reviews !== c.smpe.approved+c.smpe.rejected || c.inventory.transactions !== c.inventory.restocks+c.inventory.dispensed+c.inventory.otherTransactions || c.inventory.lowStock+c.inventory.outOfStock+c.inventory.unknownStock > c.inventory.items) throw new Error("The report totals do not reconcile. Generate it again.");
    return {schema:1,kind:report.kind,anchor:report.anchor,start:range.start,end:range.end,generatedAt:new Date(report.generatedAt).toISOString(),sourceReadAt:new Date(report.sourceReadAt).toISOString(),counts,daily,quality};
  }
  return { TIME_ZONE,SCOPE,DEFINITIONS,validDay,dateKey,period,build,warnings,validate };
});
