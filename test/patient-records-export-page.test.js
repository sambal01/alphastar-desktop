"use strict";
const test=require("node:test"),assert=require("node:assert/strict"),fs=require("node:fs"),path=require("node:path"),vm=require("node:vm");
const source=fs.readFileSync(path.join(__dirname,"../src/app.js"),"utf8");
function appFunction(name){const found=[...source.matchAll(new RegExp("^(?:async )?function "+name+"\\(","gm"))];assert.ok(found.length,name);const rest=source.slice(found.at(-1).index);return rest.slice(0,rest.indexOf("\n}")+2);}
function fixture(role="admin"){
  const payloads=[],notices=[],buttons=["xlsx","pdf"].map(format=>({dataset:{patientRecordsExport:format},setAttribute(){},querySelector:()=>({textContent:""})}));
  const c=vm.createContext({AlphaClinical:require("../src/js/clinical-records"),state:{screen:"app",patientRecordsMonth:"all",page:"records",role,subview:"list",medicalRecordsView:"patients",search:"",syncGeneration:1,firebase:{uid:"synthetic-"+role,idToken:"synthetic"}},data:{patients:[{id:"PAT-02",name:"Zelda Synthetic",age:18,sex:"Female",contact:"09123456789",email:"z@example.test",password:"NEVER-EXPORT"},{id:"PAT-01",name:"Alpha Synthetic",age:0,sex:"Male",contact:"09000000001",email:"a@example.test",medicalHistory:"NEVER-EXPORT"}]},document:{querySelectorAll:()=>buttons},AlphaSmpe:{text:value=>value==null?"Not recorded":String(value)},esc:value=>String(value??""),initials:()=>"SP",toast:(...args)=>notices.push(args),window:{desktopBridge:{exportPatientRecords:async p=>{payloads.push(p);return{canceled:true};}}}});
  for(const name of ["monthlyPatientRecords","renderRecordMonthFilter","renderPatientMonthSelector","filteredPatientRecords","patientRecordsExportPayload","syncPatientRecordsExportControls","exportPatientRecords","renderPatientRecordsDirectory"])vm.runInContext(appFunction(name),c);
  return{c,payloads,notices,buttons};
}
test("Admin/Staff see both export buttons; rows use the visible alphabetical search results and six fields only",()=>{
  for(const role of ["admin","staff"]){const {c}=fixture(role),html=c.renderPatientRecordsDirectory();for(const format of ["xlsx","pdf"])assert.match(html,new RegExp('data-patient-records-export="'+format+'"'));
    const all=c.patientRecordsExportPayload("xlsx");assert.deepEqual(Array.from(all.rows,r=>r.patientId),["PAT-01","PAT-02"]);assert.equal(all.rows[0].age,"0");assert.doesNotMatch(JSON.stringify(all),/NEVER-EXPORT|medicalHistory|password|idToken/);
    c.state.search="Zelda";const filtered=c.patientRecordsExportPayload("pdf");assert.equal(filtered.rows.length,1);assert.equal(filtered.rows[0].patientId,"PAT-02");assert.equal(filtered.filters.search,"Zelda");
    c.state.search="not found";assert.match(c.renderPatientRecordsDirectory(),/data-patient-records-export="xlsx" disabled/);
  }
});
test("Patient Records uses View Records as its column heading and View as each action label",()=>{
  for(const role of ["admin","staff","doctor"]){
    const {c}=fixture(role),html=c.renderPatientRecordsDirectory();
    assert.match(html,/<th scope="col">View Records<\/th>/);
    assert.doesNotMatch(html,/<th scope="col">Actions<\/th>/);
    const buttons=[...html.matchAll(/<button class="action-btn patient-record-view"[^>]*>(.*?)<\/button>/g)];
    assert.equal(buttons.length,2);
    assert.ok(buttons.every(button=>button[1].replace(/<[^>]*>/g,"").trim()==="View"));
    assert.match(html,/aria-label="View records for Alpha Synthetic" data-patient-view="PAT-01"/);
  }
});

test("a canceled dialog never announces success; successful saves and errors release both controls truthfully",async()=>{
  const {c,notices,buttons}=fixture("staff");assert.equal(await c.exportPatientRecords("xlsx"),false);assert.equal(notices.length,0);assert.ok(buttons.every(b=>!b.disabled));
  c.window.desktopBridge.exportPatientRecords=async()=>({ok:true,filename:"patients.pdf"});assert.equal(await c.exportPatientRecords("pdf"),true);assert.equal(notices.at(-1)[0],"PDF saved: patients.pdf");
  c.window.desktopBridge.exportPatientRecords=async()=>({ok:false,error:"Synthetic failure"});assert.equal(await c.exportPatientRecords("pdf"),false);assert.deepEqual(notices.at(-1),["Synthetic failure","error"]);assert.equal(c.state.patientRecordsExportBusy,"");
});
test("duplicate exports are blocked and switched-account completions cannot show stale success",async()=>{
  const {c,payloads,notices,buttons}=fixture();let finish;c.window.desktopBridge.exportPatientRecords=p=>{payloads.push(p);return new Promise(resolve=>{finish=resolve;});};
  const one=c.exportPatientRecords("pdf");assert.ok(buttons.every(b=>b.disabled));assert.equal(await c.exportPatientRecords("xlsx"),false);assert.equal(payloads.length,1);
  c.state.firebase.uid="different-account";c.state.syncGeneration++;finish({ok:true,filename:"not-shown.pdf"});assert.equal(await one,false);assert.equal(notices.length,0);assert.ok(buttons.every(b=>!b.disabled));
});
test("wrong roles/pages/subviews, missing sessions, unsupported formats, empty matches and unavailable bridges never export",async()=>{
  for(const kind of ["role","page","section","subview","screen","session","format","empty","bridge"]){const {c,payloads}=fixture();
    if(kind==="role")c.state.role="patient";if(kind==="page")c.state.page="reports";if(kind==="section")c.state.medicalRecordsView="history";if(kind==="subview")c.state.subview="detail";if(kind==="screen")c.state.screen="login";if(kind==="session")c.state.firebase=null;if(kind==="empty")c.state.search="not found";if(kind==="bridge")c.window.desktopBridge=null;
    assert.equal(await c.exportPatientRecords(kind==="format"?"csv":"xlsx"),false,kind);assert.equal(payloads.length,0,kind);
  }
});
