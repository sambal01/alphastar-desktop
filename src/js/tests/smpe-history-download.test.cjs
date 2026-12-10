'use strict';
const test = require('node:test'), assert = require('node:assert/strict'), vm = require('node:vm'), fs = require('node:fs'), path = require('node:path');
const smpe = require('../smpe');
const source = fs.readFileSync(path.join(__dirname,'../../app.js'),'utf8');
function fn(name) { const start = source.search(new RegExp('^(?:async )?function ' + name + '\\(', 'm')), end = source.indexOf('\n}',start)+2; assert.ok(start>=0); return source.slice(start,end); }
function fixture() {
  const record = (id,status,submittedAt,reviewedAt) => ({ recordKey:id,id,medicalRecordId:id,userId:'patient',patientSubmitted:true,recordType:'patient_medical_record',status,revision:1,submittedAt,reviewedAt,reviewerName:'Synthetic Reviewer',personalBackground:{firstName:'Synthetic',lastName:'Patient'},physicalAssessment:{remarks:'NEVER-EXPORT-MEDICAL'} });
  const calls = [], notices = [], c = vm.createContext({AlphaSmpe:smpe,AlphaClinical:require("../clinical-records"),AlphaHistoryActivity:require('../history-activity'),
    state:{patientFormHistoryMonth:'all',page:'records',medicalRecordsView:'approval',role:'staff',search:'',firebase:{uid:'synthetic-staff'}},
    data:{patients:[{userId:'patient',id:'PAT-QA'}],medicalRecords:[record('pending','Pending Review','2026-10-21T16:01:00Z'),record('pending-old','Pending Review','2026-10-21T15:59:00Z'),record('approved','Approved','2026-10-20T01:00:00Z','2026-10-21T16:01:00Z'),record('old','Approved','2026-10-20T01:00:00Z','2026-10-21T15:59:00Z')]},
    esc:smpe.escape, smpeStatusBadge:row=>row.status, toast:(...args)=>notices.push(args), document:{querySelectorAll:()=>[]},
    window:{desktopBridge:{downloadSmpeHistory:async payload=>{calls.push(payload);return {ok:true,filename:'synthetic.xlsx'};}}}
  });
  for(const name of ['renderRecordMonthFilter','smpeData','smpeDirectoryDateKey','filteredSmpeDirectory','renderSmpeDirectory','renderSmpeDetail','smpeHistoryExportPayload','downloadSmpeHistory']) vm.runInContext(fn(name),c);
  return {c,calls,notices};
}
test('approval retains its submission-day filter; history uses the chosen month and ignores old daily filters',()=>{
  const {c}=fixture();
  const before=JSON.stringify(c.data.medicalRecords);
  const approval=c.renderSmpeDirectory();
  assert.match(approval, /Oct 22, 2026, 12:01 AM<\/td>/);
  assert.doesNotMatch(approval, /Clinic hours/);
  assert.match(approval, /Oct 21, 2026, 11:59 PM/);
  c.state.smpeSelection={key:'pending',record:c.data.medicalRecords[0]};
  const detail=c.renderSmpeDetail();
  assert.match(detail,/<span>Submitted<\/span><strong>Oct 22, 2026, 12:01 AM<\/strong><\/div>/);
  assert.doesNotMatch(detail,/Clinic hours/);
  assert.equal(JSON.stringify(c.data.medicalRecords),before);
  c.state.smpeApprovalDateFilter='2026-10-22';
  assert.deepEqual(Array.from(c.filteredSmpeDirectory(),item=>item.key),['pending']);
  c.state.medicalRecordsView='history';c.state.patientFormHistoryMonth='2026-10';c.state.smpeHistoryDateFilter='2026-10-22';
  assert.deepEqual(Array.from(c.filteredSmpeDirectory(),item=>item.key),['approved','old']);
  assert.doesNotMatch(c.renderSmpeDirectory(),/Clinic hours/);
  c.state.search='old';assert.equal(c.filteredSmpeDirectory().length,1);
  c.state.search='approved';assert.equal(c.filteredSmpeDirectory().length,2); // status matches both reviewed forms
  c.state.search='';c.state.smpeHistoryDateFilter='';assert.equal(c.filteredSmpeDirectory().length,2);
  assert.equal(c.smpeDirectoryDateKey('invalid'),''); assert.equal(c.smpeDirectoryDateKey(''),'');
});

