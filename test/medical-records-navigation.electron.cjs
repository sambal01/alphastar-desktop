// Load the real HTML, scripts, shell and click handlers. Synthetic data only;
// unlike the SMPE component test, do not stub the patient directory or formatter.
const { app, BrowserWindow } = require("electron");
const { installTestLifecycle, safeWrite } = require("./electron-test-lifecycle.cjs");
installTestLifecycle(app);
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
app.disableHardwareAcceleration();
app.whenReady().then(async () => {
  const win = new BrowserWindow({ show: false, width: 1280, height: 940,
    webPreferences: { sandbox: true, contextIsolation: true, nodeIntegration: false, backgroundThrottling: false, partition: "medical-records-navigation-test" } });
  win.webContents.session.webRequest.onBeforeRequest((details, callback) =>
    callback({ cancel: !details.url.startsWith("file:") && !details.url.startsWith("data:") }));
  try {
    await win.loadFile(path.join(__dirname, "../src/index.html"));
    const result = await win.webContents.executeJavaScript("(" + (async function () {
      const check = (condition, message) => { if (!condition) throw new Error(message); };
      check(typeof AlphaSmpe === "object", "SMPE script must load from the real HTML");
      const errors = [];
      window.addEventListener("error", event => errors.push(event.message));
      document.querySelector("#introSplash")?.remove();
      Object.assign(state, { screen: "app", role: "staff", page: "inventory", filter: "all", subview: "list", search: "",
        medicalRecordsView: "patients", firebase: null, formDirty: false, pendingRemoteData: null, charts: [], chartMap: {}, tvDisplayOpen: false });
      const patient = { id: "PAT-TEST-001", patientNo: "PAT-TEST-001", userId: "synthetic-one", name: "Synthetic Patient One",
        last: "", age: "18", sex: "Female", contact: "", email: "synthetic@example.test", status: "active", consultations: [], prescriptions: [], labs: [] };
      Object.assign(data, { patients: [patient, { ...patient, id: "PAT-TEST-002", userId: "synthetic-two", name: "Synthetic Patient Two", last: undefined },
        { ...patient, id: "PAT-TEST-003", userId: "synthetic-three", name: "Synthetic Patient Three", last: "invalid-date" }],
        medicalRecords: [{ id: "synthetic-smpe", recordKey: "synthetic-smpe", medicalRecordId: "SMPE-TEST-001", userId: patient.userId, recordType: "patient_medical_record",
          patientSubmitted: true, status: "Pending Review", revision: 1, submittedAt: "2026-10-13T04:00:00Z", personalBackground: { firstName: "Synthetic", lastName: "Patient" }, medicalHistory: {}, medicalHistoryDetails: {}, physicalAssessment: {} }],
        notifications: [], appointments: [], inventory: [], profile: { name: "Synthetic Staff" }, adminProfile: { name: "Synthetic Admin" } });
      render();
      const checkRecordSelection = view => {
        const parent = document.querySelector('.nav-list [data-nav="records"]');
        if (view === 'patients') {
          const patientRecords = document.querySelector('.nav-list [data-nav="patient-records"]');
          check(patientRecords?.classList.contains('active') && !document.querySelector('#medicalRecordsMenu .active'), 'Patient Records is a standalone workspace item, outside Medical Records');
          return;
        }
        const style = getComputedStyle(parent);
        check(!parent.classList.contains('active') && style.backgroundColor === 'rgba(0, 0, 0, 0)' && style.boxShadow === 'none', 'Medical Records parent stays neutral, expanded or collapsed');
        const selected = document.querySelectorAll('.records-subnav .active');
        check(selected.length === 1 && selected[0].dataset.medicalRecordsView === view && selected[0].getAttribute('aria-current') === 'page', 'Only the selected medical-record section is highlighted');
      };
      const checkMenuParents = () => {
        for (const button of document.querySelectorAll('.nav-list [data-nav][aria-expanded]')) {
          const style = getComputedStyle(button);
          check(!button.classList.contains('active') && style.backgroundColor === 'rgba(0, 0, 0, 0)' && style.boxShadow === 'none', button.dataset.nav + ' parent is neutral; only its child page can be selected');
        }
      };
      const clickRecords = () => {
        const button = document.querySelector('.nav-list [data-nav="records"]');
        check(button && !button.disabled, "Medical Records menu button must be enabled");
        check(button.textContent.trim() === 'Medical Forms', 'The Medical Records workspace is labeled Medical Forms');
        const previousPage = state.page, content = document.querySelector('#pageContent'), previousView = state.medicalRecordsView;
        if (button.getAttribute('aria-expanded') !== 'true') button.click();
        check(state.page === previousPage && document.querySelector('#pageContent') === content && state.medicalRecordsView === previousView, 'Opening Medical Records only expands options without navigating or resetting the current section');
        check(button.getAttribute('aria-expanded') === 'true' && getComputedStyle(document.querySelector('.records-subnav')).display !== 'none', 'Medical Records can expand from any workspace page');
        if (previousPage !== 'records') check(!document.querySelector('#medicalRecordsMenu .active'), 'Opening the menu does not select any child before a destination is chosen');
        check(document.querySelectorAll("#medicalRecordsMenu button").length === 2 && [...document.querySelectorAll("#medicalRecordsMenu button")].map(button => button.textContent.trim()).join("|") === "Patient Approval|Patient History", "Medical Forms contains submissions and history");
        check(!document.querySelector('.nav-list [data-nav="schedule"]') && !canAccessDesktopPage('schedule'), "Schedule Viewing and its child pages are removed for this role");
        checkMenuParents();
      };
      const clickPatientRecords = () => {
        const button = document.querySelector('.nav-list [data-nav="patient-records"]');
        check(button && [...document.querySelectorAll('.nav-list [data-nav]')].indexOf(button) === 2, "Patient Records is the third workspace item");
        button.click();
        check(state.page === "patient-records" && document.querySelector(".page-heading h1").textContent === "Patient Records", "Patient Records opens as its own workspace page");
        check(document.querySelector("#pageContent .patient-records-table"), "Patient directory must finish rendering");
        checkRecordSelection('patients'); checkMenuParents();
      };
      for (const role of ["staff", "admin"]) {
        Object.assign(state, { role, page: "inventory", recordsMenuOpen: false, subview: "list", medicalRecordsView: "approval", smpeSelection: { key: "synthetic-smpe" } });
        render(); clickPatientRecords(); clickRecords();
        check(state.medicalRecordsView === 'patients' && state.smpeSelection === null, "Selecting Patient Records resets a previously selected SMPE tab and record");
        // Menu-only clicks keep the current page but must close Medical Records.
        for (const menu of ['inventory', ...(role === 'admin' ? ['access'] : [])]) {
          const content = document.querySelector('#pageContent');
          const recordButton = document.querySelector('[data-nav="records"]');
          check(recordButton.getAttribute('aria-expanded') === 'true', 'Medical Records starts expanded before opening ' + menu);
          document.querySelector('.nav-list [data-nav="' + menu + '"]').click();
          check(state.recordsMenuOpen === false && recordButton.getAttribute('aria-expanded') === 'false', 'Opening ' + menu + ' collapses Medical Records for ' + role);
          check(!document.querySelector('.records-subnav').classList.contains('open') && getComputedStyle(document.querySelector('.records-subnav')).display === 'none', 'The previous record submenu is hidden');
          check(document.querySelector('[data-nav="' + menu + '"]').getAttribute('aria-expanded') === 'true', 'The requested menu opens normally');
          check(document.querySelector('#pageContent') === content, 'Expanding another menu does not discard the current page');
          checkMenuParents();
          checkRecordSelection('patients');
          // Closing the other menu does not unexpectedly reopen Medical Records.
          document.querySelector('.nav-list [data-nav="' + menu + '"]').click();
          check(recordButton.getAttribute('aria-expanded') === 'false', 'Medical Records stays closed when the other menu closes');
          clickPatientRecords(); clickRecords();
        }
        // Selecting an actual destination also clears the old submenu state.
        document.querySelector('.nav-list [data-nav="inventory"]').click();
        document.querySelector('[data-inventory-section="medicine"]').click();
        check(state.page === 'inventory' && state.recordsMenuOpen === false && !document.querySelector('#medicalRecordsMenu.open'), 'Inventory keeps Medical Records closed');
        clickPatientRecords();
        if (role === 'admin') {
          check(document.querySelector('.nav-list [data-nav="access"]').textContent.includes('User Accounts'), 'User Accounts labels the account workspace menu');
          document.querySelector('.nav-list [data-nav="access"]').click();
          check(document.querySelector('[data-access-view="accounts"]').textContent.trim() === 'Desktop Accounts', 'Desktop Accounts labels the desktop account destination');
          check(document.querySelector('[data-access-view="patients"]').textContent.trim() === 'Mobile Accounts', 'Mobile Accounts labels the mobile account destination');
          document.querySelector('[data-access-view="accounts"]').click();
          check(state.page === 'accounts' && state.recordsMenuOpen === false && !document.querySelector('#medicalRecordsMenu.open'), 'Desktop Accounts keeps Medical Records closed');
          check(document.querySelector('.page-heading h1').textContent === 'Desktop Accounts', 'Desktop Accounts matches the page heading');
          document.querySelector('[data-access-view="patients"]').click();
          check(state.page === 'patients' && document.querySelector('.page-heading h1').textContent === 'Mobile Accounts', 'Mobile Accounts matches its destination and page heading');
          clickPatientRecords();
        }
        document.querySelector('.nav-list [data-nav="inventory"]').click();
        document.querySelector('[data-inventory-section="medicine"]').click();
        check(state.page === 'inventory' && state.recordsMenuOpen === false && !document.querySelector('#medicalRecordsMenu.open'), 'Regular workspace links also close Medical Records');
        clickPatientRecords();
        const recordsToolbar = document.querySelector('.patient-records-toolbar');
        check(recordsToolbar && recordsToolbar.querySelector('[data-search]'), "Patient search is organized in the records toolbar");
        check(role !== "admin" || recordsToolbar.querySelector('[data-patient-add]'), "Admin Add Patient stays beside the search field");
        if (role === 'admin') {
          document.querySelector('[data-patient-add]').click();
          const form = document.querySelector('#patientForm');
          check(form && form.querySelectorAll('.account-floating-field').length === 6, 'Add Patient opens six profile-style fields');
          check(!form.checkValidity(), 'Empty patient form retains its required-field validation');
          check(!document.querySelector('#pageContent').textContent.includes('Patient contact details only.'), 'The patient contact-only note is removed');
          const fields = Object.fromEntries(new FormData(form));
          check(Object.keys(fields).length === 7 && fields.userId === '' && Object.values(fields).every(value => value === ''), 'New records never prefill another patient\'s details or guess an account');
          document.querySelector('#patientForm [data-back-list]').click();
          check(document.querySelector('.patient-records-toolbar'), 'Cancel returns to Patient Records without creating a record');
        }
        check([...document.querySelectorAll('.patient-records-table th')].some(node=>node.textContent === 'Email Address'), "Email replaces Last Consultation");
        check(!document.querySelector('.patient-records-table').textContent.includes('Last Consultation'), "Visit date column is removed");
        check(document.querySelectorAll('.patient-records-table [data-patient-view]').length === 3 && !document.querySelector('.patient-records-table [data-patient-edit]'), "Exactly one View action per patient");
        document.querySelector('[data-patient-view="PAT-TEST-001"]').click();
        check(document.querySelector("#pageContent").textContent.includes("Synthetic Patient One"), "Patient detail must open without a visit date");
        check(!/Blood Type|Consultation History|Prescriptions|Lab Results/.test(document.querySelector('#pageContent').textContent), "Legacy clinical panels are hidden, not deleted");
        const patientInfo = document.querySelector('#pageContent .patient-record-detail');
        check(patientInfo.textContent.includes('Patient Information') && !patientInfo.querySelector('.summary-split').textContent.includes('Medical Form'), 'Patient Info shows patient information only, without an embedded medical-form summary');
        check(!patientInfo.querySelector('.summary-split').textContent.includes('Student Medical & Physical Examination'), 'The medical form title stays outside Patient Info');
        const patientInfoBlock = patientInfo.querySelector('.patient-information-card');
        const patientInfoStyle = getComputedStyle(patientInfoBlock);
        check(patientInfoBlock && patientInfoStyle.borderStyle !== 'none' && patientInfoStyle.boxShadow !== 'none' && patientInfoStyle.backgroundColor !== 'rgba(0, 0, 0, 0)', 'The right-side Patient Information panel has a mint fill, border, and soft shadow');
        check(getComputedStyle(patientInfo.querySelector('.patient-information-card > .card-body')).paddingRight === '0px', 'The mint panel fills the right side without an inner white gutter');
        document.querySelector('[data-detail-filter="medical_forms"]').click();
        check(document.querySelector('#pageContent .patient-detail-tabs [data-detail-filter="medical_forms"]').textContent === 'Medical Form', 'The Patient Records form tab is labeled Medical Form');
        check(document.querySelector('#pageContent .patient-background-records .smpe-patient-cards h3')?.textContent === 'STUDENT MEDICAL & PHYSICAL EXAMINATION', 'The submitted-form card uses its full uppercase examination name');
        check(!document.querySelector('.patient-form-type') && document.querySelector('.patient-background-records [data-smpe-open]').textContent === 'View Form', 'Form cards replace acronym badges and actions with the full heading and View Form');
        const medicalFormCard = document.querySelector('#pageContent .patient-background-records .smpe-patient-cards .card');
        const medicalFormStyle = getComputedStyle(medicalFormCard);
        const whiteProbe = document.createElement('div'); whiteProbe.style.backgroundColor = 'var(--white)'; document.body.append(whiteProbe);
        const expectedFormBackground = getComputedStyle(whiteProbe).backgroundColor; whiteProbe.remove();
        check(medicalFormCard && medicalFormStyle.borderStyle !== 'none' && medicalFormStyle.boxShadow !== 'none' && medicalFormStyle.backgroundColor === expectedFormBackground, 'Medical-form cards use a white background with a subtle border and shadow');
        document.querySelector('[data-detail-filter="info"]').click();
        document.querySelector('[data-back-list]').click();
        clickRecords();
        document.querySelector('[data-medical-records-view="approval"]').click();
        check(document.querySelector("#pageContent .smpe-directory"), "SMPE Approval directory must open from the sidebar");
        check(document.querySelector('.page-heading h1').textContent === 'Patient Approval' && document.querySelector('.records-subnav [data-medical-records-view="approval"].active'), "Patient Approval sets its heading and sidebar selection");
        checkRecordSelection('approval');
        check(!/Showing \d+ form versions?/.test(document.querySelector('#pageContent').textContent), "Approval has no redundant form-version text");
        document.querySelector('[data-smpe-open="synthetic-smpe"]').click();
        check(document.querySelectorAll(".smpe-accessible-history li").length === 25 && document.querySelectorAll('.smpe-paper').length === 1, "Real integrated form must open with all 25 answers");
        check(document.querySelector('[data-smpe-back]')?.textContent.trim() === 'Back', 'The form return action is labeled Back');
        check(!document.querySelector('.smpe-history-table, .smpe-form-preview'), 'Old duplicate record layout is removed');
        document.querySelector('[data-smpe-back]').click();
        await new Promise(resolve => setTimeout(resolve, 40));
        const historyToggle = document.querySelector('#medicalRecordsMenu [data-medical-records-view="history"]');
        check(historyToggle, 'Patient History is available in the sidebar');
        historyToggle.click();
        check(document.querySelector("#pageContent").textContent.includes("No matching SMAPE forms."), "History empty state must open");
        check(document.querySelector('.page-heading h1').textContent === 'Patient History' && document.querySelector('.records-subnav [data-medical-records-view="history"].active'), "History selects its own workspace section");
        checkRecordSelection('history');
        check(!/Showing \d+ form versions?/.test(document.querySelector('#pageContent').textContent), "History has no redundant form-version text");
        clickPatientRecords();
      }
      data.appointments = [
        { id:'home-test',userId:patient.userId,visitType:'home_service',serviceName:'Fictional home service',date:'2026-10-20',time:'09:00',status:'pending' },
        { id:'clinic-test',userId:patient.userId,bookingSource:'mobile',visitType:'clinic',serviceName:'Clinic-only booking',status:'pending' },
        { id:'other-test',userId:'another-patient',visitType:'home_service',serviceName:'Other private booking',status:'pending' },
      ];
      document.querySelector('[data-patient-view="PAT-TEST-001"]').click();
      check(!document.querySelector('[data-detail-filter="home_service"]') && document.querySelector('#pageContent').textContent.includes('Patient Information') && !document.querySelector('#pageContent .summary-split').textContent.includes('Medical Form'), 'Patient Info contains only patient information without appointment, queue, or medical-form summary');
      check(data.appointments.length === 3 && !/Home-service Appointments|Queue Visits|Fictional home service|Clinic-only booking|Other private booking/.test(document.querySelector('#pageContent').textContent), 'Existing appointment data stays stored but is not exposed in Patient Records');
      document.querySelector('[data-back-list]').click();
      const savedPatients = data.patients;
      data.patients = Array.from({length:36},(_,i)=>({...patient,id:'PAT-SCROLL-'+i,email:'synthetic.'+i+'@example.test',name:'Synthetic patient '+i}));
      render();
      const scroller = document.querySelector('.patient-records-scroll');
      check(scroller.scrollHeight > scroller.clientHeight, 'The directory scrolls vertically instead of stretching the whole workspace');
      scroller.scrollTop = 100; check(scroller.scrollTop > 0,'Patient directory scrollbar moves');
      check(getComputedStyle(document.querySelector('.patient-records-table th')).position === 'sticky','Directory headings remain visible');
      check(document.querySelector('.patient-record-view').getBoundingClientRect().height === 32,'View button has the System Logs size');
      data.patients = savedPatients;
      data.patients = []; data.medicalRecords = []; state.page = "inventory"; render(); clickPatientRecords();
      check(document.querySelector("#pageContent").textContent.includes("No matching patient records."), "Empty directory must open");
      data.patients = [{ ...patient, last: "2026-10-13" }]; render();
      check(document.querySelector('.patient-records-table').textContent.includes('synthetic@example.test'), "Patient email remains visible instead of a visit date");
      // Exercise the real Firebase read/mapping/apply/render path, not a stub
      // loadClinicData result. All fetches stay inside this synthetic fixture.
      const root = {
        users: { synthetic_admin: { role: "admin", name: "Synthetic Admin", active: true, publicId: "ADM-TEST" },
          "synthetic-one": { role: "patient", name: "Synthetic Patient One", active: true, publicId: patient.id } },
        patientProfiles: { "synthetic-one": { userId: "synthetic-one", fullName: "Synthetic Patient One", birthDate: "2008-10-13" } },
        medicalRecords: { canonical_smpe: { id: "different_embedded_id", userId: "synthetic-one", recordType: "patient_medical_record", patientSubmitted: true,
          medicalRecordId: "SMPE-REFRESH-TEST", status: "Pending Review", revision: 1, submittedAt: "2026-10-13T04:00:00Z", recordedAt: "2026-10-13T04:00:00Z",
          personalBackground: { firstName: "Synthetic", lastName: "Patient", sex: "Female" }, medicalHistory: {}, medicalHistoryDetails: {}, physicalAssessment: {} } },
      };
      const fetched = [];
      window.fetch = async (url, options = {}) => {
        const parsed = new URL(url);
        check(parsed.pathname.endsWith(".json") && (!options.method || options.method === "GET"), "Fixture permits RTDB reads only");
        const key = parsed.pathname.slice(1, -5); fetched.push(key);
        return new Response(JSON.stringify(root[key] || null), { status: 200, headers: { "Content-Type": "application/json" } });
      };
      Object.assign(state, { page: "records", subview: "list", role: "admin", medicalRecordsView: "approval", pendingRemoteData: null,
        remoteLoading: false, remoteSaving: false, localChangesPending: false, formDirty: false, firebaseQuotaUntil: 0,
        firebase: { uid: "synthetic_admin", idToken: "synthetic-token", refreshToken: "synthetic-refresh", expiresAt: Date.now() + 3600000,
          desktopTwoFactor: true, desktopDeviceId: "synthetic-device", desktopSessionId: "synthetic-session", role: "admin" } });
      persistFirebaseSession(state.firebase);
      state.medicalRecordsView = "approval";
      AlphaFirebase.resetClinicCache();
      check(await loadFirebaseData({ renderAfter: true }), "Real remote refresh must apply");
      check(document.querySelector('[data-smpe-open="canonical_smpe"]'), "Refresh preserves canonical record key");
      document.querySelector('[data-smpe-open="canonical_smpe"]').click();
      check(state.smpeSelection.key === "canonical_smpe", "Refreshed form opens correctly");
      document.querySelector('[data-smpe-back]').click();
      root.medicalRecords.canonical_smpe.revision = 2;
      root.medicalRecords.canonical_smpe.personalBackground.firstName = "Updated";
      check(!document.querySelector("[data-smpe-refresh]"), "SMPE refresh remains automatic, without a manual Refresh button");
      AlphaFirebase.invalidateClinicData(["medicalRecords", "notifications", "patientProfiles", "users"]);
      check(await loadFirebaseData({ renderAfter: true }), "Automatic refresh data path must apply");
      check(!state.remoteLoading && data.medicalRecords[0].revision === 2, "Background refresh receives latest revision");
      check(document.querySelector('[data-smpe-open="canonical_smpe"]'), "Form stays clickable after refresh");
      document.querySelector('[data-nav="patient-records"]').click();
      document.querySelector('[data-patient-view="PAT-TEST-001"]').click();
      root.users = { synthetic_admin: root.users.synthetic_admin }; root.patientProfiles = {}; root.medicalRecords = {};
      check(await loadFirebaseData({ renderAfter: true }), "Patient removal refresh must apply safely");
      check(document.querySelector("#pageContent").textContent.includes("no longer available"), "Missing patient gets a safe unavailable state");
      document.querySelector("[data-back-list]").click();
      check(document.querySelector("#pageContent").textContent.includes("No matching patient records."), "Missing patient can return to the working directory");
      root.users["synthetic-one"] = { role: "patient", name: "Synthetic Patient One", active: true, publicId: patient.id };
      root.patientProfiles["synthetic-one"] = { userId: "synthetic-one", fullName: "Synthetic Patient One" };
      root.medicalRecords.canonical_smpe = { id: "different_embedded_id", userId: "synthetic-one", recordType: "patient_medical_record", patientSubmitted: true,
        medicalRecordId: "SMPE-REFRESH-TEST", status: "Pending Review", revision: 2, submittedAt: "2026-10-13T04:00:00Z", recordedAt: "2026-10-13T04:00:00Z",
        personalBackground: { firstName: "Updated", lastName: "Patient" }, medicalHistory: {}, medicalHistoryDetails: {}, physicalAssessment: {} };
      check(await loadFirebaseData({ renderAfter: true }), "A recovered patient/form becomes available again");
      state.page = "records"; state.medicalRecordsView = "approval"; render();
      persistFirebaseSession(state.firebase); persistAppSession("admin"); startDesktopIdleTimer({ verified: true }); persistViewState(); saveLocalData();
      state.firebase = null; clearTimeout(realtimeRefreshTimer); realtimeRefreshTimer = null;
      check(fetched.includes("medicalRecords"), "Refresh actually reads medical records");
      await new Promise(resolve => setTimeout(resolve, 40));
      check(errors.length === 0, "Navigation must not emit renderer errors: " + errors.join("; "));
      return { roles: ["staff", "admin"], missingDatePatients: 3, smpeQuestions: 25, rendererErrors: errors.length };
    }).toString() + ")()");
    assert.equal(result.rendererErrors, 0);
    assert.deepEqual(result.roles, ["staff", "admin"]);
    // Actual F5/Ctrl+R equivalent: no script/function reconstruction. The fake
    // persisted session and data belong only to this in-memory test partition.
    await new Promise((resolve, reject) => {
      win.webContents.once("did-finish-load", resolve);
      win.webContents.once("did-fail-load", (_, code, description, url, mainFrame) => { if (mainFrame) reject(new Error(description)); });
      win.webContents.reload();
    });
    const reloaded = await win.webContents.executeJavaScript("(" + (async function () {
      const check = (condition, message) => { if (!condition) throw new Error(message); };
      document.querySelector("#introSplash")?.remove();
      check(state.screen === "app" && state.page === "records", "Reload must restore the Medical Records workspace");
      check(document.querySelector(".page-heading h1")?.textContent === "Patient Approval", "Reload restores the selected section heading");
      check(data.medicalRecords[0]?.recordKey === "canonical_smpe", "Reload keeps cached canonical record keys");
      check(state.medicalRecordsView === "approval" && document.querySelector('[data-medical-records-view="approval"]').classList.contains("active"), "F5 restores the selected SMPE section");
      const parent = document.querySelector('[data-nav="records"]');
      check(!parent.classList.contains('active') && getComputedStyle(parent).backgroundColor === 'rgba(0, 0, 0, 0)', 'Reload does not restore a parent highlight');
      check(data.patients[0]?.userId === "synthetic-one", "Reload keeps the correct account's patient directory too");
      check(document.querySelector('[data-smpe-open="canonical_smpe"]'), "Cached form remains clickable while reconnection is unavailable");
      document.querySelector('[data-smpe-open="canonical_smpe"]').click();
      check(document.querySelectorAll(".smpe-accessible-history li").length === 25 && document.querySelector('.smpe-paper'), "Cached integrated SMPE view opens after reload");
      check(document.querySelector("#pageContent").textContent.includes("Updated"), "Reload uses the latest cached answers");
      document.querySelector("[data-smpe-back]").click();
      await new Promise(resolve => setTimeout(resolve, 40));
      const cachedHistoryToggle = document.querySelector('#medicalRecordsMenu [data-medical-records-view="history"]');
      check(cachedHistoryToggle, 'Cached Patient History remains available in the sidebar');
      cachedHistoryToggle.click();
      state.firebase = null; stopRealtimeSync();
      return { page: state.page, cachedRecord: data.medicalRecords[0].recordKey };
    }).toString() + ")()");
    assert.deepEqual(reloaded, { page: "records", cachedRecord: "canonical_smpe" });
    await new Promise(resolve => { win.webContents.once("did-finish-load", resolve); win.webContents.reload(); });
    assert.equal(await win.webContents.executeJavaScript("state.screen === 'app' && state.page === 'records' && state.medicalRecordsView === 'history' && Boolean(document.querySelector('#medicalRecordsMenu [data-medical-records-view=\"history\"].active'))"), true, "A second F5 restores Patient History");
    await win.webContents.executeJavaScript("document.querySelector('#introSplash')?.remove(); state.firebase=null; stopRealtimeSync();");
    const output = path.join(__dirname, "../out/records-navigation-qa");
    fs.mkdirSync(output, { recursive: true });
    await win.webContents.executeJavaScript("new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve)))");
    await win.webContents.capturePage();
    await win.webContents.executeJavaScript("new Promise(resolve=>setTimeout(resolve,80))");
    fs.writeFileSync(path.join(output, "medical-records.png"), (await win.webContents.capturePage()).toPNG());
    await win.webContents.executeJavaScript(`(() => {
      Object.assign(state,{screen:'app',page:'records',subview:'list',medicalRecordsView:'patients',search:'',filter:'info',selectedId:'PAT-QA-0',firebase:null});
      data.patients=Array.from({length:32},(_,i)=>({id:'PAT-QA-'+i,userId:'patient-qa-'+i,name:i?'Synthetic Patient '+i:'Fictional Patient With Long Name',age:AlphaFirebase.patientAgeFromBirthDate('2004-10-21'),sex:'Female',contact:'09990000000',email:'synthetic.patient.'+i+'@example.test',address:'Fictional address for UI testing only',birthdate:'2004-10-21',status:'active'}));
      data.medicalRecords=[{id:'qa-smpe',recordKey:'qa-smpe',userId:'patient-qa-0',patientSubmitted:true,recordType:'patient_medical_record',revision:1,status:'Pending Review',submittedAt:'2026-10-20T01:00:00Z'}];
      data.appointments=[{id:'qa-home',userId:'patient-qa-0',visitType:'home_service',serviceName:'Fictional home service',date:'2026-10-20',time:'09:00',status:'pending'}];
      render();
    })()`);
    for (const width of [1280,860,390]) for (const theme of ['light','dark']) {
      win.setSize(width,940);
      for (const subview of ['list','detail']) {
        await win.webContents.executeJavaScript('document.documentElement.dataset.theme='+JSON.stringify(theme)+';state.subview='+JSON.stringify(subview)+';state.filter="info";renderAtWorkspaceTop();');
        await win.webContents.executeJavaScript('new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve)))');
        assert.equal(await win.webContents.executeJavaScript('Boolean(document.querySelector(".patient-record-detail"))'),subview==='detail','Correct patient subview is rendered before capture');
        if(subview==='detail' && width<=640) assert.equal(await win.webContents.executeJavaScript('[...document.querySelectorAll(".patient-record-detail .info-row > span")].every(label => label.nextElementSibling.getBoundingClientRect().top-label.getBoundingClientRect().bottom<=8)'),true,'Stacked mobile labels have a small even gap, not a fixed-height spacer');
        assert.equal(await win.webContents.executeJavaScript('document.documentElement.scrollWidth>innerWidth'),false,'Patient '+subview+' outer overflow at '+width+' '+theme);
        await win.webContents.capturePage();
        await win.webContents.executeJavaScript('new Promise(resolve=>setTimeout(resolve,80))');
        fs.writeFileSync(path.join(output, 'patient-'+subview+'-'+width+'-'+theme+'.png'),(await win.webContents.capturePage()).toPNG());
      }
      for (const view of ['approval', 'history', 'mape', 'mape_history']) {
        const toolbarFits = await win.webContents.executeJavaScript('(() => { state.page="records";state.subview="list";state.medicalRecordsView='+JSON.stringify(view)+';renderAtWorkspaceTop();const toolbar=document.querySelector("#pageContent .toolbar"),search=toolbar.querySelector(".search-box"),action=toolbar.querySelector("[data-patient-add], [data-smpe-date-filter]");const frame=toolbar.getBoundingClientRect(),input=search.getBoundingClientRect(),style=getComputedStyle(toolbar),rightPadding=parseFloat(style.paddingRight);const edge=action?Math.max(input.right,action.getBoundingClientRect().right):input.right;return input.width>0 && frame.width<=document.querySelector("#pageContent").clientWidth && frame.right-edge<=rightPadding+2 && input.left>=frame.left && input.right<=frame.right;})()');
        assert.equal(toolbarFits,true,view+' search toolbar fits its controls without excess right space at '+width+' '+theme);
        const selectedSectionOnly = await win.webContents.executeJavaScript('(() => { syncWorkspaceSidebar(); const parent=document.querySelector("[data-nav=records]"),style=getComputedStyle(parent),children=document.querySelectorAll(".records-subnav .active"),selected=state.medicalRecordsView==="history"?"approval":state.medicalRecordsView==="mape_history"?"mape":state.medicalRecordsView; return !parent.classList.contains("active") && style.backgroundColor==="rgba(0, 0, 0, 0)" && style.boxShadow==="none" && children.length===1 && children[0].dataset.medicalRecordsView===selected && getComputedStyle(children[0]).backgroundColor!==style.backgroundColor; })()');
        assert.equal(selectedSectionOnly,true,'Only '+view+' is highlighted, with a neutral parent, at '+width+' '+theme);
      }
      for (const mode of ['add', 'edit']) {
        const layout = await win.webContents.executeJavaScript('(' + (async function (mode) {
          Object.assign(state, { page: 'patient-records', medicalRecordsView: 'patients', subview: mode, selectedId: mode === 'edit' ? 'PAT-QA-0' : null, formDirty: false });
          renderAtWorkspaceTop();
          await new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)));
          const form = document.querySelector('#patientForm'), name = form.elements.name;
          const fields = [...form.querySelectorAll('.account-floating-field')];
          // The shared Update Profile styling is the exact visual reference.
          const reference = document.createElement('form'); reference.id = 'profileForm';
          reference.style.cssText = 'position:absolute;left:-2000px;top:0;width:' + name.getBoundingClientRect().width + 'px';
          reference.innerHTML = '<div class="form-group account-floating-field"><input value="Reference" placeholder=" "><label>Full Name</label></div>';
          document.querySelector('#pageContent').append(reference);
          const inputStyle = getComputedStyle(name), expectedStyle = getComputedStyle(reference.querySelector('input'));
          const comparedStyles = ['height', 'paddingTop', 'paddingBottom', 'borderRadius', 'borderTopColor', 'backgroundColor', 'fontSize'];
          const differences = comparedStyles.filter(key => inputStyle[key] !== expectedStyle[key]).map(key => key + ': ' + inputStyle[key] + ' / ' + expectedStyle[key]);
          if (differences.length) throw new Error('Patient/Profile differences: ' + differences.join('; '));
          const matchesProfile = differences.length === 0;
          reference.remove();
          const results = { matchesProfile, labelsInside: fields.length === 6 && fields.every(field => {
            const control = field.querySelector('input,select'), label = field.querySelector('label');
            const box = control.getBoundingClientRect(), text = label.getBoundingClientRect();
            return label.control === control && text.left > box.left && text.right < box.right && text.top > box.top && text.bottom < box.bottom && box.height === 60;
          }), noOverflow: document.documentElement.scrollWidth <= innerWidth,
            savedValues: name.value === (mode === 'edit' ? data.patients[0].name : ''),
            evenRows: [...form.querySelectorAll('.form-row')].every(row => {
              const [first, second] = [...row.querySelectorAll('input,select')].map(control => control.getBoundingClientRect());
              return Math.abs(first.width - second.width) < 1 && (getComputedStyle(row).gridTemplateColumns.split(' ').length === 1 || Math.abs(first.top - second.top) < 1);
            }) };
          // Hidden Electron windows do not match :focus; exercise the same
          // floated-label state by typing, without saving any patient data.
          const originalName = name.value;
          name.value = 'Synthetic patient draft'; name.dispatchEvent(new Event('input', { bubbles: true }));
          await new Promise(resolve => setTimeout(resolve, 220));
          const label = name.nextElementSibling.getBoundingClientRect(), control = name.getBoundingClientRect();
          results.filledLabelFits = label.top > control.top && label.bottom <= control.top + 24.1;
          results.unsavedDataUntouched = data.patients[0].name !== name.value;
          name.value = originalName; name.dispatchEvent(new Event('input', { bubbles: true }));
          await new Promise(resolve => setTimeout(resolve, 220));
          return results;
        }).toString() + ')(' + JSON.stringify(mode) + ')');
        for (const [check, okay] of Object.entries(layout)) assert.equal(okay, true, 'Patient ' + mode + ' ' + check + ' at ' + width + ' ' + theme);
        fs.writeFileSync(path.join(output, 'patient-form-' + mode + '-' + width + '-' + theme + '.png'), (await win.webContents.capturePage()).toPNG());
      }
      for (const [menu, section, page] of [['records', '[data-medical-records-view="approval"]', 'records'], ['access', '[data-access-view="accounts"]', 'accounts']]) {
        const selectedChildOnly = await win.webContents.executeJavaScript('(' + (function ({ menu, section, page }) {
          Object.assign(state, { page: 'inventory', subview: 'list', formDirty: false, recordsMenuOpen: false, appointmentsMenuOpen: false, queueMenuOpen: false, accessMenuOpen: false });
          renderAtWorkspaceTop();
          const parentSelector = '.nav-list [data-nav="' + menu + '"]', content = document.querySelector('#pageContent');
          const neutral = () => [...document.querySelectorAll('.nav-list [data-nav][aria-expanded]')].every(button => {
            const style = getComputedStyle(button);
            return !button.classList.contains('active') && style.backgroundColor === 'rgba(0, 0, 0, 0)' && style.boxShadow === 'none';
          });
          document.querySelector(parentSelector).click();
          if (state.page !== 'inventory' || document.querySelector('#pageContent') !== content || !neutral()) return false;
          const child = document.querySelector('.nav-list ' + section);
          if (!child || child.classList.contains('active') || getComputedStyle(child.parentElement).display === 'none') return false;
          child.click();
          const currentChild = document.querySelector('.nav-list ' + section), pageContent = document.querySelector('#pageContent');
          if (state.page !== page || !currentChild.classList.contains('active') || currentChild.parentElement.querySelectorAll('.active').length !== 1 || !neutral()) return false;
          document.querySelector(parentSelector).click();
          if (document.querySelector(parentSelector).getAttribute('aria-expanded') !== 'false' || document.querySelector('#pageContent') !== pageContent || state.page !== page || !neutral()) return false;
          document.querySelector(parentSelector).click();
          return document.querySelector(parentSelector).getAttribute('aria-expanded') === 'true' && document.querySelector('#pageContent') === pageContent && currentChild.classList.contains('active') && neutral();
        }).toString() + ')(' + JSON.stringify({ menu, section, page }) + ')');
        assert.equal(selectedChildOnly, true, menu + ' opens options first and highlights only the selected child at ' + width + ' ' + theme);
        if (width === 1280 && theme === 'light') fs.writeFileSync(path.join(output, 'menu-' + menu + '.png'), (await win.webContents.capturePage()).toPNG());
      }
      await win.webContents.executeJavaScript('Object.assign(state,{page:"patient-records",medicalRecordsView:"patients",subview:"list",filter:"info",selectedId:"PAT-QA-0",formDirty:false,recordsMenuOpen:false,appointmentsMenuOpen:false,queueMenuOpen:false,accessMenuOpen:false});');
    }
    await win.webContents.executeJavaScript('(' + (function () {
      const checkClosed = () => {
        const menu = document.querySelector('.nav-list [data-nav="access"]');
        if (state.page !== 'access' || !document.querySelector('#profileForm') || state.accessMenuOpen || menu.getAttribute('aria-expanded') !== 'false' || getComputedStyle(document.querySelector('.access-subnav')).display !== 'none' || document.querySelector('.access-subnav .active')) throw Error('My Profile must keep User Accounts closed and unselected');
      };
      Object.assign(state, { role: 'admin', page: 'accounts', filter: 'all', subview: 'list', formDirty: false, accessMenuOpen: true, profileOpen: false });
      renderAtWorkspaceTop();
      document.querySelector('[data-profile-toggle]').click();
      document.querySelector('[data-profile]').click();
      checkClosed();
      renderShell(); checkClosed();
      state.accessMenuOpen = true; syncWorkspaceSidebar();
      openAccountAccess('profile'); checkClosed();
      persistViewState();
    }).toString() + ')()');
    await new Promise(resolve => { win.webContents.once('did-finish-load', resolve); win.webContents.reload(); });
    assert.equal(await win.webContents.executeJavaScript("state.screen === 'app' && state.page === 'access' && !state.accessMenuOpen && Boolean(document.querySelector('#profileForm')) && document.querySelector('.nav-list [data-nav=\"access\"]').getAttribute('aria-expanded') === 'false' && !document.querySelector('.access-subnav.open')"), true, 'Reloading My Profile keeps User Accounts closed');
    await win.webContents.executeJavaScript('state.firebase=null;stopRealtimeSync();clearTimeout(formDraftSaveTimer);formDraftSaveTimer=null;state.formDirty=false;clearVisibleFormDrafts();');
    safeWrite(1, [
      'PASS: Medical Records, Medicines & Supplies and Account Access toggle options without navigating; only selected children are highlighted, including sync, reload, both roles, and light/dark layouts.',
      'PASS: Patient Add/Update fields match Update Profile, labels stay inside their boxes, saved values remain accurate, and Cancel/validation work in light/dark responsive layouts.',
      'PASS: Patient directory scroll, sticky headers, single 32px View actions, own home-service history, and six light/dark responsive layouts.',
      'PASS: Real Medical Records navigation, automatic refresh reads/latest revisions, missing-patient recovery, and full window reload with cached clickable SMPE forms. No live data/network used.',
      'PASS: My Profile keeps User Accounts closed after the topbar click, direct navigation, rerender and window reload.',
    ].join('\n') + '\n');
  } finally { if (!win.isDestroyed()) win.destroy(); }
}).then(() => app.quit()).catch(error => { console.error(error); app.exit(1); });
