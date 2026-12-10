/* Report snapshots stay in memory for the signed-in session. */
function canAccessClinicReports(role = state.role) {
  return role === "admin" || role === "staff";
}
function clinicReportSelection() {
  state.clinicReportDate ??= AlphaReports.dateKey(Date.now());
  return { kind: state.clinicReportKind || "daily", anchor: state.clinicReportDate };
}
function currentClinicReport() {
  const selection = clinicReportSelection(), saved = state.clinicReportSnapshot;
  return saved && canAccessClinicReports() && saved.owner === state.firebase?.uid && saved.generation === (state.syncGeneration || 0) && saved.report?.schema === 2 && saved.report.kind === selection.kind && saved.report.anchor === selection.anchor ? saved.report : null;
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
    patients: '<circle cx="8" cy="7" r="3"/><path d="M2 21v-3a6 6 0 0 1 12 0v3M16 4a3 3 0 0 1 0 6M18 14a5 5 0 0 1 4 4v3"/>',
    form: '<path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8Z"/><path d="M14 2v6h6M8 13h8M8 17h5"/>',
    stock: '<path d="m12 3 9 5v9l-9 5-9-5V8Z"/><path d="m3 8 9 5 9-5M12 13v9M7.5 5.5l9 5"/>',
    refresh: '<path d="M20 7v5h-5M4 17v-5h5"/><path d="M6 7a7 7 0 0 1 12-2l2 3M4 16l2 3a7 7 0 0 0 12-2"/>',
    download: '<path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8Z"/><path d="M14 2v6h6M12 11v7m-3-3 3 3 3-3"/>',
    print: '<path d="M6 9V2h12v7M6 18H4a2 2 0 0 1-2-2v-5a2 2 0 0 1 2-2h16a2 2 0 0 1 2 2v5a2 2 0 0 1-2 2h-2M6 14h12v8H6zM17 12h.01"/>',
  };
  return '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false">' + (paths[name] || paths.form) + '</svg>';
}
function clinicReportPeriodTabs(kind, busy) {
  const periods = [["daily", "Daily Report", "One day"], ["weekly", "Weekly Report", "Monday to Sunday"], ["monthly", "Monthly Report", "Calendar month"]];
  return `<div class="clinic-report-tabs" role="group" aria-label="Report period">${periods.map(([id, label, hint]) =>
    `<button type="button" aria-pressed="${kind === id}" class="${kind === id ? "active" : ""}" data-clinic-report-kind="${id}" ${busy ? "disabled" : ""}>${clinicReportIcon("calendar")}<span><strong>${label}</strong><small>${hint}</small></span></button>`).join("")}</div>`;
}

function clinicReportOutputActions(disabled, operation) {
  const excel = window.desktopBridge?.getRuntimeInfo?.()?.platform !== "android";
  return `<div class="system-logs-export-actions" role="group" aria-label="Clinic report actions">
    <button type="button" class="system-log-export-button" data-clinic-report-print ${disabled ? "disabled" : ""} aria-busy="${operation === "print"}">${clinicReportIcon("print")}<span>${operation === "print" ? "Opening preview..." : "Print Report"}</span></button>
    ${excel ? `<button type="button" class="system-log-export-button" data-clinic-report-export="xlsx" ${disabled ? "disabled" : ""} aria-busy="${operation === "xlsx"}">${clinicReportIcon("download")}<span>${operation === "xlsx" ? "Saving..." : "Export to Excel"}</span></button>` : ""}
    <button type="button" class="system-log-export-button" data-clinic-report-export="pdf" ${disabled ? "disabled" : ""} aria-busy="${operation === "pdf"}">${clinicReportIcon("download")}<span>${operation === "pdf" ? "Saving..." : "Export to PDF"}</span></button>
  </div>`;
}

