'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),vm=require('node:vm'),Reports=require('../src/js/clinic-reports');
const code=fs.readFileSync(path.join(__dirname,'../src/js/clinic-reports-page.js'),'utf8');
function fixture(role='admin') {
  const calls=[],notices=[],data={patients:[],medicalRecords:[],inventory:[],transactions:[],supplies:[],supplyTransactions:[]};
  const c=vm.createContext({AlphaReports:Reports,AlphaClinical:require('../src/js/clinical-records'),AlphaSmpe:{date:String},navigator:{onLine:true},
    state:{role,page:'reports',firebase:{uid:'synthetic-'+role,idToken:'fake'},syncGeneration:1,clinicReportKind:'daily',clinicReportDate:'2026-10-22'},
    data,esc:value=>String(value).replaceAll('<','&lt;'),renderWorkspacePageInPlace(){calls.push('render');},
    ensureFirebaseSession:async()=>{},firebaseSyncPaused:()=>false,
    loadFirebaseData:async()=>{throw Error('Reports must not depend on the workspace refresh result.');},
    toast:(...args)=>notices.push(args),
    window:{AlphaFirebase:{loadClinicData:async()=>data},desktopBridge:{exportClinicReport:async payload=>{calls.push(payload);return{canceled:true};}}}
  });
  vm.runInContext(code,c);return{c,calls,notices};
}

test('reports use one builder without the duplicate section or printer controls',()=>{
  const {c}=fixture();
  const html=c.renderClinicReports();
  assert.match(html, /class="clinic-report-builder"[\s\S]*data-clinic-report-kind="daily"[\s\S]*data-clinic-report-kind="weekly"[\s\S]*data-clinic-report-kind="monthly"/);
  c.workspaceReportsState().selection='forms';
  const forms=c.renderClinicReports();
  assert.match(forms, /data-workspace-report-filter="forms"[\s\S]*Both Forms[\s\S]*SMAPE only[\s\S]*MAPE only/);
  for(const markup of [html,forms]){
    assert.equal((markup.match(/data-clinic-report-generate/g)||[]).length,1);
    assert.equal((markup.match(/data-clinic-report-export="pdf"/g)||[]).length,1);
    assert.doesNotMatch(markup,/Report sections|data-workspace-report-section|Choose a printer|Refresh Printers|Print All|Download All as PDF/);
  }
});

test('Generate Reports sends an Excel request only for a generated snapshot',async()=>{
  for(const role of ['admin','staff'])for(const kind of ['daily','weekly','monthly']){
    const {c,calls}=fixture(role);c.state.clinicReportKind=kind;
    assert.equal(await c.exportClinicReport('xlsx'),false);
    await c.generateClinicReport();
    const html=c.renderClinicReports();assert.equal((html.match(/data-clinic-report-export=/g)||[]).length,2);
    assert.match(html,/data-clinic-report-export="pdf"/);assert.match(html,/data-clinic-report-export="xlsx"/);
    assert.equal(await c.exportClinicReport('xlsx'),false);
    assert.deepEqual(calls.filter(item=>typeof item==='object').map(item=>item.format), ['xlsx']);
  }
});
test('Admin and Staff start with three report choices and a generate prompt instead of fictional zero statistics',()=>{for(const role of ['admin','staff']){const {c}=fixture(role),html=c.renderClinicReports();for(const name of ['Daily Report','Weekly Report','Monthly Report','Generate Report'])assert.ok(html.includes(name));assert.doesNotMatch(html,/clinic-report-overview/);assert.match(html,/data-clinic-report-export="pdf" disabled/);assert.match(html,/data-clinic-report-export="xlsx" disabled/);}const {c}=fixture('patient');assert.match(c.renderClinicReports(),/authorized administrators and clinic staff only/);});
test('a missing sign-in session and missing snapshot cannot crash the report page or expose counts',async()=>{const {c}=fixture();c.state.firebase=null;assert.equal(c.currentClinicReport(),null);assert.match(c.renderClinicReports(),/Generate Report/);assert.equal(await c.generateClinicReport(),false);assert.match(c.state.clinicReportError,/Sign in/);});
test('generation refreshes data before producing a session-bound snapshot; selection changes disable mismatched exports',async()=>{const {c}=fixture();let read=0;c.window.AlphaFirebase.loadClinicData=async()=>{read++;c.data.patients.push({id:'a',clinicRecordId:'clinic-a',clinicRegisteredAt:'2026-10-22'});return c.data;};assert.equal(await c.generateClinicReport(),true);assert.equal(read,1);assert.equal(c.currentClinicReport().counts.patients.registrations,1);assert.match(c.renderClinicReports(),/clinic-report-overview/);c.state.clinicReportDate='2026-10-23';assert.equal(c.currentClinicReport(),null);assert.match(c.renderClinicReports(),/data-clinic-report-export="pdf" disabled/);});

