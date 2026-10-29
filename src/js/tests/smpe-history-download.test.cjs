'use strict';
const test = require('node:test'), assert = require('node:assert/strict'), vm = require('node:vm'), fs = require('node:fs'), path = require('node:path');
const smpe = require('../smpe');
const source = fs.readFileSync(path.join(__dirname,'../../app.js'),'utf8');
function fn(name) { const start = source.search(new RegExp('^(?:async )?function ' + name + '\\(', 'm')), end = source.indexOf('\n}',start)+2; assert.ok(start>=0); return source.slice(start,end); }
function fixture() {
  const record = (id,status,submittedAt,reviewedAt) => ({ recordKey:id,id,medicalRecordId:id,userId:'patient',patientSubmitted:true,recordType:'patient_medical_record',status,revision:1,submittedAt,reviewedAt,reviewerName:'Synthetic Reviewer',personalBackground:{firstName:'Synthetic',lastName:'Patient'},physicalAssessment:{remarks:'NEVER-EXPORT-MEDICAL'} });
  const calls = [], notices = [], c = vm.createContext({AlphaSmpe:smpe,AlphaHistoryActivity:require('../history-activity'),
    state:{page:'records',medicalRecordsView:'approval',role:'staff',search:'',firebase:{uid:'synthetic-staff'}},
    data:{patients:[{userId:'patient',id:'PAT-QA'}],medicalRecords:[record('pending','Pending Review','2026-10-21T16:01:00Z'),record('pending-old','Pending Review','2026-10-21T15:59:00Z'),record('approved','Approved','2026-10-20T01:00:00Z','2026-10-21T16:01:00Z'),record('old','Approved','2026-10-20T01:00:00Z','2026-10-21T15:59:00Z')]},
    esc:smpe.escape, smpeStatusBadge:row=>row.status, toast:(...args)=>notices.push(args), document:{querySelectorAll:()=>[]},
    window:{desktopBridge:{downloadSmpeHistory:async payload=>{calls.push(payload);return {ok:true,filename:'synthetic.xlsx'};}}}
  });
  for(const name of ['smpeData','smpeDirectoryDateKey','filteredSmpeDirectory','renderSmpeDirectory','smpeHistoryExportPayload','downloadSmpeHistory']) vm.runInContext(fn(name),c);
  return {c,calls,notices};
}
test('approval and history date filters are separate Manila calendar-day filters and retain search/alphabetical order',()=>{
  const {c}=fixture(); c.state.smpeApprovalDateFilter='2026-10-22';
  assert.deepEqual(Array.from(c.filteredSmpeDirectory(),item=>item.key),['pending']);
  c.state.medicalRecordsView='history';c.state.smpeHistoryDateFilter='2026-10-22';
  assert.deepEqual(Array.from(c.filteredSmpeDirectory(),item=>item.key),['approved']);
  c.state.search='old';assert.equal(c.filteredSmpeDirectory().length,0);
  c.state.search='approved';assert.equal(c.filteredSmpeDirectory().length,1);
  c.state.search='';c.state.smpeHistoryDateFilter='';assert.equal(c.filteredSmpeDirectory().length,2);
  assert.equal(c.smpeDirectoryDateKey('invalid'),''); assert.equal(c.smpeDirectoryDateKey(''),'');
});

test('calendar dates reject impossible days and retain exact Philippine day boundaries',()=>{
  const {c}=fixture();
  for(const value of ['',null,undefined,'invalid','2026-02-29','2026-02-30T03:00:00Z','2026-13-01','0000-01-01']) assert.equal(c.smpeDirectoryDateKey(value),'',String(value));
  for(const [value,expected] of [['2028-02-29','2028-02-29'],['2026-10-21T15:59:59.999Z','2026-10-21'],['2026-10-21T16:00:00.000Z','2026-10-22'],['2026-10-22T00:00:00+08:00','2026-10-22'],['2026-10-22T23:59:59+08:00','2026-10-22'],['2026-12-31T16:00:00Z','2027-01-01']]) assert.equal(c.smpeDirectoryDateKey(value),expected);
});

test('history never substitutes a submission date for a missing completed review date',()=>{
  const {c}=fixture();c.state.medicalRecordsView='history';
  c.data.medicalRecords.push({...c.data.medicalRecords[2],recordKey:'legacy-no-review',id:'legacy-no-review',reviewedAt:undefined});
  c.state.smpeHistoryDateFilter='2026-10-20';assert.equal(c.filteredSmpeDirectory().length,0);
  c.state.smpeHistoryDateFilter='';assert.ok(c.filteredSmpeDirectory().some(item=>item.key==='legacy-no-review'));
});

test('date matching is independent of the workstation timezone',()=>{
  const {spawnSync}=require('node:child_process');
  const script='const key=('+fn('smpeDirectoryDateKey')+');process.stdout.write(JSON.stringify([key("2026-10-21T16:00:00Z"),key("2026-10-22")]));';
  for(const zone of ['UTC','America/Los_Angeles','Asia/Manila']){
    const result=spawnSync(process.execPath,['-e',script],{env:{...process.env,TZ:zone},encoding:'utf8',windowsHide:true});
    assert.equal(result.status,0,result.stderr);assert.deepEqual(JSON.parse(result.stdout),['2026-10-22','2026-10-22'],zone);
  }
});
test('date control is right of search in both directories; only History has the two matching borderless export controls',()=>{
  const {c}=fixture();for(const view of ['approval','history']){
    c.state.medicalRecordsView=view;const html=c.renderSmpeDirectory();
    assert.match(html,/data-search[\s\S]*type="date" data-smpe-date-filter/);
    assert.match(html,view==='history'?/Completed review date/:/Submitted date/);
    assert.equal((html.match(/data-smpe-history-export=/g)||[]).length,view==='history'?2:0);
    if(view==='history'){
      assert.match(html,/system-logs-export-actions smpe-history-export-actions/);
      assert.match(html,/>Export to Excel<\/span>/);assert.match(html,/>Export to PDF<\/span>/);
      assert.match(html,/View & Export/);assert.doesNotMatch(html,/Download (Excel|PDF)|View & Download/);
    }
  }
});
test('exports freeze only the filtered reviewed directory columns and do not include patient clinical answers',async()=>{
  const {c,calls}=fixture();c.state.medicalRecordsView='history';c.state.smpeHistoryDateFilter='2026-10-22';
  assert.equal(await c.downloadSmpeHistory('xlsx'),true); assert.equal(calls.length,1);
  assert.equal(calls[0].rows.length,1);assert.equal(calls[0].rows[0].recordId,'approved');
  assert.equal(calls[0].rows[0].revision,1);assert.ok(!JSON.stringify(calls[0]).includes('NEVER-EXPORT-MEDICAL'));
  assert.deepEqual(Object.keys(calls[0].rows[0]).sort(),['patientName','patientNo','recordId','revision','submittedAt','reviewedAt','reviewer','status'].sort());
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
