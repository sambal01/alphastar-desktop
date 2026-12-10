"use strict";
const test=require("node:test"),assert=require("node:assert/strict"),fs=require("node:fs"),vm=require("node:vm"),{inflateRawSync}=require("node:zlib");
const smpe=require("../src/js/smpe"),{buildSmpeHistoryWorkbook,exportFilename,validatePayload}=require("../smpe-history-export");
const source=fs.readFileSync(require.resolve("../src/app.js"),"utf8");
function appFunction(name){const start=source.search(new RegExp("^(?:async )?function "+name+"\\(","m"));assert.ok(start>=0);const rest=source.slice(start),end=rest.indexOf("\n}");return rest.slice(0,end+2);}
const record=(type,key)=>({id:key,recordKey:key,userId:"patient",patientSubmitted:true,recordType:"patient_medical_record",examinationType:type,revision:1,status:"Pending Review",submittedAt:"2026-11-03T03:00:00Z",medicalRecordId:type.toUpperCase()+"-SYNTHETIC",personalBackground:{firstName:"Synthetic",school:"Synthetic school",guardianName:"Synthetic guardian",companyOccupation:"Synthetic company",emergencyContactName:"Synthetic contact"},medicalHistory:{tuberculosis:"no"},physicalAssessment:{height:"170"}});
test("Patient Approval and Patient History each offer SMAPE and MAPE with separate datasets and date filters",()=>{
 const records=[record("smape","student"),record("mape","general")];
 for (const [type,key] of [["smape","old-student"],["mape","old-general"]]) records.push({...record(type,key),status:"Approved",reviewedAt:"2026-11-03T04:00:00Z"});
 const c=vm.createContext({AlphaSmpe:smpe,AlphaClinical:{...require("../src/js/clinical-records"),month:()=>"2026-11"},data:{medicalRecords:records,patients:[]},state:{role:"staff",medicalRecordsView:"approval",search:""},esc:smpe.escape,desktopWorkspaceRole:()=>c.state.role});
 for(const name of ["renderRecordMonthFilter","medicalRecordsViewOptions","smpeDirectoryDateKey","smpeData","smpeStatusBadge","filteredSmpeDirectory","renderSmpeDirectory","smpeHistoryExportPayload"])vm.runInContext(appFunction(name),c);
 assert.deepEqual(Array.from(c.medicalRecordsViewOptions(),v=>v[2]),["Patient Approval","Patient History"]);
 for(const [view,expected]of [["approval","student"],["mape","general"],["history","old-student"],["mape_history","old-general"]]){
  c.state.medicalRecordsView=view;assert.deepEqual(Array.from(c.filteredSmpeDirectory(),v=>v.key),[expected]);
  const html=c.renderSmpeDirectory(),history=smpe.historyView(view);
  assert.match(html, /class="toolbar smpe-directory-toolbar"[\s\S]*<select data-smpe-type-filter/);
  assert.doesNotMatch(html, /smpe-review-tabs|data-medical-records-view=/);
  assert.match(html, /<th>FORM RECORD<\/th>/);
  assert.doesNotMatch(html, /<th>(?:SMAPE|MAPE) Record<\/th>/);
  for (const type of ["smape","mape"]) {
   assert.ok(html.includes('<option value="'+type+'" '+(type===smpe.viewType(view)?'selected':'')+'>'+type.toUpperCase()+'</option>'));
  }
  assert.equal(html.includes('data-smpe-history-export="pdf"'),history);
  assert.equal(html.includes('data-smpe-date-filter="'+view+'"'),!history);
  if(history)assert.match(html,/type="month"[\s\S]*data-record-month="forms"/);
 }
 assert.notEqual(smpe.dateFilterKey("approval"),smpe.dateFilterKey("mape"));assert.notEqual(smpe.dateFilterKey("history"),smpe.dateFilterKey("mape_history"));
 for (const [view, expected] of [["approval",["general","student"]],["history",["old-general","old-student"]]]) {
  Object.assign(c.state,{medicalRecordsView:view,smpeFormTypeFilter:"all",search:""});
  assert.deepEqual(Array.from(c.filteredSmpeDirectory(),item=>item.key).sort(),expected);
  assert.match(c.renderSmpeDirectory(),/<option value="all" selected>All forms<\/option>/);
  const result=c.smpeHistoryExportPayload("xlsx");assert.equal(result.examinationType,"all");
  assert.deepEqual(Array.from(result.rows,row=>row.examinationType).sort(),["mape","smape"]);
  c.state[smpe.dateFilterKey(view,"all")]="2026-11-04";assert.equal(c.filteredSmpeDirectory().length,smpe.historyView(view)?2:0);
  c.state[smpe.dateFilterKey(view,"all")]="";c.state.search="SMAPE-SYNTHETIC";assert.equal(c.filteredSmpeDirectory().length,1);
 }
 assert.notEqual(smpe.dateFilterKey("history","all"),smpe.dateFilterKey("history"));
 assert.notEqual(smpe.dateFilterKey("history","all"),smpe.dateFilterKey("mape_history"));
 c.state.role="doctor";assert.deepEqual(Array.from(c.medicalRecordsViewOptions(),v=>v[0]),[]);
});
test("MAPE snapshots, notes and previews use MAPE fields and its own image; reviewed versions retain the kind",()=>{
 const general=record("mape","general"),student=record("smape","student");
 general.reviewHistory=[{...general,status:"Approved",revision:1}];general.revision=2;
 const grouped=smpe.collect([general,student]);assert.equal(grouped.history[0].record.examinationType,"mape");
 general.personalBackground.presentAddress='Synthetic address';general.personalBackground.requestedBy='Synthetic clinic';
 const html=smpe.recordFormHtml(general);assert.match(html,/assets\/MAPE-preview.png/);assert.match(html,/Synthetic address/);assert.match(html,/Synthetic clinic/);assert.doesNotMatch(html,/Synthetic school|Synthetic guardian/);
 assert.equal((html.match(/class="smpe-paper-entry smpe-paper-mark"/g)||[]).length,1);assert.ok(smpe.personalFieldsFor(general).some(([key])=>key==='presentAddress'));
 assert.throws(()=>smpe.formHtml(general,"./assets/SMAPE.jpg"));
});
function entries(buffer){const files={};let offset=0;while(buffer.readUInt32LE(offset)===0x04034b50){const size=buffer.readUInt32LE(offset+18),n=buffer.readUInt16LE(offset+26),extra=buffer.readUInt16LE(offset+28),name=buffer.subarray(offset+30,offset+30+n).toString(),start=offset+30+n+extra;files[name]=inflateRawSync(buffer.subarray(start,start+size)).toString();offset=start+size;}return files;}
test("MAPE history downloads have MAPE workbook names, headings, filters and filename rather than SMAPE labels",()=>{
 const payload={format:"xlsx",examinationType:"mape",rows:[{patientName:"Synthetic",patientNo:"PAT-SYNTHETIC",recordId:"MAPE-SYNTHETIC",revision:1,status:"Approved",submittedAt:"2026-11-03T03:00:00Z",reviewedAt:"2026-11-03T04:00:00Z",reviewer:"Synthetic"}]};
 const files=entries(buildSmpeHistoryWorkbook(payload));
 assert.match(files["xl/workbook.xml"],/sheet name="MAPE History"/);assert.match(files["xl/worksheets/sheet1.xml"],/Confidential MAPE History/);
 assert.doesNotMatch(JSON.stringify(files),/SMAPE History|SMPE History|\$\{input/);
 assert.match(exportFilename("pdf",new Date(),"mape"),/alphastar-mape-history/);
 assert.throws(()=>validatePayload({...payload,examinationType:"invalid"}));
});
