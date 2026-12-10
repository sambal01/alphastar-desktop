'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const smpe=require('../smpe'),source=fs.readFileSync(require.resolve('../../app.js'),'utf8');
function fn(name){const start=source.lastIndexOf('\nfunction '+name+'(')+1||source.lastIndexOf('\nasync function '+name+'(')+1;assert.ok(start>0,name);const rest=source.slice(start),end=rest.slice(1).search(/\n(?:async )?function /);return end<0?rest:rest.slice(0,end+1);}
const draft=()=>({personalBackground:{firstName:'Synthetic',lastName:'Patient',age:'22',dateOfBirth:'2004-01-01',emailAddress:'test@example.test',sex:'Female'},medicalHistory:{},medicalHistoryDetails:{},physicalAssessment:{height:'160',bloodPressure:'120/80'}});
test('full-form validation identifies the exact incorrect field without mutating patient answers',()=>{
 const now=Date.parse('2026-11-18T01:00:00Z');
 for(const [section,key,value]of [['personalBackground','firstName',''],['personalBackground','lastName',''],['personalBackground','age','999'],['personalBackground','dateOfBirth','2026-02-30'],['personalBackground','dateOfBirth','2026-11-19'],['personalBackground','emailAddress','not-an-email'],['personalBackground','sex','invalid'],['physicalAssessment','bloodPressure','120'],['physicalAssessment','height','-5'],['medicalHistory','asthmaLungDisease','maybe'],['medicalHistoryDetails','asthmaLungDisease','x'.repeat(2001)]]){
  const input=draft();input[section][key]=value;const before=JSON.stringify(input),issue=smpe.fullEditIssue(input,now);assert.equal(issue.name,section+'.'+key);assert.ok(issue.message);assert.equal(JSON.stringify(input),before);
 }
 assert.equal(smpe.fullEditIssue(draft(),now),null);
 assert.equal(smpe.fullEditIssue({physicalAssessment:{weight:'65'}},now,{vitalsOnly:true}),null);
 assert.equal(smpe.fullEditIssue({physicalAssessment:{}},now,{vitalsOnly:true}).name,'physicalAssessment.height');
});
function logs(){const c=vm.createContext({state:{role:'admin',page:'logs',search:'',systemLogSection:'desktop'},data:{auditLogs:[]},resolveSystemLogActor:row=>row,normalizeSystemLogDate:value=>value});for(const name of ['systemLogSectionValue','currentSystemLog','systemLogLogin','systemLogActivity','systemLogActionOptions','normalizeSystemLogAction','systemLogMatchesAction','systemLogDateKey','systemLogSummaryText','filteredSystemLogs','systemLogExportPayload'])vm.runInContext(fn(name),c);return c;}
test('desktop, mobile and operational activity sections exclude retired modules in both rows and exports without deleting logs',()=>{
 const c=logs(),row=(id,source,action,targetType='')=>({id,source,action,actionLabel:action,targetType,createdAt:'2026-11-18T01:00:00Z'});
 c.data.auditLogs=[row('desktop-login','desktop','login'),row('inventory','desktop','inventory_updated'),row('form','mobile','patient_medical_record_submitted'),row('mobile-pin','mobile','patient_pin_verified'),row('visit','desktop','clinical_visit_released'),row('appointment','desktop','appointment_completed'),row('schedule','mobile','schedule_updated'),row('queue','desktop','called','queue'),row('old-service','desktop','service_started')];
 const before=JSON.stringify(c.data.auditLogs);
 for(const [section,ids]of [['desktop',['desktop-login']],['mobile',[]],['activity',['desktop-login','inventory','form','mobile-pin','visit']]]){
  c.state.systemLogSection=section;const rows=c.filteredSystemLogs(),payload=c.systemLogExportPayload('pdf');assert.deepEqual(Array.from(rows,row=>row.id).sort(),ids.sort());assert.deepEqual(Array.from(payload.rows,row=>row.id).sort(),ids.sort());assert.equal(payload.filters.section,section);assert.doesNotMatch(JSON.stringify(payload),/appointment|schedule|queue|old-service/);
 }
 assert.equal(JSON.stringify(c.data.auditLogs),before);assert.doesNotMatch(JSON.stringify(c.systemLogActionOptions()),/appointment|schedule|SMAPE|MAPE/);
 c.state.search='inventory';assert.deepEqual(Array.from(c.filteredSystemLogs(),row=>row.id),['inventory']);
 assert.equal(c.systemLogMatchesAction({action:'staff_pin_changed'},'security'),true);
 assert.equal(c.systemLogMatchesAction({action:'inventory_updated'},'account_updated'),false);
});
test('profile photo sources reject scripts, remote trackers, oversized data and vector images',()=>{
 const c=vm.createContext({});vm.runInContext(fn('profilePhotoSource'),c);
 const good='data:image/png;base64,QUJDRA==';assert.equal(c.profilePhotoSource(good),good);
 for(const value of ['javascript:bad','https://example.test/tracker.png','data:image/svg+xml;base64,QUJDRA==','data:image/png;base64," onerror="bad','data:image/png;base64,'+'A'.repeat(175000),null])assert.equal(c.profilePhotoSource(value),'');
});
test('a photo finishing compression after an account switch cannot call the save API or modify the new account',async()=>{
 let finish,saves=0;const controls=[{disabled:false}],input={value:'selected'};
 const c=vm.createContext({state:{firebase:{uid:'one'},syncGeneration:1},document:{querySelectorAll:()=>controls,querySelector:()=>null},setSyncStatus(){},toast(){},activeProfile:()=>({photo:''}),compressProfilePhoto:()=>new Promise(resolve=>finish=resolve),saveProfilePhoto:async()=>{saves++;return true;}});
 for(const name of ['profilePhotoSource','changeProfilePhoto'])vm.runInContext(fn(name),c);
 const operation=c.changeProfilePhoto({type:'image/png'},input);assert.equal(controls[0].disabled,true);
 c.state.firebase={uid:'two'};c.state.syncGeneration++;finish('data:image/png;base64,QUJDRA==');await operation;
 assert.equal(saves,0);assert.equal(input.value,'');assert.equal(c.state.profilePhotoOperation,undefined);
});

