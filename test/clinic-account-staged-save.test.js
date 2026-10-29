'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const source=fs.readFileSync(path.join(__dirname,'../src/app.js'),'utf8');
function fn(name){const start=source.search(new RegExp('^(?:async )?function '+name+'\\(','m'));assert.ok(start>=0,name);return source.slice(start,source.indexOf('\n}',start)+2);}
function fixture(){
  const el=(extra={})=>{const classes=new Set();return{dataset:{},disabled:false,isConnected:true,attributes:{},classList:{contains:name=>classes.has(name),add:(...names)=>names.forEach(n=>classes.add(n)),remove:(...names)=>names.forEach(n=>classes.delete(n))},setAttribute(k,v){this.attributes[k]=v;},removeAttribute(k){delete this.attributes[k];},focus(){},...extra};};
  const account={id:'STF-QA',userId:'staff_qa',name:'Synthetic Staff',email:'staff@example.test',contact:'09111111111'};
  const fields=Object.fromEntries(Object.entries({name:account.name,email:account.email,contact:account.contact,password:'',confirmPassword:'',currentPin:'',pin:'',confirmPin:''}).map(([name,value])=>[name,el({value,type:'password',reportValidity:()=>true,parentElement:{querySelector:()=>null}})]));
  const buttons={password:el({innerHTML:'Confirm'}),pin:el({innerHTML:'Confirm'})},statuses={password:el({textContent:''}),pin:el({textContent:''})};
  const panels=Object.fromEntries(['password','pin'].map(key=>[key,el({querySelector:selector=>selector==='[data-account-edit-confirm]'?buttons[key]:statuses[key]})]));
  const save=el({textContent:'Save Changes'}),cancel=el(),form=el({elements:{namedItem:name=>fields[name]},querySelector(selector){if(selector==='[data-account-edit-save]')return save;if(selector==='.account-edit-summary')return null;if(selector.includes('data-account-section'))return panels[selector.match(/="([^"]+)"/)?.[1]];return buttons[selector.match(/="([^"]+)"/)?.[1]];},querySelectorAll:()=>[...Object.values(fields),...Object.values(buttons),save,cancel]});
  const calls=[],notices=[];
  const c=vm.createContext({state:{role:'admin',selectedId:'STF-QA',firebase:{uid:'admin_qa',idToken:'test'},syncGeneration:1},data:{staff:[account]},
    FormData:class{constructor(){this.rows=Object.entries(fields).map(([key,input])=>[key,input.value]);}[Symbol.iterator](){return this.rows[Symbol.iterator]();}},
    cleanStaffFormData:raw=>raw,clinicAccountPasswordError:(a,b)=>a.length>=8&&/[A-Z]/.test(a)&&/\d/.test(a)&&/[!]/.test(a)&&a===b?'':'Invalid password',clinicAccountCreationSectionError:(_key,v)=>/^\d{6}$/.test(v.pin)&&v.pin===v.confirmPin?'':'Invalid PIN',
    validEmail:v=>v.includes('@'),didEmailChange:(a,b)=>a!==b,toast:(...args)=>notices.push(args),renewSecureDesktopSession:async()=>{},
    AlphaFirebase:{resetStaffAccountPin:async(...args)=>{calls.push(['pin',...args]);},updateStaffAccount:async(...args)=>{calls.push(['account',...args]);return{profile:args.at(-1)};},friendlyError:e=>e.message},
    save(){},clearFormDraft(){},saveFormDraft(){},scheduleRealtimePoll(){},activeProfile:()=>({}),profileInitials:()=>'',desktopResetIcon:()=>'',updateClinicAccountPasswordRules(){}
  });
  for(const name of ['clinicAccountEditSecurityNames','resetClinicAccountEditConfirmation','syncClinicAccountEditSaveState','confirmClinicAccountEditSection','submitClinicAccountEditSection'])vm.runInContext(fn(name),c);
  const fill=values=>{for(const [name,value]of Object.entries(values))fields[name].value=value;};
  return{c,form,fields,buttons,statuses,save,cancel,calls,notices,account,fill,confirm:key=>c.confirmClinicAccountEditSection(form,key),submit:()=>c.submitClinicAccountEditSection(form)};
}
const credentials={password:'Synthetic123!',confirmPassword:'Synthetic123!',currentPin:'012345',pin:'654321',confirmPin:'654321'};
test('Confirm checks values and shows the check state without credential/network writes; discarding the form does not save',()=>{
  const f=fixture();f.fill(credentials);assert.equal(f.confirm('password'),true);assert.equal(f.confirm('pin'),true);assert.equal(f.calls.length,0);
  for(const key of ['password','pin']){assert.equal(f.buttons[key].attributes['aria-pressed'],'true');assert.match(f.buttons[key].innerHTML,/profile-confirm-check.*Verified/);assert.match(f.statuses[key].textContent,/Save Changes/);assert.match(f.buttons[key].attributes['aria-label'],/requirements verified\. Not saved yet/);}
  f.form.isConnected=false;assert.equal(f.calls.length,0);
});
test('Save is disabled for unchanged details; unconfirmed/stale/mismatched values cannot make a write',async()=>{
  const f=fixture();assert.equal(f.c.syncClinicAccountEditSaveState(f.form),false);assert.equal(f.save.disabled,true);assert.equal(await f.submit(),false);
  f.fill(credentials);assert.equal(await f.submit(),false);assert.equal(f.calls.length,0);f.confirm('password');f.confirm('pin');
  f.fields.confirmPassword.value='Changed123!';assert.equal(await f.submit(),false);assert.equal(f.calls.length,0);assert.equal(f.buttons.password.attributes['aria-pressed'],'false');
});
test('Save applies confirmed PIN then password and details once and clears only successfully saved secrets',async()=>{
  const f=fixture();f.fill({...credentials,name:'Updated Staff'});f.confirm('password');f.confirm('pin');assert.equal(await f.submit(),true);
  assert.deepEqual(f.calls.map(row=>row[0]),['pin','account','account']);assert.equal(f.calls[0][2],'staff_qa');assert.equal(f.account.name,'Updated Staff');
  assert.ok(Object.keys(credentials).every(name=>f.fields[name].value===''));assert.equal(f.save.disabled,true);assert.equal(await f.submit(),false);assert.equal(f.calls.length,3);
});
test('partial failure reports the saved part, preserves remaining values and retry does not repeat successful PIN change',async()=>{
  const f=fixture();f.fill(credentials);f.confirm('password');f.confirm('pin');let failures=1;
  f.c.AlphaFirebase.updateStaffAccount=async()=>{if(failures--)throw Error('Password service unavailable');return{};};
  assert.equal(await f.submit(),false);assert.equal(f.calls.length,1);assert.equal(f.fields.pin.value,'');assert.equal(f.fields.password.value,credentials.password);assert.equal(f.save.disabled,false);
  assert.match(f.notices.at(-1)[0],/Account PIN saved.*Remaining changes were not saved/);assert.equal(await f.submit(),true);assert.equal(f.calls.length,1);
});
test('target and owner are bound to confirmations; resetting/editing one section does not clear the other check',async()=>{
  const f=fixture();f.fill(credentials);f.confirm('password');f.confirm('pin');f.c.resetClinicAccountEditConfirmation(f.form,'pin');
  assert.equal(f.buttons.password.attributes['aria-pressed'],'true');assert.equal(f.buttons.pin.attributes['aria-pressed'],'false');
  f.confirm('pin');f.account.userId='changed_target';assert.equal(await f.submit(),false);assert.equal(f.calls.length,0);
  const g=fixture();g.fill(credentials);g.confirm('password');g.confirm('pin');g.c.state.firebase.uid='different_admin';assert.equal(await g.submit(),false);assert.equal(g.calls.length,0);
});
test('duplicate Save and Cancel controls are locked while saving; late account-switch responses do not alter new state',async()=>{
  const f=fixture();f.fill(credentials);f.confirm('password');f.confirm('pin');let finish;
  f.c.AlphaFirebase.resetStaffAccountPin=()=>new Promise(resolve=>{finish=resolve;});const pending=f.submit();await new Promise(resolve=>setImmediate(resolve));
  assert.equal(f.cancel.disabled,true);assert.equal(await f.submit(),false);f.c.state.firebase.uid='new_admin';f.c.state.syncGeneration++;
  finish({ok:true});assert.equal(await pending,false);assert.equal(f.fields.pin.value,credentials.pin);assert.equal(f.calls.length,0);
});
test('empty, invalid and mismatching security fields never receive a verified state or make network requests',()=>{
  for(const [section,values] of [['password',{}],['password',{password:'weak',confirmPassword:'weak'}],['password',{...credentials,confirmPassword:'Different123!'}],['pin',{}],['pin',{...credentials,currentPin:'123'}],['pin',{...credentials,confirmPin:'000000'}]]){
    const f=fixture();f.fill(values);assert.equal(f.confirm(section),false);assert.equal(f.buttons[section].attributes['aria-pressed'],'false');assert.doesNotMatch(f.buttons[section].innerHTML,/Verified/);assert.equal(f.calls.length,0);
  }
});
test('resetting a verified section also restores its accurate accessible Confirm label',()=>{
  const f=fixture();f.fill(credentials);for(const key of ['password','pin']){f.confirm(key);f.c.resetClinicAccountEditConfirmation(f.form,key);assert.equal(f.buttons[key].attributes['aria-label'],key==='password'?'Confirm password change':'Confirm account PIN');assert.equal(f.buttons[key].attributes['aria-pressed'],'false');}
});
test('implicit Enter/submissions cannot save an edit; the footer is required just like Update Profile',()=>{
  assert.match(source,/if \(!e\.submitter\?\.matches\("\[data-account-edit-save\]"\)\) return;/);
  assert.match(source,/e\.target\.matches\("#staffForm\.account-edit-form:not\(\.account-create-form\) input"\)[\s\S]*?e\.preventDefault\(\);[\s\S]*?confirmClinicAccountEditSection\(e\.target\.form, section\)/);
});