test('a confirmed clinic receipt date selects the form in Approval without inventing a time',()=>{
  const {c}=fixture();
  const record=c.data.medicalRecords[0];
  record.clinicReceivedDate='2026-10-20';
  record.recordedAt=record.submittedAt;
  delete record.submittedAt;
  c.state.smpeApprovalDateFilter='2026-10-20';
  assert.deepEqual(Array.from(c.filteredSmpeDirectory(), item=>item.key),['pending']);
  const dateOnly=/<span>Received by clinic<\/span><strong>Oct 20, 2026<\/strong><\/div>/;
  assert.match(c.renderSmpeDirectory(),/Oct 20, 2026<small>Received by clinic<\/small>/);
  c.state.smpeSelection={key:'pending',record};
  assert.match(c.renderSmpeDetail(),dateOnly);
  assert.equal(smpe.submittedAt(record),'2026-10-21T16:01:00Z');
  record.clinicReceivedDate='2026-02-30';
  c.state.smpeApprovalDateFilter='2026-10-22';
  assert.deepEqual(Array.from(c.filteredSmpeDirectory(),item=>item.key),['pending']);
});

test('calendar dates reject impossible days and retain exact Philippine day boundaries',()=>{
  const {c}=fixture();
  for(const value of ['',null,undefined,'invalid','2026-02-29','2026-02-30T03:00:00Z','2026-13-01','0000-01-01']) assert.equal(c.smpeDirectoryDateKey(value),'',String(value));
  for(const [value,expected] of [['2028-02-29','2028-02-29'],['2026-10-21T15:59:59.999Z','2026-10-21'],['2026-10-21T16:00:00.000Z','2026-10-22'],['2026-10-22T00:00:00+08:00','2026-10-22'],['2026-10-22T23:59:59+08:00','2026-10-22'],['2026-12-31T16:00:00Z','2027-01-01']]) assert.equal(c.smpeDirectoryDateKey(value),expected);
});

test('history never substitutes a submission date for a missing completed review date',()=>{
  const {c}=fixture();c.state.medicalRecordsView='history';
  c.data.medicalRecords.push({...c.data.medicalRecords[2],recordKey:'legacy-no-review',id:'legacy-no-review',reviewedAt:undefined});
  c.state.patientFormHistoryMonth='2026-10';assert.equal(c.filteredSmpeDirectory().length,2);
  assert.ok(!c.filteredSmpeDirectory().some(item=>item.key==='legacy-no-review'));
  c.state.patientFormHistoryMonth='all';assert.ok(c.filteredSmpeDirectory().some(item=>item.key==='legacy-no-review'));
});

test('date matching is independent of the workstation timezone',()=>{
  const {spawnSync}=require('node:child_process');
  const script='const key=('+fn('smpeDirectoryDateKey')+');process.stdout.write(JSON.stringify([key("2026-10-21T16:00:00Z"),key("2026-10-22")]));';
  for(const zone of ['UTC','America/Los_Angeles','Asia/Manila']){
    const result=spawnSync(process.execPath,['-e',script],{env:{...process.env,TZ:zone},encoding:'utf8',windowsHide:true});
    assert.equal(result.status,0,result.stderr);assert.deepEqual(JSON.parse(result.stdout),['2026-10-22','2026-10-22'],zone);
  }
});
test('history replaces the extra day box with its month controls; approval retains its own submission-date field',()=>{
  const {c}=fixture();for(const view of ['approval','history']){
    c.state.medicalRecordsView=view;const html=c.renderSmpeDirectory();
    if(view==='history'){
      assert.doesNotMatch(html,/type="date"|data-smpe-date-filter/);
      assert.match(html,/data-record-month-scope="forms"[\s\S]*type="month"/);
    }else assert.match(html,/data-search[\s\S]*type="date" data-smpe-date-filter/);
    assert.equal((html.match(/data-smpe-history-export=/g)||[]).length,view==='history'?2:0);
    if(view==='history'){
      assert.match(html,/system-logs-export-actions smpe-history-export-actions/);
      assert.match(html,/>Export to Excel<\/span>/);assert.match(html,/>Export to PDF<\/span>/);
      assert.doesNotMatch(html,/<th>Actions<\/th>|data-smpe-open|View & Export|Download (Excel|PDF)|View & Download/);
    }
  }
});
test('history has six fitted columns without row actions for either form type, including empty results',()=>{
  const {c}=fixture(),before=JSON.stringify(c.data);
  for(const type of ['all','smape','mape']){
    c.state.smpeFormTypeFilter=type;c.state.medicalRecordsView=type==='mape'?'mape_history':'history';
    let html=c.renderSmpeDirectory();
    assert.match(html,/class="smpe-directory smpe-directory-history"/);
    assert.equal((html.match(/<th\b/g)||[]).length,6);
    assert.doesNotMatch(html,/<th>Actions<\/th>|data-smpe-open|View & Export/);
    assert.equal((html.match(/data-smpe-history-export=/g)||[]).length,2);
    for(const row of html.matchAll(/<tr\b[^>]*>([\s\S]*?)<\/tr>/g)) if(row[1].includes('<td>')) assert.equal((row[1].match(/<td\b/g)||[]).length,6);
    c.state.search='no matching synthetic record';html=c.renderSmpeDirectory();
    assert.match(html,/<td colspan="6">/);c.state.search='';
    c.state.medicalRecordsView=type==='mape'?'mape':'approval';
    html=c.renderSmpeDirectory();assert.match(html,/<th>Actions<\/th>/);
    if(type!=='mape')assert.match(html,/data-smpe-open[^>]*>Review Form<\/button>/);
  }
  assert.equal(JSON.stringify(c.data),before);
});

