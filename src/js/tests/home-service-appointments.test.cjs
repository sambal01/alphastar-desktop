const test = require('node:test'), assert = require('node:assert/strict');
const fs = require('node:fs'), path = require('node:path'), vm = require('node:vm');
const source = fs.readFileSync(path.join(__dirname, '../../app.js'), 'utf8');
const expectedOffers = [
  { id: 'vaccination_services', name: 'Vaccination Services' },
  { id: 'check_up_bata_matanda', name: 'Check-Up Bata-Matanda' },
  { id: 'anti_rabies_vaccine', name: 'Anti-Rabies Vaccine' },
  { id: 'anti_tetanus_toxoid', name: 'Anti-Tetanus Toxoid' },
];
function functionSource(name) {
  const matches = [...source.matchAll(new RegExp('^(?:async )?function ' + name + '\\(', 'gm'))];
  assert.ok(matches.length, name);
  const remaining = source.slice(matches.at(-1).index); return remaining.slice(0, remaining.indexOf('\n}') + 2);
}
function fixture() {
  let modal;
  const context = vm.createContext({
    AlphaHistoryActivity: require('../history-activity'),
    state: { role: 'admin', page: 'appointments', appointmentView: 'mobile', appointmentListView: 'ongoing', appointmentServiceFilter: 'all', appointmentDateMode: 'all', appointmentStatusFilter: 'all', appointmentDoctorFilter: 'all', search: '', firebase: { uid: 'synthetic-admin' } },
    data: { appointments: [], services: [], patients: [], staff: [] }, todayISO: '2026-10-21',
    esc: value => String(value ?? '').replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('"', '&quot;'),
    initials: () => 'SP', cap: String, fmtDate: String, fmtDateTime: String,
    metric: (_, count, label) => `<div>${label}: ${count}</div>`, statusBadge: String,
    currentDesktopSession: () => ({}), appointmentEndHasPassed: () => false,
    showModal: value => { modal = value; }, toast() {},
  });
  vm.runInContext(source.match(/const mobileHomeServiceOffers = \[[\s\S]*?\n\];/)[0] + '\nthis.offers = mobileHomeServiceOffers;', context);
  vm.runInContext(source.slice(source.indexOf('const formatClockTime ='), source.indexOf('const compactDateLabel =')), context);
  for (const name of ['normalizeAppointmentStatus', 'appointmentStatus', 'appointmentStatusBadge', 'normalizeBookingSource', 'bookingSourceConfig', 'bookingSourceForAppointment', 'bookingSourceBadge', 'isHomeServiceAppointment', 'appointmentSourceMatchesView', 'appointmentServiceName', 'isAppointmentHistoryEntry', 'appointmentPatientDisplay', 'appointmentSearchText', 'appointmentFilteredRows', 'appointmentQuickFilterMatch', 'appointmentBookedDate', 'homeServiceOfferCatalog', 'homeServiceFilterNames', 'homeServiceOffersMarkup', 'bookingScheduleState', 'bookingScheduleKey', 'serviceSlotScheduleForm', 'bookingScheduleToday', 'appointmentViewOptions', 'renderAppointments', 'appointmentStartTime', 'appointmentEndTime', 'normalizeClockInput', 'appointmentTimeSlotLabel', 'appointmentModalActions', 'appointmentDetailsDialog', 'infoBlock', 'infoRow']) vm.runInContext(functionSource(name), context);
  vm.runInContext(functionSource('homeAppointmentActionOptions'), context);
  vm.runInContext(functionSource('appointmentRecordTimestamp'), context);
  vm.runInContext(functionSource('bookingScheduleCalendarMarkup'), context);
  vm.runInContext(functionSource('workspacePageMeta'), context);
  for (const name of ['appointmentHistoryRows', 'appointmentHistoryExportPayload', 'syncAppointmentHistoryExportControls', 'exportAppointmentHistory']) vm.runInContext(functionSource(name), context);
  return { context, data: context.data, state: context.state, modal: () => modal };
}
function booking(id, serviceName = 'Vaccination Services', extra = {}) {
  return { id, userId: 'synthetic-patient', patientName: 'Synthetic Patient', patientNo: 'PAT-TEST', bookingSource: 'mobile', serviceName, status: 'pending', date: '2026-10-21', startTime: '09:00', endTime: '10:00', ...extra };
}

