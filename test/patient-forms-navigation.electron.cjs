"use strict";
// Real desktop navigation with synthetic records only; external requests blocked.
const { app, BrowserWindow } = require("electron");
const assert = require("node:assert/strict"), fs = require("node:fs"), path = require("node:path");
const { installTestLifecycle, safeWrite } = require("./electron-test-lifecycle.cjs");
const { buildSmpeHistoryWorkbook, createSmpeHistoryPdf } = require("../smpe-history-export");
const { buildPatientRecordsWorkbook, createPatientRecordsPdf } = require("../patient-records-export");
installTestLifecycle(app); app.disableHardwareAcceleration();
app.whenReady().then(async () => {
  const win = new BrowserWindow({ show: false, width: 1280, height: 940, webPreferences: {
    sandbox: true, contextIsolation: true, nodeIntegration: false, backgroundThrottling: false,
    offscreen: true, partition: "patient-forms-offline-" + process.pid,
  } });
  win.webContents.session.webRequest.onBeforeRequest((details, done) => done({ cancel: !/^(file|data):/.test(details.url) }));
  const evaluate = (fn, arg) => win.webContents.executeJavaScript("(" + fn.toString() + ")(" + JSON.stringify(arg) + ")");
  const output = path.join(__dirname, "../out/patient-forms-navigation-qa"); fs.mkdirSync(output, { recursive: true });
  try {
    await win.loadFile(path.join(__dirname, "../src/index.html"));
    await win.webContents.insertCSS("*,*::before,*::after{transition:none!important;animation:none!important}");
    await evaluate(() => {
      document.querySelector("#introSplash")?.remove(); window.__monthClock = "2026-11"; AlphaClinical.month=()=>window.__monthClock; stopRealtimeSync(); scheduleRealtimePoll = () => {};
      Object.assign(state, { screen: "app", role: "admin", page: "inventory", subview: "list", filter: "all", search: "",
        firebase: null, recordsMenuOpen: false, formDirty: false, pendingRemoteData: null, charts: [], chartMap: {}, smpeSelection: null });
      const records = [];
      for (const type of ["smape", "mape"]) for (const history of [false, true]) {
        const key = type + (history ? "-reviewed" : "-pending");
        records.push({ id: key, recordKey: key, medicalRecordId: type.toUpperCase() + "-SYNTHETIC-" + (history ? "OLD" : "NEW"),
          userId: "synthetic-" + type, examinationType: type, patientSubmitted: true, recordType: "patient_medical_record", revision: 1,
          status: history ? "Approved" : "Pending Review", submittedAt: "2026-11-03T03:00:00Z",
          ...(history ? { reviewedAt: "2026-11-03T04:00:00Z", reviewerName: "Synthetic Reviewer" } : {}),
          personalBackground: { firstName: "Synthetic", lastName: type.toUpperCase(), age: "20", sex: "Female", school: "Synthetic School", presentAddress: "Synthetic Address" },
          medicalHistory: {}, medicalHistoryDetails: {}, physicalAssessment: {},
        });
      }
      Object.assign(data, { medicalRecords: records, patients: ["smape", "mape"].map(type => ({ id: "PAT-SYNTHETIC-" + type,
        userId: "synthetic-" + type, name: "Synthetic " + type.toUpperCase() })), staff: [], inventory: [], supplies: [],
        auditLogs: [], appointments: [], queue: [], notifications: [], profile: { name: "Synthetic Staff" }, adminProfile: { name: "Synthetic Admin" } });
      window.__formSnapshot = JSON.stringify(data.medicalRecords); window.__historyPayloads = []; window.__formNotices = [];
      toast = (...args) => window.__formNotices.push(args);
      window.desktopBridge = { downloadSmpeHistory: async payload => { window.__historyPayloads.push(payload); return { canceled: true }; } };
      render();
    });
    await evaluate(async () => {
      const check = (condition, message) => { if (!condition) throw Error("Monthly archives: " + message); };
      const waitForRollover = async () => { for (let i = 0; i < 30 && state.clinicalCalendarMonth !== window.__monthClock; i++) await new Promise(resolve => setTimeout(resolve, 100)); };
      const change = (selector, value) => { const input = document.querySelector(selector); input.value = value; input.dispatchEvent(new Event("change", { bubbles: true })); return input; };
      state.clinicalCalendarMonth = "2026-11";
      for (const page of ["patient-records", "records"]) {
        window.__monthClock = "2026-11"; state.clinicalCalendarMonth = "2026-11";
        Object.assign(state, { page, subview: "list", medicalRecordsView: "history", smpeFormTypeFilter: "all", patientRecordsMonth: "", patientFormHistoryMonth: "", search: "" }); render();
        const kind = page === "patient-records" ? "patients" : "forms", monthSelector = '[data-record-month="' + kind + '"]';
        const rowSelector = page === "patient-records" ? "[data-patient-view]" : ".smpe-directory [data-smpe-record]";
        check(document.querySelectorAll(rowSelector).length === 2, "Current November shows its records in " + page);
        check(document.querySelector('.toolbar ' + monthSelector)?.value === "2026-11" && !document.querySelector('.patient-month-toolbar'), "Calendar is in the search toolbar, with no month banner");
        if (kind === "patients") {
          check([...document.querySelectorAll(rowSelector)].every(button => button.textContent.trim() === "View"), "Patient actions are named View");
          check(document.querySelector('.patient-records-table thead th:last-child').textContent.trim() === "View Records", "Patient action column is named View Records");
        }
        window.__monthClock = "2026-12"; await waitForRollover();
        check(document.querySelector(monthSelector).value === "2026-12" && document.querySelectorAll(rowSelector).length === 0, "The real live timer advances to an empty December");
        check([...document.querySelectorAll('[data-patient-records-export], [data-smpe-history-export]')].every(button => button.disabled), "Empty-month exports are disabled");
        const monthInput = document.querySelector(monthSelector); monthInput.focus();
        change(monthSelector, "2026-11");
        check(document.activeElement === monthInput && monthInput.isConnected && document.querySelectorAll(rowSelector).length === 2, "November archive returns without replacing the focused calendar");
        window.__monthClock = "2027-01"; await waitForRollover();
        check(document.querySelector(monthSelector).value === "2026-11" && document.querySelectorAll(rowSelector).length === 2, "An explicitly chosen November archive stays selected at rollover");
        change('[data-record-month-scope="' + kind + '"]', "month");
        check(document.querySelector(monthSelector).value === "2027-01" && document.querySelectorAll(rowSelector).length === 0, "By month returns to the live current month");
        change('[data-record-month-scope="' + kind + '"]', "all");
        check(document.querySelector(monthSelector).disabled && document.querySelectorAll(rowSelector).length === 2, "All months retains all approved records");
        change('[data-record-month-scope="' + kind + '"]', "undated");
        check(document.querySelectorAll(rowSelector).length === 0, "Undated archive is separate from dated records");
        check(JSON.stringify(data.medicalRecords) === window.__formSnapshot, "Month navigation never rewrites or deletes records");
      }
      window.__monthClock = "2026-11"; state.clinicalCalendarMonth = "2026-11";
      Object.assign(state, { page: "records", subview: "list", medicalRecordsView: "history", patientRecordsMonth: "", patientFormHistoryMonth: "", search: "" }); render();
      state.allFormsHistoryDateFilter = "2026-10-01"; state.smpeHistoryDateFilter = "2026-11-30"; state.mapeHistoryDateFilter = "2026-11-30";
      render();
      check(!document.querySelector('[data-smpe-date-filter], .smpe-directory-toolbar input[type="date"]') && filteredSmpeDirectory().length === 2, "History removes the extra day box and ignores obsolete day selections");
      change('[data-record-month="forms"]', "2026-11");
      check(!state.allFormsHistoryDateFilter && filteredSmpeDirectory().length === 2, "Changing the month clears obsolete hidden day state");
      const payload = smpeHistoryExportPayload("pdf");
      check(payload.filters.month === "2026-11" && payload.rows.length === 2 && new Set(payload.rows.map(row => row.examinationType)).size === 2, "Monthly history export contains both form types and the selected month");
      data.medicalRecords.push({ ...data.medicalRecords[1], id: "undated-qa", recordKey: "undated-qa", reviewedAt: "", medicalRecordId: "SMAPE-UNDATED-QA" });
      change('[data-record-month-scope="forms"]', "undated");
      check(filteredSmpeDirectory().length === 1 && smpeHistoryExportPayload("xlsx").filters.month === "undated", "Reviews without timestamps remain accessible, never assigned a made-up month");
      data.medicalRecords = JSON.parse(window.__formSnapshot);
      Object.assign(state, { patientRecordsMonth: "", patientFormHistoryMonth: "", subview: "list", search: "" }); render();
    });
    const monthlySamples = await evaluate(async () => {
      const check = (condition, message) => { if (!condition) throw Error("Monthly exports: " + message); };
      const originalPatients = data.patients, originalRecords = data.medicalRecords, originalBridge = window.desktopBridge;
      const samples = [], calls = [];
      const extra = ["2026-10", "2026-12", "undated"].map((month, i) => {
        const id = "PAT-ARCHIVE-" + month, examinationType = i % 2 ? "mape" : "smape";
        return { patient: { id, userId: id, name: "Synthetic Archive " + month, age: 25, sex: "Female", contact: "09123456789" },
          record: { ...originalRecords[1], id, recordKey: id, userId: id, medicalRecordId: "FORM-ARCHIVE-" + month, examinationType,
            reviewedAt: month === "undated" ? "" : month + "-05T04:00:00Z", personalBackground: { firstName: "Synthetic", lastName: "Archive " + month } } };
      });
      data.patients = [...originalPatients, ...extra.map(item => item.patient), { id: "PAT-PENDING-ONLY", userId: "pending-only", name: "Never Export Pending" }];
      data.medicalRecords = [...originalRecords, ...extra.map(item => item.record), { ...originalRecords[0], userId: "pending-only", recordKey: "pending-only", id: "pending-only" }];
      const snapshot = JSON.stringify({ patients: data.patients, records: data.medicalRecords });
      window.desktopBridge = { exportPatientRecords: async payload => { calls.push(payload); return { canceled: true }; },
        downloadSmpeHistory: async payload => { calls.push(payload); return { canceled: true }; } };
      try {
        for (const role of ["admin", "staff"]) for (const kind of ["patients", "forms"]) {
          Object.assign(state, { screen: "app", role, page: kind === "patients" ? "patient-records" : "records", subview: "list",
            medicalRecordsView: "history", smpeFormTypeFilter: "all", search: "", firebase: { uid: "synthetic-export", idToken: "synthetic-offline" } });
          const expected = kind === "patients"
            ? { "2026-11": originalPatients.map(p => p.id), "2026-12": ["PAT-ARCHIVE-2026-12"], all: data.patients.filter(p => p.id !== "PAT-PENDING-ONLY").map(p => p.id) }
            : { "2026-11": originalRecords.filter(r => r.status === "Approved").map(r => r.medicalRecordId), "2026-12": ["FORM-ARCHIVE-2026-12"], all: data.medicalRecords.filter(r => r.status === "Approved").map(r => r.medicalRecordId) };
          for (const scope of ["2026-11", "2026-12", "all"]) {
            state[kind === "patients" ? "patientRecordsMonth" : "patientFormHistoryMonth"] = scope; render();
            // A legacy day must not secretly restrict any history export, even before another month change.
            state.allFormsHistoryDateFilter = "2026-09-01"; state.smpeHistoryDateFilter = "2026-09-01"; state.mapeHistoryDateFilter = "2026-09-01";
            check(!document.querySelector('.toolbar input[type="date"]'), "No extra daily filter in " + kind);
            const visible = [...document.querySelectorAll(kind === "patients" ? "[data-patient-view]" : ".smpe-directory [data-smpe-record]")];
            check(visible.length === expected[scope].length, "Displayed count matches scope " + kind + " " + scope);
            for (const format of ["xlsx", "pdf"]) {
              const selector = kind === "patients" ? "[data-patient-records-export" : "[data-smpe-history-export";
              const button = document.querySelector(selector + '="' + format + '"]');
              const before = calls.length; check(button && !button.disabled, "Export button enabled"); button.click();
              for (let i = 0; i < 100 && (state.patientRecordsExportBusy || state.smpeHistoryExportBusy); i++) await new Promise(resolve => setTimeout(resolve, 10));
              check(calls.length === before + 1, "One real button click creates one export");
              const payload = calls.at(-1), ids = payload.rows.map(row => kind === "patients" ? row.patientId : row.recordId).sort();
              check(JSON.stringify(ids) === JSON.stringify([...expected[scope]].sort()), "Exact exported IDs for " + role + " " + kind + " " + scope + " " + format);
              check(payload.filters.month === scope && !payload.filters.date, "Export identifies the selected month only");
              if (role === "admin" && format === "pdf") samples.push({ kind, scope, ids, payload });
            }
          }
          // Search and form-type remain deliberate filters within All months.
          state.search = "Archive 2026-12"; render();
          const filtered = kind === "patients" ? patientRecordsExportPayload("xlsx") : smpeHistoryExportPayload("xlsx");
          check(filtered.rows.length === 1, "Search stays respected in " + kind);
          state.search = "";
          if (kind === "forms") {
            state.smpeFormTypeFilter = "mape"; state.medicalRecordsView = "mape_history";
            const typed = smpeHistoryExportPayload("pdf"); check(typed.rows.length === 2 && typed.rows.every(row => row.examinationType === "mape"), "All months respects chosen form type");
          }
        }
        check(JSON.stringify({ patients: data.patients, records: data.medicalRecords }) === snapshot, "Exporting never edits records");
      } finally {
        data.patients = originalPatients; data.medicalRecords = originalRecords; window.desktopBridge = originalBridge;
        Object.assign(state, { firebase: null, patientRecordsMonth: "", patientFormHistoryMonth: "", search: "", smpeFormTypeFilter: "all", medicalRecordsView: "history", role: "admin" });
        for (const prefix of ["allForms", "smpe", "mape"]) state[prefix + "HistoryDateFilter"] = "";
        render();
      }
      return samples;
    });
    const monthlyOutput = path.join(__dirname, "../tmp/pdfs/monthly-record-exports-qa"); fs.mkdirSync(monthlyOutput, { recursive: true });
    for (const sample of monthlySamples) {
      const pdf = sample.kind === "patients" ? createPatientRecordsPdf : createSmpeHistoryPdf;
      const xlsx = sample.kind === "patients" ? buildPatientRecordsWorkbook : buildSmpeHistoryWorkbook;
      const filename = path.join(monthlyOutput, sample.kind + "-" + sample.scope);
      fs.writeFileSync(filename + ".pdf", await pdf(BrowserWindow, sample.payload, new Date("2026-11-15T03:00:00Z")));
      fs.writeFileSync(filename + ".xlsx", xlsx({ ...sample.payload, format: "xlsx" }, new Date("2026-11-15T03:00:00Z")));
    }
    fs.writeFileSync(path.join(monthlyOutput, "manifest.json"), JSON.stringify(monthlySamples.map(({ kind, scope, ids }) => ({ kind, scope, ids })), null, 2));
    for (const role of ["admin", "staff"]) {
      await evaluate(async role => {
        const check = (condition, message) => { if (!condition) throw Error(role + ": " + message); };
        Object.assign(state, { role, page: "inventory", recordsMenuOpen: false, subview: "list", formDirty: false, smpeSelection: null }); render();
        document.querySelector('.nav-list [data-nav="records"]').click();
        check(state.page === "inventory", "Expanding Medical Forms does not navigate");
        check([...document.querySelectorAll('#medicalRecordsMenu button')].map(button => button.textContent.trim()).join("|") === "Patient Approval|Patient History", "Two accurately named destinations");
        for (const history of [false, true]) {
          const section = history ? "history" : "approval", heading = history ? "Patient History" : "Patient Approval";
          document.querySelector('#medicalRecordsMenu [data-medical-records-view="' + section + '"]').click();
          check(document.querySelector('[data-smpe-type-filter]').value === 'all' && document.querySelectorAll('.smpe-directory [data-smpe-record]').length === 2, "Each workspace section opens with both form types");
          for (const type of ["all", "smape", "mape"]) {
            const view = AlphaSmpe.viewFor(type, history);
            const select = document.querySelector('#pageContent .smpe-directory-toolbar [data-smpe-type-filter]');
            select.value = type; select.dispatchEvent(new Event('change', { bubbles: true }));
            check(state.medicalRecordsView === view && document.querySelector('.page-heading h1').textContent === heading, "Matching heading and preserved internal view");
            const selected = document.querySelector('#pageContent [data-smpe-type-filter]');
            check([...selected.options].map(option => option.textContent).join('|') === 'All forms|SMAPE|MAPE' && !document.querySelector('.smpe-review-tabs'), "All forms and both individual types are in the dropdown");
            check(selected.value === type && selected.selectedOptions.length === 1, "Exactly one accessible type choice");
            check(document.querySelector('.smpe-directory th:nth-child(3)').textContent === 'FORM RECORD', "Both form tables keep the generic record heading after No.");
            syncWorkspaceSidebar();
            check(selected.value === type, "Sidebar synchronization does not overwrite type choice");
            check(document.querySelector('#medicalRecordsMenu .active')?.dataset.medicalRecordsView === section, "Sidebar selects the group, not the form type");
            const rows = document.querySelectorAll('.smpe-directory [data-smpe-record]');
            check([...rows].every((row, index) => row.querySelector('.record-row-number')?.textContent === String(index + 1)), "Form row numbers restart for each filtered list without changing form keys");
            check(rows.length === (type === 'all' ? 2 : 1) && [...rows].every(row => row.dataset.smpeRecord.endsWith(history ? '-reviewed' : '-pending') && (type === 'all' || row.dataset.smpeRecord.startsWith(type + '-'))), "All forms includes both kinds while individual selections stay filtered");
            check(document.querySelectorAll('#pageContent [data-smpe-history-export]').length === (history ? 2 : 0), "Exports only in history");
            if (history) {
              for (const format of ["xlsx", "pdf"]) {
                document.querySelector('[data-smpe-history-export="' + format + '"]').click();
                for (let i = 0; i < 100 && state.smpeHistoryExportBusy; i++) await new Promise(resolve => setTimeout(resolve, 10));
                const payload = window.__historyPayloads.at(-1);
                check(payload.examinationType === type && payload.rows.length === (type === 'all' ? 2 : 1), "History export includes every displayed form");
                check(type === 'all' ? new Set(payload.rows.map(row => row.examinationType)).size === 2 : payload.rows.every(row => row.examinationType === type), "Combined exports include SMAPE and MAPE; individual exports stay type-scoped");
              }
            }
            check(document.querySelectorAll('.smpe-directory thead th').length === 6, "Both directories include No. plus five original columns");
            if (history) check(!document.querySelector('.smpe-directory [data-smpe-open], .smpe-directory tbody button') && ![...document.querySelectorAll('.smpe-directory th')].some(cell => cell.textContent === 'Actions'), "History has no Actions column or row buttons");
            const openedType = rows[0].dataset.smpeRecord.split('-')[0];
            if (history) { const item = filteredSmpeDirectory().find(item => item.key === rows[0].dataset.smpeRecord); openSmpeForm(item.key, item.ref); }
            else rows[0].querySelector('[data-smpe-open]').click();
            check(state.subview === 'smpe_detail' && state.smpeSelection.record.examinationType === openedType && state.smpeSelection.historical === history, "The correct form opens");
            check(Boolean(document.querySelector('#smpeReviewForm')) === !history, "Review stays available only for pending submissions");
            check(Boolean(document.querySelector('[data-smpe-pdf]')) === history, "Completed PDF stays available only for reviewed forms");
            if (history) check(!document.querySelector('.smpe-review-summary, details.smpe-form-notes') && !document.querySelector('#pageContent').textContent.includes('Form notes and full answers'), "Completed form has no notes panel or completed-review card");
            document.querySelector('[data-smpe-back]').click();
            check(state.subview === 'list' && state.medicalRecordsView === view, "Back returns to the same group and type");
          }
        }
        openMedicalRecordsView('mape');
        state.smpeSelection = { editDraft: { physicalAssessment: { weight: '60' } } };
        openMedicalRecordsView('history'); check(state.medicalRecordsView === 'mape' && state.smpeSelection.editDraft, "Unsaved form edits prevent switching");
        state.smpeSelection = null; state.smpeSaving = true;
        openMedicalRecordsView('history'); check(state.medicalRecordsView === 'mape', "Saving prevents switching");
        state.smpeSaving = false;
        check(openMedicalRecordsView('invalid') === false && openMedicalRecordsView('patients') === false, "Invalid form views stay blocked");
        check(JSON.stringify(data.medicalRecords) === window.__formSnapshot, "Navigation and cancelled exports never rewrite patient data");
      }, role);
    }
    for (const type of ['smape', 'mape']) {
      await evaluate(type => {
        Object.assign(state, { page: 'records', subview: 'list', medicalRecordsView: type === 'mape' ? 'mape_history' : 'history', smpeSelection: null, formDirty: false });
        const item = smpeData().history.find(item => item.key === type + '-reviewed'); openSmpeForm(item.key, item.ref);
        state.smpeSelection.record.personalBackground.firstName = 'Synthetic long answer '.repeat(30) + '<script>not executable</script>';
        state.smpeSelection.record.physicalAssessment.remarks = 'Synthetic assessment note';
        render();
        if (document.querySelector('.smpe-review-summary, details.smpe-form-notes') || document.querySelector('#pageContent').textContent.includes('Form notes and full answers')) throw Error('Removed review panels are still visible');
        if (document.querySelector('#smpeFormNotes')?.tagName !== 'TEMPLATE') throw Error('Full answers must stay available without a visible panel');
        document.querySelector('[data-smpe-show-notes]').click();
        const dialog = document.querySelector('.modal');
        if (!dialog?.textContent.includes('Form Details') || !dialog.textContent.includes('Synthetic assessment note') || dialog.querySelector('script')) throw Error('See details must safely show complete saved answers');
        document.querySelector('[data-close-modal]').click();
        if (document.querySelector('.modal')) throw Error('Form details dialog must close');
        if (JSON.stringify(data.medicalRecords) !== window.__formSnapshot) throw Error('Display cleanup changed saved answers');
        document.querySelector('[data-smpe-back]').click();
      }, type);
    }
    for (const width of [1280, 960, 390]) for (const theme of ["light", "dark"]) {
      win.setContentSize(width, 940);
      const layout = await evaluate(async theme => {
        Object.assign(state, { page: "patient-records", subview: "list", role: "admin", patientRecordsMonth: "", search: "" });
        renderAtWorkspaceTop(); document.documentElement.dataset.theme = theme;
        await document.fonts.ready; await new Promise(resolve => setTimeout(resolve, 300));
        const frame = document.querySelector('.patient-records-toolbar').getBoundingClientRect();
        return { noOverflow: document.documentElement.scrollWidth <= innerWidth,
          rowNumbers: [...document.querySelectorAll('.patient-records-table tbody .record-row-number')].every((cell, index) => cell.textContent === String(index + 1)),
          calendarInSearchRow: Boolean(document.querySelector('.patient-records-toolbar input[type="month"]')) && !document.querySelector('.patient-month-toolbar'),
          controlsFit: [...document.querySelectorAll('.patient-records-toolbar input, .patient-records-toolbar select, .patient-records-toolbar button')].every(control => { const box = control.getBoundingClientRect(); return box.left >= frame.left && box.right <= frame.right && box.top >= frame.top && box.bottom <= frame.bottom && box.height >= 38; }),
          actionsFit: [...document.querySelectorAll('.patient-record-view')].every(button => button.scrollWidth <= button.clientWidth && button.getBoundingClientRect().width <= button.parentElement.clientWidth),
        };
      }, theme);
      for (const [key, okay] of Object.entries(layout)) assert.ok(okay, key + " patient records " + width + " " + theme);
      fs.writeFileSync(path.join(output, "patient-records-" + width + "-" + theme + ".png"), (await win.webContents.capturePage()).toPNG());
    }
    for (const width of [1280, 960, 390]) for (const theme of ["light", "dark"]) {
      win.setContentSize(width, 940);
      for (const history of [false, true]) for (const type of ['all','smape','mape']) {
        const view = type === 'mape' ? history ? 'mape_history' : 'mape' : history ? 'history' : 'approval';
        const layout = await evaluate(async ({ theme, view, type }) => {
          document.documentElement.dataset.theme = theme; openMedicalRecordsView(view, type); document.documentElement.dataset.theme = theme;
          await document.fonts.ready; await new Promise(resolve => setTimeout(resolve, 60));
          const toolbar = document.querySelector('.smpe-directory-toolbar').getBoundingClientRect();
          const history = AlphaSmpe.historyView(view), table = document.querySelector('.smpe-directory'), scroll = table.parentElement;
          return { noPageOverflow: document.documentElement.scrollWidth <= innerWidth,
            controlsFit: [...document.querySelectorAll('.smpe-directory-toolbar input, .smpe-directory-toolbar select')].every(control => {
              const box = control.getBoundingClientRect(); return box.left >= toolbar.left && box.right <= toolbar.right && box.top >= toolbar.top && box.bottom <= toolbar.bottom && box.height >= 38;
            }), selectedType: document.querySelector('[data-smpe-type-filter]')?.value === type,
            sixColumns: table.querySelectorAll('thead th').length === 6 && [...table.querySelectorAll('tbody tr')].every(row => row.cells.length === 6 || row.cells[0].colSpan === 6),
            rowNumbers: [...table.querySelectorAll('tbody .record-row-number')].every((cell, index) => cell.textContent === String(index + 1)),
            historyHasNoActions: !history || !table.querySelector('button, [data-smpe-open]'),
            tableFitsDesktop: !history || scroll.clientWidth < 680 || table.getBoundingClientRect().width <= scroll.clientWidth + 1,
            cellsFit: !history || [...table.querySelectorAll('th, td, .badge')].every(cell => cell.scrollWidth <= cell.clientWidth + 1),
          };
        }, { theme, view, type });
        for (const [key, okay] of Object.entries(layout)) assert.equal(okay, true, key + " " + width + " " + theme + " " + view);
        if (type === 'all') {
          // Allow the hidden/offscreen compositor to catch up after a full render.
          await new Promise(resolve => setTimeout(resolve, 250));
          await win.webContents.executeJavaScript('new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve)))');
          fs.writeFileSync(path.join(output, "patient-forms-" + width + "-" + theme + "-" + view + "-all.png"), (await win.webContents.capturePage()).toPNG());
        }
      }
    }
    for (const width of [1280, 960, 390]) for (const theme of ["light", "dark"]) {
      win.setContentSize(width, 940);
      const checks = await evaluate(async theme => {
        Object.assign(state, { page: "patients", role: "admin", subview: "list", filter: "all", search: "" });
        const before = JSON.stringify(data.patients); renderAtWorkspaceTop(); document.documentElement.dataset.theme = theme;
        await document.fonts.ready; await new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)));
        const table = document.querySelector('.patient-accounts-table'), visible = filteredPatientAccounts();
        const numbers = () => [...document.querySelectorAll('.patient-accounts-table tbody .record-row-number')].map(cell => cell.textContent);
        const result = { numbered: numbers().join('|') === visible.map((_, index) => String(index + 1)).join('|'),
          originalIds: [...table.querySelectorAll('tbody tr[data-patient-account]')].every((row, index) => row.cells[1].textContent === visible[index].id && row.dataset.patientAccount === visible[index].userId),
          noPageOverflow: document.documentElement.scrollWidth <= innerWidth,
          numberFits: [...table.querySelectorAll('.record-row-number')].every(cell => cell.scrollWidth <= cell.clientWidth + 1) };
        state.search = visible[0].id; renderAtWorkspaceTop(); result.filteredStartsAtOne = numbers().join('|') === '1';
        state.search = 'No matching synthetic account'; renderAtWorkspaceTop(); result.emptyHasSevenColumns = document.querySelector('.patient-accounts-table tbody td').colSpan === 7 && numbers().length === 0;
        result.unchanged = before === JSON.stringify(data.patients); return result;
      }, theme);
      for (const [key, passed] of Object.entries(checks)) assert.equal(passed, true, 'Mobile account numbering ' + key + ' ' + width + '/' + theme);
    }
    if (process.argv.includes('--layout-only')) {
      safeWrite(1, 'PASS: Patient Approval, Patient History, Patient Records and Mobile Accounts keep consecutive display numbers, original IDs/keys, filters, monthly archives, exports and responsive tables. External requests blocked.\n');
      app.exit(0); return;
    }
    const specimens = path.join(__dirname, '../tmp/pdfs/patient-forms-history-qa'); fs.mkdirSync(specimens, { recursive: true });
    const combined = { format: 'pdf', examinationType: 'all', filters: { month: '2026-11' }, rows: Array.from({ length: 45 }, (_, i) => ({
      examinationType: i % 2 ? 'mape' : 'smape', patientName: i === 0 ? 'Synthetic Patient With A Long Name For Layout Verification' : 'Synthetic Patient ' + (i + 1),
      patientNo: 'PAT-QA-' + String(i + 1).padStart(3,'0'), recordId: (i % 2 ? 'MAPE' : 'SMAPE') + '-QA-' + String(i + 1).padStart(3,'0'),
      revision: 1, submittedAt: '2026-11-03T03:00:00Z', reviewedAt: '2026-11-03T04:00:00Z', reviewer: 'Synthetic Reviewer', status: 'Approved',
    })) };
    fs.writeFileSync(path.join(specimens,'combined-patient-forms-history.pdf'), await createSmpeHistoryPdf(BrowserWindow, combined, new Date('2026-11-15T03:00:00Z')));
    fs.writeFileSync(path.join(specimens,'combined-patient-forms-history.xlsx'), buildSmpeHistoryWorkbook({ ...combined, format: 'xlsx' }, new Date('2026-11-15T03:00:00Z')));
    await evaluate(async () => {
      state.role = 'doctor'; state.page = 'dashboard'; render();
      if (!document.querySelector('[data-nav="records"]') || openMedicalRecordsView('approval') === false || openMedicalRecordsView('mape_history') === false) throw Error('Doctor Medical Forms workspace is unavailable');
      openMedicalRecordsView('approval', 'all');
      const form = document.querySelector('[data-smpe-open]'); if (!form) throw Error('Doctor cannot view pending medical forms');
      form.click();
      if (!document.querySelector('.smpe-paper') || !document.querySelector('[data-smpe-edit]') || document.querySelector('#smpeReviewForm')) throw Error('Doctor can view and edit existing forms without an approval action');
      document.querySelector('[data-nav="dashboard"]').click();
      if (state.page !== 'dashboard' || state.smpeSelection || document.querySelector('.smpe-paper')) throw Error('Leaving a Medical Form must close its detail');
      openMedicalRecordsView('approval', 'all');
      if (state.subview !== 'list' || !document.querySelector('[data-smpe-open]')) throw Error('Reopening Medical Forms must show the list');
      openMedicalRecordsView('history', 'all');
      const scope = document.querySelector('[data-record-month-scope="forms"]'); scope.value = 'all'; scope.dispatchEvent(new Event('change', { bubbles: true }));
      if (state.patientFormHistoryMonth !== 'all' || document.querySelectorAll('.smpe-directory [data-smpe-record]').length !== 2) throw Error('Doctor form history month filter does not work');
      const before = window.__historyPayloads.length;
      document.querySelector('[data-smpe-history-export="xlsx"]').click();
      for (let i = 0; i < 100 && state.smpeHistoryExportBusy; i++) await new Promise(resolve => setTimeout(resolve, 10));
      if (window.__historyPayloads.length !== before + 1) throw Error('Doctor history export is unavailable');
      for (const section of ['medicine', 'supplies']) {
        if (openInventoryView(section) === false || state.page !== 'inventory' || state.inventoryView !== section || !document.querySelector(section === 'medicine' ? '.inventory-table' : '.supply-inventory-table')) throw Error('Doctor inventory destination is unavailable: ' + section);
      }
      if (JSON.stringify(data.medicalRecords) !== window.__formSnapshot) throw Error('Doctor navigation changed medical form data');
      state.firebase = null; stopRealtimeSync(); clearTimeout(formDraftSaveTimer);
    });
    safeWrite(1, "PASS: Live Manila month rollover for both directories, intact archives, native calendar focus, all/undated views, no history daily filter, View Records actions, exact month/all-month PDF and Excel export IDs for Admin/Staff, search/type scope, navigation, role permissions and 42 responsive/theme layouts. Seven synthetic PDF/XLSX pairs generated. No live records or network used.\nQA output: " + output + "\n");
  } finally { if (!win.isDestroyed()) win.destroy(); }
}).then(() => app.quit()).catch(error => { safeWrite(2, String(error.stack || error) + "\n"); app.exit(1); });
