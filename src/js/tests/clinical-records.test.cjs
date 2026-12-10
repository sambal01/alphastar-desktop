const { test } = require("node:test"), assert=require("node:assert/strict");
const clinical=require("../clinical-records");
test("Desktop and backend agree on service field policy without hiding legacy notes",()=>{
  const server=require("../../../backend/src/clinical-records").__test;
  for(const name of ["Complete Laboratory","Digital X-Ray","ECG","2D Echo","Drug Test","Ultrasound with Transvaginal","Blood Chemistry Promo Package (8 Tests)","Check-Up Bata-Matanda","Pap Smear","Circumcision (Tuli)","Vaccination Services","Anti-Rabies Vaccine","Anti-Tetanus Toxoid","School Package","Buntis Package","Employment Package","Unknown custom service"]){
    for(const extra of [{},{notes:{findings:"Existing note"}},{documentationMode:"clinical_notes"},{documentationMode:"vitals_only"}]){
      const record={serviceName:name,...extra};assert.equal(clinical.documentationMode(record),server.documentationMode(record),name);
    }
  }
});
const nov="2026-11-30T15:59:00Z",dec="2026-11-30T16:00:00Z";
const form=(uid,date,extra={})=>({userId:uid,patientSubmitted:true,recordType:"patient_medical_record",status:"Approved",reviewedAt:date,...extra});
test("Manila month rollover resets the view, never deletes November's 300 approved patients",()=>{
  const patients=Array.from({length:300},(_,i)=>({id:"P"+i,userId:"u"+i})),records=patients.map(p=>form(p.userId,nov));
  assert.equal(clinical.month(nov),"2026-11");assert.equal(clinical.month(dec),"2026-12");
  assert.equal(clinical.directory(patients,records,clinical.month(nov)).length,300);
  assert.equal(clinical.directory(patients,records,clinical.month(dec)).length,0);
  assert.equal(clinical.directory(patients,records,"2026-11").length,300);
  assert.equal(records.length,300);assert.equal(patients.length,300);
});
test("pending accounts stay out of Patient Records; SMAPE+MAPE and resubmissions count one patient in the first approval month",()=>{
  const patients=[{id:"P1",userId:"one"},{id:"P2",userId:"two"},{id:"P1-copy",userId:"one"}],records=[form("one",nov),form("one",dec,{examinationType:"mape"}),form("two",null,{status:"Pending"})];
  assert.equal(clinical.directory(patients,records,"2026-11").length,1);
  assert.equal(clinical.directory(patients,records,"2026-12").length,0);
  records[0]={...records[0],status:"Pending",reviewedAt:undefined,reviewHistory:[form("one",nov)]};
  assert.equal(clinical.directory(patients,records,"2026-11").length,1);
  assert.deepEqual(clinical.months(patients,records,dec),["2026-12","2026-11"]);
});
test("legacy undated records stay accessible without inventing registration dates; clinic-only records use their creation month",()=>{
  const patients=[{id:"legacy"},{id:"mobile-legacy",userId:"old"},{id:"clinic",clinicRecordId:"c",clinicRegisteredAt:nov}],records=[form("old","")];
  assert.equal(clinical.directory(patients,records,"undated").length,2);
  assert.equal(clinical.directory(patients,records,"2026-11").length,1);
  assert.equal(clinical.directory(patients,records,"all").length,3);
  assert.equal(clinical.monthLabel("2026-11"),"November 2026");
});