test('home-service Manage uses Approve then Complete Appointment, with no clinic check-in, start or History button', () => {
  const f = fixture();
  for (const role of ['admin', 'staff']) {
    f.state.role = role;
    for (const [status, action] of [['pending','approve'], ['approved','complete'], ['checked_in','complete'], ['in_progress','complete'], ['reschedule_requested','approve']]) {
      const row = booking('home', undefined, { status }); f.data.appointments = [row];
      f.context.appointmentDetailsDialog('home');
      assert.match(f.modal().className, /home-appointment-manage-modal/);
      assert.match(f.modal().footer, new RegExp('data-home-appointment-action="'+action+'"'));
      assert.doesNotMatch(f.modal().footer, /data-appointment-history|Start Service|Check In|fa-solid/);
      assert.match(f.modal().footer, /queue-modal-footer-actions/);
      if (['approved','checked_in'].includes(status)) assert.match(f.modal().body, /approved/);
    }
    for (const status of ['completed','cancelled','expired']) assert.equal(f.context.appointmentModalActions(booking('final', undefined, { status })), '');
  }
  f.state.role = 'patient'; assert.equal(f.context.appointmentModalActions(booking('home')), '');
  f.state.role = 'staff';
  assert.match(f.context.appointmentModalActions(booking('clinic', undefined, { bookingSource:'desktop',status:'checked_in' })), /Start Service/);
});

test('Contact uses the displayed patient details, escapes saved text and delegates inside Manage without replacing it', () => {
  const f=fixture(); let nested=null;
  f.context.modalRoot={querySelector:()=>null};
  f.context.beginAppointmentContact=(id,content)=>{nested={id,...content};return false;};
  vm.runInContext(functionSource('contactPatientDialog'),f.context);
  // Contact is available after approval, not on a pending request.
  f.data.appointments=[booking('contact',undefined,{status:'scheduled',notes:'<img src=x onerror=alert(1)>',patientName:'<Synthetic>'})];
  f.context.contactPatientDialog('contact');
  assert.equal(f.modal().title,'Contact &lt;Synthetic>');
  assert.match(f.modal().body,/&lt;img/);assert.doesNotMatch(f.modal().body,/<img/);
  assert.doesNotMatch(f.modal().footer,/<a\b/);
  f.data.patients=[{userId:'synthetic-patient',name:'Linked Synthetic',email:'linked@example.invalid',contact:'Synthetic phone'}];
  f.context.modalRoot.querySelector=()=>({});
  const original=f.modal();assert.equal(f.context.contactPatientDialog('contact'),false);
  assert.equal(f.modal(),original);assert.equal(nested.id,'contact');
  assert.equal(nested.title,'Contact Linked Synthetic');assert.match(nested.body,/linked@example.invalid/);assert.match(nested.links,/tel:Synthetic phone/);
});

test('home-service ongoing rows say Manage and Approved filter includes old checked-in records once', () => {
  const f = fixture(); f.data.appointments = [booking('pending'), booking('approved', undefined, {status:'approved'}), booking('legacy', undefined, {status:'checked_in'})];
  assert.match(f.context.renderAppointments(), />Manage<\/button>/);
  f.state.appointmentStatusFilter = 'scheduled';
  const html = f.context.renderAppointments();
  assert.match(html, /data-appointment-view="approved"/); assert.match(html, /data-appointment-view="legacy"/);
  assert.doesNotMatch(html, /data-appointment-view="pending"/);
  assert.equal((html.match(/>Approved<\/option>/g)||[]).length, 1);
});

test('history details always use Queue Manage styling with a read-only Contact/Cancel footer and truthful recorded fields', () => {
  const f = fixture();
  for (const role of ['admin','staff']) for (const status of ['completed','cancelled','expired','no_show']) for (const bookingSource of ['mobile','mobile_app','desktop','']) {
    Object.assign(f.state,{role,appointmentListView:'history'});
    const row=booking('history-key',undefined,{bookingSource,status,appointmentNumber:'APT-SYNTHETIC',appointmentDate:'2026-09-15',date:'2026-09-14',createdAt:'2026-09-01T02:00:00Z',updatedAt:'2026-09-16T03:00:00Z',notes:'Synthetic notes',cancellationReason:'Synthetic reason'});
    f.data.appointments=[row]; const before=JSON.stringify(row); f.context.appointmentDetailsDialog(row.id);
    const modal=f.modal();
    assert.match(modal.className,/\bappointment-manage-modal\b/); assert.match(modal.className,/appointment-history-detail-modal/);
    assert.match(modal.body,/HISTORY/); assert.match(modal.body,/History record/); assert.match(modal.body,/2026-09-15/);
    assert.doesNotMatch(modal.body,/Clinic team/); assert.match(modal.body,/Not recorded/);
    assert.match(modal.footer,/data-contact-patient="history-key"/); assert.match(modal.footer,/data-close-modal>Cancel/);
    assert.doesNotMatch(modal.footer,/data-appointment-history|data-home-appointment-action|data-appointment-status|data-reschedule|data-cancel-appointment|<i\b|<svg\b/);
    assert.equal(f.state.appointmentDetailView.readOnly,true); assert.equal(JSON.stringify(row),before);
  }
});