function renderClinicActivitySummary() {
  if (!canAccessClinicReports()) return '<article class="card"><div class="empty">Reports are available to authorized administrators and clinic staff only.</div></article>';
  const selection = clinicReportSelection(), report = currentClinicReport();
  const loading = Boolean(state.clinicReportLoading), busy = Boolean(loading || state.clinicReportExportBusy);
  let range; try { range = AlphaReports.period(selection.kind, selection.anchor); } catch { range = null; }
  const rangeLabel = clinicReportRangeLabel(range);
  const exports = clinicReportOutputActions(!report || busy, state.clinicReportExportBusy);
  const tabs = clinicReportPeriodTabs(selection.kind, busy);
  const controls = '<div class="clinic-report-controls"><div class="clinic-report-date"><label for="clinicReportDate">' +
    (selection.kind === 'monthly' ? 'Report month' : selection.kind === 'weekly' ? 'Choose any date in the week' : 'Report date') +
    '</label><input id="clinicReportDate" type="' + (selection.kind === 'monthly' ? 'month' : 'date') + '" value="' + esc(selection.kind === 'monthly' ? selection.anchor.slice(0, 7) : selection.anchor) +
    '" data-clinic-report-date aria-describedby="clinicReportRange" ' + (busy ? 'disabled' : '') + '></div><div class="clinic-report-range" id="clinicReportRange"><span>Selected period</span><strong>' + esc(rangeLabel) +
    '</strong></div><button type="button" class="btn clinic-report-generate" data-clinic-report-generate aria-busy="' + loading + '" ' + (busy ? 'disabled' : '') + '>' + clinicReportIcon("refresh") + '<span>' +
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
    ["New patient records", report.counts.patients.registrations, "First approval / clinic registration"],
    ["Medical form submissions", report.counts.forms.submissions, "SMAPE and MAPE"],
    ["Medicine movements", report.counts.inventory.transactions, "Number of transactions"],
    ["Supply movements", report.counts.supplies.transactions, "Number of transactions"],
  ];
  const overview = '<div class="clinic-report-overview" aria-label="Selected period totals">' + cards.map(([label, value, hint]) =>
    '<article class="clinic-report-metric"><span>' + label + '</span><strong>' + value.toLocaleString('en-PH') + '</strong><small>' + hint + '</small></article>').join('') + '</div>';
  const descriptions = {
    patients: ["Patient Records", "patients"],
    forms: ["SMAPE / MAPE forms", "form"],
    inventory: ["Medicine stock movements", "stock"],
    supplies: ["Supply stock movements", "stock"],
  };
  const stockKeys = new Set(["items", "inStock", "lowStock", "outOfStock", "unknownStock"]);
  const detail = AlphaReports.DEFINITIONS.map(section => {
    const [title, icon] = descriptions[section.id];
    const rows = section.rows.filter(([key]) => !["inventory", "supplies"].includes(section.id) || !stockKeys.has(key));
    return '<article class="clinic-report-section"><div class="clinic-report-section-heading">' + clinicReportIcon(icon) + '<h3>' + title + '</h3></div><dl>' +
      rows.map(([key, label]) => '<div><dt>' + esc(label) + '</dt><dd>' + report.counts[section.id][key].toLocaleString('en-PH') + '</dd></div>').join('') + '</dl></article>';
  }).join('');
  const stock = [["inventory", "Current medicine stock", "Medicine items"], ["supplies", "Current supply stock", "Supply items"]].map(([section, title, itemLabel]) =>
    '<section class="clinic-report-stock" aria-label="' + title + '"><div class="clinic-report-stock-heading"><h3>' + title + '</h3></div><dl>' +
    [["items", itemLabel], ["inStock", "In stock"], ["lowStock", "Low stock"], ["outOfStock", "Out of stock"], ["unknownStock", "Unknown stock / threshold"]].map(([key, label]) =>
      '<div class="' + (["lowStock", "outOfStock", "unknownStock"].includes(key) && report.counts[section][key] > 0 ? 'needs-attention' : '') + '"><dt>' + label + '</dt><dd>' + report.counts[section][key].toLocaleString('en-PH') + '</dd></div>').join('') + '</dl></section>').join('');
  const columns = AlphaReports.DAILY_COLUMNS.map(([key]) => key);
  const activity = '<article class="clinic-report-daily"><div class="clinic-report-table-heading"><h3>' + (selection.kind === 'daily' ? 'Activity on this date' : 'Activity by day') +
    '</h3><small class="clinic-report-scroll-hint">Scroll across the table to see all columns.</small></div><div class="table-scroll" tabindex="0" role="region" aria-label="Daily report activity"><table><caption class="clinic-report-sr-only">Clinic activity: ' +
    esc(rangeLabel) + '</caption><thead><tr><th scope="col">Date</th>' + AlphaReports.DAILY_COLUMNS.map(([,label]) => '<th scope="col">' + esc(label) + '</th>').join('') + '</tr></thead><tbody>' +
    report.daily.map(row => '<tr><th scope="row">' + esc(clinicReportDayLabel(row.date, { weekday: "short", month: "short", day: "numeric" })) + '</th>' + columns.map(key => '<td>' + row[key].toLocaleString('en-PH') + '</td>').join('') + '</tr>').join('') + '</tbody>' +
    (selection.kind !== 'daily' ? '<tfoot><tr><th scope="row">Period total</th>' + columns.map(key => '<td>' + report.daily.reduce((total, row) => total + row[key], 0).toLocaleString('en-PH') + '</td>').join('') + '</tr></tfoot>' : '') + '</table></div></article>';
  const warnings = AlphaReports.warnings(report);
  const notes = warnings.length ? '<details class="clinic-report-quality"><summary>Data notes (' + warnings.length + ')</summary><ul>' + warnings.map(message => '<li>' + esc(message) + '</li>').join('') + '</ul></details>' : '';
  const emptyPeriod = report.daily.every(row => columns.every(key => row[key] === 0)) ?
    '<p class="clinic-report-no-activity" role="status">No activity was recorded for this period. Current medicine and supply stock are shown separately below.</p>' : '';
  return opening + emptyPeriod + overview + '<div class="clinic-report-sections">' + detail + '</div>' + stock + activity + notes + '</section>';
}
async function readClinicReportSource(isCurrent) {
  if (navigator.onLine === false) throw new Error('You are offline. Connect to the internet, then generate the report again.');
  if (!window.AlphaFirebase?.loadClinicData) throw new Error('Restart Alphastar Desktop to load report synchronization.');
  if (firebaseSyncPaused()) throw new Error('Clinic synchronization is temporarily paused. Generate the report again when synchronization resumes.');
  await ensureFirebaseSession();
  if (!isCurrent()) return null;
  // A workspace refresh can return false because a date field is focused or a
  // background refresh is busy. Reports need the fresh server snapshot, not
  // permission to replace the current workspace or a fallback to cached data.
  const source = await window.AlphaFirebase.loadClinicData(state.firebase.idToken, state.firebase.uid, state.role, { incremental: false });
  if (!isCurrent()) return null;
  return { data: source, readAt: Date.now() };
}