test('cancelling a requested profile crop re-enables controls without saving a photo',async()=>{
 let saves=0,options;const controls=[{disabled:false}],input={value:'chosen'};
 const c=vm.createContext({state:{screen:'app',page:'access',firebase:{uid:'one'},syncGeneration:1,syncStatus:'offline',syncMessage:'Offline'},document:{querySelectorAll:()=>controls,querySelector:()=>null},setSyncStatus(status,message){c.state.syncStatus=status;c.state.syncMessage=message;},toast(){},activeProfile:()=>({photo:''}),compressProfilePhoto:async(_file,settings)=>{options=settings;return '';},saveProfilePhoto:async()=>{saves++;return true;}});
 for(const name of ['profilePhotoSource','changeProfilePhoto'])vm.runInContext(fn(name),c);
 await c.changeProfilePhoto({type:'image/png'},input);assert.equal(options.crop,true);assert.equal(saves,0);assert.equal(controls[0].disabled,false);assert.equal(input.value,'');assert.equal(c.state.profilePhotoOperation,undefined);assert.equal(c.state.syncStatus,'offline');assert.equal(c.state.syncMessage,'Offline');
});
test('queued profile writes refuse an account change before obtaining a token or sending a request',async()=>{
 let run,requests=0;const profile={name:'Synthetic Admin',email:'admin@example.test',contact:'09123456789',address:'Test',photo:''};
 const c=vm.createContext({state:{firebase:{uid:'one',idToken:'one'},syncGeneration:1},document:{querySelector:()=>null},activeProfile:()=>profile,normalizeEmail:value=>value,profileValuesAreComplete:()=>true,didEmailChange:()=>false,window:{AlphaFirebase:{updateOwnProfile:true}},AlphaFirebase:{updateOwnProfile:async()=>{requests++;return{profile};}},queueProfileUpdate:job=>new Promise((resolve,reject)=>{run=()=>job().then(resolve,reject);}),ensureFirebaseSession:async()=>{},toast(){},console});
 vm.runInContext(fn('applyProfileFormData'),c);const pending=c.applyProfileFormData(profile,{allowPasswordChange:false});
 c.state.firebase={uid:'two',idToken:'two'};c.state.syncGeneration++;await run();assert.equal(await pending,false);assert.equal(requests,0);
});

test('profile photo changes do not submit unsaved personal details, passwords or PINs',async()=>{
 for(const [field,value]of [['name','Changed Name'],['contact','09999999999'],['address','Changed address'],['currentPassword','secret'],['newPassword','secret'],['confirmPassword','secret'],['currentPin','123456'],['pin','123456'],['confirmPin','123456']]){
  let requests=0;const profile={name:'Synthetic Admin',email:'admin@example.test',contact:'09123456789',address:'Test',photo:''};
  const values={...profile,[field]:value};const c=vm.createContext({state:{firebase:{uid:'one'},syncGeneration:1},profileAutoSaveTimer:null,clearTimeout(){},document:{querySelector:()=>({})},profileFormValues:()=>values,activeProfile:()=>profile,didEmailChange:(a,b)=>a!==b,profileValuesAreComplete:()=>true,toast(){},applyProfileFormData:async()=>{requests++;return true;}});
  vm.runInContext(fn('saveProfilePhoto'),c);assert.equal(await c.saveProfilePhoto('data:image/png;base64,QUJDRA==','Saved'),false,field);assert.equal(requests,0,field);assert.equal(profile.photo,'',field);assert.equal(values[field],value,field);
 }
});