test('history timestamps are displayed in Philippine time; missing completion/cancellation dates are never inferred from last update', () => {
  const f=fixture(), timestamp='2026-09-15T00:45:00Z';
  const expected=new Intl.DateTimeFormat('en-PH',{timeZone:'Asia/Manila',dateStyle:'medium',timeStyle:'short',hour12:true}).format(new Date(timestamp));
  assert.equal(f.context.appointmentRecordTimestamp(timestamp),expected);
  for(const value of ['',undefined,null,'invalid',{},'<img src=x onerror=alert(1)>'])assert.equal(f.context.appointmentRecordTimestamp(value),'Not recorded');
  for(const status of ['completed','cancelled','expired']){
    f.data.appointments=[booking('history',undefined,{status,updatedAt:timestamp})];f.context.appointmentDetailsDialog('history');
    const body=f.modal().body;
    assert.match(body,new RegExp((status==='completed'?'Completed':status==='cancelled'?'Cancelled':'Expired')+' on</span><strong>Not recorded'));
    assert.ok(body.includes(expected));
  }
});

test('an explicitly read-only history view never exposes actions even for legacy nonterminal statuses', () => {
  const f=fixture();f.data.appointments=[booking('legacy',undefined,{status:'scheduled'})];
  f.context.appointmentDetailsDialog('legacy',{readOnly:true});
  assert.equal(f.state.appointmentDetailView.readOnly,true);assert.match(f.modal().className,/appointment-history-detail-modal/);
  assert.doesNotMatch(f.modal().footer,/data-home-appointment-action|data-appointment-status/);
});

test('only Home Service History shows the same borderless PDF/Excel export actions as System Logs', () => {
  const f = fixture(); f.data.appointments = [booking('done', undefined, {status:'completed'})];
  assert.doesNotMatch(f.context.renderAppointments(), /data-appointment-history-export/);
  for (const role of ['admin', 'staff']) {
    Object.assign(f.state, {role, appointmentListView:'history'});
    const html = f.context.renderAppointments();
    assert.match(html, /system-logs-export-actions/);assert.match(html, /system-log-export-button/);
    assert.match(html, /data-appointment-history-export="xlsx"/);assert.match(html, /data-appointment-history-export="pdf"/);
    assert.match(html, />Export to Excel<\/span>/);assert.match(html, />Export to PDF<\/span>/);
    assert.ok(html.indexOf('data-appointment-history-export') < html.indexOf('appointment-toolbar'));
  }
  f.state.role='patient';assert.doesNotMatch(f.context.renderAppointments(), /data-appointment-history-export/);
});

