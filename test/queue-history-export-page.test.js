"use strict";
const test=require("node:test"),assert=require("node:assert/strict"),fs=require("node:fs"),path=require("node:path"),vm=require("node:vm");
const source=fs.readFileSync(path.join(__dirname,"../src/app.js"),"utf8");
function appFunction(name){const found=[...source.matchAll(new RegExp("^(?:async )?function "+name+"\\(","gm"))];assert.ok(found.length,name);const rest=source.slice(found.at(-1).index);return rest.slice(0,rest.indexOf("\n}")+2);}
function fixture(role="admin"){
  const payloads=[],notices=[],buttons=["xlsx","pdf"].map(format=>({dataset:{queueHistoryExport:format},setAttribute(){},querySelector:()=>({textContent:""})}));
  const c=vm.createContext({AlphaHistoryActivity:require('../src/js/history-activity'),desktopWorkspaceRole:()=>role,state:{screen:"app",page:"queue",role,filter:"history",search:"",queueHistoryStatusFilter:"all",queueHistoryServiceFilter:"all",syncGeneration:1,firebase:{uid:"synthetic-"+role,idToken:"synthetic"}},data:{queue:[
    {id:"q2",queueNo:"A-00002",patientName:"Zelda Synthetic",status:"done",serviceName:"ECG",floor:"1st Floor",room:"Room 101",userId:"NEVER-EXPORT-ID",pin:"NEVER-EXPORT-PIN"},
    {id:"q1",queueNo:"A-00001",patientName:"Alpha Synthetic",status:"canceled",serviceName:"X-Ray",floor:"2nd Floor",department:"Imaging"},
    {id:"ongoing",queueNo:"A-00003",patientName:"NEVER-EXPORT-ONGOING",status:"waiting",serviceName:"ECG"}
  ]},document:{querySelectorAll:()=>buttons},esc:value=>String(value??""),cap:value=>String(value).replace(/^./,s=>s.toUpperCase()),statusBadge:value=>value,queueActions:()=>"",isQueueEntryServing:()=>false,nextAvailableQueueEntry:()=>null,queueCount:()=>0,queueMetric:()=>"",toast:(...args)=>notices.push(args),window:{desktopBridge:{exportQueueHistory:async p=>{payloads.push(p);return{canceled:true};}}}});
  for(const name of ["isQueueHistoryEntry","queueRowsForView","queueHistoryEntryStatus","queueHistoryServiceName","queueHistoryServiceOptions","queueHistoryDateKey","queueHistoryFilteredRows","queueHistoryRows","queueHistoryExportPayload","syncQueueHistoryExportControls","exportQueueHistory","queueDisplayStatus","renderQueue"])vm.runInContext(appFunction(name),c);
  return{c,payloads,notices,buttons};
}

test("queue date uses the original check-in/creation day in Manila, with a truthful legacy fallback",()=>{
  const {c}=fixture();
  for(const [entry,date] of [
    [{checkedInAt:"2026-10-23T15:59:59Z"},"2026-10-23"],
    [{checkedInAt:"2026-10-23T16:00:00Z",createdAt:"2026-10-22T03:00:00Z",queueDate:"2026-10-22",updatedAt:"2026-10-25T03:00:00Z"},"2026-10-24"],
    [{checkedInAt:"invalid",createdAt:"2026-10-24T00:00:00+08:00"},"2026-10-24"],
    [{createdAt:Date.parse("2026-10-24T00:00:00+08:00")},"2026-10-24"],
    [{queueDate:"2028-02-29"},"2028-02-29"],
    [{queueDate:"2026-02-29"},""],[{queueDate:"2026-02-30"},""],[{queueDate:"0000-01-01"},""],
    [{updatedAt:"2026-10-24T00:00:00+08:00",checkInTime:"8:00 AM"},""],
  ]) assert.equal(c.queueHistoryDateKey(entry),date,JSON.stringify(entry));
});

test("both roles can combine queue date, search, status and service; exports use the same date without modifying records",()=>{
  for(const role of ["admin","staff"]){
    const {c}=fixture(role);c.data.queue[0].checkedInAt="2026-10-23T16:00:00Z";c.data.queue[1].queueDate="2026-10-23";
    const before=JSON.stringify(c.data.queue);c.state.queueHistoryDateFilter="2026-10-24";
    assert.match(c.renderQueue(),/label for="queueHistoryDate">Queue date<\/label><input[^>]*type="date"[^>]*value="2026-10-24"/);
    let p=c.queueHistoryExportPayload("xlsx");assert.deepEqual(Array.from(p.rows,r=>r.queueNo),["A-00002"]);assert.equal(p.filters.date,"2026-10-24");
    c.state.search="zelda";c.state.queueHistoryStatusFilter="completed";c.state.queueHistoryServiceFilter="ECG";assert.equal(c.queueHistoryRows().length,1);
    c.state.queueHistoryDateFilter="2026-10-23";assert.equal(c.queueHistoryRows().length,0);
    c.state.search="";c.state.queueHistoryStatusFilter="all";c.state.queueHistoryServiceFilter="all";
    c.state.queueHistoryDateFilter="";assert.equal(c.queueHistoryRows().length,2);assert.equal(JSON.stringify(c.data.queue),before);
    c.state.filter="ongoing";assert.doesNotMatch(c.renderQueue(),/queueHistoryDate|data-queue-history-filter/);
  }
});

