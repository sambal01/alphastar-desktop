'use strict';
const test = require('node:test'), assert = require('node:assert/strict'), fs = require('node:fs'), path = require('node:path'), vm = require('node:vm');
const app = fs.readFileSync(path.join(__dirname, '../../app.js'), 'utf8');
const fn = name => { const matches = [...app.matchAll(new RegExp('^(?:async )?function '+name+'\\(', 'gm'))]; const rest = app.slice(matches.at(-1).index); return rest.slice(0,rest.indexOf('\n}')+2); };
const deferred = () => { let resolve,reject; const promise = new Promise((a,b)=>{resolve=a;reject=b;});return {promise,resolve,reject}; };
const tick = async () => { for(let i=0;i<8;i++) await Promise.resolve(); };
function timers() {
  const list=[]; return {list,setTimeout(callback,ms){const timer={callback,ms,cleared:false};list.push(timer);return timer;},clearTimeout(timer){if(timer)timer.cleared=true;},fire(ms){const timer=list.find(t=>t.ms===ms&&!t.cleared);assert.ok(timer,'pending '+ms+'ms deadline');timer.callback();}};
}
function fixture() {
  const clock=timers(), request=deferred(), calls={requests:[],toasts:[],saves:[],renders:0,polls:[],invalidates:[],ensure:0};
  const c=vm.createContext({state:{screen:'app',page:'patients',role:'admin',syncGeneration:1,firebase:{uid:'admin',idToken:'token',refreshToken:'refresh'}},data:{patients:[{userId:'patient',name:'Synthetic Patient',accessStatus:'active',status:'active'},{userId:'other',name:'Other Patient',accessStatus:'active',status:'active'}]},AbortController,console:{warn(){}},...clock,
    document:{querySelector:()=>null},closeModal(){},renderWorkspacePageInPlace(){calls.renders++;},setSyncStatus(){},save(options){calls.saves.push(options);},toast(message,type){calls.toasts.push({message,type});},scheduleRealtimePoll(ms){calls.polls.push(ms);},ensureFirebaseSession:async()=>{calls.ensure++;return true;},
  });
  c.AlphaFirebase={updatePatientAccountAccess:async(...args)=>{calls.requests.push(args);return request.promise;},friendlyError:error=>error.message,invalidateClinicData:paths=>calls.invalidates.push([...paths])}; c.window={AlphaFirebase:c.AlphaFirebase};
  vm.runInContext(fn('changePatientAccountAccess'),c);
  return {c,calls,clock,request};
}
test('duplicate clicks send only one request, and success updates the current live row rather than a detached copy',async()=>{
  const f=fixture(),old=f.c.data.patients[0],save=f.c.changePatientAccountAccess('patient','disable'); await tick();
  assert.equal(f.c.state.patientAccessPending.get('patient').mode,'disable');assert.equal(old.status,'active');
  await f.c.changePatientAccountAccess('patient','disable');assert.equal(f.calls.requests.length,1);
  f.c.data.patients=[{...old,contact:'Latest mobile contact'},f.c.data.patients[1]];
  f.request.resolve({ok:true,account:{userId:'patient',disabled:true}});assert.equal(await save,true);
  assert.equal(f.c.data.patients[0].status,'disabled');assert.equal(f.c.data.patients[0].contact,'Latest mobile contact');assert.equal(old.status,'active');
  assert.equal(f.c.state.patientAccessPending.size,0);assert.equal(f.c.state.patientAccessRevision,2);assert.equal(f.calls.ensure,1);assert.equal(f.calls.saves[0].sync,false);
  assert.ok(f.calls.invalidates[0].includes('patientProfiles'));assert.equal(f.clock.list[0].cleared,true);
});
test('enable is confirmed by the server, while errors and unexpected replies never announce a successful change',async()=>{
  for(const response of [new Error('Permission denied'),{}, {ok:true,account:{userId:'wrong',disabled:false}}, {ok:true,account:{userId:'patient',disabled:true}}]) {
    const f=fixture();f.c.data.patients[0].status='disabled';f.c.data.patients[0].accessStatus='disabled';
    const save=f.c.changePatientAccountAccess('patient','enable');await tick();response instanceof Error?f.request.reject(response):f.request.resolve(response);
    assert.equal(await save,false);assert.equal(f.c.data.patients[0].status,'disabled');assert.equal(f.c.state.patientAccessPending.size,0);assert.equal(f.calls.toasts.at(-1).type,'error');
  }
  const f=fixture();f.c.data.patients[0].status='disabled';f.c.data.patients[0].accessStatus='disabled';const save=f.c.changePatientAccountAccess('patient','enable');await tick();f.request.resolve({ok:true,account:{userId:'patient',disabled:false}});assert.equal(await save,true);assert.equal(f.c.data.patients[0].status,'active');
});
test('no patient request is sent for Staff, a missing target, invalid mode, or an expired session',async()=>{
  for(const kind of ['staff','missing','mode','session']) {const f=fixture();if(kind==='staff')f.c.state.role='staff';if(kind==='session')f.c.ensureFirebaseSession=async()=>false;
    await f.c.changePatientAccountAccess(kind==='missing'?'gone':'patient',kind==='mode'?'delete':'disable');assert.equal(f.calls.requests.length,0);assert.equal(f.c.data.patients[0].status,'active');}
});
test('changing the signed-in account during a request prevents cross-account row changes or success messages',async()=>{
  const f=fixture(),save=f.c.changePatientAccountAccess('patient','disable');await tick();f.c.state.firebase={uid:'new-admin',idToken:'new-token'};f.c.state.syncGeneration++;
  f.request.resolve({ok:true,account:{userId:'patient',disabled:true}});assert.equal(await save,false);assert.equal(f.c.data.patients[0].status,'active');assert.equal(f.calls.toasts.length,0);assert.equal(f.c.state.patientAccessPending.size,0);
});
test('a stalled session or request ends loading at the deadline without a late mutation after session refresh',async()=>{
  for(const phase of ['session','request']){const f=fixture(),session=deferred();if(phase==='session')f.c.ensureFirebaseSession=()=>session.promise;
    const save=f.c.changePatientAccountAccess('patient','disable');await tick();f.clock.fire(25000);assert.equal(await save,false);assert.equal(f.c.state.patientAccessPending.size,0);assert.equal(f.c.data.patients[0].status,'active');assert.match(f.calls.toasts.at(-1).message,/could not be confirmed/);
    if(phase==='session'){session.resolve(true);await tick();assert.equal(f.calls.requests.length,0);}else assert.equal(f.calls.requests[0][3].signal.aborted,true);
  }
});
test('pending account changes do not add controls to the read-only mobile account directory',()=>{
  const f=fixture();Object.assign(f.c,{esc:String,cap:String,initials:()=>'',fmtDate:String,statusBadge:String});vm.runInContext(fn('filteredPatientAccounts'),f.c);vm.runInContext(fn('renderPatients'),f.c);
  f.c.state.filter='all';f.c.state.search='';f.c.state.patientAccessPending=new Map([['patient',{mode:'disable'}]]);
  const html=f.c.renderPatients();assert.match(html,/data-patient-account="patient"/);assert.match(html,/data-patient-account="other"/);assert.doesNotMatch(html,/data-patient-access|patient-access-action|Disabling\.\.\.|<th>Action<\/th>/);assert.equal((html.match(/aria-busy="true"/g)||[]).length,0);
});
test('pending snapshots from before an access change are discarded instead of restoring the old status',()=>{
  const f=fixture();Object.assign(f.c,{userIsEditing:()=>false});f.c.state.patientAccessRevision=2;f.c.state.pendingRemoteData={patientAccessRevision:1,remote:{patients:[]}};
  vm.runInContext(fn('applyPendingRemoteData'),f.c);assert.equal(f.c.applyPendingRemoteData(),false);assert.equal(f.c.state.pendingRemoteData,null);assert.equal(f.c.state.liveChangePending,true);assert.deepEqual(f.calls.polls,[250]);
});
test('a read already in flight cannot overwrite an account change that finishes before that read',async()=>{
  const f=fixture(),read=deferred();Object.assign(f.c,{firebaseSyncPaused:()=>false,navigator:{onLine:true},pauseFirebaseForQuota:()=>false,REALTIME_SYNC_EVENT_MS:250});
  f.c.AlphaFirebase.loadClinicData=()=>read.promise;f.c.state.patientAccessRevision=0;vm.runInContext(fn('loadFirebaseData'),f.c);
  const loading=f.c.loadFirebaseData({silent:true});await tick();f.c.state.patientAccessRevision=2;read.resolve({patients:[{userId:'patient',status:'active'}]});assert.equal(await loading,false);assert.equal(f.c.state.remoteLoading,false);assert.equal(f.c.state.pendingRemoteData,undefined);assert.equal(f.c.state.liveChangePending,true);
});
function apiFixture(fetcher) {
  const clock=timers(), c=vm.createContext({window:{alphaFirebaseConfig:{apiKey:'test-api-key',projectId:'alpha-star-clinic-mobile',authDomain:'alpha-star-clinic-mobile.firebaseapp.com',databaseURL:'https://alpha-star-clinic-mobile-default-rtdb.firebaseio.com'},alphaApiBaseUrl:'http://clinic.test/api'},structuredClone,AbortController,TextDecoder,URLSearchParams,...clock,fetch:fetcher});
  vm.runInContext(fs.readFileSync(path.join(__dirname,'../live-sync.js'),'utf8'),c);vm.runInContext(fs.readFileSync(path.join(__dirname,'../firebase-service.js'),'utf8'),c);return {api:c.window.AlphaFirebase,clock};
}
test('API aborts a hung save once without automatically repeating the security mutation',async()=>{
  const requests=[],f=apiFixture((url,options)=>{requests.push(options);return new Promise((_,reject)=>options.signal.addEventListener('abort',()=>reject(new Error('aborted')),{once:true}));});
  const save=f.api.updatePatientAccountAccess('token','patient',false);await tick();f.clock.fire(20000);await assert.rejects(save,error=>error.code==='PATIENT_ACCESS_TIMEOUT');assert.equal(requests.length,1);assert.equal(requests[0].signal.aborted,true);assert.equal(f.clock.list[0].cleared,true);
});
test('an acknowledged access save invalidates cached user/profile data before the next incremental read',async()=>{
  const root={users:{admin:{role:'admin'},patient:{role:'patient',name:'Synthetic Patient',active:true}},patientProfiles:{patient:{active:true}}},requests=[];
  const f=apiFixture(async(url,options={})=>{requests.push({url,options});if(url.startsWith('http://clinic.test')){root.users.patient.disabled=true;root.patientProfiles.patient.disabled=true;return {ok:true,json:async()=>({ok:true,account:{userId:'patient',disabled:true}})};}
    const key=new URL(url).pathname.slice(1).replace(/\.json$/,'');return {ok:true,json:async()=>structuredClone(root[key]||null)};});
  await f.api.loadClinicData('token','admin','admin');await f.api.updatePatientAccountAccess('token','patient',false);const after=await f.api.loadClinicData('token','admin','admin',{incremental:true});
  assert.equal(after.patients[0].accessStatus,'disabled');assert.equal(requests.filter(r=>r.url.includes('/users.json')).length,2);assert.equal(requests.filter(r=>r.url.includes('/patientProfiles.json')).length,2);
  const patch=requests.find(r=>r.options.method==='PATCH');assert.equal(patch.options.headers.Authorization,'Bearer token');assert.equal(patch.options.cache,'no-store');assert.equal(JSON.parse(patch.options.body).enabled,false);
});