test('appointment exports snapshot the same searched, dated, status/service-filtered A-Z history as the table', () => {
  const f=fixture(),c=f.context;f.state.appointmentListView='history';
  f.data.appointments=[booking('z',undefined,{status:'completed',patientName:'Zara Synthetic',date:'2026-10-20'}),booking('a',undefined,{status:'completed',patientName:'Ana Synthetic',date:'2026-10-21',notes:'DO-NOT-EXPORT'}),booking('pending'),booking('website',undefined,{status:'completed',bookingSource:'website'}),booking('cancelled',undefined,{status:'cancelled'}),booking('rabies','Anti-Rabies Vaccine',{status:'completed'})];
  const exported = () => c.appointmentHistoryExportPayload('xlsx');
  assert.deepEqual(Array.from(exported().rows,r=>r.appointmentId),Array.from(c.appointmentHistoryRows(),r=>r.id));
  Object.assign(f.state,{search:'Synthetic',appointmentStatusFilter:'completed',appointmentServiceFilter:'Vaccination Services',appointmentDateMode:'custom_range',appointmentDateFrom:'2026-10-21',appointmentDateTo:'2026-10-21'});
  const p=exported();assert.deepEqual(Array.from(p.rows,r=>r.appointmentId),['a']);
  assert.match(c.renderAppointments(),/data-appointment-view="a"/);assert.doesNotMatch(c.renderAppointments(),/data-appointment-view="z"/);
  assert.equal(p.rows[0].time,'9:00 AM - 10:00 AM');assert.equal(p.rows[0].date,'2026-10-21');assert.equal(p.rows[0].status,'completed');
  assert.deepEqual(Object.keys(p.rows[0]).sort(),['patientName','patientNo','appointmentId','service','date','time','status'].sort());
  assert.doesNotMatch(JSON.stringify(p),/DO-NOT-EXPORT|phone|email|homeServiceAddress/);assert.equal(p.filters.dateFrom,'2026-10-21');
  f.state.search='not found';assert.equal(exported().rows.length,0);assert.match(c.renderAppointments(),/data-appointment-history-export="xlsx" disabled/);
});

test('history exports block unauthorized views/formats, empty rows, missing bridge and duplicate clicks',async()=>{
  const {context:c,state,data}=fixture(),calls=[],notices=[];data.appointments=[booking('done',undefined,{status:'completed'})];
  c.document={querySelectorAll:()=>[]};c.toast=(...args)=>notices.push(args);c.window={desktopBridge:{exportAppointmentHistory:async p=>{calls.push(p);return{canceled:true};}}};
  assert.equal(await c.exportAppointmentHistory('xlsx'),false);state.appointmentListView='history';
  for(const patch of [{role:'patient'},{role:'doctor'},{role:'staff',appointmentView:'slots'},{role:'admin',appointmentView:'mobile',page:'logs'}]){Object.assign(state,patch);assert.equal(await c.exportAppointmentHistory('xlsx'),false);}
  Object.assign(state,{role:'staff',appointmentView:'mobile',page:'appointments'});assert.equal(await c.exportAppointmentHistory('csv'),false);
  state.search='missing';assert.equal(await c.exportAppointmentHistory('xlsx'),false);state.search='';assert.equal(calls.length,0);
  let finish;c.window.desktopBridge.exportAppointmentHistory=p=>{calls.push(p);return new Promise(resolve=>{finish=resolve;});};
  const pending=c.exportAppointmentHistory('xlsx');assert.equal(await c.exportAppointmentHistory('pdf'),false);assert.equal(calls.length,1);
  finish({canceled:true});assert.equal(await pending,false);assert.equal(state.appointmentHistoryExportBusy,'');
  delete c.window.desktopBridge.exportAppointmentHistory;assert.equal(await c.exportAppointmentHistory('pdf'),false);assert.match(notices.at(-1)[0],/Restart/);
});

test('native success, cancellation and errors restore labels; late replies cannot notify a different session',async()=>{
  const {context:c,state,data}=fixture(),notices=[],buttons=['xlsx','pdf'].map(format=>({dataset:{appointmentHistoryExport:format},setAttribute(){},querySelector(){return this.label;},label:{}}));
  data.appointments=[booking('done',undefined,{status:'completed'})];state.appointmentListView='history';c.document={querySelectorAll:()=>buttons};c.toast=(...args)=>notices.push(args);c.window={desktopBridge:{exportAppointmentHistory:async()=>({ok:true,filename:'synthetic.xlsx'})}};
  assert.equal(await c.exportAppointmentHistory('xlsx'),true);assert.match(notices.at(-1)[0],/Excel saved/);assert.equal(buttons[0].label.textContent,'Export to Excel');assert.equal(buttons[1].label.textContent,'Export to PDF');assert.equal(buttons[0].disabled,false);
  c.window.desktopBridge.exportAppointmentHistory=async()=>({ok:false,error:'Synthetic save error'});assert.equal(await c.exportAppointmentHistory('pdf'),false);assert.equal(notices.at(-1)[0],'Synthetic save error');
  let finish;c.window.desktopBridge.exportAppointmentHistory=()=>new Promise(resolve=>{finish=resolve;});const count=notices.length,pending=c.exportAppointmentHistory('pdf');
  assert.equal(buttons[1].label.textContent,'Saving...');assert.equal(buttons[0].disabled,true);state.firebase.uid='other';state.syncGeneration=1;finish({ok:true,filename:'not-shown.pdf'});assert.equal(await pending,false);assert.equal(notices.length,count);assert.equal(state.appointmentHistoryExportBusy,'');
});

