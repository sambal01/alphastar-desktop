"use strict";
// Synthetic, offline UI and four PDF checks. No patient session or external request.
const {app,BrowserWindow}=require("electron"),fs=require("node:fs"),path=require("node:path"),assert=require("node:assert/strict");
require("./electron-test-lifecycle.cjs").installTestLifecycle(app);
const smpe=require("../src/js/smpe"),types=require("../backend/src/examination-types"),workflow=require("../backend/src/smpe-routes"),{createSmpePdf}=require("../smpe-pdf");
const mobileRoot=process.env.ALPHASTAR_MOBILE_ROOT||path.resolve(__dirname,"../../alphastar-mobile");
const mobile=require(path.join(mobileRoot,"test/helpers/examinations.cjs"));
const output=path.join(mobileRoot,"tmp/pdfs/smape-mape");
const source=fs.readFileSync(path.join(__dirname,"../src/app.js"),"utf8");
const layoutSource=fs.readFileSync(path.join(__dirname,"../src/js/examination-forms.js"),"utf8"),moduleSource=fs.readFileSync(path.join(__dirname,"../src/js/smpe.js"),"utf8");
const typesSource=fs.readFileSync(path.join(__dirname,"../backend/src/examination-types.js"),"utf8"),workflowSource=fs.readFileSync(path.join(__dirname,"../backend/src/smpe-routes.js"),"utf8");
const now=Date.parse("2026-11-03T03:00:00Z"),root={users:{patient:{role:"patient"},staff:{role:"staff",name:"Synthetic Reviewer"}}};
for(const type of ["smape","mape"]){
 const personal={lastName:"Patient",firstName:"Synthetic",middleName:"Only",age:"25",sex:"Female",dateOfBirth:"2001-01-02",placeOfBirth:"Synthetic City",civilStatus:"Single",religion:"Not specified",contactNumber:"09123456789",emailAddress:"synthetic@example.test",relationship:"Sibling",
  ...(type==="mape"?{companyOccupation:"Synthetic Company",emergencyContactName:"Synthetic Contact",emergencyContactNumber:"09987654321"}:{school:"Synthetic School",guardianName:"Synthetic Guardian",guardianContactNumber:"09987654321"})};
 workflow.submitSmpe(root,{examinationType:type,personalBackground:personal,medicalHistory:Object.fromEntries(smpe.historyFields.map(([key],i)=>[key,i%3?"no":"yes"])),medicalHistoryDetails:{tuberculosis:"Synthetic note for layout verification only."},physicalAssessment:{height:"165",weight:"60",bloodPressure:"120/80",pulseRate:"72",respiratoryRate:"18",temperature:"36.5",remarks:"Synthetic assessment remarks."}},
  {uid:"patient"},{recordKey:type,medicalRecordId:type.toUpperCase()+"-SYNTHETIC"},now);
}
const functions=["medicalRecordsViewOptions","workspacePageMeta","openMedicalRecordsView","smpeData","smpeStatusBadge","renderRecords","smpeDirectoryDateKey","filteredSmpeDirectory","renderSmpeDirectory","openSmpeForm","renderSmpeDetail","startSmpeEdit","cancelSmpeEdit","revealSmpeSaveAfterVitals","updateSmpeEditDraft","submitSmpeEdit","submitSmpeReview","smpeHistoryExportPayload","downloadSmpeHistory","downloadSelectedSmpePdf"];
function fn(name){const start=source.search(new RegExp("^(?:async )?function "+name+"\\(","m"));assert.ok(start>=0,name);const rest=source.slice(start),end=rest.indexOf("\n}");assert.ok(end>=0);return rest.slice(0,end+2);}
let win;
app.disableHardwareAcceleration();
app.whenReady().then(async()=>{
 fs.mkdirSync(output,{recursive:true});
 win=new BrowserWindow({show:false,width:1280,height:940,webPreferences:{sandbox:true,contextIsolation:true,backgroundThrottling:false,partition:"examination-layout-qa"}});
 win.webContents.session.webRequest.onBeforeRequest((details,done)=>done({cancel:!details.url.startsWith("data:")}));
 await win.loadURL("data:text/html,<html><head><meta charset='utf-8'></head><body><main id='content' class='page-content' style='padding:24px'></main><div id='modalRoot'></div></body></html>");
 const images=Object.fromEntries(["SMAPE.jpg","MAPE.jpg"].map(name=>[name,"data:image/jpeg;base64,"+fs.readFileSync(path.join(__dirname,"../src/assets",name)).toString("base64")]));
 const font=fs.readFileSync(path.join(__dirname,"../src/assets/fonts/Poppins-Medium.ttf")).toString("base64");
 const css=fs.readFileSync(path.join(__dirname,"../src/styles.css"),"utf8").replaceAll("./assets/fonts/Poppins-Medium.ttf","data:font/ttf;base64,"+font);
 const setup=[
  layoutSource,fs.readFileSync(path.join(__dirname,"../src/js/examination-export.js"),"utf8"),moduleSource,
  "window.testTypes=(()=>{const module={exports:{}};"+typesSource+";return module.exports;})();",
  "window.testWorkflow=(()=>{const module={exports:{}};const require=name=>name==='./examination-types'?testTypes:name==='./patient-audit'?{buildPatientAudit:()=>({id:'synthetic-audit'})}:{transactionWithLiveSnapshot:()=>{throw Error('No network');}};"+workflowSource+";return module.exports;})();",
  "window.rootDB="+JSON.stringify(root)+";window.now="+now+";window.images="+JSON.stringify(images)+";",
  "const style=document.createElement('style');style.textContent="+JSON.stringify(css)+";document.head.append(style);",
  "const originalFormHtml=AlphaSmpe.formHtml;const originalRecordHtml=AlphaSmpe.recordFormHtml;AlphaSmpe.recordFormHtml=(record,options)=>originalRecordHtml(record,options).replaceAll('./assets/SMAPE.jpg',images['SMAPE.jpg']).replaceAll('./assets/MAPE.jpg',images['MAPE.jpg']);",
  "window.data={medicalRecords:Object.values(rootDB.medicalRecords).map(v=>({...v,recordKey:v.id})),patients:[{userId:'patient',id:'PAT-SYNTHETIC',name:'Synthetic Patient'}]};",
  "window.state={screen:'app',page:'records',role:'staff',medicalRecordsView:'approval',search:'',subview:'list',firebase:{uid:'staff',idToken:'synthetic-token'},smpeSaving:false,syncGeneration:0};",
  "window.host=document.getElementById('content');window.modalRoot=document.getElementById('modalRoot');window.errors=[];window.exportsSeen=[];",
  "window.esc=AlphaSmpe.escape;window.desktopWorkspaceRole=()=>state.role;window.canAccessDesktopPage=()=>['admin','staff','doctor'].includes(state.role);window.toast=(text,type)=>{if(type==='error')errors.push(text);};",
  "window.renderAtWorkspaceTop=()=>{host.innerHTML=renderRecords();scrollTo(0,0);};window.renderWorkspacePageInPlace=()=>renderAtWorkspaceTop();window.renderPatientRecordsDirectory=()=>'<p>Patient Records</p>';window.closeModal=()=>{};window.confirmAction=()=>false;",
  "window.renewSecureDesktopSession=async()=>true;window.markNotificationsReadInDesktop=()=>{};window.scheduleRealtimePoll=()=>{};window.loadFirebaseData=async()=>true;window.restoreVisibleFormDrafts=()=>{};",
  "window.AlphaFirebase={friendlyError:e=>e.message,invalidateClinicData:()=>{},approveSmpeRecord:async(token,key,input)=>testWorkflow.__test.approveSmpe(rootDB,key,input,{uid:'staff'},now+1000),updateSmpeRecord:async(token,key,input)=>testWorkflow.__test.updateSmpe(rootDB,key,input,{uid:'staff'},now+500)};",
  "window.desktopBridge={downloadSmpeHistory:async payload=>{exportsSeen.push(payload);return{canceled:true};},downloadSmpePdf:async payload=>{exportsSeen.push(payload);return{canceled:true};}};",
  functions.map(fn).join("\n"),
  "document.addEventListener('click',event=>{const t=event.target.closest('button');if(!t)return;if(t.dataset.medicalRecordsView)openMedicalRecordsView(t.dataset.medicalRecordsView);else if(t.dataset.smpeOpen)openSmpeForm(t.dataset.smpeOpen,t.dataset.smpeVersion||'');});",
 ].join("\n");
 await win.webContents.executeJavaScript(setup);
 for(const type of ["smape","mape"]){
  const result=await win.webContents.executeJavaScript("(async()=>{const type="+JSON.stringify(type)+";const check=(ok,message)=>{if(!ok)throw Error(message);};openMedicalRecordsView(AlphaSmpe.viewFor(type));check(document.querySelectorAll('[data-smpe-open]').length===1,'Each approval lists only its form kind');check(document.querySelectorAll('[data-medical-records-view]').length===1,'Only the History switch is shown inside Approval');check(workspacePageMeta()[0]===type.toUpperCase()+' Approval','Matching workspace heading');document.querySelector('[data-smpe-open]').click();check(state.smpeSelection.record.examinationType===type,'Exact selected kind');check(!document.querySelector('[data-smpe-pdf]'),'Pending cannot export');await document.querySelector('.smpe-paper-template').decode();check(document.querySelector('.smpe-paper-template').complete,'Image loaded');const paper=document.querySelector('.smpe-paper').getBoundingClientRect();for(const node of document.querySelectorAll('[data-form-field]')){const box=node.getBoundingClientRect();check(box.left>=paper.left-1&&box.right<=paper.right+1&&box.top>=paper.top-1&&box.bottom<=paper.bottom+1,'Fields stay inside image');}const html=host.textContent;check(html.includes(type==='mape'?'Synthetic Company':'Synthetic School'),'Matching patient fields');check(!html.includes(type==='mape'?'Synthetic School':'Synthetic Company'),'No cross-kind fields');const form=document.getElementById('smpeReviewForm');form.elements.reviewConfirmed.checked=true;form.elements.remarks.value='Synthetic reviewed record';await submitSmpeReview(form);check(state.medicalRecordsView===AlphaSmpe.viewFor(type,true),'Approval moves to matching history');check(document.querySelectorAll('[data-smpe-open]').length===1,'Matching history only');await downloadSmpeHistory('xlsx');check(exportsSeen.at(-1).examinationType===type,'Matching history download kind');document.querySelector('[data-smpe-open]').click();check(Boolean(document.querySelector('[data-smpe-edit]')),'Staff can correct the latest history vital signs');check(workspacePageMeta()[0]===type.toUpperCase()+' History','History heading is accurate');startSmpeEdit();const vital=document.getElementById('smpe-physicalAssessment-height');vital.value='166';updateSmpeEditDraft(vital);await submitSmpeEdit(document.getElementById('smpeEditForm'));check(state.smpeSelection.record.physicalAssessment.height==='166','History correction saved');check(state.smpeSelection.record.status==='Approved','Correction preserves review');check(rootDB.notifications[Object.keys(rootDB.notifications).find(key=>key==='smpe-edit-'+type+'-r2')].userId==='patient','Correct patient is notified');check(Boolean(document.querySelector('[data-smpe-pdf]')),'Approved can export');check(!errors.length,errors.join(';'));return{...state.smpeSelection.record};})();");
  fs.writeFileSync(path.join(output,"desktop-"+type+".pdf"),await createSmpePdf(BrowserWindow,{record:result,patient:{id:"PAT-SYNTHETIC"}}));
  const mobileData={examinationType:type,personalBackground:result.personalBackground,medicalHistory:result.medicalHistory,medicalHistoryDetails:result.medicalHistoryDetails,physicalAssessment:result.physicalAssessment};
  const html=mobile.buildExaminationPrintHtml(mobileData,fs.readFileSync(path.join(mobileRoot,"assets",type.toUpperCase()+".jpg")).toString("base64"),smpe.historyFields);
  const pdfWin=new BrowserWindow({show:false,webPreferences:{sandbox:true,contextIsolation:true,nodeIntegration:false,javascript:false}});
  try{await pdfWin.loadURL("data:text/html;charset=utf-8,"+encodeURIComponent(html));fs.writeFileSync(path.join(output,"mobile-"+type+".pdf"),await pdfWin.webContents.printToPDF({preferCSSPageSize:true,printBackground:true}));}finally{pdfWin.destroy();}
  await win.webContents.executeJavaScript("openMedicalRecordsView("+JSON.stringify(smpe.viewFor(type,true))+");");
  for(const width of [1280,860]){
   win.setSize(width,940);await win.webContents.executeJavaScript("new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve)))");
   assert.equal(await win.webContents.executeJavaScript("document.documentElement.scrollWidth<=innerWidth"),true);
   fs.writeFileSync(path.join(output,type+"-history-"+width+".png"),(await win.webContents.capturePage()).toPNG());
  }
 }
 assert.equal(await win.webContents.executeJavaScript("state.role='doctor';openMedicalRecordsView('mape')"),false);
 console.log("PASS: SMAPE/MAPE approval, nested history, correct patient fields, immutable kind, approval/export gates and four responsive desktop layouts. Four offline PDFs generated at "+output);
}).then(()=>app.exit(0)).catch(error=>{console.error(error);app.exit(1);}).finally(()=>{if(win&&!win.isDestroyed())win.destroy();});
