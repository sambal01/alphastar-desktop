'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),Reports=require('../src/js/clinic-reports');
const empty=()=>({appointments:[],queue:[],medicalRecords:[],inventory:[],transactions:[]});
const options={now:new Date('2026-10-22T04:00:00Z'),sourceReadAt:new Date('2026-10-22T03:59:00Z')};
function fixture(){return{
  appointments:[{id:'a1',scheduledAt:'2026-10-21T16:00:00Z',date:'2026-10-21',status:'done',patientName:'NEVER-EXPORT-NAME',phone:'NEVER-EXPORT-PHONE'},{id:'a2',appointmentDate:'2026-10-22',status:'cancelled'},{id:'outside',scheduledAt:'2026-10-21T15:59:59Z',status:'completed'},{id:'undated',status:'pending'},{id:'deleted',date:'2026-10-22',deleted:true}],
  queue:[{id:'q1',checkedInAt:'2026-10-21T16:00:00Z',status:'done'},{id:'q2',createdAt:'2026-10-22T03:00:00+08:00',status:'waiting'}],
  medicalRecords:[{id:'m1',userId:'synthetic',patientSubmitted:true,recordType:'patient_medical_record',revision:2,status:'Pending Review',submittedAt:'2026-10-22T01:00:00+08:00',medicalHistory:{secret:'NEVER-EXPORT-MEDICAL'},revisionHistory:[{revision:1,submittedAt:'2026-10-20T02:00:00+08:00',status:'Approved',reviewedAt:'2026-10-22T00:00:00+08:00'}],reviewHistory:[{revision:1,submittedAt:'2026-10-20T02:00:00+08:00',status:'Approved',reviewedAt:'2026-10-22T00:00:00+08:00'}]},{id:'legacy',userId:'synthetic',patientSubmitted:true,recordType:'patient_medical_record',submittedAt:'2026-10-22',status:'Approved'}],
  inventory:[{id:'i1',stock:5,reorder:10},{id:'i2',stock:0,reorder:10},{id:'i3',stock:100,reorder:10},{id:'i4',stock:''}],
  transactions:[{id:'t1',createdAt:'2026-10-22T01:00:00+08:00',type:'restock',quantity:20},{id:'t2',date:'2026-10-22',type:'dispensed',quantity:-3}]
};}
test('daily, Monday-Sunday weekly and calendar-month ranges handle leap years and year boundaries',()=>{
  assert.deepEqual(Reports.period('daily','2026-10-22').days,['2026-10-22']);
  const week=Reports.period('weekly','2027-01-01');assert.equal(week.start,'2026-12-28');assert.equal(week.end,'2027-01-03');assert.equal(week.days.length,7);
  assert.equal(Reports.period('weekly','2026-10-25').start,'2026-10-19');assert.equal(Reports.period('monthly','2024-02-20').days.length,29);assert.equal(Reports.period('monthly','2026-02-20').days.length,28);
  for(const [kind,date]of [['yearly','2026-10-22'],['daily','2026-02-30'],['daily',''],['monthly','bad']])assert.throws(()=>Reports.period(kind,date));
});
test('report dates are host-timezone independent and reject ambiguous, missing and invalid dates',()=>{
  assert.equal(Reports.dateKey('2026-10-21T15:59:59Z'),'2026-10-21');assert.equal(Reports.dateKey('2026-10-21T16:00:00Z'),'2026-10-22');assert.equal(Reports.dateKey({seconds:Date.parse('2026-10-21T16:00:00Z')/1000}),'2026-10-22');
  for(const date of [null,undefined,'','2026-02-30','2026-02-30T00:00:00Z','10/22/2026','2026-10-22T09:00:00'])assert.equal(Reports.dateKey(date),'');
});
test('daily totals use business dates, current statuses, review dates and unique SMPE versions without leaking patient data',()=>{
  const data=fixture(),before=JSON.stringify(data),r=Reports.validate(Reports.build(data,'daily','2026-10-22',options));
  assert.deepEqual(r.counts.appointments,{total:2,completed:1,cancelled:1,expired:0,noShow:0,active:0,other:0});assert.deepEqual(r.counts.queue,{total:2,completed:1,cancelled:0,active:1,other:0});
  assert.deepEqual(r.counts.smpe,{submissions:2,reviews:1,approved:1,rejected:0});assert.equal(r.quality.reviews,1,'An undated legacy approval is never counted on its submission date');
  assert.deepEqual(r.counts.inventory,{transactions:2,restocks:1,dispensed:1,otherTransactions:0,items:4,lowStock:1,outOfStock:1,unknownStock:1});
  assert.equal(r.daily[0].appointments,2);assert.equal(r.daily[0].reviews,1);assert.equal(r.quality.appointments,1);assert.doesNotMatch(JSON.stringify(r),/NEVER-EXPORT|patientName|phone|medicalHistory|password/);assert.equal(JSON.stringify(data),before);
});
test('deduplication prefers the most recent stable record, honors tombstones and never matches on a patient name',()=>{
  const data=empty();data.appointments=[{id:'a',date:'2026-10-22',status:'pending',updatedAt:'2026-10-21T00:00:00Z'},{id:'a',date:'2026-10-22',status:'completed',updatedAt:'2026-10-22T00:00:00Z'},{id:'b',date:'2026-10-22',status:'completed'},{id:'b',deleted:true,updatedAt:'2026-10-22T00:00:00Z'},{patientName:'Same Name',date:'2026-10-22',status:'completed'}];
  const r=Reports.build(data,'daily','2026-10-22',options);assert.equal(r.counts.appointments.total,1);assert.equal(r.counts.appointments.completed,1);assert.equal(r.quality.duplicates,2);assert.equal(r.quality.missingIds,1);
});
test('monthly daily totals reconcile, preserve empty days, and current inventory is not filtered into a false historical balance',()=>{
  const r=Reports.validate(Reports.build(fixture(),'monthly','2026-10-01',options));assert.equal(r.daily.length,31);assert.equal(r.counts.appointments.total,3);assert.equal(r.daily[0].appointments,0);assert.equal(r.counts.inventory.items,4);assert.match(Reports.SCOPE,/not a period-end balance/);
  const noActivity=Reports.validate(Reports.build(empty(),'weekly','2026-10-22',options));assert.ok(noActivity.daily.every(row=>row.appointments===0));assert.equal(noActivity.counts.appointments.total,0);
});
test('report validation rejects tampered periods, missing dates, inconsistent totals and hidden fields',()=>{
  const original=Reports.build(fixture(),'daily','2026-10-22',options);
  for(const mutate of [r=>r.counts.appointments.total++,r=>r.daily[0].queue++,r=>r.daily[0].date='2026-10-21',r=>r.counts.inventory.items=-1,r=>r.generatedAt='bad',r=>r.quality.reviews=-1,r=>r.end='2026-10-23']){const r=structuredClone(original);mutate(r);assert.throws(()=>Reports.validate(r));}
  const injected={...original,password:'NEVER-EXPORT',scope:'untrusted'};assert.equal(Reports.validate(injected).password,undefined);assert.equal(Reports.validate(injected).scope,undefined);assert.throws(()=>Reports.build({},'daily','2026-10-22',options));
});
module.exports={fixture,empty,options};
