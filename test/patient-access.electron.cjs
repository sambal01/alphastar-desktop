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
      window.__accessCalls=[];window.__accountSnapshot=JSON.stringify(data.patients);
      scheduleRealtimePoll=()=>{};
      AlphaFirebase.updatePatientAccountAccess=(...args)=>{window.__accessCalls.push(args);throw new Error('The directory must not change account access');};
    });
    const directory=await evaluate(()=>{
      const table=document.querySelector('.patients-scroll');
      document.querySelector('[data-patient-account="patient-8"]').click();
      table.scrollTop=300;
      return {correctHeading:document.querySelector('.page-heading h1').textContent==='Mobile Accounts',allPatients:table.querySelectorAll('tbody tr[data-patient-account]').length===36,sixColumns:table.querySelectorAll('th').length===6&&[...table.querySelectorAll('tbody tr')].every(row=>row.children.length===6),noActions:!table.querySelector('button,[data-patient-access],.patient-access-action')&&![...table.querySelectorAll('th')].some(th=>/^actions?$/i.test(th.textContent)),noMutation:window.__accessCalls.length===0&&JSON.stringify(data.patients)===window.__accountSnapshot,noConfirmation:!document.querySelector('[data-confirm="togglePatientAccess"]'),scrolls:table.scrollTop>0};
    });
    for(const [key,value]of Object.entries(directory))assert.equal(value,true,key);
    await new Promise(resolve=>setTimeout(resolve,150));fs.writeFileSync(path.join(output,'mobile-accounts.png'),(await win.webContents.capturePage()).toPNG());
    await evaluate(async()=>{
      const check=(okay,message)=>{if(!okay)throw new Error(message);};
      const search=document.querySelector('#pageContent [data-search]');search.value='Synthetic Patient 8';search.dispatchEvent(new Event('input',{bubbles:true}));
      await new Promise(resolve=>setTimeout(resolve,350));
      check(document.querySelectorAll('.patients-scroll tbody tr[data-patient-account]').length===1&&document.querySelector('[data-patient-account="patient-8"]'),'Search retains the correct mobile account');
      state.search='';state.filter='disabled';renderWorkspacePageInPlace();
      check(document.querySelector('.patients-scroll td[colspan="6"]')&&!document.querySelector('[data-patient-access]'),'An empty status filter spans the six remaining columns');
      check(window.__accessCalls.length===0&&JSON.stringify(data.patients)===window.__accountSnapshot,'Search, filtering and row clicks never change account access');
      state.firebase=null;stopRealtimeSync();
    });
    console.log('PASS: Mobile Accounts has six columns, no Action or Enable/Disable buttons, and working search, status filters and directory scrolling. Row clicks never change account access. No live accounts or network used.');
  }finally{if(!win.isDestroyed())win.destroy();}
}).then(()=>app.quit()).catch(error=>{console.error(error);app.exit(1);});
