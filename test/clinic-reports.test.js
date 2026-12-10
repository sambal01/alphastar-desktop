'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),Reports=require('../src/js/clinic-reports');
const empty=()=>({patients:[],medicalRecords:[],inventory:[],transactions:[],supplies:[],supplyTransactions:[]});
const options={now:new Date('2026-10-22T04:00:00Z'),sourceReadAt:new Date('2026-10-22T03:59:00Z')};
function fixture(){
  const old={revision:1,submittedAt:'2026-10-20T02:00:00+08:00',status:'Approved',reviewedAt:'2026-10-22T00:00:00+08:00'};
  return {
    patients:[{id:'p1',userId:'u1',name:'NEVER-EXPORT-NAME',phone:'NEVER-EXPORT-PHONE'},{id:'p1-copy',userId:'u1',updatedAt:'2026-10-22T04:00:00Z'},{id:'clinic',clinicRecordId:'clinic-1',clinicRegisteredAt:'2026-10-21T16:00:00Z'},{id:'pending',userId:'pending'},{id:'legacy',userId:'legacy'}],
    medicalRecords:[
      {id:'smape',userId:'u1',patientSubmitted:true,recordType:'patient_medical_record',revision:3,status:'Pending',submittedAt:'2026-10-22T01:00:00+08:00',medicalHistory:{secret:'NEVER-EXPORT-MEDICAL'},revisionHistory:[old,{revision:2,submittedAt:'2026-10-22T01:00:00+08:00',status:'Pending'}],reviewHistory:[old]},
      {id:'mape',examinationType:'mape',userId:'u1',patientSubmitted:true,recordType:'patient_medical_record',revision:2,status:'Approved',submittedAt:'2026-10-21T16:00:00Z',reviewedAt:'2026-10-22T02:00:00+08:00',revisionHistory:[{revision:1,examinationType:'mape',status:'Approved',submittedAt:'2026-10-21T16:00:00Z',reviewedAt:'2026-10-22T02:00:00+08:00'}]},
      {id:'legacy',userId:'legacy',patientSubmitted:true,recordType:'patient_medical_record',submittedAt:'2026-10-22',status:'Approved'},
      {id:'pending-form',userId:'pending',patientSubmitted:true,recordType:'patient_medical_record',submittedAt:'2026-10-23',status:'Pending'}
    ],
    inventory:[{id:'i1',stock:5,reorder:10},{id:'i2',stock:0,reorder:10},{id:'i3',stock:100,reorder:10},{id:'i4',stock:''}],
    transactions:[{id:'t1',createdAt:'2026-10-22T01:00:00+08:00',type:'restock',quantity:20},{id:'t2',date:'2026-10-22',type:'removed',quantity:-3}],
    supplies:[{id:'s1',stock:8,reorder:3},{id:'s2',stock:0,reorder:3},{id:'s3',stock:3}],
    supplyTransactions:[{id:'t1',createdAt:'2026-10-22T02:00:00+08:00',mode:'add',quantity:50},{id:'t2',createdAt:'2026-10-22T03:00:00+08:00',mode:'remove',quantity:-2},{id:'t3',createdAt:'2026-10-22T04:00:00+08:00',type:'adjustment'}]
  };
}
test('daily, Monday-Sunday weekly and monthly periods handle leap years and year boundaries',()=>{
  assert.deepEqual(Reports.period('daily','2026-10-22').days,['2026-10-22']);
  const week=Reports.period('weekly','2027-01-01');assert.equal(week.start,'2026-12-28');assert.equal(week.end,'2027-01-03');assert.equal(week.days.length,7);
  assert.equal(Reports.period('weekly','2026-10-25').start,'2026-10-19');assert.equal(Reports.period('monthly','2024-02-20').days.length,29);assert.equal(Reports.period('monthly','2026-02-20').days.length,28);
  for(const [kind,date]of [['yearly','2026-10-22'],['daily','2026-02-30'],['daily',''],['monthly','bad']])assert.throws(()=>Reports.period(kind,date));
});
test('dates use Asia/Manila and reject ambiguous or missing values',()=>{
  assert.equal(Reports.dateKey('2026-10-21T15:59:59Z'),'2026-10-21');assert.equal(Reports.dateKey('2026-10-21T16:00:00Z'),'2026-10-22');assert.equal(Reports.dateKey({seconds:Date.parse('2026-10-21T16:00:00Z')/1000}),'2026-10-22');
  for(const value of [null,undefined,'','2026-02-30','2026-02-30T00:00:00Z','10/22/2026','2026-10-22T09:00:00'])assert.equal(Reports.dateKey(value),'');
});
test('daily counts follow approved registrations, both forms and separate inventories, without identities',()=>{
  const data=fixture(),before=JSON.stringify(data),r=Reports.validate(Reports.build(data,'daily','2026-10-22',options));
  assert.deepEqual(r.counts.patients,{registrations:2,mobile:1,clinic:1});
  assert.deepEqual(r.counts.forms,{submissions:3,smape:2,mape:1,pending:1,reviews:2,approved:2,rejected:0});
  assert.deepEqual(r.counts.inventory,{transactions:2,restocks:1,removals:1,otherTransactions:0,items:4,inStock:1,lowStock:1,outOfStock:1,unknownStock:1});
  assert.deepEqual(r.counts.supplies,{transactions:3,restocks:1,removals:1,otherTransactions:1,items:3,inStock:1,lowStock:0,outOfStock:1,unknownStock:1});
  assert.equal(r.quality.patients,1);assert.equal(r.quality.reviews,1);assert.equal(r.quality.duplicates,1);assert.equal(r.daily[0].patients,2);assert.equal(r.daily[0].supplyTransactions,3);
  assert.doesNotMatch(JSON.stringify(r),/NEVER-EXPORT|patientName|phone|medicalHistory|password|appointments|queue/);assert.equal(JSON.stringify(data),before);
});
test('returning patients preserve first registration and corrections do not duplicate submissions or reviews',()=>{
  const data=empty();data.patients=[{id:'p',userId:'u'}];
  const first={revision:1,status:'Approved',submittedAt:'2025-10-01',reviewedAt:'2025-10-02'};
  data.medicalRecords=[{id:'m',userId:'u',patientSubmitted:true,recordType:'patient_medical_record',firstApprovedAt:'2025-10-02',revision:4,status:'Approved',submittedAt:'2026-10-22',reviewedAt:'2026-10-22',reviewHistory:[first,{revision:3,status:'Approved',submittedAt:'2026-10-22',reviewedAt:'2026-10-22'}],revisionHistory:[first,{revision:2,status:'Pending',submittedAt:'2026-10-22'},{revision:3,status:'Approved',submittedAt:'2026-10-22',reviewedAt:'2026-10-22'}]}];
  const current=Reports.build(data,'monthly','2026-10-22',options);assert.equal(current.counts.patients.registrations,0);assert.equal(current.counts.forms.submissions,1);assert.equal(current.counts.forms.reviews,1);
  const previous=Reports.build(data,'monthly','2025-10-01',options);assert.equal(previous.counts.patients.registrations,1);assert.equal(previous.counts.forms.submissions,1);assert.equal(previous.counts.forms.reviews,1);
});
test('deduplication honors stable IDs and tombstones; pending accounts do not register patients',()=>{
  const data=empty();data.patients=[{id:'pending',userId:'pending',createdAt:'2026-10-22'},{id:'never',userId:'never'},{id:'deleted',clinicRecordId:'c',clinicRegisteredAt:'2026-10-22'},{id:'deleted',clinicRecordId:'c',deleted:true,updatedAt:'2026-10-22T00:00:00Z'},{name:'Same Name'}];
  data.medicalRecords=[{id:'pending-form',userId:'pending',patientSubmitted:true,recordType:'patient_medical_record',status:'Pending',submittedAt:'2026-10-22'}];
  const r=Reports.build(data,'daily','2026-10-22',options);assert.equal(r.counts.patients.registrations,0);assert.equal(r.counts.forms.pending,1);assert.equal(r.quality.duplicates,1);assert.equal(r.quality.missingIds,1);
});
test('foreign history is ignored and unchanged pending saves count only once',()=>{
  const data=empty();data.medicalRecords=[{id:'form',userId:'u',patientSubmitted:true,recordType:'patient_medical_record',revision:2,status:'Pending',submittedAt:'2026-10-22',revisionHistory:[{revision:1,status:'Pending',submittedAt:'2026-10-22'},{revision:4,userId:'other',status:'Approved',submittedAt:'2026-10-22',reviewedAt:'2026-10-22'},{revision:5,examinationType:'mape',status:'Approved',submittedAt:'2026-10-22',reviewedAt:'2026-10-22'}]}];
  const r=Reports.build(data,'daily','2026-10-22',options);assert.equal(r.counts.forms.submissions,1);assert.equal(r.counts.forms.pending,1);assert.equal(r.counts.forms.reviews,0);
});
test('equivalent timestamp, Date and ISO form-history values share one submission',()=>{
  const data=empty(),date=new Date('2026-10-22T01:00:00Z');
  data.medicalRecords=[{id:'form',userId:'u',patientSubmitted:true,recordType:'patient_medical_record',revision:3,status:'Pending',submittedAt:date,revisionHistory:[{revision:1,status:'Pending',submittedAt:{seconds:date.getTime()/1000}},{revision:2,status:'Pending',submittedAt:date.toISOString()}]}];
  assert.equal(Reports.validate(Reports.build(data,'daily','2026-10-22',options)).counts.forms.submissions,1);
});
test('monthly totals retain empty days and archives; inventory is current, not a false historical balance',()=>{
  const data=fixture(),before=JSON.stringify(data),r=Reports.validate(Reports.build(data,'monthly','2026-10-01',options));assert.equal(r.daily.length,31);assert.equal(r.daily[0].patients,0);assert.equal(r.counts.inventory.items,4);assert.match(Reports.SCOPE,/not a period-end balance/);
  const next=Reports.validate(Reports.build(data,'monthly','2026-11-01',options));assert.equal(next.counts.patients.registrations,0);assert.equal(next.counts.forms.submissions,0);assert.equal(next.counts.supplies.transactions,0);assert.equal(next.counts.supplies.items,3);assert.equal(JSON.stringify(data),before);
  assert.ok(Reports.validate(Reports.build(empty(),'weekly','2026-10-22',options)).daily.every(row=>Reports.DAILY_COLUMNS.every(([key])=>row[key]===0)));
});
test('validation rejects tampered periods, schema, totals and stock buckets, and strips hidden fields',()=>{
  const original=Reports.build(fixture(),'daily','2026-10-22',options);
  for(const mutate of [r=>r.counts.patients.registrations++,r=>r.daily[0].supplyTransactions++,r=>r.daily[0].date='2026-10-21',r=>r.counts.supplies.inStock++,r=>r.counts.forms.mape++,r=>r.counts.inventory.items=-1,r=>r.generatedAt='bad',r=>r.quality.reviews=-1,r=>r.end='2026-10-23',r=>r.schema=1]){const r=structuredClone(original);mutate(r);assert.throws(()=>Reports.validate(r));}
  const injected={...original,password:'NEVER-EXPORT',scope:'untrusted'};assert.equal(Reports.validate(injected).password,undefined);assert.equal(Reports.validate(injected).scope,undefined);
  assert.throws(()=>Reports.build({},'daily','2026-10-22',options));
  for(const key of Object.keys(empty())){const missing=empty();delete missing[key];assert.throws(()=>Reports.build(missing,'daily','2026-10-22',options));}
});
module.exports={fixture,empty,options};
