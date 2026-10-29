"use strict";
// Real System Logs View dialog, isolated synthetic records and blocked network.
const {app,BrowserWindow}=require("electron"),assert=require("node:assert/strict"),fs=require("node:fs"),path=require("node:path");
const {installTestLifecycle,safeWrite}=require("./electron-test-lifecycle.cjs");
installTestLifecycle(app);app.disableHardwareAcceleration();
const output=path.join(__dirname,"../out/system-log-details-qa");fs.mkdirSync(output,{recursive:true});
app.whenReady().then(async()=>{
  const win=new BrowserWindow({show:false,width:1280,height:940,webPreferences:{sandbox:true,contextIsolation:true,nodeIntegration:false,backgroundThrottling:false,offscreen:true,partition:"system-log-details-offline-"+process.pid}});
  win.webContents.session.webRequest.onBeforeRequest((details,done)=>done({cancel:!details.url.startsWith("file:")&&!details.url.startsWith("data:")}));
  const evaluate=async(fn,arg)=>{
    const reply=await win.webContents.executeJavaScript("Promise.resolve().then(() => ("+fn.toString()+")("+JSON.stringify(arg)+")).then(value => ({ok:true,value}), error => ({ok:false,error:String(error.stack||error)}))");
    if(!reply.ok)throw Error(reply.error);return reply.value;
  };
  try{
    await win.loadFile(path.join(__dirname,"../src/index.html"));
    await win.webContents.insertCSS("*,*::before,*::after{transition:none!important;animation:none!important}");
    await evaluate(()=>{
      document.querySelector("#introSplash")?.remove();stopRealtimeSync();scheduleRealtimePoll=()=>{};loadFirebaseData=async()=>true;
      Object.assign(state,{screen:"app",page:"logs",role:"admin",filter:"all",subview:"list",search:"",formDirty:false,pendingRemoteData:null,charts:[],chartMap:{},firebase:null});
      Object.assign(data,{patients:[],appointments:[],medicalRecords:[],queue:[],notifications:[],staff:[{id:"ADM-QA-001",userId:"synthetic-admin",name:"Synthetic Admin",email:"admin@example.test",accountRole:"admin"}],auditLogs:[{id:"LOG-QA-001",actorId:"synthetic-admin",actorName:"Synthetic Admin",actorEmail:"admin@example.test",actorRole:"admin",action:"patient_account_disabled",status:"success",source:"desktop",createdAt:"2026-10-24T08:00:00Z",targetCollection:"users",targetId:"synthetic-patient",patientName:"Synthetic Patient",summary:"Disabled a synthetic patient account."}]});
      window.__logDetailErrors=[];window.addEventListener("error",event=>window.__logDetailErrors.push(event.message));render();
      const view=document.querySelector('[data-log-view="LOG-QA-001"]');view.focus();view.click();
    });
    await evaluate(async()=>{
      const check=(value,message)=>{if(!value)throw Error(message);};
      closeModal();window.__originalLogQA=structuredClone(data.auditLogs);
      data.patients=[{id:"PAT-QA-001",userId:"synthetic-patient",name:"Synthetic Patient",email:"patient@example.test"}];
      const seed=(id,action,details,status="success")=>({id,action,actorId:"synthetic-patient",actorName:"Patient",actorRole:"patient",actorEmail:"patient@example.test",source:"mobile",status,createdAt:"2026-10-24T08:00:00Z",targetCollection:action.includes("medical_record")?"medicalRecords":"users",targetId:action.includes("medical_record")?"synthetic-record":"synthetic-patient",summary:action.includes("medical_record")?"Submitted an SMPE record for clinic review.":"Verified synthetic patient activity.",details});
      data.auditLogs=[seed("EMAIL-QA","patient_account_created",{authProvider:"Email and password"}),seed("GOOGLE-QA","patient_account_created",{authProvider:"Google"}),
        seed("LOGIN-QA","patient_login",{authProvider:"Google",verification:"Two-factor verification"}),seed("PIN-FAIL-QA","patient_pin_failed",{reason:"Incorrect PIN"},"failed"),
        seed("SECURITY-QA","patient_authenticator_enabled",{authProvider:"Google"}),seed("SMPE-QA","patient_medical_record_submitted",{medicalRecordId:"SMPE-QA-001",revision:1})];
      state.systemLogActionFilter="all";renderAtWorkspaceTop();
      for(const [group,count] of [["registration",2],["authentication",2],["security",1],["medical_records",1]]){
        const select=document.querySelector('[data-system-log-filter="action"]');
        check([...select.options].some(option=>option.value===group),"Patient category is available: "+group);
        select.value=group;select.dispatchEvent(new Event("change",{bubbles:true}));
        check(document.querySelectorAll(".system-log-row").length===count,"Correct patient rows: "+group);
        check([...document.querySelectorAll(".system-log-action-head")].every(node=>node.textContent.trim().length>5&&!["success","failed"].includes(node.textContent.trim())),"Action names are shown instead of a duplicate status badge");
        check(systemLogExportPayload("xlsx").rows.length===count,"Category export matches: "+group);
      }
      const view=document.querySelector('[data-log-view="SMPE-QA"]');view.focus();view.click();await document.fonts.ready;
      const text=document.querySelector(".system-log-detail-modal").textContent;
      for(const label of ["SMPE Submitted","Synthetic Patient","SMPE-QA-001","Medical Record Number","Revision","Submitted an SMPE record for clinic review."])check(text.includes(label),"Readable patient/SMPE detail: "+label);
      check(!text.includes("diagnosis")&&!text.includes("personalBackground"),"No medical sections in audit details");
    });
    fs.writeFileSync(path.join(output,"system-log-patient-smpe.png"),(await win.webContents.capturePage()).toPNG());
    await evaluate(()=>{
      closeModal();data.auditLogs=window.__originalLogQA;data.patients=[];delete window.__originalLogQA;state.systemLogActionFilter="all";renderAtWorkspaceTop();
      const view=document.querySelector('[data-log-view="LOG-QA-001"]');view.focus();view.click();
    });
    for(const width of [1280,860,390,320])for(const theme of ["light","dark"])for(const variant of ["standard","long"]){
      win.setContentSize(width,940);
      const result=await evaluate(async({theme,variant})=>{
        closeModal();const log=data.auditLogs[0];
        log.actorName=variant==="long"?"Synthetic Administrator With A Long Display Name For Layout Verification":"Synthetic Admin";
        log.actorEmail=variant==="long"?"synthetic.administrator.with.a.long.address.for.layout.verification@example.test":"admin@example.test";
        log.summary=variant==="long"?"Synthetic summary with sufficient detail to verify wrapping, aligned fields and a readable scrollable dialog without clipping or oversized empty cards.":"Disabled a synthetic patient account.";
        log.details=variant==="long"?{reason:"Synthetic reason ".repeat(12),context:{service:"Synthetic Service",note:"A long synthetic value without changing the recorded event."},password:"NEVER-SHOW-PASSWORD",pin:"NEVER-SHOW-PIN",otp:"NEVER-SHOW-OTP",token:"NEVER-SHOW-TOKEN"}:{};
        renderAtWorkspaceTop();document.documentElement.dataset.theme=theme;
        const view=document.querySelector('[data-log-view="LOG-QA-001"]');view.focus();view.click();await document.fonts.ready;await new Promise(resolve=>setTimeout(resolve,100));
        const modal=document.querySelector(".system-log-detail-modal"),body=modal.querySelector(".modal-body"),footer=modal.querySelector(".modal-footer"),header=modal.querySelector(".modal-header"),frame=modal.getBoundingClientRect();
        const groups=[...modal.querySelectorAll(".info-block")],rows=[...modal.querySelectorAll(".info-row")];
        const groupStyle=groups.map(group=>getComputedStyle(group));
        const noCards=groupStyle.every(style=>style.backgroundColor==="rgba(0, 0, 0, 0)"&&style.borderTopWidth==="0px"&&style.borderRadius==="0px"&&style.boxShadow==="none"&&style.backdropFilter==="none"&&style.paddingTop==="0px");
        const dividers=groups.every(group=>getComputedStyle(group.querySelector("h4")).borderBottomWidth==="1px"&&getComputedStyle(group.querySelector(".info-row")).borderBottomWidth===(group.querySelectorAll(".info-row").length>1?"1px":"0px"));
        const aligned=rows.every(row=>{const label=row.querySelector("span"),value=row.querySelector("strong"),r=row.getBoundingClientRect(),l=label.getBoundingClientRect(),v=value.getBoundingClientRect();return l.left>=r.left&&l.right<=r.right+1&&v.left>=r.left&&v.right<=r.right+1&&(innerWidth<=400?v.top>=l.bottom-1:v.left>=l.right+8)&&parseFloat(getComputedStyle(value).fontSize)>=13;});
        const first=groups[0].getBoundingClientRect(),second=groups[1].getBoundingClientRect();
        const responsive=innerWidth<=600?second.top>first.bottom:Math.abs(first.top-second.top)<1&&second.left>first.right;
        const bodyStyle=getComputedStyle(body);body.scrollTop=body.scrollHeight;
        const result={noCards,dividers,aligned,responsive,fits:frame.left>=0&&frame.right<=innerWidth&&frame.top>=0&&frame.bottom<=innerHeight&&modal.scrollWidth<=modal.clientWidth+1&&body.scrollWidth<=body.clientWidth+1&&document.documentElement.scrollWidth<=innerWidth,
          fixedControls:header.getBoundingClientRect().top>=frame.top&&footer.getBoundingClientRect().bottom<=frame.bottom&&modal.querySelector(".modal-footer button").getBoundingClientRect().height>=40,
          scrollable:bodyStyle.overflowY==="auto"&&(body.scrollHeight<=body.clientHeight||body.scrollTop>0),
          correctGroups:groups.map(group=>group.querySelector("h4").textContent).join("|")==="Activity|User|Target|Details",
          accurate:modal.textContent.includes(log.actorName)&&modal.textContent.includes(log.actorEmail)&&modal.textContent.includes("ADM-QA-001")&&modal.textContent.includes("synthetic-patient")&&!modal.textContent.includes("NEVER-SHOW"),
          visibleClose:getComputedStyle(modal.querySelector(".modal-close"),"::before").content.includes("×"),
          noRendererErrors:window.__logDetailErrors.length===0};
        body.scrollTop=0;return result;
      },{theme,variant});
      for(const[key,value]of Object.entries(result))assert.equal(value,true,key+" "+width+" "+theme+" "+variant);
      fs.writeFileSync(path.join(output,"log-details-"+width+"-"+theme+"-"+variant+".png"),(await win.webContents.capturePage()).toPNG());
    }
    await evaluate(()=>{
      const check=(value,message)=>{if(!value)throw Error(message);};
      const view=document.querySelector('[data-log-view="LOG-QA-001"]');
      document.querySelector(".system-log-detail-modal .modal-footer [data-close-modal]").click();check(!document.querySelector(".system-log-detail-modal"),"Done closes the dialog");check(document.activeElement===view,"Done returns focus to View");
      view.click();document.querySelector(".system-log-detail-modal .modal-close").click();check(!document.querySelector(".system-log-detail-modal"),"Close button works");
      view.click();document.dispatchEvent(new KeyboardEvent("keydown",{key:"Escape",bubbles:true}));check(!document.querySelector(".system-log-detail-modal"),"Escape works");
      showModal({title:"Unrelated dialog",body:infoBlock("Unchanged section",[["Label","Value"]])});
      const style=getComputedStyle(modalRoot.querySelector(".info-block"));check(style.backgroundColor!=="rgba(0, 0, 0, 0)"&&style.borderTopWidth==="1px"&&style.borderRadius==="16px","Other info-card dialogs retain their original styling");closeModal();
      state.role="staff";render();check(!document.querySelector("[data-log-view]"),"Staff does not gain System Logs access");stopRealtimeSync();clearTimeout(formDraftSaveTimer);
    });
    safeWrite(1,"PASS: System Log Details has transparent line-separated sections, aligned/wrapping fields, preserved values/secret-field filtering, fixed controls and scrolling across 16 viewport/theme/content cases. Done/Close/Escape and focus work; unrelated dialogs and Staff permissions remain unchanged. Synthetic data only.\nQA output: "+output+"\n");
  }finally{if(!win.isDestroyed())win.destroy();}
}).then(()=>app.quit()).catch(error=>{safeWrite(2,String(error.stack||error)+"\n");app.exit(1);});