test('current report sections include patients, both forms and both inventories, never appointment or queue activity',async()=>{
  const {c}=fixture();
  c.data.supplies=[{id:'s',stock:1,reorder:2}];c.data.supplyTransactions=[{id:'st',createdAt:'2026-10-22T03:00:00Z',mode:'remove'}];
  await c.generateClinicReport();const html=c.renderClinicReports();
  for(const label of ['Patient Records','SMAPE / MAPE forms','SMAPE submissions','MAPE submissions','Medicine stock movements','Supply stock movements','Current medicine stock','Current supply stock'])assert.ok(html.includes(label),label);
  assert.equal(c.currentClinicReport().counts.supplies.lowStock,1);assert.equal(c.currentClinicReport().counts.supplies.transactions,1);
  assert.doesNotMatch(html,/Appointment|Queue|SMPE/);
  c.state.clinicReportSnapshot.report.schema=1;assert.equal(c.currentClinicReport(),null);
});
test('offline/failed refresh is explicit and does not create a supposedly fresh report or write any data',async()=>{const {c}=fixture();c.window.AlphaFirebase.loadClinicData=async()=>{throw Error('Report server unavailable. Please try again.');};assert.equal(await c.generateClinicReport(),false);assert.equal(c.state.clinicReportSnapshot,undefined);assert.match(c.state.clinicReportError,/Report server unavailable/);assert.equal(c.state.clinicReportLoading,false);});
test('unauthorized roles, wrong pages, stale sessions and duplicate Generate actions cannot create or reveal reports',async()=>{const {c}=fixture();c.state.role='patient';assert.equal(await c.generateClinicReport(),false);c.state.role='admin';c.state.page='logs';assert.equal(await c.generateClinicReport(),false);c.state.page='reports';let finish;c.window.AlphaFirebase.loadClinicData=()=>new Promise(resolve=>{finish=resolve;});const one=c.generateClinicReport();await Promise.resolve();assert.equal(await c.generateClinicReport(),false);c.state.firebase.uid='other';c.state.syncGeneration++;finish(c.data);assert.equal(await one,false);assert.equal(c.currentClinicReport(),null);});

test('Staff generates each report period and exports aggregate-only PDF and Excel snapshots',async()=>{
  const {c,calls,notices}=fixture('staff');let reads=0;
  c.data.patients.push({id:'private-id',clinicRecordId:'clinic-private',clinicRegisteredAt:'2026-10-22',name:'NEVER-EXPORT-IDENTITY'});
  c.window.AlphaFirebase.loadClinicData=async()=>{reads++;return c.data;};
  c.window.desktopBridge.exportClinicReport=async payload=>{calls.push(payload);return{ok:true,filename:'synthetic.'+payload.format};};
  for(const [kind,days]of [['daily',1],['weekly',7],['monthly',31]]){
    c.state.clinicReportKind=kind;
    assert.equal(await c.generateClinicReport(),true);
    const report=c.currentClinicReport();assert.equal(report.daily.length,days);assert.equal(report.counts.patients.registrations,1);
    assert.doesNotMatch(c.renderClinicReports(),/NEVER-EXPORT|administrators only/);
    assert.equal(await c.exportClinicReport('pdf'),true);assert.equal(await c.exportClinicReport('xlsx'),true);
  }
  const exports=calls.filter(item=>typeof item==='object');assert.equal(reads,3);assert.equal(exports.length,6);
  assert.doesNotMatch(JSON.stringify(exports),/NEVER-EXPORT|patientName|idToken/);assert.equal(notices.length,6);
});

