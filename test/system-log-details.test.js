"use strict";
const test=require("node:test"),assert=require("node:assert/strict"),fs=require("node:fs"),path=require("node:path"),vm=require("node:vm");
const source=fs.readFileSync(path.join(__dirname,"../src/app.js"),"utf8"),css=fs.readFileSync(path.join(__dirname,"../src/styles.css"),"utf8");
function appFunction(name){const found=[...source.matchAll(new RegExp("^function "+name+"\\(","gm"))];assert.ok(found.length,name);const rest=source.slice(found.at(-1).index);return rest.slice(0,rest.indexOf("\n}")+2);}
const esc=value=>String(value??"").replaceAll("&","&amp;").replaceAll("<","&lt;").replaceAll(">","&gt;").replaceAll('"',"&quot;");
function fixture(details){let modal;const notices=[];const log={id:"LOG-SYNTHETIC",actorId:"synthetic-admin",actorName:"Synthetic Admin",actorEmail:"admin@example.test",actorRole:"admin",actionLabel:"Patient Account Disabled",status:"success",source:"desktop",createdAt:"2026-10-24T08:00:00Z",targetCollection:"users",targetId:"synthetic-patient",patientName:"Synthetic Patient",summary:"Disabled a synthetic patient account.",details};
  const c=vm.createContext({data:{auditLogs:[log],appointments:[],patients:[],staff:[{userId:"synthetic-admin",id:"ADM-QA-001"}]},resolveSystemLogActor:log=>log,esc,cap:value=>String(value).replace(/^./,c=>c.toUpperCase()),fmtDateTime:value=>value,statusBadge:value=>'<span class="badge">'+esc(value)+'</span>',systemLogSourceBadge:value=>esc(value),showModal:value=>{modal=value;},toast:(...args)=>notices.push(args)});
  for(const name of ["infoRow","infoBlock","systemLogDetailValue","systemLogDetailsDialog"])vm.runInContext(appFunction(name),c);
  return{c,log,notices,get modal(){return modal;}};
}
test("System Log Details keeps all four groups, audit fields, summary and controls without changing stored logs",()=>{
  const f=fixture(),before=JSON.stringify(f.c.data);f.c.systemLogDetailsDialog("LOG-SYNTHETIC");
  assert.equal(f.modal.title,"System Log Details");assert.equal(f.modal.className,"system-log-detail-modal");assert.equal(f.modal.wide,true);
  for(const heading of ["Activity","User","Target","Details"])assert.match(f.modal.body,new RegExp("<h4>"+heading+"</h4>"));
  for(const value of ["Patient Account Disabled","success","desktop","2026-10-24T08:00:00Z","Synthetic Admin","admin@example.test","ADM-QA-001","users","synthetic-patient","Synthetic Patient","Not available","Disabled a synthetic patient account."])assert.ok(f.modal.body.includes(value),value);
  assert.match(f.modal.footer,/data-close-modal>Done/);assert.equal(JSON.stringify(f.c.data),before);
});
test("long/escaped values and safe additional details are retained; existing secret-field filtering is unchanged",()=>{
  const f=fixture({reason:'<script>synthetic</script>',context:{service:"Synthetic Service"},password:"NEVER-SHOW-PASSWORD",pin:"NEVER-SHOW-PIN",token:"NEVER-SHOW-TOKEN",otp:"NEVER-SHOW-OTP"});
  f.log.actorEmail="long.synthetic.address.".repeat(10)+"@example.test";f.c.systemLogDetailsDialog("LOG-SYNTHETIC");
  assert.ok(f.modal.body.includes(f.log.actorEmail));assert.match(f.modal.body,/&lt;script&gt;synthetic&lt;\/script&gt;/);assert.match(f.modal.body,/Synthetic Service/);assert.doesNotMatch(f.modal.body,/<script>|NEVER-SHOW/);
  f.c.systemLogDetailsDialog("missing");assert.deepEqual(f.notices.at(-1),["System log was not found.","error"]);
});
test("line-based styling is scoped to this dialog, removes card decoration and preserves responsive scrolling/fixed controls",()=>{
  const section=css.slice(css.indexOf("/* Readable log details"),css.indexOf("/* Text-only workspace navigation"));
  assert.match(section,/\.system-log-detail-modal \.info-block \{[^}]*padding: 0; border: 0; border-radius: 0;[^}]*background: transparent; box-shadow: none; backdrop-filter: none;/);
  assert.match(section,/\.system-log-detail-modal \.info-row \{[^}]*border-bottom: 1px solid var\(--line\)/);
  assert.match(section,/align-items: start; grid-auto-rows: auto/);assert.doesNotMatch(section,/grid-auto-rows: 1fr/);
  assert.match(section,/\.modal-body \{[^}]*overflow-y: auto/);assert.match(section,/\.modal-footer \{ flex: 0 0 auto/);
  assert.match(section,/@media \(max-width: 600px\)/);assert.match(section,/@media \(max-width: 400px\)/);
  assert.match(section,/\.modal-close::before \{ content: "×"/);
  assert.match(section,/overflow-wrap: anywhere/);assert.match(css,/\.info-block \{[^}]*background: rgba\(255, 255, 255, 0\.46\)/);
});
