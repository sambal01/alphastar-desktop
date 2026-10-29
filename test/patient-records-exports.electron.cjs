"use strict";
// Real renderer/navigation/click handlers, but isolated storage, synthetic data and no network.
const {app,BrowserWindow}=require("electron"),fs=require("node:fs"),path=require("node:path"),assert=require("node:assert/strict");
const {installTestLifecycle,safeWrite}=require("./electron-test-lifecycle.cjs");
const {buildPatientRecordsWorkbook,createPatientRecordsPdf}=require("../patient-records-export");
installTestLifecycle(app);app.disableHardwareAcceleration();
const output=path.join(__dirname,"../out/patient-records-export-qa");fs.mkdirSync(output,{recursive:true});
app.whenReady().then(async()=>{
  const win=new BrowserWindow({show:false,width:1280,height:940,webPreferences:{sandbox:true,contextIsolation:true,nodeIntegration:false,backgroundThrottling:false,offscreen:true,partition:"patient-exports-offline-"+process.pid}});
  win.webContents.session.webRequest.onBeforeRequest((details,done)=>done({cancel:!details.url.startsWith("file:")&&!details.url.startsWith("data:")}));
  const evaluate=(fn,arg)=>win.webContents.executeJavaScript("("+fn.toString()+")("+JSON.stringify(arg)+")");
  try{
    await win.loadFile(path.join(__dirname,"../src/index.html"));
    await win.webContents.insertCSS("*,*::before,*::after{transition:none!important;animation:none!important}");
    await evaluate(()=>{
      document.querySelector("#introSplash")?.remove();stopRealtimeSync();scheduleRealtimePoll=()=>{};
      loadFirebaseData=async()=>{state.lastRemoteRead=Date.now();return true;};
      Object.assign(state,{screen:"app",page:"inventory",role:"staff",subview:"list",medicalRecordsView:"patients",search:"",filter:"all",formDirty:false,charts:[],chartMap:{},pendingRemoteData:null});
      Object.assign(data,{patients:[
        {id:"PAT-002",userId:"synthetic-two",name:"Zelda Synthetic",age:18,sex:"Female",contact:"09123456789",email:"zelda@example.test",address:"NEVER-EXPORT-ADDRESS",medicalHistory:{answer:"NEVER-EXPORT-ANSWERS"}},
        {id:"PAT-001",userId:"synthetic-one",name:"Alpha Synthetic",age:0,sex:"Male",contact:"09000000001",email:"alpha@example.test",password:"NEVER-EXPORT-SECRET"},
        {id:"PAT-003",userId:"synthetic-three",name:"Middle Synthetic",age:"",sex:"",contact:"",email:""}
      ],medicalRecords:[],appointments:[],queue:[],staff:[],notifications:[],auditLogs:[],inventory:[],transactions:[],schedules:[],profile:{name:"Synthetic Staff"},adminProfile:{name:"Synthetic Admin"}});
      window.__patientPayloads=[];window.__patientToasts=[];
      toast=(...args)=>window.__patientToasts.push(args);
      window.desktopBridge={exportPatientRecords:async payload=>{window.__patientPayloads.push(payload);return{canceled:true};}};
      render();
    });
    await evaluate(async()=>{
      const check=(value,message)=>{if(!value)throw Error(message);};
      const wait=async()=>{for(let i=0;i<100&&state.patientRecordsExportBusy;i++)await new Promise(resolve=>setTimeout(resolve,10));check(!state.patientRecordsExportBusy,"Export completes");};
      const search=async value=>{const input=document.querySelector("#pageContent [data-search]");input.value=value;input.dispatchEvent(new Event("input",{bubbles:true}));await new Promise(resolve=>setTimeout(resolve,350));};
      for(const role of ["admin","staff"]){
        Object.assign(state,{role,page:"inventory",subview:"list",search:"",recordsMenuOpen:false,medicalRecordsView:"approval",syncGeneration:(state.syncGeneration||0)+1,firebase:{uid:"synthetic-"+role,idToken:"fake",expiresAt:Date.now()+3600000}});render();
        document.querySelector('.nav-list [data-nav="records"]').click();document.querySelector('[data-medical-records-view="patients"]').click();
        check(state.page==="records"&&document.querySelector(".page-heading h1").textContent==="Patient Records",role+" navigates to Patient Records");
        check(document.querySelectorAll("[data-patient-records-export]").length===2,"Exactly two exports");
        check(!!document.querySelector("[data-patient-add]")===(role==="admin"),"Add Patient retains Admin restriction");
        if(role==="staff")check(!document.querySelector('.nav-list [data-nav="patients"],.nav-list [data-nav="access"],.nav-list [data-nav="logs"]'),"Staff export does not restore account controls or logs");
        for(const format of ["xlsx","pdf"]){
          document.querySelector('[data-patient-records-export="'+format+'"]').click();await wait();
          const payload=window.__patientPayloads.at(-1);check(payload.format===format&&payload.rows.map(p=>p.patientId).join(",")==="PAT-001,PAT-003,PAT-002","Export uses alphabetical loaded list");
          check(payload.rows[0].age==="0"&&payload.rows[0].contact==="09000000001","Zero age and leading-zero phone preserved");
          check(!JSON.stringify(payload).includes("NEVER-EXPORT")&&payload.rows.every(row=>Object.keys(row).length===6),"Only six directory fields leave the renderer");
        }
        check(window.__patientToasts.length===0,"Cancel never reports a saved file");
        await search("zelda");check(document.querySelectorAll("[data-patient-view]").length===1,"Search filters the visible list");
        document.querySelector('[data-patient-records-export="xlsx"]').click();await wait();
        check(window.__patientPayloads.at(-1).rows.length===1&&window.__patientPayloads.at(-1).filters.search==="zelda","Export uses the current search");
        await search("no such synthetic patient");check([...document.querySelectorAll("[data-patient-records-export]")].every(button=>button.disabled),"Empty results disable both exports");
        await search("");
      }
      window.desktopBridge.exportPatientRecords=async()=>({ok:true,filename:"synthetic-patients.pdf"});
      document.querySelector('[data-patient-records-export="pdf"]').click();await wait();check(window.__patientToasts.at(-1)[0]==="PDF saved: synthetic-patients.pdf","Success names only the actually saved file");
      window.desktopBridge.exportPatientRecords=async()=>{throw Error("Synthetic disk failure");};
      document.querySelector('[data-patient-records-export="pdf"]').click();await wait();check(window.__patientToasts.at(-1)[1]==="error","Failure has an error rather than success");
      let finish;window.desktopBridge.exportPatientRecords=()=>new Promise(resolve=>{finish=resolve;});
      document.querySelector('[data-patient-records-export="pdf"]').click();check([...document.querySelectorAll("[data-patient-records-export]")].every(button=>button.disabled),"Both controls disabled during Save");
      check(await exportPatientRecords("xlsx")===false,"Concurrent requests blocked");const before=window.__patientToasts.length;
      state.syncGeneration++;finish({ok:true,filename:"stale.pdf"});await wait();check(window.__patientToasts.length===before,"Stale session does not announce success");
    });
    for(const width of [1280,860,390])for(const theme of ["light","dark"]){
      win.setContentSize(width,940);
      const layout=await evaluate(async theme=>{
        document.documentElement.dataset.theme=theme;renderAtWorkspaceTop();document.documentElement.dataset.theme=theme;
        await document.fonts.ready;await new Promise(resolve=>setTimeout(resolve,150));
        const controls=[...document.querySelectorAll("[data-patient-records-export]")];
        return{overflow:document.documentElement.scrollWidth<=innerWidth,fits:controls.every(button=>{const box=button.getBoundingClientRect();return box.left>=0&&box.right<=innerWidth&&box.width>80&&box.height>=36;}),readable:controls.every(button=>parseFloat(getComputedStyle(button).fontSize)>=13),borderless:controls.every(button=>getComputedStyle(button).borderTopWidth==="0px")};
      },theme);
      for(const [key,value]of Object.entries(layout))assert.equal(value,true,key+" "+width+" "+theme);
      fs.writeFileSync(path.join(output,"patient-records-"+width+"-"+theme+".png"),(await win.webContents.capturePage()).toPNG());
    }
    // Multi-page specimens exercise page breaks, wrapping, repeated headers and blank/numeric ages.
    const rows=Array.from({length:44},(_,i)=>({patientId:"PAT-QA-"+String(i+1).padStart(3,"0"),fullName:i===0?"Synthetic Patient With An Intentionally Long Name To Verify Readable Export Wrapping":"Synthetic Patient "+String(i+1).padStart(3,"0"),age:i===0?"0":i===1?"":String(18+i%35),sex:i%2?"Female":"Male",contact:i===1?"":"09"+String(i+1).padStart(9,"0"),email:i===0?"synthetic.patient.with.a.long.email.address@example.test":"patient"+(i+1)+"@example.test"}));
    const payload={format:"xlsx",rows,filters:{search:""}},now=new Date("2026-10-24T08:00:00Z");
    fs.writeFileSync(path.join(output,"synthetic-patient-records.xlsx"),buildPatientRecordsWorkbook(payload,now));
    fs.writeFileSync(path.join(output,"synthetic-patient-records.pdf"),await createPatientRecordsPdf(BrowserWindow,{...payload,format:"pdf"},now));
    await evaluate(()=>{state.firebase=null;stopRealtimeSync();clearTimeout(formDraftSaveTimer);});
    safeWrite(1,"PASS: Admin/Staff navigation, both filtered exports, six-field privacy boundary, cancel/success/failure, duplicate/stale-session safeguards, six responsive/theme layouts, and real synthetic PDF/XLSX generation.\nQA output: "+output+"\n");
  }finally{if(!win.isDestroyed())win.destroy();}
}).then(()=>app.quit()).catch(error=>{safeWrite(2,String(error.stack||error)+"\n");app.exit(1);});