async function generateClinicReport() {
  if (!canAccessClinicReports() || state.page !== "reports" || state.clinicReportLoading || state.clinicReportExportBusy) return false;
  const selection = clinicReportSelection(), owner = state.firebase?.uid, generation = state.syncGeneration || 0;
  const isCurrent = () => owner && owner === state.firebase?.uid && generation === (state.syncGeneration || 0) && canAccessClinicReports();
  try { AlphaReports.period(selection.kind,selection.anchor); } catch (error) { state.clinicReportError = error.message; renderWorkspacePageInPlace(); return false; }
  if (!owner || !state.firebase.idToken) { state.clinicReportError = 'Sign in with an authorized clinic account before generating a report.'; renderWorkspacePageInPlace(); return false; }
  const operation = {}; state.clinicReportOperation = operation; state.clinicReportLoading = true; state.clinicReportError = ''; renderWorkspacePageInPlace();
  try {
    const source = await readClinicReportSource(isCurrent);
    if (!source || !isCurrent()) return false;
    const report = AlphaReports.validate(AlphaReports.build(source.data,selection.kind,selection.anchor,{now:new Date(),sourceReadAt:source.readAt}));
    state.clinicReportSnapshot = {owner,generation,report}; return true;
  } catch (error) { if (isCurrent()) state.clinicReportError = window.AlphaFirebase?.friendlyError?.(error) || error.message || 'The report could not be generated. Please try again.'; return false; }
  finally { if (state.clinicReportOperation === operation) { state.clinicReportLoading = false; delete state.clinicReportOperation; if (isCurrent() && state.page === 'reports') renderWorkspacePageInPlace(); } }
}
function clinicReportOutputError(error, action) {
  const message = error?.message || "";
  const printing = action === "print";
  const format = action === "xlsx" ? "Excel" : "PDF";
  if (/No handler registered for ['"]desktop:(?:clinic-report-export|workspace-report-output)/.test(message)) {
    return printing ? "Restart AlphaStar Desktop to load report printing." : `Restart AlphaStar Desktop to load ${format} export.`;
  }
  return message || (printing ? "The report could not be printed." : `The ${format} file could not be saved.`);
}

function clinicReportOutputMessage(result, action) {
  if (result.dialogOpened) return "Android print options opened. Choose a printer or Save as PDF.";
  if (action === "pdf") return "PDF saved: " + result.filename;
  if (action === "xlsx") return "Excel saved: " + result.filename;
  return result.printer ? "Print job queued on " + result.printer : "Print job submitted.";
}

async function showClinicReportPrintPreview(bytes, submitPrint, isCurrent) {
  showModal({
    title: "Print Preview",
    className: "clinic-print-modal",
    body: `<div class="clinic-print-preview" data-clinic-report-preview>
      <div class="clinic-print-navigation">
        <button type="button" class="btn btn-secondary btn-sm" data-clinic-preview-prev disabled>Previous Page</button>
        <p role="status" data-desktop-spinner>Preparing report preview…</p>
        <button type="button" class="btn btn-secondary btn-sm" data-clinic-preview-next disabled>Next Page</button>
      </div>
      <canvas aria-label="Report page preview" hidden></canvas>
    </div>`,
    footer: `<p class="clinic-print-error" role="alert" hidden></p>
      <button type="button" class="btn btn-secondary" data-close-modal>Close</button>
      <button type="button" class="btn" data-clinic-preview-print disabled>${clinicReportIcon("print")} Print</button>`,
  });
  const preview = modalRoot.querySelector("[data-clinic-report-preview]");
  if (!preview) return;
  const modal = preview.closest(".modal");
  const canvas = preview.querySelector("canvas");
  const status = preview.querySelector("[role=status]");
  const previous = preview.querySelector("[data-clinic-preview-prev]");
  const next = preview.querySelector("[data-clinic-preview-next]");
  const print = modal.querySelector("[data-clinic-preview-print]");
  const printError = modal.querySelector("[role=alert]");
  const isOpen = () => preview.isConnected && state.screen === "app" && state.page === "reports" && isCurrent();
  let task;
  const observer = new MutationObserver(() => {
    if (preview.isConnected) return;
    observer.disconnect();
    void task?.destroy().catch(() => {});
  });
  observer.observe(modalRoot, { childList: true });

  print.onclick = () => globalThis.AlphaDesktopLoading.run(print, async () => {
    if (!isOpen() || print.disabled) return;
    print.disabled = true;
    printError.hidden = true;
    try {
      const result = await submitPrint();
      if (!isOpen() || result?.canceled) return;
      if (!result?.ok) throw Error(result?.error || "The report could not be printed.");
      closeModal();
      toast(clinicReportOutputMessage(result, "print"));
    } catch (error) {
      if (isOpen()) {
        printError.textContent = clinicReportOutputError(error, "print");
        printError.hidden = false;
      }
    } finally {
      if (isOpen()) print.disabled = false;
    }
  });

  try {
    const pdfjs = await import("../../node_modules/pdfjs-dist/build/pdf.mjs");
    if (!isOpen()) return;
    pdfjs.GlobalWorkerOptions.workerSrc = new URL("../node_modules/pdfjs-dist/build/pdf.worker.mjs", document.baseURI).href;
    task = pdfjs.getDocument({ data: new Uint8Array(bytes), isEvalSupported: false, useWasm: false });
    const pdf = await task.promise;
    async function renderPage(number) {
      if (!isOpen() || print.getAttribute("aria-busy") === "true") return;
      print.disabled = previous.disabled = next.disabled = true;
      status.textContent = "Loading page " + number + "…";
      status.setAttribute("data-desktop-spinner", "");
      try {
        const page = await pdf.getPage(number);
        if (!isOpen()) return;
        const size = page.getViewport({ scale: 1 });
        const viewport = page.getViewport({ scale: Math.min(1400 / size.width, 1600 / size.height) });
        canvas.width = Math.ceil(viewport.width);
        canvas.height = Math.ceil(viewport.height);
        await page.render({ canvas, viewport }).promise;
        page.cleanup();
        if (!isOpen()) return;
        canvas.hidden = false;
        print.disabled = false;
        status.textContent = "Page " + number + " of " + pdf.numPages;
      } catch {
        if (isOpen()) {
          canvas.hidden = true;
          status.textContent = "This page could not be displayed.";
        }
      } finally {
        if (isOpen()) {
          status.removeAttribute("data-desktop-spinner");
          previous.disabled = number <= 1;
          next.disabled = number >= pdf.numPages;
          previous.onclick = () => { void renderPage(number - 1); };
          next.onclick = () => { void renderPage(number + 1); };
        }
      }
    }
    await renderPage(1);
  } catch {
    if (isOpen()) {
      status.removeAttribute("data-desktop-spinner");
      status.textContent = "The preview could not open. Close it and use Export to PDF.";
    }
  }
}

async function exportClinicReport(format) {
  if (!canAccessClinicReports() || state.page !== 'reports' || !["pdf", "xlsx", "print"].includes(format) || state.clinicReportLoading || state.clinicReportExportBusy) return false;
  const report = currentClinicReport(), owner = state.firebase?.uid, generation = state.syncGeneration || 0;
  const printing = format === "print";
  if (!report) { toast('Generate the selected report before exporting.', 'error'); return false; }
  if (!window.desktopBridge?.exportClinicReport) { toast('Restart Alphastar Desktop to load report exports.', 'error'); return false; }
  const operation = {}; state.clinicReportExportOperation = operation; state.clinicReportExportBusy = format; renderWorkspacePageInPlace();
  const isCurrent = () => owner === state.firebase?.uid && generation === (state.syncGeneration || 0) && canAccessClinicReports();
  try {
    const payload = { format, report: AlphaReports.validate(report) };
    const result = await window.desktopBridge.exportClinicReport(payload);
    if (!isCurrent() || result?.canceled) return false;
    if (!result?.ok) throw new Error(result?.error || (printing ? "The report could not be printed." : "The report could not be saved."));
    if (printing && result.previewPdf) {
      if (state.screen !== "app" || state.page !== "reports") return false;
      await showClinicReportPrintPreview(result.previewPdf,
        () => window.desktopBridge.exportClinicReport({ ...payload, confirmPrint: true }), isCurrent);
      return true;
    }
    toast(clinicReportOutputMessage(result, format)); return true;
  } catch (error) { if (isCurrent()) toast(clinicReportOutputError(error, format), "error"); return false; }
  finally { if (state.clinicReportExportOperation === operation) { state.clinicReportExportBusy = ''; delete state.clinicReportExportOperation; if (isCurrent() && state.page === 'reports') renderWorkspacePageInPlace(); } }
}
function workspaceReportsState() {
  const owner = state.firebase?.uid, generation = state.syncGeneration || 0;
  const current = state.workspaceReports;
  if (current?.owner === owner && current?.generation === generation) return current;
  return state.workspaceReports = { owner, generation, selection: "all", operation: "", error: "", outputError: "", snapshot: null };
}

const workspaceReportNavigation = [
  ["all", "Generate All Reports"],
  ["visits", "Patient Visit History"],
  ["forms", "Medical Forms"],
  ["patients", "Patient Records"],
  ["stock", "Medicine & Supply Stock"],
];
const workspaceFormSections = [["forms", "Both Forms"], ["smape", "SMAPE only"], ["mape", "MAPE only"]];
const workspaceStockSections = [["stock", "Both Stocks"], ["medicine", "Medicine Stock"], ["supplies", "Supply Stock"]];

function workspaceReportCategory(selection = "all") {
  if (selection === "smape" || selection === "mape") return "forms";
  if (selection === "medicine" || selection === "supplies") return "stock";
  return selection;
}

function workspaceReportTitle(selection) {
  return workspaceReportNavigation.find(([id]) => id === workspaceReportCategory(selection))?.[1] || "Generate Reports";
}

function workspaceReportBusy() {
  return Boolean(workspaceReportsState().operation || state.clinicReportLoading || state.clinicReportExportBusy);
}

function setWorkspaceReportSelection(selection) {
  const report = workspaceReportsState();
  if (workspaceReportBusy() || report.selection === selection) return false;
  report.selection = selection;
  report.snapshot = null;
  report.error = "";
  report.outputError = "";
  return true;
}

function usesWorkspaceDetailReport() {
  return workspaceReportsState().selection !== "all" || state.clinicReportKind === "monthly";
}

function currentWorkspaceReport(range) {
  const snapshot = workspaceReportsState().snapshot;
  return snapshot && range && snapshot.period.kind === range.kind &&
    snapshot.period.start === range.start && snapshot.period.end === range.end ? snapshot : null;
}

function renderWorkspaceReportResults(snapshot) {
  const totals = [];
  const sections = snapshot.sections.map(section => {
    const { title } = AlphaWorkspaceReports.definitions[section.id];
    const movementGroup = section.groups.find(group => group.kind === "movements");
    totals.push([movementGroup ? title + " items" : title,
      section.groups.reduce((total, group) => total + (group.kind === "movements" ? 0 : group.rows.length), 0)]);
    if (movementGroup) totals.push([title + " movements", movementGroup.rows.length]);
    const tables = section.groups.map(group => {
      const columns = AlphaWorkspaceReports.columnsFor(section.id, group);
      const label = group.label ? title + " / " + group.label : title;
      const header = group.label ? `<div class="clinic-report-table-heading"><h4>${esc(group.label)}</h4></div>` : "";
      const rows = group.rows.map(row => `<tr>${row.map(cell => `<td>${esc(cell || "—")}</td>`).join("")}</tr>`).join("");
      return `<div class="clinic-report-daily workspace-report-table">${header}
        <div class="table-scroll" tabindex="0" role="region" aria-label="${esc(label)}">
          <table><caption class="clinic-report-sr-only">${esc(label)}</caption>
            <thead><tr>${columns.map(column => `<th scope="col">${esc(column)}</th>`).join("")}</tr></thead>
            <tbody>${rows || `<tr><td colspan="${columns.length}">No matching records.</td></tr>`}</tbody>
          </table>
        </div>
      </div>`;
    }).join("");
    return `<section class="workspace-report-result-section"><h3>${esc(title)}</h3>${tables || '<p class="clinic-report-no-activity">No matching records.</p>'}</section>`;
  }).join("");
  return `<ul class="workspace-report-totals">${totals.map(([label, total]) =>
    `<li><strong>${esc(label)}</strong><span>${total.toLocaleString("en-PH")} ${total === 1 ? "record" : "records"}</span></li>`).join("")}</ul>${sections}`;
}

function renderWorkspaceDetailReport() {
  const report = workspaceReportsState();
  const { kind, anchor } = clinicReportSelection();
  let range;
  try { range = AlphaReports.period(kind, anchor); } catch { range = null; }
  const snapshot = currentWorkspaceReport(range);
  const loading = report.operation === "generate";
  const busy = workspaceReportBusy();
  const disabled = busy ? " disabled" : "";
  const period = clinicReportRangeLabel(range);
  const month = kind === "monthly";
  const category = workspaceReportCategory(report.selection);
  const options = category === "forms" ? workspaceFormSections : category === "stock" ? workspaceStockSections : [];
  const filters = options.length ? `<div class="workspace-report-form-types" role="group" aria-label="${category === "forms" ? "Medical form type" : "Stock type"}">${options.map(([id, label]) =>
    `<button type="button" data-workspace-report-filter="${id}" aria-pressed="${report.selection === id}"${disabled}>${label}</button>`).join("")}</div>` : "";
  const stateLabel = loading ? "Updating report" : snapshot ? (report.error ? "Previous snapshot" : "Generated") : "Not generated";
  const error = report.outputError || report.error;
  return `<section class="clinic-reports" aria-label="Clinic reports" aria-busy="${busy}">
    <div class="clinic-report-builder">
      <div class="clinic-report-builder-heading"><h2>Build a report</h2></div>
      ${clinicReportPeriodTabs(kind, busy)}${filters}
      <div class="clinic-report-controls">
        <div class="clinic-report-date"><label for="clinicReportDate">${month ? "Report month" : kind === "weekly" ? "Choose any date in the week" : "Report date"}</label>
          <input id="clinicReportDate" type="${month ? "month" : "date"}" value="${esc(month ? anchor.slice(0, 7) : anchor)}" data-clinic-report-date aria-describedby="clinicReportRange"${disabled}></div>
        <div class="clinic-report-range" id="clinicReportRange"><span>Selected period</span><strong>${esc(period)}</strong></div>
        <button type="button" class="btn clinic-report-generate" data-clinic-report-generate aria-busy="${loading}"${disabled}>${clinicReportIcon("refresh")}<span>${loading ? "Generating..." : snapshot ? "Refresh Report" : "Generate Report"}</span></button>
      </div>
    </div>
    ${error ? `<p class="clinic-report-error" role="alert">${esc(error)}</p>` : ""}
    <header class="clinic-report-meta">
      <div><h2>Report summary</h2><p class="clinic-report-summary-range">${esc(period)}</p></div>
      <div class="clinic-report-tools"><span class="clinic-report-state${snapshot && !loading && !report.error ? " is-ready" : ""}" role="status">${stateLabel}</span>${clinicReportOutputActions(!snapshot || busy, report.operation)}</div>
    </header>
    ${snapshot ? renderWorkspaceReportResults(snapshot) :
      `<article class="clinic-report-empty"><div class="clinic-report-empty-icon">${clinicReportIcon("form")}</div><h3>${loading ? "Generating your report" : "Your report will appear here"}</h3></article>`}
  </section>`;
}

function renderClinicReports() {
  return canAccessClinicReports() && usesWorkspaceDetailReport() ? renderWorkspaceDetailReport() : renderClinicActivitySummary();
}

function selectWorkspaceReportFilter(id) {
  if (state.page !== "reports" || !canAccessClinicReports()) return;
  const category = workspaceReportCategory(workspaceReportsState().selection);
  const choices = category === "forms" ? workspaceFormSections : category === "stock" ? workspaceStockSections : [];
  if (!choices.some(([choice]) => choice === id) || !setWorkspaceReportSelection(id)) return;
  renderWorkspacePageInPlace();
  document.querySelector(`[data-workspace-report-filter="${id}"]`)?.focus({ preventScroll: true });
}

async function readWorkspaceReportVisits(range) {
  // The visit endpoint returns monthly groups. A week at a month boundary needs both months.
  const months = [...new Set([range.start.slice(0, 7), range.end.slice(0, 7)])];
  const reports = await Promise.all(months.map(month => window.AlphaFirebase.clinicalVisitHistoryReport(state.firebase.idToken, month)));
  if (reports.some((result, index) => result?.month !== months[index] || !Array.isArray(result.groups))) {
    throw Error("The clinic returned an invalid visit history report.");
  }
  return reports.flatMap(result => result.groups);
}

async function runWorkspaceReport(action) {
  if (state.page !== "reports" || !canAccessClinicReports() || !usesWorkspaceDetailReport() ||
      workspaceReportBusy() || !["generate", "pdf", "xlsx", "print"].includes(action)) return false;
  const report = workspaceReportsState();
  const selected = report.selection;
  const { kind, anchor } = clinicReportSelection();
  const isCurrent = () => workspaceReportsState() === report && state.page === "reports" && canAccessClinicReports();
  if (action === "generate") report.error = "";
  report.outputError = "";
  report.operation = action;
  renderWorkspacePageInPlace();
  try {
    const range = AlphaReports.period(kind, anchor);
    if (!report.owner || !state.firebase?.idToken) throw Error("Sign in before generating reports.");
    if (action !== "generate") {
      const snapshot = currentWorkspaceReport(range);
      if (!snapshot) return false;
      const bridge = window.desktopBridge;
      if (!bridge?.outputWorkspaceReport) throw Error("Restart AlphaStar Desktop to load report output.");
      const payload = { action, report: snapshot };
      const result = await bridge.outputWorkspaceReport(payload);
      if (!isCurrent() || result?.canceled) return false;
      if (!result?.ok) throw Error(result?.error || "The report could not be processed.");
      if (action === "print" && result.previewPdf) {
        if (state.screen !== "app") return false;
        await showClinicReportPrintPreview(result.previewPdf,
          () => bridge.outputWorkspaceReport({ ...payload, confirmPrint: true }), isCurrent);
        return true;
      }
      toast(clinicReportOutputMessage(result, action));
      return true;
    }

    const sections = AlphaWorkspaceReports.selectedIds(selected);
    await ensureFirebaseSession();
    if (!isCurrent()) return false;
    const [source, visits] = await Promise.all([
      selected === "visits" ? null : readClinicReportSource(isCurrent),
      sections.includes("visits") ? readWorkspaceReportVisits(range) : [],
    ]);
    if (!isCurrent()) return false;
    const sourceKeys = { smape: ["medicalRecords", "patients"], mape: ["medicalRecords", "patients"], patients: ["medicalRecords", "patients"], medicine: ["inventory", "transactions"], supplies: ["supplies", "supplyTransactions"] };
    if (sections.some(id => sourceKeys[id]?.some(key => !Array.isArray(source?.data?.[key])))) {
      throw Error("The clinic returned incomplete report data. Try again.");
    }

    report.snapshot = AlphaWorkspaceReports.build(selected, range, source?.data, visits, new Date().toISOString());
    return true;
  } catch (error) {
    if (isCurrent()) {
      if (action === "generate") {
        report.error = window.AlphaFirebase?.friendlyError?.(error) || error.message || "The report could not be generated.";
      } else {
        report.outputError = clinicReportOutputError(error, action);
      }
    }
    return false;
  } finally {
    report.operation = "";
    if (isCurrent()) renderWorkspacePageInPlace();
  }
}