test('desktop IDs, service names and order match the four mobile booking offers', () => {
  const f = fixture(); assert.deepEqual(JSON.parse(JSON.stringify(f.context.offers)), expectedOffers);
  const mobileSource = process.env.ALPHASTAR_MOBILE_SOURCE;
  if (mobileSource) {
    const mobile = fs.readFileSync(mobileSource, 'utf8').match(/const patientBookingServices = \[([\s\S]*?)\] as const;/)[1];
    const actual = [...mobile.matchAll(/id: "([^"]+)", name: "([^"]+)"/g)].map(([, id, name]) => ({ id, name }));
    assert.deepEqual(actual, expectedOffers, 'The actual mobile source is the offer contract');
  }
});

test('service names use IDs first, normalize mobile spellings, and preserve legacy offers', () => {
  const { context: c } = fixture();
  assert.equal(c.appointmentServiceName({ serviceIds: ['anti_rabies_vaccine'], serviceName: 'Vaccination Services' }), 'Anti-Rabies Vaccine');
  assert.equal(c.appointmentServiceName({ serviceName: 'anti tetanus toxoid', reason: 'Stale reason' }), 'Anti-Tetanus Toxoid');
  assert.equal(c.appointmentServiceName({ serviceName: 'Older Home Package' }), 'Older Home Package');
  assert.equal(c.appointmentServiceName({}), 'Service not recorded');
});

test('catalog availability follows active mobile records and never guesses when unloaded', () => {
  const f = fixture(); assert.ok(f.context.homeServiceOfferCatalog().every(offer => offer.available === null));
  f.data.services = [
    { service_id: 'vaccination_services', service_name: 'Vaccination Services', status: 'inactive' },
    { service_id: 'renamed-check-up', service_name: 'check up bata matanda', status: 'active' },
    { service_id: 'anti_rabies_vaccine', status: 'active' },
    { service_id: 'ecg', service_name: 'ECG', status: 'active' },
  ];
  assert.deepEqual(Array.from(f.context.homeServiceOfferCatalog(), offer => offer.available), [false, true, true, false]);
  assert.doesNotMatch(f.context.homeServiceOffersMarkup([]), />ECG</);
});

test('home-service lists exclude clinic, website and deleted rows while retaining explicit home visits', () => {
  const { context: c } = fixture();
  for (const row of [booking('mobile'), booking('alias', 'Vaccination Services', { bookingSource: 'mobile_app' }), booking('explicit', 'Vaccination Services', { bookingSource: 'desktop', visitType: 'home_service' }), { id: 'mobile_legacy', serviceName: 'Older Home Package' }]) assert.equal(c.appointmentSourceMatchesView(row, 'mobile'), true);
  for (const row of [booking('website', 'Vaccination Services', { bookingSource: 'website' }), booking('clinic', 'ECG', { bookingSource: 'desktop', visitType: 'clinic' }), booking('removed', 'Vaccination Services', { deletedAt: '2026-10-21' })]) assert.equal(c.appointmentSourceMatchesView(row, 'mobile'), false);
});

test('offer filter lists only the four mobile offers, keeping older bookings available under All and search', () => {
  const f = fixture(); f.data.appointments = [booking('old', 'Older Home Package'), booking('clinic', 'Digital X-Ray', { bookingSource: 'desktop' })];
  assert.deepEqual(Array.from(f.context.homeServiceFilterNames()), expectedOffers.map(offer => offer.name));
  f.state.appointmentServiceFilter = 'Older Home Package';
  assert.match(f.context.renderAppointments(), /data-appointment-view="old"/);
  assert.equal(f.state.appointmentServiceFilter, 'all', 'A saved legacy filter cannot invisibly hide records');
  f.state.search = 'Older Home Package';
  assert.deepEqual(Array.from(f.context.appointmentFilteredRows(), row => row.id), ['old']);
});

