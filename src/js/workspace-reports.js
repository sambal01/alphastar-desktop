(function (root, factory) {
  if (typeof module === "object" && module.exports) module.exports = factory(require("./clinic-reports"), require("./clinical-records"), require("./smpe"));
  else root.AlphaWorkspaceReports = factory(root.AlphaReports, root.AlphaClinical, root.AlphaSmpe);
})(typeof window === "undefined" ? globalThis : window, function (calendar, clinical, forms) {
  "use strict";

  const definitions = Object.freeze({
    visits: { title: "Patient Visit History", columns: ["Patient Name", "Visit Date"] },
    smape: { title: "SMAPE", columns: ["Form ID", "Patient Name", "Submitted", "Status"] },
    mape: { title: "MAPE", columns: ["Form ID", "Patient Name", "Submitted", "Status"] },
    patients: { title: "Patient Records", columns: ["Patient ID", "Patient Name", "Registered"] },
    medicine: { title: "Medicine Stock", columns: ["Medicine ID", "Medicine", "Category", "Stock", "Unit", "Reorder", "Status"] },
    supplies: { title: "Supply Stock", columns: ["Supply ID", "Supply", "Category", "Stock", "Unit", "Reorder", "Status"] },
  });
  const ids = Object.keys(definitions);
  const stockIds = ["medicine", "supplies"];
  const movementColumns = ["Item", "Date", "Movement", "Quantity", "Stock after"];
  const clean = value => String(value ?? "").replace(/[\u0000-\u001f\u007f]/g, " ").trim().slice(0, 250);
  const active = row => row && !row.deleted && !row.deletedAt && !row.isDeleted;
  const reportDay = new Intl.DateTimeFormat("en-PH", { dateStyle: "medium", timeZone: "UTC" });
  const date = value => {
    const day = calendar.dateKey(value);
    return day ? reportDay.format(new Date(day + "T00:00:00Z")) : "Not recorded";
  };
  const nameSort = (a, b) => a.localeCompare(b, "en", { sensitivity: "base", numeric: true });
  const inPeriod = (value, range) => {
    const day = calendar.dateKey(value);
    return day >= range.start && day <= range.end;
  };

  function checkedMonth(month) {
    if (typeof month !== "string" || !/^(?!0000)\d{4}-(0[1-9]|1[0-2])$/.test(month)) {
      throw Error("Choose a valid report month.");
    }
    return month;
  }

  function selectedIds(selection) {
    if (selection === "all") return [...ids];
    if (selection === "forms") return ["smape", "mape"];
    if (selection === "stock") return [...stockIds];
    if (ids.includes(selection)) return [selection];
    throw Error("Choose a report section.");
  }

  function numberedStockItems(items, kind) {
    const supply = kind === "supply";
    const rows = (items || []).filter(active).sort((left, right) => {
      const byName = supply ? nameSort(String(left.name || ""), String(right.name || "")) : 0;
      return byName || nameSort(String(left.id || ""), String(right.id || ""));
    });
    const prefix = supply ? "SUP " : "MED-";
    return rows.map((item, index) => ({ ...item, displayId: prefix + String(index + 1).padStart(3, "0") }));
  }

  function stockRows(items, kind) {
    const number = value => String(value ?? "").trim() && Number.isFinite(Number(value)) && Number(value) >= 0 ? Number(value) : null;
    return numberedStockItems(items, kind).map(item => {
      const stock = number(item.stock), reorder = number(item.reorder);
      const status = stock === 0 ? "Out of stock" : stock === null || reorder === null ? "Not recorded" :
        stock <= reorder ? "Low stock" : "In stock";
      return [item.displayId, item.name, item.category, stock, item.unit, reorder, status];
    });
  }

  function reportPeriod(value) {
    if (typeof value === "string") return calendar.period("monthly", checkedMonth(value) + "-01");
    if (!value?.kind || !value.anchor) throw Error("Choose a valid report period.");
    return calendar.period(value.kind, value.anchor);
  }

  function columnsFor(id, group) {
    return group.kind === "movements" ? movementColumns : definitions[id].columns;
  }

  function movementRows(items, range) {
    return (items || []).filter(row => active(row) && inPeriod(row.createdAt || row.date, range))
      .sort((a, b) => calendar.dateKey(b.createdAt || b.date).localeCompare(calendar.dateKey(a.createdAt || a.date)))
      .map(row => {
        const mode = String(row.mode || row.type || "").toLowerCase();
        const label = ["add", "restock", "stock_in"].includes(mode) ? "Added" :
          ["remove", "removed", "dispensed", "dispense", "stock_out"].includes(mode) ? "Removed" : "Other";
        return [row.medicine || row.medicineName || row.supply || row.supplyName || row.medicineId || row.supplyId,
          date(row.createdAt || row.date), label, row.quantity, row.after];
      });
  }

  function visitGroups(visits, range) {
    const byService = new Map();
    for (const group of visits) {
      const entries = group.entries.filter(entry => inPeriod(entry.visitAt, range));
      if (!entries.length) continue;
      const label = clean(group.serviceName);
      if (!byService.has(label)) byService.set(label, []);
      byService.get(label).push(...entries);
    }
    return [...byService].sort(([a], [b]) => nameSort(a, b)).map(([label, entries]) => ({
      label,
      rows: entries.sort((a, b) => calendar.dateKey(b.visitAt).localeCompare(calendar.dateKey(a.visitAt)))
        .map(entry => [entry.patientName, date(entry.visitAt)]),
    }));
  }

  function formRows(records, patients, id, range) {
    return records.filter(record => forms.isSmpe(record) && forms.formType(record) === id && inPeriod(forms.submittedAt(record), range))
      .sort((a, b) => forms.submittedAt(a).localeCompare(forms.submittedAt(b)))
      .map(record => {
        const patient = patients.find(candidate => forms.belongsTo(record, candidate));
        return [forms.displayReference(record.medicalRecordId || record.recordKey || record.id), forms.name(record, patient), date(forms.submittedAt(record)), record.status || "Pending Review"];
      });
  }

  function build(selection, requestedPeriod, source = {}, visits = [], generatedAt = new Date().toISOString()) {
    const { kind, anchor, start, end } = reportPeriod(requestedPeriod);
    const period = { kind, anchor, start, end };
    const records = (source.medicalRecords || []).filter(active);
    const patients = (source.patients || []).filter(active);
    const sections = selectedIds(selection).map(id => {
      if (id === "visits") {
        return { id, groups: visitGroups(visits, period) };
      }
      if (stockIds.includes(id)) {
        const medicine = id === "medicine";
        return { id, groups: [
          { label: "Current stock", rows: stockRows(medicine ? source.inventory : source.supplies, medicine ? "medicine" : "supply") },
          { kind: "movements", label: "Stock movements in period", rows: movementRows(medicine ? source.transactions : source.supplyTransactions, period) },
        ] };
      }
      const rows = id === "patients"
        ? clinical.directory(patients, records, "all").flatMap(patient => {
          const { at } = clinical.registration(patient, records);
          return inPeriod(at, period) ? [[patient.patientNo || patient.id, patient.name, date(at)]] : [];
        }).sort((a, b) => nameSort(clean(a[1]), clean(b[1])))
        : formRows(records, patients, id, period);
      return { id, groups: [{ label: "", rows }] };
    }).map(section => ({ ...section, groups: section.groups.map(group => ({
      ...group, label: clean(group.label), rows: group.rows.map(row => row.map(clean)),
    })) }));
    return validate({ month: anchor.slice(0, 7), period, generatedAt, sections });
  }

  function validate(report) {
    const month = checkedMonth(report?.month);
    const { kind, anchor, start, end } = reportPeriod(report.period ?? month);
    if (anchor.slice(0, 7) !== month || (report.period && (report.period.start !== start || report.period.end !== end))) {
      throw Error("The report dates do not match the selected period.");
    }
    if (!Array.isArray(report.sections) || !report.sections.length || report.sections.length > ids.length ||
        typeof report.generatedAt !== "string" || !Number.isFinite(Date.parse(report.generatedAt))) throw Error("The selected report is invalid.");
    const seen = new Set();
    let rows = 0, size = 0;
    const cell = value => {
      if (typeof value !== "string" || value.length > 250) throw Error("A report field is invalid.");
      size += value.length;
      return clean(value);
    };
    const sections = report.sections.map(section => {
      const id = section?.id;
      if (!ids.includes(id) || seen.has(id) || !Array.isArray(section.groups) || section.groups.length > 500) throw Error("A report section is invalid.");
      seen.add(id);
      const groups = section.groups.map(group => {
        if (!Array.isArray(group?.rows)) throw Error("A report group is invalid.");
        if (group.kind !== undefined && (group.kind !== "movements" || !stockIds.includes(id))) throw Error("A report group is invalid.");
        const columns = columnsFor(id, group);
        rows += group.rows.length;
        if (rows > 5000) throw Error("The report exceeds 5,000 rows. Choose an individual section.");
        return { ...(group.kind ? { kind: group.kind } : {}), label: cell(group.label), rows: group.rows.map(row => {
          if (!Array.isArray(row) || row.length !== columns.length) throw Error("A report row is invalid.");
          return row.map(cell);
        }) };
      });
      return { id, groups };
    });
    if (size > 480000) throw Error("The report is too large. Choose an individual section.");
    return { month, period: { kind, anchor, start, end }, generatedAt: new Date(report.generatedAt).toISOString(), sections };
  }

  return { definitions, numberedStockItems, selectedIds, checkedMonth, columnsFor, build, validate };
});