test('only Admin/Staff can access reports and losing permission suppresses in-flight results and exports',async()=>{
  const {c,calls,notices}=fixture('staff');
  for(const role of ['patient','doctor','nurse','unknown','',null])assert.equal(c.canAccessClinicReports(role),false);
  for(const role of ['admin','staff'])assert.equal(c.canAccessClinicReports(role),true);
  let finish;c.window.AlphaFirebase.loadClinicData=()=>new Promise(resolve=>{finish=resolve;});
  const generation=c.generateClinicReport();await new Promise(setImmediate);c.state.role='patient';finish(c.data);assert.equal(await generation,false);assert.equal(c.currentClinicReport(),null);
  c.state.role='staff';c.window.AlphaFirebase.loadClinicData=async()=>c.data;assert.equal(await c.generateClinicReport(),true);
  c.window.desktopBridge.exportClinicReport=()=>new Promise(resolve=>{finish=resolve;});
  const exporting=c.exportClinicReport('pdf');c.state.role='patient';finish({ok:true,filename:'not-shown.pdf'});assert.equal(await exporting,false);
  assert.equal(c.currentClinicReport(),null);assert.equal(await c.exportClinicReport('xlsx'),false);assert.equal(notices.length,0);
  assert.equal(calls.filter(item=>typeof item==='object').length,0);
});
test('export snapshots contain aggregate counts only; cancellation/error/late replies never claim success for the wrong account',async()=>{const {c,calls,notices}=fixture();await c.generateClinicReport();assert.equal(await c.exportClinicReport('pdf'),false);const p=calls.find(item=>typeof item==='object');assert.equal(p.format,'pdf');assert.doesNotMatch(JSON.stringify(p),/idToken|patientName|medicalHistory/);assert.equal(c.state.clinicReportExportBusy,'');assert.equal(notices.length,0);c.window.desktopBridge.exportClinicReport=async()=>({ok:false,error:'Synthetic error'});assert.equal(await c.exportClinicReport('pdf'),false);assert.equal(notices.at(-1)[0],'Synthetic error');let finish;c.window.desktopBridge.exportClinicReport=()=>new Promise(resolve=>{finish=resolve;});const count=notices.length,one=c.exportClinicReport('pdf');assert.equal(await c.exportClinicReport('xlsx'),false);c.state.firebase.uid='other';finish({ok:true,filename:'not-shown.pdf'});assert.equal(await one,false);assert.equal(notices.length,count);});

test('report controls explain each period and format readable dates without changing calendar boundaries',()=>{
  const {c}=fixture();
  assert.equal(c.clinicReportDayLabel('invalid'), '');
  assert.match(c.clinicReportRangeLabel(Reports.period('daily','2026-10-22')), /Oct.*22.*2026/);
  assert.equal(c.clinicReportRangeLabel(Reports.period('monthly','2028-02-29')), 'February 2028');
  const crossYear=c.clinicReportRangeLabel(Reports.period('weekly','2026-01-01'));
  assert.match(crossYear,/Dec.*2025/);assert.match(crossYear,/Jan.*2026/);
  for(const kind of ['daily','weekly','monthly']){
    c.state.clinicReportKind=kind;
    const html=c.renderClinicActivitySummary();
    assert.match(html,/One day/);assert.match(html,/Monday to Sunday/);assert.match(html,/Calendar month/);
    assert.match(html,/aria-describedby="clinicReportRange"/);
    assert.match(html,/Generate a report to enable PDF download/);
    assert.match(html,/Your report will appear here/);assert.doesNotMatch(html,/clinic-report-overview/);
  }
});

test('reports separate selected-period activity from current stock, retain all counts, and keep daily totals concise',async()=>{
  const {c}=fixture();
  c.data.patients=[{id:'a',clinicRecordId:'clinic-a',clinicRegisteredAt:'2026-10-22'}];
  c.data.inventory=[{id:'low',stock:2,reorder:5},{id:'out',stock:0,reorder:5},{id:'unknown'}];
  c.data.transactions=[{id:'t',date:'2026-10-22',type:'restock'}];
  for(const kind of ['daily','weekly','monthly']){
    c.state.clinicReportKind=kind;
    await c.generateClinicReport();const report=c.currentClinicReport(),html=c.renderClinicActivitySummary();
    assert.equal(report.counts.patients.registrations,1);assert.equal(report.counts.inventory.items,3);
    assert.match(html,/Refresh Report/);assert.match(html,/Selected period totals/);
    assert.match(html,/Number of transactions/);assert.doesNotMatch(html,/not the number of units moved/);
    const stock=html.match(/<section class="clinic-report-stock"[\s\S]*?<\/section>/)[0];
    for(const label of ['Current medicine stock','Low stock','Out of stock','Unknown stock'])assert.ok(stock.includes(label),label);
    const detail=html.slice(html.indexOf('<div class="clinic-report-sections">'),html.indexOf('<section class="clinic-report-stock"'));
    assert.doesNotMatch(detail,/Medicine items|Unknown stock/);
    assert.equal(html.includes('<tfoot>'),kind!=='daily');
    assert.match(html,/scope="col"/);assert.match(html,/scope="row"/);assert.match(html,/caption class="clinic-report-sr-only"/);
    assert.doesNotMatch(html,/How these totals are counted/);
  }
});

