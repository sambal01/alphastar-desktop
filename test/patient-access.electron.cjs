'use strict';
const { app, BrowserWindow } = require('electron');
require('./electron-test-lifecycle.cjs').installTestLifecycle(app);
const assert = require('node:assert/strict'), fs = require('node:fs'), path = require('node:path');
app.disableHardwareAcceleration();
app.whenReady().then(async()=>{
  const win = new BrowserWindow({show:false,width:1280,height:940,webPreferences:{sandbox:true,contextIsolation:true,nodeIntegration:false,backgroundThrottling:false,offscreen:true,partition:'patient-access-'+process.pid}});
  win.webContents.session.webRequest.onBeforeRequest((details,cb)=>cb({cancel:!/^(file|data):/.test(details.url)}));
  const output=path.join(__dirname,'../out/patient-access-qa');fs.mkdirSync(output,{recursive:true});
  const evaluate=fn=>win.webContents.executeJavaScript('Promise.resolve().then(('+fn.toString()+')).catch(error=>{throw new Error(error.stack);})');
  try {
    await win.loadFile(path.join(__dirname,'../src/index.html'));
    await evaluate(async()=>{
      document.querySelector('#introSplash')?.remove();
      Object.assign(state,{screen:'app',role:'admin',page:'patients',filter:'all',subview:'list',search:'',formDirty:false,pendingRemoteData:null,firebase:null});
      data.patients=Array.from({length:36},(_,i)=>({id:'PAT-TEST-'+i,userId:'patient-'+i,name:'Synthetic Patient '+i,email:'synthetic.'+i+'@example.test',contact:'09990000000',status:'active',accessStatus:'active',lastActivityAt:new Date().toISOString()}));
      data.notifications=[];data.adminProfile={name:'Synthetic Admin'};render();
      state.firebase={uid:'synthetic-admin',idToken:'synthetic-token',refreshToken:'synthetic-refresh',expiresAt:Date.now()+3600000,desktopTwoFactor:true,desktopDeviceId:'synthetic-device',desktopSessionId:'synthetic-session'};
      window.__accessCalls=[];window.__accessPolls=[];window.__accessEnsures=0;
      ensureFirebaseSession=async()=>{window.__accessEnsures++;return true;};
      renewSecureDesktopSession=async()=>{throw new Error('A valid session must not force a redundant renewal');};
      scheduleRealtimePoll=ms=>window.__accessPolls.push(ms);
      AlphaFirebase.updatePatientAccountAccess=(token,uid,enabled,options)=>{window.__accessCalls.push({uid,enabled,signal:options.signal});return new Promise((resolve,reject)=>{window.__accessResolve=resolve;window.__accessReject=reject;});};
      const original=changePatientAccountAccess;
      changePatientAccountAccess=(...args)=>{window.__accessSave=original(...args);return window.__accessSave;};
      document.querySelector('.patients-scroll').scrollTop=300;
      document.querySelector('[data-patient-access="patient-8"]').click();
      const confirm=document.querySelector('[data-confirm="togglePatientAccess"]');
      if(!confirm)throw new Error('The real Disable action must retain its confirmation');confirm.click();
      await new Promise(resolve=>setTimeout(resolve,25));
    });
    const busy=await evaluate(()=>{
      const target=document.querySelector('[data-patient-access="patient-8"]'),other=document.querySelector('[data-patient-access="patient-9"]');
      return {oneRequest:window.__accessCalls.length===1,onlyTargetBusy:target.disabled&&target.getAttribute('aria-busy')==='true'&&target.textContent==='Disabling...'&&!other.disabled,notOptimistic:data.patients.find(row=>row.userId==='patient-8').accessStatus==='active',onlyOneBusy:document.querySelectorAll('.patients-scroll [aria-busy="true"]').length===1,sessionReused:window.__accessEnsures===1,scrollPreserved:document.querySelector('.patients-scroll').scrollTop>=290};
    });
    for(const [key,value]of Object.entries(busy))assert.equal(value,true,key);
    await new Promise(resolve=>setTimeout(resolve,150));fs.writeFileSync(path.join(output,'disable-in-progress.png'),(await win.webContents.capturePage()).toPNG());
    await evaluate(async()=>{
      const check=(okay,message)=>{if(!okay)throw new Error(message);};
      const firstSave=window.__accessSave;
      await handleConfirm('togglePatientAccess','patient-8|disable');check(window.__accessCalls.length===1,'Repeated confirmations cannot send another security mutation');
      const original=data.patients.find(row=>row.userId==='patient-8');
      data.patients=data.patients.map(row=>row.userId==='patient-8'?{...row,contact:'Updated by live refresh'}:row);
      window.__accessResolve({ok:true,account:{userId:'patient-8',disabled:true}});await firstSave;
      const row=data.patients.find(row=>row.userId==='patient-8'),button=document.querySelector('[data-patient-access="patient-8"]');
      check(row.status==='disabled'&&row.contact==='Updated by live refresh'&&original.status==='active','Success updates the current live row without erasing fresh contact data');
      check(!button.disabled&&button.textContent==='Enable'&&button.dataset.patientAccessMode==='enable','Disable completion releases its button and offers Enable');
      button.click();document.querySelector('[data-confirm="togglePatientAccess"]').click();await new Promise(resolve=>setTimeout(resolve,20));
      check(document.querySelector('[data-patient-access="patient-8"]').textContent==='Enabling...','Enable has its own per-patient loading state');
      window.__accessResolve({ok:true,account:{userId:'patient-8',disabled:false}});await window.__accessSave;
      check(document.querySelector('[data-patient-access="patient-8"]').textContent==='Disable','Enable acknowledgement returns the action to Disable');
      document.querySelector('[data-patient-access="patient-9"]').click();document.querySelector('[data-confirm="togglePatientAccess"]').click();await new Promise(resolve=>setTimeout(resolve,20));
      window.__accessReject(new Error('Synthetic server rejection'));await window.__accessSave;
      check(!document.querySelector('[data-patient-access="patient-9"]').disabled&&data.patients.find(row=>row.userId==='patient-9').accessStatus==='active','An error ends loading without pretending that access changed');
      check(state.patientAccessPending.size===0&&window.__accessPolls.length>=3,'Every result releases pending state and schedules canonical status reconciliation');
      state.firebase=null;stopRealtimeSync();
    });
    console.log('PASS: Real Patient Accounts confirmation/click path sends one request, reuses a valid session, loads only the target row, preserves scroll, updates a replaced live row, enables again, and releases controls after a rejection. No live accounts or network used.');
  }finally{if(!win.isDestroyed())win.destroy();}
}).then(()=>app.quit()).catch(error=>{console.error(error);app.exit(1);});
