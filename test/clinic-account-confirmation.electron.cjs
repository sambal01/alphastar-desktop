'use strict';
const {app,BrowserWindow}=require('electron'),fs=require('node:fs'),path=require('node:path');
const {installTestLifecycle,safeWrite}=require('./electron-test-lifecycle.cjs');installTestLifecycle(app);app.disableHardwareAcceleration();
const output=path.join(__dirname,'../out/account-access-qa');fs.mkdirSync(output,{recursive:true});
app.whenReady().then(async()=>{
  const win=new BrowserWindow({show:false,width:1280,height:1000,webPreferences:{sandbox:true,contextIsolation:true,nodeIntegration:false,backgroundThrottling:false,offscreen:true,partition:'clinic-confirm-offline-'+process.pid}});
  win.webContents.session.webRequest.onBeforeRequest((details,done)=>done({cancel:!details.url.startsWith('file:')&&!details.url.startsWith('data:')}));
  const evaluate=fn=>win.webContents.executeJavaScript('('+fn.toString()+')()');
  try{
    await win.loadFile(path.join(__dirname,'../src/index.html'));
    await evaluate(()=>{
      document.querySelector('#introSplash')?.remove();stopRealtimeSync();scheduleRealtimePoll=()=>{};renewSecureDesktopSession=async()=>true;
      activeAccountUid='synthetic-admin';
      Object.assign(state,{screen:'app',role:'admin',page:'accounts',subview:'form',selectedId:'STF-QA',filter:'all',search:'',formDirty:false,charts:[],chartMap:{},firebase:{uid:activeAccountUid,idToken:'synthetic',expiresAt:Date.now()+3600000}});
      Object.assign(data,{staff:[{id:'STF-QA',userId:'synthetic-staff',name:'Synthetic Staff',email:'staff@example.test',contact:'09111111111',accountRole:'staff',accountType:'staff',role:'Staff',status:'active'}],patients:[],appointments:[],medicalRecords:[],queue:[],auditLogs:[],notifications:[],inventory:[],schedules:[],transactions:[]});
      window.__confirmationCalls=[];
      AlphaFirebase.resetStaffAccountPin=async(_token,target)=>{window.__confirmationCalls.push({kind:'pin',target});return{ok:true};};
      AlphaFirebase.updateStaffAccount=async(_token,target,patch)=>{window.__confirmationCalls.push({kind:'account',target,fields:Object.keys(patch)});return{profile:{...patch}};};
      render();
      const check=(okay,message)=>{if(!okay)throw Error(message);};
      const form=()=>document.querySelector('#staffForm');
      const fill=values=>{for(const [name,value] of Object.entries(values)){const input=form().elements.namedItem(name);input.value=value;input.dispatchEvent(new Event('input',{bubbles:true}));}};
      const credentials={password:'Synthetic123!',confirmPassword:'Synthetic123!',currentPin:'012345',pin:'654321',confirmPin:'654321'};
      window.__confirmationQa={check,form,fill,credentials};
    });
    await evaluate(async()=>{
      const q=window.__confirmationQa;const f=q.form();
      q.check(f&&f.querySelector('[data-account-edit-save]').disabled,'Unchanged account cannot save');
      q.fill({password:'weak',confirmPassword:'weak'});f.querySelector('[data-account-edit-confirm="password"]').click();
      q.check(f.querySelector('[data-account-edit-confirm="password"]').textContent==='Confirm'&&!window.__confirmationCalls.length,'Invalid values cannot be verified or saved');
      q.fill({...q.credentials,name:'Unsaved Staff Name'});
      for(const section of ['password','pin']){
        const button=f.querySelector('[data-account-edit-confirm="'+section+'"]');button.click();
        q.check(button.textContent.trim()==='Verified'&&button.querySelector('svg')&&button.disabled&&button.getAttribute('aria-pressed')==='true','Click Confirm shows a disabled checked Verified button');
        q.check(button.getAttribute('aria-label').includes('Not saved yet'),'Accessible status does not claim a backend save');
      }
      q.check(!window.__confirmationCalls.length&&data.staff[0].name==='Synthetic Staff','Both confirmations remain local, with no account writes');
      for(const name of ['name','password','currentPin','confirmPin']){
        const event=new KeyboardEvent('keydown',{key:'Enter',bubbles:true,cancelable:true});f.elements.namedItem(name).dispatchEvent(event);
        q.check(event.defaultPrevented,'Enter cannot implicitly save '+name);
      }
      f.requestSubmit();await new Promise(resolve=>setTimeout(resolve,30));
      q.check(!window.__confirmationCalls.length,'A submission without the Save Changes button cannot write');
      q.fill({pin:'345678',confirmPin:'345678'});
      q.check(f.querySelector('[data-account-edit-confirm="pin"]').textContent==='Confirm','Typing clears PIN verification');
      q.check(f.querySelector('[data-account-edit-confirm="password"]').textContent.trim()==='Verified','PIN edits leave password verification intact');
      f.querySelector('[data-account-edit-save]').click();await new Promise(resolve=>setTimeout(resolve,30));
      q.check(!window.__confirmationCalls.length,'Save rejects a changed, unverified PIN');
      f.querySelector('[data-account-edit-confirm="pin"]').click();
      document.querySelector('#toastRegion').replaceChildren();
      f.querySelector('.account-edit-save-actions').scrollIntoView({block:'end',behavior:'instant'});
      await document.fonts.ready;await new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve)));
    });
    fs.writeFileSync(path.join(output,'edit-account-verified-ready.png'),(await win.webContents.capturePage()).toPNG());
    await evaluate(async()=>{
      const q=window.__confirmationQa,f=q.form();
      f.querySelector('.account-edit-save-actions [data-back-list]').click();
      q.check(document.querySelector('[data-confirm="discardForm"]'),'Cancel asks before discarding unsaved data');
      document.querySelector('[data-confirm="discardForm"]').click();await new Promise(resolve=>setTimeout(resolve,30));
      q.check(!window.__confirmationCalls.length&&data.staff[0].name==='Synthetic Staff'&&!document.querySelector('#staffForm'),'Cancel discards without changing the account');
      Object.assign(state,{subview:'form',selectedId:'STF-QA',formDirty:false});render();q.fill({...q.credentials,name:'Saved Synthetic Staff'});
      q.form().querySelector('[data-account-edit-confirm="password"]').click();q.form().querySelector('[data-account-edit-confirm="pin"]').click();
      q.check(!window.__confirmationCalls.length,'Reopened form still requires explicit Save');
      q.form().querySelector('[data-account-edit-save]').click();
      for(let i=0;i<100&&q.form().dataset.accountSaveBusy;i++)await new Promise(resolve=>setTimeout(resolve,10));
      q.check(window.__confirmationCalls.map(call=>call.kind).join(',')==='pin,account,account','Save applies the PIN, password and personal changes once');
      q.check(window.__confirmationCalls.every(call=>call.target==='synthetic-staff'),'Only the selected staff account is updated');
      q.check(data.staff[0].name==='Saved Synthetic Staff'&&q.form().querySelector('[data-account-edit-save]').disabled,'Successful Save updates details and disables unchanged Save');
      q.check(Object.keys(q.credentials).every(name=>q.form().elements.namedItem(name).value===''),'Saved credential fields are cleared');
      q.check([...q.form().querySelectorAll('[data-account-edit-confirm]')].every(button=>button.textContent==='Confirm'&&button.getAttribute('aria-pressed')==='false'),'Successful Save resets the verified states');
      state.firebase=null;stopRealtimeSync();clearTimeout(formDraftSaveTimer);clearVisibleFormDrafts();
    });
    safeWrite(1,'PASS: Full desktop Confirm -> checked Verified -> Save Changes flow. Enter and implicit submissions do not save, edits clear verification, Cancel discards, selected-account writes occur only after Save. Synthetic accounts only; external network blocked.\n');
  }finally{if(!win.isDestroyed())win.destroy();}
}).then(()=>app.quit()).catch(error=>{safeWrite(2,String(error.stack||error)+'\n');app.exit(1);});