test('loading, empty-period and failed-refresh states clearly distinguish unloaded data from a saved snapshot',async()=>{
  const {c}=fixture();
  c.state.clinicReportLoading=true;
  const pending=c.renderClinicReports();assert.match(pending,/aria-busy="true"/);assert.match(pending,/Generating your report/);assert.doesNotMatch(pending,/clinic-report-overview/);
  c.state.clinicReportLoading=false;
  await c.generateClinicReport();
  assert.match(c.renderClinicReports(),/No activity was recorded for this period/);
  c.window.AlphaFirebase.loadClinicData=async()=>{throw Error('Report server unavailable. Please try again.');};
  await c.generateClinicReport();
  const failed=c.renderClinicReports();assert.match(failed,/Previous snapshot/);assert.match(failed,/role="alert"/);assert.doesNotMatch(failed,/clinic-report-timestamp|Philippine time/);
  assert.match(failed,/clinic-report-overview/);
  assert.doesNotMatch(failed,/is-ready/);
});

test('all report periods omit the requested descriptions, timestamp, timezone and explanatory disclosure',async()=>{
  const {c}=fixture();
  const removed=[
    'Scheduled in this period. Statuses reflect the latest records.',
    'Check-in or ticket date in this period. Statuses are current.',
    'Transactions in this period, not the number of units moved.',
    'Submitted form versions and completed reviews in this period.',
    'Stock when this report was generated — not a balance for the selected period.',
    'Daily counts within the selected period.',
    'How these totals are counted',
    'Choose a period and date, then generate the latest clinic summary.',
    'Philippine time',
  ];
  for(const kind of ['daily','weekly','monthly']){
    c.state.clinicReportKind=kind;
    const empty=c.renderClinicActivitySummary();
    for(const text of removed)assert.ok(!empty.includes(text),kind+': '+text);
    await c.generateClinicReport();
    const html=c.renderClinicActivitySummary();
    for(const text of removed)assert.ok(!html.includes(text),kind+': '+text);
    assert.doesNotMatch(html,/clinic-report-timestamp|class="clinic-report-notes"/);
    assert.ok(c.currentClinicReport().generatedAt,'The original snapshot timestamp is retained for exports.');
    assert.match(html,/Current medicine stock/);assert.match(html,/Selected period/);
  }
});

test('real data-quality warnings remain visible after removing generic explanations',async()=>{
  const {c}=fixture();
  c.data.supplyTransactions=[{id:'synthetic-missing-date',mode:'add'}];
  await c.generateClinicReport();
  const html=c.renderClinicReports();
  assert.match(html,/Data notes \(1\)/);assert.match(html,/no valid report date/);
  assert.doesNotMatch(html,/How these totals are counted/);
});

test('busy or deferred workspace synchronization cannot block a fresh, read-only report snapshot',async()=>{
  const {c}=fixture();let refreshCalls=0,readCalls=0;
  c.loadFirebaseData=async()=>{refreshCalls++;return false;};
  Object.assign(c.state,{remoteLoading:true,remoteSaving:true,localChangesPending:true,formDirty:true,lastRemoteRead:1,pendingRemoteData:{keep:'pending workspace data'}});
  c.data.patients=[{id:'local-only',clinicRecordId:'local-only',clinicRegisteredAt:'2026-10-22'}];
  const before=JSON.stringify(c.data),pending=JSON.stringify(c.state.pendingRemoteData);
  const fresh={patients:[],medicalRecords:[],inventory:[{id:'server-medicine',stock:3,reorder:1}],transactions:[],supplies:[],supplyTransactions:[]};
  c.ensureFirebaseSession=async()=>{c.state.firebase.idToken='renewed-token';};
  c.window.AlphaFirebase.loadClinicData=async(token,uid,role,options)=>{
    readCalls++;assert.equal(token,'renewed-token');assert.equal(uid,'synthetic-admin');assert.equal(role,'admin');assert.equal(options.incremental,false);return fresh;
  };
  assert.equal(await c.generateClinicReport(),true);
  const report=c.currentClinicReport();assert.equal(report.counts.patients.registrations,0);assert.equal(report.counts.inventory.items,1);
  assert.equal(refreshCalls,0);assert.equal(readCalls,1);assert.equal(JSON.stringify(c.data),before);assert.equal(JSON.stringify(c.state.pendingRemoteData),pending);
  assert.equal(c.state.formDirty,true);assert.ok(new Date(report.sourceReadAt).getTime()>c.state.lastRemoteRead);
  assert.equal(c.state.clinicReportError,'');assert.equal(c.state.clinicReportLoading,false);
});

