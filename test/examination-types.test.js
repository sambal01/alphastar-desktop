"use strict";
const test=require("node:test"),assert=require("node:assert/strict"),fs=require("node:fs"),vm=require("node:vm"),{inflateRawSync}=require("node:zlib");
const smpe=require("../src/js/smpe"),{buildSmpeHistoryWorkbook,exportFilename,validatePayload}=require("../smpe-history-export");
const source=fs.readFileSync(require.resolve("../src/app.js"),"utf8");
function appFunction(name){const start=source.search(new RegExp("^(?:async )?function "+name+"\\(","m"));assert.ok(start>=0);const rest=source.slice(start),end=rest.indexOf("\n}");return rest.slice(0,end+2);}
const record=(type,key)=>({id:key,recordKey:key,userId:"patient",patientSubmitted:true,recordType:"patient_medical_record",examinationType:type,revision:1,status:"Pending Review",submittedAt:"2026-11-03T03:00:00Z",medicalRecordId:type.toUpperCase()+"-SYNTHETIC",personalBackground:{firstName:"Synthetic",school:"Synthetic school",guardianName:"Synthetic guardian",companyOccupation:"Synthetic company",emergencyContactName:"Synthetic contact"},medicalHistory:{tuberculosis:"no"},physicalAssessment:{height:"170"}});
test("approvals and their nested history retain separate datasets, form headings and date filters",()=>{
 const records=[record("smape","student"),record("mape","general")];records.push({...record("mape","old-general"),status:"Approved",reviewedAt:"2026-11-03T04:00:00Z"});
 const c=vm.createContext({AlphaSmpe:smpe,data:{medicalRecords:records,patients:[]},state:{role:"staff",medicalRecordsView:"approval",search:""},esc:smpe.escape,desktopWorkspaceRole:()=>c.state.role});
 for(const name of ["medicalRecordsViewOptions","smpeDirectoryDateKey","smpeData","smpeStatusBadge","filteredSmpeDirectory","renderSmpeDirectory"])vm.runInContext(appFunction(name),c);
 assert.deepEqual(Array.from(c.medicalRecordsViewOptions(),v=>v[2]),["Patient Records","SMAPE Approval","MAPE Approval"]);
 for(const [view,expected]of [["approval","student"],["mape","general"],["mape_history","old-general"]]){
  c.state.medicalRecordsView=view;assert.deepEqual(Array.from(c.filteredSmpeDirectory(),v=>v.key),[expected]);
  const html=c.renderSmpeDirectory();assert.equal((html.match(/data-medical-records-view=/g)||[]).length,1);assert.ok(html.includes(smpe.viewType(view).toUpperCase()+(smpe.historyView(view)?" Approval":" History")));
 }
 assert.notEqual(smpe.dateFilterKey("approval"),smpe.dateFilterKey("mape"));assert.notEqual(smpe.dateFilterKey("history"),smpe.dateFilterKey("mape_history"));
 c.state.role="doctor";assert.deepEqual(Array.from(c.medicalRecordsViewOptions(),v=>v[0]),["patients"]);
});
test("MAPE snapshots, notes and previews use MAPE fields and its own image; reviewed versions retain the kind",()=>{
 const general=record("mape","general"),student=record("smape","student");
 general.reviewHistory=[{...general,status:"Approved",revision:1}];general.revision=2;
 const grouped=smpe.collect([general,student]);assert.equal(grouped.history[0].record.examinationType,"mape");
 const html=smpe.recordFormHtml(general);assert.match(html,/assets\/MAPE.jpg/);assert.match(html,/Synthetic company/);assert.match(html,/Synthetic contact/);assert.doesNotMatch(html,/Synthetic school|Synthetic guardian/);
 assert.equal((html.match(/class="smpe-paper-entry smpe-paper-mark"/g)||[]).length,1);assert.equal(smpe.personalFieldsFor(general).length,smpe.personalFieldsFor(student).length);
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
