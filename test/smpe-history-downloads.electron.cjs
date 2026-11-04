'use strict';
const {app,BrowserWindow}=require('electron');
const {installTestLifecycle,safeWrite}=require('./electron-test-lifecycle.cjs');installTestLifecycle(app);app.disableHardwareAcceleration();
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const {createSmpeHistoryPdf,buildSmpeHistoryWorkbook}=require('../smpe-history-export');
const output=path.join(__dirname,'../out/smpe-history-downloads-qa');fs.mkdirSync(output,{recursive:true});
app.whenReady().then(async()=>{
  const win=new BrowserWindow({show:false,width:1280,height:940,webPreferences:{sandbox:true,contextIsolation:true,nodeIntegration:false,backgroundThrottling:false,offscreen:true,partition:'smpe-history-downloads-offline-test'}});
  win.webContents.session.webRequest.onBeforeRequest((details,done)=>done({cancel:!details.url.startsWith('file:')&&!details.url.startsWith('data:')}));
  try{
    await win.loadFile(path.join(__dirname,'../src/index.html'));
    await win.webContents.executeJavaScript('('+(()=>{
      document.querySelector('#introSplash')?.remove();stopRealtimeSync();scheduleRealtimePoll=()=>{};
      Object.assign(state,{screen:'app',role:'admin',page:'records',subview:'list',medicalRecordsView:'approval',search:'',filter:'all',firebase:null,formDirty:false,smpeApprovalDateFilter:'',smpeHistoryDateFilter:'',charts:[],chartMap:{}});
      data.patients=[{id:'PAT-QA',userId:'synthetic_patient',name:'Synthetic Patient'}];
      const row=(id,status,date,review)=>({id,recordKey:id,medicalRecordId:id,userId:'synthetic_patient',patientSubmitted:true,recordType:'patient_medical_record',status,submittedAt:date,reviewedAt:review,revision:1,reviewerName:'Synthetic Reviewer',personalBackground:{firstName:'Synthetic',lastName:'Patient'}});
      data.medicalRecords=[row('SMPE-PENDING-ONE','Pending Review','2026-10-21T16:01:00Z'),row('SMPE-PENDING-TWO','Pending Review','2026-10-21T15:59:00Z'),row('SMPE-DONE-ONE','Approved','2026-10-20T01:00:00Z','2026-10-21T16:01:00Z'),row('SMPE-DONE-TWO','Approved','2026-10-20T01:00:00Z','2026-10-21T15:59:00Z')];
      Object.assign(data,{notifications:[],appointments:[],queue:[],staff:[],inventory:[],auditLogs:[]});
      window.__smpeDownloads=[];window.desktopBridge={downloadSmpeHistory:async payload=>{window.__smpeDownloads.push(payload);return {canceled:true};}};
      render();
    }).toString()+')()');
    for(const width of [1280,860,390])for(const theme of ['light','dark'])for(const view of ['approval','history']){
      win.setContentSize(width,940);
      const layout=await win.webContents.executeJavaScript('('+(async({theme,view})=>{
        Object.assign(state,{medicalRecordsView:view,subview:'list',search:'',formDirty:false});renderAtWorkspaceTop();document.documentElement.dataset.theme=theme;
        await document.fonts.ready;await new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve)));
        const bar=document.querySelector('.smpe-directory-toolbar'),search=bar.querySelector('[data-search]'),date=bar.querySelector('[data-smpe-date-filter]'),a=search.getBoundingClientRect(),b=date.getBoundingClientRect(),frame=bar.getBoundingClientRect();
        const buttons=[...document.querySelectorAll('[data-smpe-history-export]')];
        return{dateRight:b.left>=a.right&&Math.abs(a.top-b.top)<2,dateFits:b.right<frame.right&&b.height===38,searchFits:a.width>50&&a.left>frame.left,noOuterOverflow:document.documentElement.scrollWidth<=innerWidth,exportsCorrect:buttons.length===(view==='history'?2:0),borderless:buttons.every(button=>getComputedStyle(button).borderTopWidth==='0px'&&getComputedStyle(button).backgroundColor==='rgba(0, 0, 0, 0)'),actionsRight:buttons.length===0||(innerWidth<600?buttons.every(button=>button.getBoundingClientRect().left>=frame.left&&button.getBoundingClientRect().right<=frame.right):Math.abs(buttons.at(-1).getBoundingClientRect().right-frame.right)<2)};
      }).toString()+')('+JSON.stringify({theme,view})+')');
      for(const [key,value]of Object.entries(layout))assert.equal(value,true,key+' '+width+' '+theme+' '+view);
      if(theme==='light')fs.writeFileSync(path.join(output,view+'-'+width+'.png'),(await win.webContents.capturePage()).toPNG());
    }
    const payload=await win.webContents.executeJavaScript('('+(async()=>{
      const check=(okay,message)=>{if(!okay)throw Error(message);};
      const date=()=>document.querySelector('[data-smpe-date-filter]');
      for(const role of ['staff','admin'])for(const view of ['approval','history']){
        Object.assign(state,{role,medicalRecordsView:view,subview:'list',search:'',smpeApprovalDateFilter:'',smpeHistoryDateFilter:''});render();
        const input=date();input.focus();
        for(const value of ['0002-10-22','0020-10-22','0202-10-22','2026-10-22']){
          input.value=value;input.dispatchEvent(new Event('input',{bubbles:true}));input.dispatchEvent(new Event('change',{bubbles:true}));
          check(input===date()&&input.isConnected&&document.activeElement===input,role+' '+view+' keeps the native date field and focus while typing the year');
        }
        const expected=view==='history'?'SMAPE-DONE-ONE':'SMAPE-PENDING-ONE';
        check(document.querySelectorAll('.smpe-directory tbody tr').length===1&&document.querySelector('.smpe-directory tbody').textContent.includes(expected),role+' '+view+' filters the selected Philippine calendar date');
        input.value='';input.setCustomValidity('Incomplete date');input.dispatchEvent(new Event('change',{bubbles:true}));
        check(state[view==='history'?'smpeHistoryDateFilter':'smpeApprovalDateFilter']==='2026-10-22',role+' '+view+' does not turn an incomplete date into All dates');
        input.setCustomValidity('');input.dispatchEvent(new Event('input',{bubbles:true}));input.dispatchEvent(new Event('change',{bubbles:true}));
        check(document.querySelectorAll('.smpe-directory tbody tr').length===2&&input===date(),role+' '+view+' can clear the date without losing the control');
        input.value='2026-10-23';input.dispatchEvent(new Event('change',{bubbles:true}));
        check(document.querySelector('.smpe-directory tbody').textContent.includes('No matching SMAPE forms.'),role+' '+view+' shows a truthful empty date result');
        check([...document.querySelectorAll('[data-smpe-history-export]')].every(button=>button.disabled),role+' '+view+' disables exports for an empty date');
        check(!state.formDirty,role+' '+view+' date filters do not edit patient records');
      }
      state.smpeApprovalDateFilter='';state.smpeHistoryDateFilter='';
      Object.assign(state,{role:'staff',medicalRecordsView:'approval',subview:'list',search:''});render();
      date().value='2026-10-22';date().dispatchEvent(new Event('change',{bubbles:true}));
      check(document.querySelectorAll('.smpe-directory tbody tr').length===1&&document.querySelector('tbody').textContent.includes('SMAPE-PENDING-ONE'),'Approval date chooses the correct Manila submission');
      state.medicalRecordsView='history';render();check(date().value===''&&document.querySelectorAll('.smpe-directory tbody tr').length===2,'History has its own independent date');
      date().value='2026-10-22';date().dispatchEvent(new Event('change',{bubbles:true}));
      check(document.querySelectorAll('.smpe-directory tbody tr').length===1&&document.querySelector('tbody').textContent.includes('SMAPE-DONE-ONE'),'History date uses completed review, not submitted date');
      document.querySelector('[data-smpe-history-export="xlsx"]').click();await new Promise(resolve=>setTimeout(resolve,30));
      document.querySelector('[data-smpe-history-export="pdf"]').click();await new Promise(resolve=>setTimeout(resolve,30));
      check(window.__smpeDownloads.length===2&&window.__smpeDownloads.every(p=>p.rows.length===1&&p.rows[0].recordId==='SMAPE-DONE-ONE'),'Both download buttons send exactly the filtered history list');
      check(!document.querySelector('[data-smpe-history-export]').disabled,'Cancel restores export controls');
      const p=smpeHistoryExportPayload('xlsx');state.firebase=null;clearTimeout(formDraftSaveTimer);stopRealtimeSync();return p;
    }).toString()+')()');
    const now=new Date('2026-10-22T04:00:00Z');
    fs.writeFileSync(path.join(output,'smpe-history.xlsx'),buildSmpeHistoryWorkbook(payload,now));
    const many={...payload,format:'pdf',rows:Array.from({length:55},(_,i)=>({...payload.rows[0],patientName:i===54?'LAST SYNTHETIC PATIENT':'Synthetic Patient '+(i+1),recordId:'SMPE-QA-'+String(i+1).padStart(3,'0'),revision:i%3+1}))};
    fs.writeFileSync(path.join(output,'smpe-history.pdf'),await createSmpeHistoryPdf(BrowserWindow,many,now));
    safeWrite(1,'PASS: Actual SMPE date controls/filtered export clicks in both roles, independent Manila dates, right-aligned borderless controls, 1280/860/390 light/dark layouts.\nPASS: Actual runtime generated the synthetic XLSX and 55-row multi-page PDF offline.\nQA output: '+output+'\n');
  }finally{if(!win.isDestroyed())win.destroy();}
}).then(()=>app.quit()).catch(error=>{safeWrite(2,String(error.stack||error)+'\n');app.exit(1);});