test("history shows the recorded queue date beside each patient, retains unknown dates and leaves ongoing columns unchanged",()=>{
  for(const role of ["admin","staff"]){
    const {c}=fixture(role);c.data.queue[0].checkedInAt="2026-10-23T16:00:00Z";
    const before=JSON.stringify(c.data.queue),html=c.renderQueue(),rows=c.queueHistoryExportPayload("pdf").rows;
    assert.match(html,/<th[^>]*class="queue-date-heading">Queue date<\/th>/);
    assert.match(html,/class="queue-date-cell" data-label="Queue date"><time datetime="2026-10-24">Oct 24, 2026<\/time>/);
    assert.match(html,/class="queue-date-empty">Not recorded<\/span>/);
    assert.equal(rows[0].date,"Not recorded");assert.equal(rows[1].date,"Oct 24, 2026");
    c.state.search="no matching rows";assert.match(c.renderQueue(),/colspan="8"/);
    c.state.search="";c.state.filter="ongoing";assert.doesNotMatch(c.renderQueue(),/queue-date-cell|queue-date-heading|queue-date-col/);
    assert.equal(JSON.stringify(c.data.queue),before);
  }
});
test("Admin/Staff get both exports on History only, sharing the visible filtered alphabetical order and canonical statuses",()=>{
  for(const role of ["admin","staff"]){const{c}=fixture(role);const before=JSON.stringify(c.data);const html=c.renderQueue();for(const format of ["xlsx","pdf"])assert.match(html,new RegExp('data-queue-history-export="'+format+'"'));
    const p=c.queueHistoryExportPayload("xlsx");assert.deepEqual(Array.from(p.rows,r=>r.queueNo),["A-00001","A-00002"]);assert.equal(p.rows[0].status,"Cancelled");assert.equal(p.rows[1].status,"Completed");assert.equal(p.rows[0].room,"Imaging");assert.doesNotMatch(JSON.stringify(p),/NEVER-EXPORT|userId|pin/);assert.equal(JSON.stringify(c.data),before);
    c.state.search="zelda";assert.equal(c.queueHistoryExportPayload("pdf").rows.length,1);c.state.queueHistoryStatusFilter="cancelled";assert.equal(c.queueHistoryExportPayload("pdf").rows.length,0);
    c.state.search="";c.state.queueHistoryServiceFilter="X-Ray";assert.equal(c.queueHistoryExportPayload("pdf").rows[0].queueNo,"A-00001");
    c.state.filter="ongoing";assert.doesNotMatch(c.renderQueue(),/data-queue-history-export/);
  }
});
test("Cancel has no success message; success/errors are truthful and empty results disable both controls",async()=>{
  const{c,notices,buttons}=fixture("staff");assert.equal(await c.exportQueueHistory("xlsx"),false);assert.equal(notices.length,0);assert.ok(buttons.every(b=>!b.disabled));
  c.window.desktopBridge.exportQueueHistory=async()=>({ok:true,filename:"queue.pdf"});assert.equal(await c.exportQueueHistory("pdf"),true);assert.equal(notices.at(-1)[0],"PDF saved: queue.pdf");
  c.window.desktopBridge.exportQueueHistory=async()=>({ok:false,error:"Synthetic failure"});assert.equal(await c.exportQueueHistory("pdf"),false);assert.deepEqual(notices.at(-1),["Synthetic failure","error"]);assert.ok(buttons.every(b=>!b.disabled));
  c.state.search="no matching entry";assert.match(c.renderQueue(),/data-queue-history-export="xlsx" disabled/);
});
test("concurrent exports are blocked and a logged-out or switched session cannot announce stale success",async()=>{
  for(const switchAccount of [false,true]){const{c,payloads,notices,buttons}=fixture();let finish;c.window.desktopBridge.exportQueueHistory=p=>{payloads.push(p);return new Promise(resolve=>{finish=resolve;});};
    const one=c.exportQueueHistory("pdf");assert.ok(buttons.every(b=>b.disabled));assert.equal(await c.exportQueueHistory("xlsx"),false);assert.equal(payloads.length,1);
    if(switchAccount){c.state.firebase.uid="different-account";c.state.syncGeneration++;}else{c.state.screen="login";c.state.firebase=null;}
    finish({ok:true,filename:"not-shown.pdf"});assert.equal(await one,false);assert.equal(notices.length,0);
  }
});
test("wrong roles/pages/screens, ongoing view, missing auth/bridge, empty data and unsupported formats never export",async()=>{
  for(const kind of ["role","page","view","screen","session","format","empty","bridge"]){const{c,payloads}=fixture();if(kind==="role")c.state.role="patient";if(kind==="page")c.state.page="records";if(kind==="view")c.state.filter="ongoing";if(kind==="screen")c.state.screen="login";if(kind==="session")c.state.firebase=null;if(kind==="empty")c.state.search="not found";if(kind==="bridge")c.window.desktopBridge=null;
    assert.equal(await c.exportQueueHistory(kind==="format"?"csv":"xlsx"),false,kind);assert.equal(payloads.length,0,kind);
  }
});