test('exports freeze only the filtered reviewed directory columns and do not include patient clinical answers',async()=>{
  const {c,calls}=fixture();c.state.medicalRecordsView='history';c.state.patientFormHistoryMonth='2026-10';c.state.smpeHistoryDateFilter='2026-10-22';c.state.search='old';
  assert.equal(await c.downloadSmpeHistory('xlsx'),true); assert.equal(calls.length,1);
  assert.equal(calls[0].rows.length,1);assert.equal(calls[0].rows[0].recordId,'old');
  assert.equal(calls[0].rows[0].revision,1);assert.ok(!JSON.stringify(calls[0]).includes('NEVER-EXPORT-MEDICAL'));
  assert.equal(calls[0].filters.month,'2026-10');assert.equal(calls[0].filters.date,undefined);
  assert.deepEqual(Object.keys(calls[0].rows[0]).sort(),['examinationType','patientName','patientNo','recordId','revision','submittedAt','reviewedAt','reviewer','status'].sort());
});
test('no history access, empty filters, bad format and duplicate clicks never open an extra native download',async()=>{
  const {c,calls}=fixture();assert.equal(await c.downloadSmpeHistory('xlsx'),false);
  c.state.medicalRecordsView='history'; c.state.role='patient';assert.equal(await c.downloadSmpeHistory('pdf'),false);
  c.state.role='admin';assert.equal(await c.downloadSmpeHistory('csv'),false);
  c.state.search='no results';assert.equal(await c.downloadSmpeHistory('xlsx'),false);assert.equal(calls.length,0);
  c.state.search='';let finish;c.window.desktopBridge.downloadSmpeHistory=async payload=>{calls.push(payload);return new Promise(resolve=>{finish=resolve;});};
  const one=c.downloadSmpeHistory('xlsx');assert.equal(await c.downloadSmpeHistory('pdf'),false);assert.equal(calls.length,1);finish({canceled:true});assert.equal(await one,false);assert.equal(c.state.smpeHistoryExportBusy,'');
});
test('cancel/errors restore controls and a late reply after account switch cannot show another account a result',async()=>{
  const {c,notices}=fixture();c.state.medicalRecordsView='history';
  c.window.desktopBridge.downloadSmpeHistory=async()=>({ok:false,error:'Synthetic failure'});
  assert.equal(await c.downloadSmpeHistory('pdf'),false);assert.equal(notices.at(-1)[0],'Synthetic failure');assert.equal(c.state.smpeHistoryExportBusy,'');
  let finish;c.window.desktopBridge.downloadSmpeHistory=()=>new Promise(resolve=>{finish=resolve;});
  const count=notices.length,pending=c.downloadSmpeHistory('xlsx');c.state.firebase.uid='different';c.state.syncGeneration=1;
  finish({ok:true,filename:'should-not-display.xlsx'});assert.equal(await pending,false);assert.equal(notices.length,count);
});
