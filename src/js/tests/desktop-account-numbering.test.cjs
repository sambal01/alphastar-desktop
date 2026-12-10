'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const source=fs.readFileSync(path.join(__dirname,'../../app.js'),'utf8');
function extract(name){const start=source.lastIndexOf('\nfunction '+name+'(')+1;assert.ok(start>0);const rest=source.slice(start),end=rest.slice(1).search(/\n(?:async )?function /);return end<0?rest:rest.slice(0,end+1);}
function fixture(){
  const staff=[
    {id:'STF-040',userId:'staff',name:'Cora Staff',accountRole:'staff',accountType:'Staff',email:'c@example.invalid',status:'inactive'},
    {id:'ADM-017',userId:'admin',name:'Ana Admin',accountRole:'admin',accountType:'Admin',email:'a@example.invalid',status:'active'},
    {id:'DR-099',userId:'doctor',name:'Ben Doctor',accountRole:'staff',accountType:'Doctor',email:'b@example.invalid',status:'active'},
  ];
  const c=vm.createContext({state:{role:'admin',subview:'list',filter:'all',search:'',firebase:{uid:'admin'}},data:{staff},
    esc:value=>String(value??'').replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('"','&quot;'),
    initials:name=>name[0],statusBadge:String,queueMetric:()=>''});
  for(const name of ['clinicAccountTypeLabel','profilePhotoSource','desktopAccountPhoto','desktopAdministratorNumbers','desktopAccountRows','renderAccounts'])vm.runInContext(extract(name),c);
  return{c,staff,labels:()=>[...c.renderAccounts().matchAll(/class="account-id-cell"><strong title="([^"]*)">([^<]*)<\/strong>/g)].map(match=>[match[1],match[2]])};
}
test('Desktop Accounts reseeds the existing ID column without a No. column or saved-ID changes',()=>{
  const {c,staff,labels}=fixture(),before=JSON.stringify(staff);
  assert.deepEqual(labels(),[['ADM-017','ADM-001'],['DR-099','DR-001'],['STF-040','STF-001']]);
  const html=c.renderAccounts();assert.equal((html.match(/<th\b/g)||[]).length,7);
  assert.doesNotMatch(html,/record-row-number|>No\.</);assert.match(html,/account-you/);
  for(const account of staff)assert.ok(html.includes('data-staff-edit="'+account.id+'"'));
  assert.equal(JSON.stringify(staff),before);
});
test('search, role/status filters and removed rows reseed display labels only',()=>{
  const {c,staff,labels}=fixture();c.state.search='Ben';assert.deepEqual(labels(),[['DR-099','DR-001']]);
  c.state.search='';c.state.filter='inactive';assert.deepEqual(labels(),[['STF-040','STF-001']]);
  c.state.filter='all';c.state.accountTypeFilter='Admin';assert.deepEqual(labels(),[['ADM-017','ADM-001']]);
  c.state.accountTypeFilter='all';staff.splice(2,1);assert.deepEqual(labels(),[['ADM-017','ADM-001'],['STF-040','STF-001']]);
  c.state.search='missing';assert.deepEqual(labels(),[]);assert.match(c.renderAccounts(),/colspan="7"/);
});
test('the only doctor starts at DOC-001 even after administrators and staff in the list',()=>{
  const {c,staff,labels}=fixture();
  staff[2].id='DOC-003';
  staff[2].name='Dale Doctor';
  assert.deepEqual(labels(),[['ADM-017','ADM-001'],['STF-040','STF-001'],['DOC-003','DOC-001']]);
  staff.push({id:'DOC-006',userId:'second-doctor',name:'Evan Doctor',accountRole:'staff',accountType:'Doctor',status:'active'});
  assert.deepEqual(labels().slice(-2),[['DOC-003','DOC-001'],['DOC-006','DOC-002']]);
  c.state.accountTypeFilter='Doctor';
  assert.deepEqual(labels(),[['DOC-003','DOC-001'],['DOC-006','DOC-002']]);
});
test('saved IDs stay escaped and non-admin roles cannot render the account directory',()=>{
  const {c,staff}=fixture();staff[0].id='unsafe" onclick="bad';
  const html=c.renderAccounts();assert.match(html,/title="unsafe&quot; onclick=&quot;bad"/);assert.doesNotMatch(html,/ onclick="bad"/);
  for(const role of ['staff','doctor','patient']){c.state.role=role;assert.doesNotMatch(c.renderAccounts(),/data-staff-edit|accounts-table/);}
});
test('remaining administrators move up without modifying their saved account IDs',()=>{
  const {staff,labels}=fixture();
  staff.push({id:'ADM-018',userId:'second-admin',name:'Dina Admin',accountRole:'admin',status:'active',email:'d@example.invalid'});
  assert.deepEqual(labels().find(([id])=>id==='ADM-018'),['ADM-018','ADM-002']);
  staff.splice(staff.findIndex(row=>row.id==='ADM-017'),1);
  assert.deepEqual(labels().find(([id])=>id==='ADM-018'),['ADM-018','ADM-001']);
  assert.equal(staff.at(-1).userId,'second-admin');
});
test('only the signed-in desktop account uses its saved profile photo and removal restores initials',()=>{
  const {c,staff}=fixture();
  const photo='data:image/png;base64,YWJj';
  staff[0].photoURL='data:image/png;base64,ZGVm';
  staff[1].photoURL=photo;
  const html=c.renderAccounts();
  assert.match(html,/title="ADM-017"[\s\S]*?<img[^>]+src="data:image\/png;base64,YWJj"[^>]*>[\s\S]*?account-you/);
  assert.equal((html.match(/data-profile-photo/g)||[]).length,1);
  assert.doesNotMatch(html,/ZGVm/);
  c.data.adminProfile={photo:''};
  assert.doesNotMatch(c.renderAccounts(),/data-profile-photo/);
  c.data.adminProfile.photo='https://invalid.example/photo';
  assert.doesNotMatch(c.renderAccounts(),/data-profile-photo/);
});
