'use strict';
const {app,BrowserWindow}=require('electron');
const {installTestLifecycle,safeWrite}=require('./electron-test-lifecycle.cjs');installTestLifecycle(app);app.disableHardwareAcceleration();
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const {createAppointmentHistoryPdf,buildAppointmentHistoryWorkbook}=require('../appointment-history-export');
const output=path.join(__dirname,'../out/appointment-history-exports-qa');fs.mkdirSync(output,{recursive:true});
app.whenReady().then(async()=>{
  const win=new BrowserWindow({show:false,width:1280,height:940,webPreferences:{sandbox:true,contextIsolation:true,nodeIntegration:false,backgroundThrottling:false,offscreen:true,partition:'appointment-history-exports-offline-test'}});
  win.webContents.session.webRequest.onBeforeRequest((details,done)=>done({cancel:!details.url.startsWith('file:')&&!details.url.startsWith('data:')}));
  try{
    await win.loadFile(path.join(__dirname,'../src/index.html'));
    await win.webContents.executeJavaScript('('+(()=>{
      document.querySelector('#introSplash')?.remove();stopRealtimeSync();scheduleRealtimePoll=()=>{};
      Object.assign(state,{screen:'app',role:'admin',page:'appointments',subview:'list',appointmentView:'mobile',appointmentListView:'history',appointmentServiceFilter:'all',appointmentSourceFilter:'all',appointmentStatusFilter:'all',appointmentDoctorFilter:'all',appointmentDateMode:'all',appointmentDateFilter:'',appointmentBookedFilter:'',search:'',filter:'all',firebase:null,formDirty:false,charts:[],chartMap:{}});
      const row=(id,name,status='completed',date='2026-10-22',serviceName='Vaccination Services',bookingSource='mobile')=>({id,ref:id,patientName:name,patientNo:'PAT-00001',status,date,serviceName,bookingSource,startTime:'09:00',endTime:'10:00',notes:'DO-NOT-EXPORT'});
      Object.assign(data,{patients:[],medicalRecords:[],notifications:[],appointments:[row('APPT-QA-001','Ana Synthetic'),row('APPT-QA-002','Zara Synthetic','completed','2026-10-21'),row('APPT-QA-003','Cancelled Synthetic','cancelled'),row('APPT-QA-004','Pending Synthetic','pending'),row('APPT-QA-005','Website Synthetic','completed','2026-10-22','Vaccination Services','website')],queue:[],staff:[],inventory:[],auditLogs:[],services:[]});
      window.__appointmentExports=[];window.desktopBridge={exportAppointmentHistory:async payload=>{window.__appointmentExports.push(payload);return {canceled:true};}};render();
    }).toString()+')()');
    for(const width of [1280,860,390])for(const theme of ['light','dark']){
      win.setContentSize(width,940);
      const layout=await win.webContents.executeJavaScript('('+(async theme=>{
        state.appointmentListView='history';renderAtWorkspaceTop();document.documentElement.dataset.theme=theme;
        await document.fonts.ready;await new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve)));
        const buttons=[...document.querySelectorAll('[data-appointment-history-export]')],bar=document.querySelector('.appointment-toolbar').getBoundingClientRect();
        return{buttons:buttons.length===2,borderless:buttons.every(button=>getComputedStyle(button).borderTopWidth==='0px'&&getComputedStyle(button).backgroundColor==='rgba(0, 0, 0, 0)'),fits:buttons.every(button=>button.getBoundingClientRect().left>=0&&button.getBoundingClientRect().right<=innerWidth),right:Math.abs(buttons.at(-1).getBoundingClientRect().right-bar.right)<2,above:buttons.at(-1).getBoundingClientRect().bottom<=bar.top,noOuterOverflow:document.documentElement.scrollWidth<=innerWidth};
      }).toString()+')('+JSON.stringify(theme)+')');
      for(const [key,value]of Object.entries(layout))assert.equal(value,true,key+' '+width+' '+theme);
      if(theme==='light')fs.writeFileSync(path.join(output,'history-'+width+'.png'),(await win.webContents.capturePage()).toPNG());
    }
    const payload=await win.webContents.executeJavaScript('('+(async()=>{
      const check=(okay,message)=>{if(!okay)throw Error(message);};
      for(const role of ['admin','staff']){
        Object.assign(state,{role,appointmentListView:'ongoing',search:''});render();check(!document.querySelector('[data-appointment-history-export]'),'No exports on ongoing view');
        Object.assign(state,{appointmentListView:'history',appointmentStatusFilter:'completed',appointmentServiceFilter:'Vaccination Services',appointmentDateMode:'custom_range',appointmentDateFrom:'2026-10-22',appointmentDateTo:'2026-10-22',search:'Ana'});render();
        check(document.querySelectorAll('.appointments-table tbody tr').length===1,'Filter selects one history row');
        for(const format of ['xlsx','pdf']){document.querySelector('[data-appointment-history-export="'+format+'"]').click();await new Promise(resolve=>setTimeout(resolve,20));}
        check(!document.querySelector('[data-appointment-history-export]').disabled,'Cancel restores controls');
      }
      check(window.__appointmentExports.length===4&&window.__appointmentExports.every(p=>p.rows.length===1&&p.rows[0].appointmentId==='APPT-QA-001'),'Actual buttons send only the filtered rows in both formats and roles');
      check(!JSON.stringify(window.__appointmentExports).includes('DO-NOT-EXPORT'),'No private notes are exported');
      const p=appointmentHistoryExportPayload('xlsx');state.firebase=null;clearTimeout(formDraftSaveTimer);stopRealtimeSync();return p;
    }).toString()+')()');
    const now=new Date('2026-10-22T04:00:00Z');
    fs.writeFileSync(path.join(output,'appointment-history.xlsx'),buildAppointmentHistoryWorkbook(payload,now));
    const many={...payload,format:'pdf',filters:{},rows:Array.from({length:55},(_,i)=>({...payload.rows[0],patientName:i===54?'LAST SYNTHETIC PATIENT':'Synthetic Patient '+(i+1),appointmentId:'APPT-QA-'+String(i+1).padStart(3,'0'),status:['Completed','Expired','Cancelled'][i%3]}))};
    fs.writeFileSync(path.join(output,'appointment-history.pdf'),await createAppointmentHistoryPdf(BrowserWindow,many,now));
    safeWrite(1,'PASS: Home Service History export clicks, filters, both roles, ongoing isolation, 1280/860/390 light/dark borderless top-right placement.\nPASS: Runtime generated synthetic XLSX and 55-row PDF offline.\nQA output: '+output+'\n');
  }finally{if(!win.isDestroyed())win.destroy();}
}).then(()=>app.quit()).catch(error=>{safeWrite(2,String(error.stack||error)+'\n');app.exit(1);});