test('each of the four offers filters exact bookings in ongoing and history', () => {
  const f = fixture();
  f.data.appointments = expectedOffers.flatMap(offer => [booking(offer.id, offer.name), booking(offer.id + '-done', offer.name, { status: 'completed' })]);
  for (const view of ['ongoing', 'history']) {
    f.state.appointmentListView = view;
    for (const offer of expectedOffers) {
      f.state.appointmentServiceFilter = offer.name;
      const html = f.context.renderAppointments(), select = html.match(/<select id="homeAppointmentServiceFilter"[^>]*>([\s\S]*?)<\/select>/)[1];
      assert.deepEqual([...select.matchAll(/value="([^"]+)"/g)].map(match => match[1]), ['all', ...expectedOffers.map(offer => offer.name)]);
      assert.deepEqual([...html.matchAll(/data-appointment-view="([^"]+)"/g)].map(match => match[1]), [offer.id + (view === 'history' ? '-done' : '')]);
    }
  }
});

test('offer counts distinguish active requests from history and filter cards are only read-only controls', () => {
  const f = fixture(); const rows = [booking('pending'), booking('done', 'Vaccination Services', { status: 'completed' })];
  f.state.appointmentServiceFilter = 'Vaccination Services';
  const html = f.context.homeServiceOffersMarkup(rows), history = f.context.homeServiceOffersMarkup(rows, true);
  assert.match(html, /data-home-service-filter="Vaccination Services" aria-pressed="true"/); assert.match(html, /<span>1 request<\/span>/);
  assert.match(history, /<span>1 past booking<\/span>/); assert.doesNotMatch(html, /data-appointment-status|data-confirm|data-nav/);
});

test('appointment table uses canonical offers, full time ranges, clear search labels and unchanged record IDs', () => {
  const f = fixture(); f.data.appointments = [booking('canonical-rtdb-key', 'Vaccination Services', { reason: 'Stale incorrect reason', time: '09:00' })];
  const html = f.context.renderAppointments();
  assert.equal(f.context.workspacePageMeta()[0], 'Home Service Appointments');
  assert.doesNotMatch(html, /appointment-page-head|Requests from Alphastar Mobile/);
  assert.match(html, /data-appointment-view="canonical-rtdb-key"/); assert.match(html, /9:00 AM - 10:00 AM/);
  assert.doesNotMatch(html, /Stale incorrect reason|Checked-In Patients/);
  assert.match(html, /placeholder="Search patient, appointment ID or service\.\.\."/);
  f.state.search = 'vaccination'; assert.equal(f.context.appointmentFilteredRows().length, 1);
  f.state.appointmentListView = 'history'; assert.equal(f.context.workspacePageMeta()[0], 'Home Service History');
  assert.doesNotMatch(f.context.renderAppointments(), /appointment-page-head|Appointment History|Requests from Alphastar Mobile/);
});

test('slot editor offers only the mobile services and preserves an already-open legacy schedule', () => {
  const f = fixture(); let html = f.context.serviceSlotScheduleForm();
  for (const offer of expectedOffers) assert.ok(html.includes(`value="${offer.name}"`));
  assert.doesNotMatch(html, />Digital X-Ray<|>Complete Laboratory</);
  f.state.bookingSchedule.serviceName = 'Older Home Package'; html = f.context.serviceSlotScheduleForm();
  assert.match(html, /value="Older Home Package" selected/);
  assert.doesNotMatch(html, /card-header|Home-service Appointment Slots|Set mobile booking times and capacity/);
  f.state.appointmentView = 'slots'; assert.equal(f.context.workspacePageMeta()[0], 'Edit Appointment Schedule');
});

test('ongoing and history both remove summary and offer panels without removing the filters or table', () => {
  const f = fixture();
  for (const view of ['ongoing', 'history']) {
    f.state.appointmentListView = view;
    const html = f.context.renderAppointments();
    assert.doesNotMatch(html, /appointment-summary-grid|home-service-offers|Mobile home-service offers|Today's Appointments|Awaiting Approval|Cancelled \/ No Show/);
    assert.match(html, /homeAppointmentSearch/);
    assert.match(html, /home-service-appointments-table/);
  }
});

test('history status filter contains only completed, expired and cancelled plus All statuses', () => {
  const f = fixture(); f.state.appointmentListView = 'history';
  const html = f.context.renderAppointments();
  const select = html.match(/<select id="homeAppointmentStatusFilter"[^>]*>([\s\S]*?)<\/select>/)[1];
  assert.deepEqual([...select.matchAll(/value="([^"]+)"/g)].map(match => match[1]), ['all', 'completed', 'expired', 'cancelled']);
  assert.match(html, /No completed, expired, or cancelled appointments found\./);
});

test('expired bookings are history only, each final status filters correctly, and legacy records are preserved', () => {
  const f = fixture();
  f.data.appointments = ['pending', 'completed', 'expired', 'cancelled', 'no_show'].map(status => booking('record-' + status, 'Vaccination Services', { status }));
  const original = JSON.stringify(f.data.appointments);
  const ids = html => [...html.matchAll(/data-appointment-view="([^"]+)"/g)].map(match => match[1]);
  assert.deepEqual(ids(f.context.renderAppointments()), ['record-pending']);
  f.state.appointmentListView = 'history';
  assert.deepEqual(ids(f.context.renderAppointments()).sort(), ['record-cancelled', 'record-completed', 'record-expired', 'record-no_show']);
  for (const status of ['completed', 'expired', 'cancelled']) {
    f.state.appointmentStatusFilter = status;
    assert.deepEqual(ids(f.context.renderAppointments()), ['record-' + status]);
  }
  assert.equal(JSON.stringify(f.data.appointments), original, 'Rendering and filtering never rewrite saved records');
});

test('switching into history clears incompatible status filters before selecting rows', () => {
  const f = fixture(); f.data.appointments = [booking('expired-record', 'Vaccination Services', { status: 'expired' })];
  f.state.appointmentListView = 'history'; f.state.appointmentStatusFilter = 'pending';
  assert.match(f.context.renderAppointments(), /data-appointment-view="expired-record"/);
  assert.equal(f.state.appointmentStatusFilter, 'all');
  f.state.appointmentStatusFilter = 'expired'; f.state.appointmentListView = 'ongoing';
  f.context.renderAppointments(); assert.equal(f.state.appointmentStatusFilter, 'all');
});

test('each selected appointment section has one top-bar title and an empty subtitle for both roles', () => {
  const f = fixture();
  for (const role of ['admin', 'staff']) {
    f.state.role = role;
    for (const [view, title] of [['mobile', 'Home Service Appointments'], ['history', 'Home Service History'], ...(role === 'admin' ? [['slots', 'Edit Appointment Schedule']] : [])]) {
      f.state.appointmentView = view === 'history' ? 'mobile' : view;
      f.state.appointmentListView = view === 'history' ? 'history' : 'ongoing';
      assert.deepEqual(Array.from(f.context.workspacePageMeta()), [title, '']);
    }
  }
  f.state.role = 'staff'; f.state.appointmentView = 'slots'; f.state.appointmentListView = 'ongoing';
  assert.equal(f.context.workspacePageMeta()[0], 'Home Service Appointments', 'Stale state does not advertise admin-only slots to Staff');
});

test('appointment notices remain available without reinstating a duplicate heading', () => {
  const f = fixture(); f.state.firestoreAppointmentNotice = 2;
  const html = f.context.renderAppointments();
  assert.match(html, /appointment-notice-row/); assert.match(html, /data-clear-appointment-notice/);
  assert.doesNotMatch(html, /appointment-page-head|Requests from Alphastar Mobile/);
  f.state.firestoreAppointmentNotice = 0; assert.doesNotMatch(f.context.renderAppointments(), /appointment-notice-row/);
});

test('home-service detail uses the booked visit address, with linked profile fallback, without changing saved bookings', () => {
  const f = fixture(); f.data.patients = [{ userId: 'synthetic-patient', name: 'Current Patient', id: 'PAT-TEST', address: 'Fictional address' }, { userId: 'other', address: 'Other private address' }];
  const row = booking('key', 'Vaccination Services', { reason: 'Stale reason' }); f.data.appointments = [row];
  f.context.appointmentDetailsDialog('key');
  assert.match(f.modal().body, /Home-service address/); assert.match(f.modal().body, /Fictional address/);
  assert.doesNotMatch(f.modal().body, /Other private address|Stale reason/); assert.equal(row.reason, 'Stale reason');
  row.homeServiceAddress = "Saved home visit address";
  f.context.appointmentDetailsDialog("key");
  assert.match(f.modal().body, /Saved home visit address/);
  assert.doesNotMatch(f.modal().body, /Fictional address|Other private address/);
});

test('markup escapes service and patient data, including older unrecognized service names', () => {
  const f = fixture(); f.data.appointments = [booking('key', '<script>bad</script>', { patientName: '<img src=x onerror=bad()>' })];
  const html = f.context.renderAppointments(); assert.doesNotMatch(html, /<script>|<img src=x/); assert.match(html, /&lt;script>/);
});