test('offline, quota pause, and malformed source states never invent current report data',async()=>{
  for(const reason of ['offline','paused','malformed']){
    const {c}=fixture();let reads=0;
    c.window.AlphaFirebase.loadClinicData=async()=>{reads++;return {};};
    if(reason==='offline')c.navigator.onLine=false;
    if(reason==='paused')c.firebaseSyncPaused=()=>true;
    assert.equal(await c.generateClinicReport(),false);
    assert.equal(c.currentClinicReport(),null);assert.equal(c.state.clinicReportLoading,false);
    assert.equal(reads,reason==='malformed'?1:0);assert.ok(c.state.clinicReportError);
    assert.doesNotMatch(c.state.clinicReportError,/The latest clinic records could not be loaded/);
  }
});

test('stronger report dividers are scoped to the report screen and include table rows and columns',()=>{
  const css=fs.readFileSync(path.join(__dirname,'../src/clinic-reports.css'),'utf8');
  assert.match(css,/\.clinic-reports \{[^}]*--report-line: #6e948b/);
  assert.match(css,/html\[data-theme="dark"\] \.clinic-reports \{[^}]*--report-line: #43786e/);
  assert.match(css,/\.clinic-report-section \{[^}]*border: 1px solid var\(--report-line\)/);
  assert.match(css,/\.clinic-report-section dl > div \{[^}]*border-bottom: 1px solid var\(--report-line\)/);
  assert.match(css,/\.clinic-reports \.clinic-report-daily th, \.clinic-reports \.clinic-report-daily td \{[^}]*border-bottom: 1px solid var\(--report-line\)/);
  assert.match(css,/\.clinic-report-daily th:not\(:last-child\), \.clinic-report-daily td:not\(:last-child\) \{ border-right: 1px solid var\(--report-line\)/);
  assert.doesNotMatch(css,/:root|--line:/);
});

test('four report breakdowns use equal-width outlined boxes, consistent rows and a stacked narrow layout',()=>{
  const css=fs.readFileSync(path.join(__dirname,'../src/clinic-reports.css'),'utf8');
  assert.match(css,/\.clinic-report-sections \{[^}]*grid-template-columns: repeat\(2, minmax\(0, 1fr\)\); align-items: stretch; gap: 20px/);
  assert.match(css,/\.clinic-report-section \{[^}]*padding: 18px; border: 1px solid var\(--report-line\); border-radius: 12px; background: transparent; box-shadow: none/);
  assert.match(css,/\.clinic-report-section-heading \{[^}]*padding-bottom: 12px; border-bottom: 1px solid var\(--report-line\)/);
  assert.match(css,/\.clinic-report-section dl > div \{[^}]*grid-template-columns: minmax\(0, 1fr\) max-content;[^}]*min-height: 38px/);
  assert.match(css,/\.clinic-report-section dd \{[^}]*text-align: right; white-space: nowrap/);
  assert.match(css,/@media \(max-width: 640px\) \{[\s\S]*\.clinic-report-sections \{ grid-template-columns: minmax\(0, 1fr\)/);
});

test('empty report omits the extra sentence and uses a centered transparent 32px icon',()=>{
  const {c}=fixture(),removed='Appointments, queues, SMPE forms, and medicine stock. No patient names or medical answers.';
  for(const kind of ['daily','weekly','monthly'])for(const loading of [false,true]){
    c.state.clinicReportKind=kind;c.state.clinicReportLoading=loading;
    const html=c.renderClinicActivitySummary();
    assert.ok(!html.includes(removed));
    assert.match(html,/clinic-report-empty-icon/);
    assert.match(html,new RegExp(loading?'Generating your report':'Your report will appear here'));
    assert.doesNotMatch(html,/clinic-report-overview/);
  }
  const css=fs.readFileSync(path.join(__dirname,'../src/clinic-reports.css'),'utf8');
  assert.match(css,/\.clinic-report-empty-icon \{[^}]*align-items: center; justify-content: center; width: 32px; height: 32px; padding: 0; margin: 0 auto 12px; border: 0; border-radius: 0; background: transparent; box-shadow: none/);
  assert.match(css,/\.clinic-report-empty-icon svg \{ display: block; width: 32px; height: 32px; flex: 0 0 32px/);
});
