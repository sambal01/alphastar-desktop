/* Reports are session-only aggregate snapshots; no patient details are retained. */
function canAccessClinicReports(role = state.role) {
  return role === "admin" || role === "staff";
}
function clinicReportSelection() {
  state.clinicReportDate ??= AlphaReports.dateKey(Date.now());
  return { kind: state.clinicReportKind || "daily", anchor: state.clinicReportDate };
}
function currentClinicReport() {
  const selection = clinicReportSelection(), saved = state.clinicReportSnapshot;
  return saved && canAccessClinicReports() && saved.owner === state.firebase?.uid && saved.generation === (state.syncGeneration || 0) && saved.report.kind === selection.kind && saved.report.anchor === selection.anchor ? saved.report : null;
}
function clinicReportDayLabel(day, options = { month: "short", day: "numeric", year: "numeric" }) {
  if (!AlphaReports.validDay(day)) return "";
  return new Intl.DateTimeFormat("en-PH", { ...options, timeZone: "UTC" }).format(new Date(day + "T00:00:00Z"));
}
function clinicReportRangeLabel(range) {
  if (!range) return "Choose a valid date";
  if (range.kind === "monthly") return clinicReportDayLabel(range.start, { month: "long", year: "numeric" });
  if (range.start === range.end) return clinicReportDayLabel(range.start, { weekday: "short", month: "short", day: "numeric", year: "numeric" });
  return clinicReportDayLabel(range.start) + " – " + clinicReportDayLabel(range.end);
}
function clinicReportIcon(name) {
  const paths = {
    calendar: '<rect x="3" y="5" width="18" height="16" rx="2"/><path d="M16 3v4M8 3v4M3 11h18"/>',
    queue: '<circle cx="8" cy="7" r="3"/><path d="M2 21v-3a6 6 0 0 1 12 0v3M16 4a3 3 0 0 1 0 6M18 14a5 5 0 0 1 4 4v3"/>',
    form: '<path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8Z"/><path d="M14 2v6h6M8 13h8M8 17h5"/>',
    stock: '<path d="m12 3 9 5v9l-9 5-9-5V8Z"/><path d="m3 8 9 5 9-5M12 13v9M7.5 5.5l9 5"/>',
    refresh: '<path d="M20 7v5h-5M4 17v-5h5"/><path d="M6 7a7 7 0 0 1 12-2l2 3M4 16l2 3a7 7 0 0 0 12-2"/>',
    download: '<path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8Z"/><path d="M14 2v6h6M12 11v7m-3-3 3 3 3-3"/>',
  };
  return '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false">' + (paths[name] || paths.form) + '</svg>';
}
function renderClinicReports() {
  if (!canAccessClinicReports()) return '<article class="card"><div class="empty">Reports are available to authorized administrators and clinic staff only.</div></article>';
  const selection = clinicReportSelection(), report = currentClinicReport();
  const loading = Boolean(state.clinicReportLoading), busy = Boolean(loading || state.clinicReportExportBusy);
  let range; try { range = AlphaReports.period(selection.kind, selection.anchor); } catch { range = null; }
  const rangeLabel = clinicReportRangeLabel(range);
  const exports = '<div class="system-logs-export-actions" role="group" aria-label="Export clinic report">' + [["pdf", "PDF"]].map(([format, label]) =>
    '<button type="button" class="system-log-export-button" data-clinic-report-export="' + format + '" ' + (!report || busy ? 'disabled' : '') + ' aria-busy="' + (state.clinicReportExportBusy === format) + '">' + clinicReportIcon("download") + '<span>' + (state.clinicReportExportBusy === format ? 'Saving...' : 'Export to ' + label) + '</span></button>').join('') + '</div>';
  const tabs = '<div class="clinic-report-tabs" role="group" aria-label="Report period">' + [["daily", "Daily Report", "One day"], ["weekly", "Weekly Report", "Monday to Sunday"], ["monthly", "Monthly Report", "Calendar month"]].map(([kind, label, hint]) =>
    '<button type="button" aria-pressed="' + (selection.kind === kind) + '" class="' + (selection.kind === kind ? 'active' : '') + '" data-clinic-report-kind="' + kind + '" ' + (busy ? 'disabled' : '') + '>' + clinicReportIcon("calendar") + '<span><strong>' + label + '</strong><small>' + hint + '</small></span></button>').join('') + '</div>';
  const controls = '<div class="clinic-report-controls"><div class="clinic-report-date"><label for="clinicReportDate">' +
    (selection.kind === 'monthly' ? 'Report month' : selection.kind === 'weekly' ? 'Choose any date in the week' : 'Report date') +
    '</label><input id="clinicReportDate" type="' + (selection.kind === 'monthly' ? 'month' : 'date') + '" value="' + esc(selection.kind === 'monthly' ? selection.anchor.slice(0, 7) : selection.anchor) +
    '" data-clinic-report-date aria-describedby="clinicReportRange" ' + (busy ? 'disabled' : '') + '></div><div class="clinic-report-range" id="clinicReportRange"><span>Selected period</span><strong>' + esc(rangeLabel) +
    '</strong></div><button type="button" class="btn clinic-report-generate" data-clinic-report-generate ' + (busy ? 'disabled' : '') + '>' + clinicReportIcon("refresh") + '<span>' +
    (loading ? 'Generating...' : report ? 'Refresh Report' : 'Generate Report') + '</span></button></div>';
  const builder = '<div class="clinic-report-builder"><div class="clinic-report-builder-heading"><h2>Build a report</h2></div>' + tabs + controls + '</div>';
  const error = state.clinicReportError ? '<p class="clinic-report-error" role="alert">' + esc(state.clinicReportError) + '</p>' : '';
  const status = loading ? 'Updating report' : report ? (state.clinicReportError ? 'Previous snapshot' : 'Generated') : 'Not generated';
  const meta = '<header class="clinic-report-meta"><div><h2>' + esc(range?.title || 'Clinic Report') + '</h2><p class="clinic-report-summary-range">' + esc(rangeLabel) +
    '</p>' + (!report ? '<p class="clinic-report-export-hint">Generate a report to enable PDF download.</p>' : '') +
    '</div><div class="clinic-report-tools"><span class="clinic-report-state ' + (report && !loading && !state.clinicReportError ? 'is-ready' : '') + '" role="status">' + status + '</span>' + exports + '</div></header>';
  const opening = '<section class="clinic-reports" aria-label="Clinic reports" aria-busy="' + loading + '">' + builder + error + meta;
  if (!report) return opening + '<article class="clinic-report-empty"' + (loading ? ' role="status"' : '') + '><div class="clinic-report-empty-icon">' + clinicReportIcon("form") + '</div><h3>' +
    (loading ? 'Generating your report' : 'Your report will appear here') + '</h3><p>' +
    (loading ? 'Loading the latest clinic records. Please wait.' : 'Choose a date above and click Generate Report to view the summary.') +
    '</p></article></section>';
  const cards = [
    ["Appointments scheduled", report.counts.appointments.total, "By scheduled date"],
    ["Queue tickets", report.counts.queue.total, "By check-in / ticket date"],
    ["SMAPE / MAPE reviews", report.counts.smpe.reviews, "Completed reviews"],
    ["Stock movements", report.counts.inventory.transactions, "Number of transactions"],
  ];
  const overview = '<div class="clinic-report-overview" aria-label="Selected period totals">' + cards.map(([label, value, hint]) =>
    '<article class="clinic-report-metric"><span>' + label + '</span><strong>' + value.toLocaleString('en-PH') + '</strong><small>' + hint + '</small></article>').join('') + '</div>';
  const descriptions = {
    appointments: ["Appointment status", "calendar"],
    queue: ["Queue status", "queue"],
    smpe: ["SMAPE / MAPE forms", "form"],
    inventory: ["Stock movements", "stock"],
  };
  const stockKeys = new Set(["items", "lowStock", "outOfStock", "unknownStock"]);
  const detail = AlphaReports.DEFINITIONS.map(section => {
    const [title, icon] = descriptions[section.id];
    const rows = section.rows.filter(([key]) => section.id !== "inventory" || !stockKeys.has(key));
    return '<article class="clinic-report-section"><div class="clinic-report-section-heading">' + clinicReportIcon(icon) + '<h3>' + title + '</h3></div><dl>' +
      rows.map(([key, label]) => '<div><dt>' + esc(label) + '</dt><dd>' + report.counts[section.id][key].toLocaleString('en-PH') + '</dd></div>').join('') + '</dl></article>';
  }).join('');
  const stock = '<section class="clinic-report-stock" aria-label="Current medicine stock"><div class="clinic-report-stock-heading"><h3>Current medicine stock</h3></div><dl>' +
    [["items", "Medicine items"], ["lowStock", "Low stock"], ["outOfStock", "Out of stock"], ["unknownStock", "Unknown stock"]].map(([key, label]) =>
      '<div class="' + (key !== "items" && report.counts.inventory[key] > 0 ? 'needs-attention' : '') + '"><dt>' + label + '</dt><dd>' + report.counts.inventory[key].toLocaleString('en-PH') + '</dd></div>').join('') + '</dl></section>';
  const columns = ["appointments", "queue", "submissions", "reviews", "transactions"];
  const activity = '<article class="clinic-report-daily"><div class="clinic-report-table-heading"><h3>' + (selection.kind === 'daily' ? 'Activity on this date' : 'Activity by day') +
    '</h3><small class="clinic-report-scroll-hint">Scroll across the table to see all columns.</small></div><div class="table-scroll" tabindex="0" role="region" aria-label="Daily report activity"><table><caption class="clinic-report-sr-only">Clinic activity: ' +
    esc(rangeLabel) + '</caption><thead><tr><th scope="col">Date</th><th scope="col">Appointments</th><th scope="col">Queue tickets</th><th scope="col">SMAPE / MAPE submissions</th><th scope="col">SMAPE / MAPE reviews</th><th scope="col">Stock movements</th></tr></thead><tbody>' +
    report.daily.map(row => '<tr><th scope="row">' + esc(clinicReportDayLabel(row.date, { weekday: "short", month: "short", day: "numeric" })) + '</th>' + columns.map(key => '<td>' + row[key].toLocaleString('en-PH') + '</td>').join('') + '</tr>').join('') + '</tbody>' +
    (selection.kind !== 'daily' ? '<tfoot><tr><th scope="row">Period total</th>' + columns.map(key => '<td>' + report.daily.reduce((total, row) => total + row[key], 0).toLocaleString('en-PH') + '</td>').join('') + '</tr></tfoot>' : '') + '</table></div></article>';
  const warnings = AlphaReports.warnings(report);
  const notes = warnings.length ? '<details class="clinic-report-quality"><summary>Data notes (' + warnings.length + ')</summary><ul>' + warnings.map(message => '<li>' + esc(message) + '</li>').join('') + '</ul></details>' : '';
  const emptyPeriod = report.counts.appointments.total + report.counts.queue.total + report.counts.smpe.submissions + report.counts.smpe.reviews + report.counts.inventory.transactions === 0 ?
    '<p class="clinic-report-no-activity" role="status">No activity was recorded for this period. Current medicine stock is shown separately below.</p>' : '';
  return opening + emptyPeriod + overview + '<div class="clinic-report-sections">' + detail + '</div>' + stock + activity + notes + '</section>';
}
async function generateClinicReport() {
  if (!canAccessClinicReports() || state.page !== "reports" || state.clinicReportLoading || state.clinicReportExportBusy) return false;
  const selection = clinicReportSelection(), owner = state.firebase?.uid, generation = state.syncGeneration || 0;
  const isCurrent = () => owner && owner === state.firebase?.uid && generation === (state.syncGeneration || 0) && canAccessClinicReports();
  try { AlphaReports.period(selection.kind,selection.anchor); } catch (error) { state.clinicReportError = error.message; renderWorkspacePageInPlace(); return false; }
  if (!owner || !state.firebase.idToken) { state.clinicReportError = 'Sign in with an authorized clinic account before generating a report.'; renderWorkspacePageInPlace(); return false; }
  const operation = {}; state.clinicReportOperation = operation; state.clinicReportLoading = true; state.clinicReportError = ''; renderWorkspacePageInPlace();
  try {
    if (!await loadFirebaseData({renderAfter:false,silent:true})) throw new Error('The latest clinic records could not be loaded. Reconnect, wait for synchronization, then try again.');
    if (!isCurrent()) return false;
    const report = AlphaReports.validate(AlphaReports.build(data,selection.kind,selection.anchor,{now:new Date(),sourceReadAt:state.lastRemoteRead || Date.now()}));
    state.clinicReportSnapshot = {owner,generation,report}; return true;
  } catch (error) { if (isCurrent()) state.clinicReportError = error.message || 'The report could not be generated.'; return false; }
  finally { if (state.clinicReportOperation === operation) { state.clinicReportLoading = false; delete state.clinicReportOperation; if (isCurrent() && state.page === 'reports') renderWorkspacePageInPlace(); } }
}
async function exportClinicReport(format) {
  if (!canAccessClinicReports() || state.page !== 'reports' || format !== 'pdf' || state.clinicReportLoading || state.clinicReportExportBusy) return false;
  const report = currentClinicReport(), owner = state.firebase?.uid, generation = state.syncGeneration || 0;
  if (!report) { toast('Generate the selected report before exporting.', 'error'); return false; }
  if (!window.desktopBridge?.exportClinicReport) { toast('Restart Alphastar Desktop to load report exports.', 'error'); return false; }
  const operation = {}; state.clinicReportExportOperation = operation; state.clinicReportExportBusy = format; renderWorkspacePageInPlace();
  const isCurrent = () => owner === state.firebase?.uid && generation === (state.syncGeneration || 0) && canAccessClinicReports();
  try {
    const result = await window.desktopBridge.exportClinicReport({format,report:AlphaReports.validate(report)});
    if (!isCurrent() || result?.canceled) return false;
    if (!result?.ok) throw new Error(result?.error || 'The report could not be saved.');
    toast('PDF saved: ' + result.filename); return true;
  } catch (error) { if (isCurrent()) toast(error.message || 'The report could not be saved.', 'error'); return false; }
  finally { if (state.clinicReportExportOperation === operation) { state.clinicReportExportBusy = ''; delete state.clinicReportExportOperation; if (isCurrent() && state.page === 'reports') renderWorkspacePageInPlace(); } }
}
