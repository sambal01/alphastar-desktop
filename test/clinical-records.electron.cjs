"use strict";
const {app,BrowserWindow,ipcMain}=require("electron"),assert=require("node:assert/strict"),path=require("node:path"),fs=require("node:fs");
const {installTestLifecycle,safeWrite}=require("./electron-test-lifecycle.cjs");
const {registerClinicalRoutes,__test:c}=require("../backend/src/clinical-records");
const {createPatientVisitHistoryPdf}=require("../patient-visit-history-export");
const {PDFDocument, StandardFonts}=require("pdf-lib");
installTestLifecycle(app);app.disableHardwareAcceleration();
const NOW=Date.parse("2026-11-18T01:00:00Z"),image="iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+aD3sAAAAASUVORK5CYII=";
const originalForm={id:"form-one",recordKey:"form-one",userId:"patient-one",patientSubmitted:true,recordType:"patient_medical_record",examinationType:"smape",revision:2,status:"Approved",medicalRecordId:"SMAPE-SYNTHETIC",reviewedAt:"2026-11-01T00:00:00Z",lastEditedAt:"2026-11-03T00:00:00Z",physicalAssessment:{height:"161",weight:"62.5",bloodPressure:"110/80",pulseRate:"75",respiratoryRate:"18",temperature:"36.7"}};
const root={users:{"patient-one":{role:"patient",fullName:"Synthetic Patient"},"patient-two":{role:"patient"},reviewer:{role:"admin",name:"Synthetic Reviewer"},staff:{role:"staff"}},
 clinicalReviewers:{reviewer:{active:true}},patientAdmissions:{"patient-one":{firstApprovedAt:"2026-11-01T00:00:00Z"}},medicalRecords:{"form-one":structuredClone(originalForm)},
 services:{consultation:{status:"active",service_name:"Consultation"},xray:{status:"active",service_name:"Digital X-Ray"},ecg:{status:"active",service_name:"ECG"},vaccine:{status:"active",service_name:"Vaccination Services"},lab:{status:"active",service_name:"Complete Laboratory"}}};
const bytes=new Map();
app.whenReady().then(async()=>{
 const win=new BrowserWindow({show:false,width:1280,height:940,webPreferences:{sandbox:true,contextIsolation:true,nodeIntegration:false,backgroundThrottling:false,offscreen:true,partition:"clinical-workflow-"+process.pid,preload:path.join(__dirname,"clinical-workflow.preload.cjs")}});
 const output=path.join(__dirname,"../out/clinical-records-qa");fs.mkdirSync(output,{recursive:true});
 win.webContents.session.webRequest.onBeforeRequest((details,done)=>done({cancel:!/^(file|data|blob):/.test(details.url)}));
 ipcMain.handle("clinical-workflow-test",(_event,{op,uid,id,input})=>{
  try{
   const actor={uid};let result;
   if(op==="load"){
    const staff=c.actorFor(root,actor),patient=c.identity(root,input);
    result={records:Object.values(root.clinicalVisits||{}).filter(row=>!row.deletedAt&&row.userId===patient.userId),services:c.serviceCatalog(root),formVitals:c.savedFormVitals(root,patient,NOW),canRelease:staff.canRelease};
   }else if(op==="create")result=c.createVisit(root,input,actor,NOW);
   else if(op==="save")result=c.updateVisit(root,id,input,actor,NOW);
   else if(op==="release")result=c.updateVisit(root,id,input,actor,NOW,true);
   else if(op==="delete")result=c.deleteVisit(root,id,input,actor,NOW);
   else if(op==="attach"){result=c.attachFile(root,id,input,actor,NOW);bytes.set(id+"/"+input.id,input.base64);}
   else if(op==="file"){result=c.readFile(root,id,input.fileId,actor);result.attachment.base64=bytes.get(id+"/"+input.fileId);}
   else if(op==="snapshot")result={records:Object.values(root.clinicalVisits||{}),released:c.releasedHistory(root.clinicalVisits,"patient-one"),other:c.releasedHistory(root.clinicalVisits,"patient-two"),files:bytes.size};
   else throw Error("Unsupported offline test operation");
   return{ok:true,...structuredClone(result)};
  }catch(error){return{ok:false,error:error.message,status:error.status||500,code:error.code};}
 });
 const evaluate=(fn,value)=>win.webContents.executeJavaScript("("+fn.toString()+")("+JSON.stringify(value)+")");
 const capture=async name=>{await evaluate(()=>{document.querySelector("#toastRegion").innerHTML="";return new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve)));});await new Promise(resolve=>setTimeout(resolve,80));fs.writeFileSync(path.join(output,name),(await win.webContents.capturePage()).toPNG());};
 try{
  await win.loadFile(path.join(__dirname,"../src/index.html"));await win.webContents.insertCSS("*,*::before,*::after{animation:none!important;transition:none!important}");
  const sample=await PDFDocument.create(), font=await sample.embedFont(StandardFonts.Helvetica);
  for (const label of ["Synthetic PDF result", "Second result page"]) {
    sample.addPage([400,250]).drawText(label, {x:35,y:180,size:24,font});
  }
  const pdf=Buffer.from(await sample.save({useObjectStreams:false})).toString("base64");
  const checks=await evaluate(async({originalForm,image,pdf})=>{
   let count=0;const check=(ok,message)=>{if(!ok)throw Error(message);count++;};
   window.clinicalActionIcon=button=>{
    const icon=getComputedStyle(button,'::before');
    const style=getComputedStyle(button);
    return icon.maskImage.startsWith('url("data:image/svg+xml,')&&icon.width==='16px'&&
      icon.height==='16px'&&icon.backgroundColor===style.color&&style.alignItems==='center';
   };
   const wait=async(selector)=>{for(let n=0;n<100;n++){const control=document.querySelector(selector);if(control&&!control.disabled)return control;await new Promise(resolve=>setTimeout(resolve,15));}throw Error("Missing enabled control: "+selector);};
   const click=async selector=>{(await wait(selector)).click();await new Promise(resolve=>setTimeout(resolve,50));};
   const edit=(selector,value)=>{const field=document.querySelector(selector);field.value=value;field.dispatchEvent(new Event("input",{bubbles:true}));};
   const select=async id=>click('input[name="serviceIds"][value="'+id+'"]');
   document.querySelector("#introSplash")?.remove();stopRealtimeSync();scheduleRealtimePoll=()=>{};saveLocalData=()=>true;firebaseSyncPaused=()=>true;
   const call=async(op,id,input)=>{const result=await window.clinicalWorkflowTest({op,uid:state.firebase.uid,id,input});if(!result.ok)throw Object.assign(Error(result.error),{status:result.status,code:result.code});return result;};
   window.clinicalCall=call;
   AlphaFirebase.clinicalRecords=(_token,input)=>call("load",null,input);
   AlphaFirebase.createClinicalRecord=(_token,input)=>call("create",null,input);
   AlphaFirebase.saveClinicalRecord=(_token,id,input)=>{if(window.failSave){window.failSave=false;return Promise.reject(Error("Synthetic save failure"));}return call("save",id,input);};
   AlphaFirebase.releaseClinicalRecord=(_token,id,input)=>{if(window.failRelease){window.failRelease=false;return Promise.reject(Error("Synthetic completion failure"));}return call("release",id,input);};
   AlphaFirebase.attachClinicalFile=(_token,id,input)=>{if(window.failUpload){window.failUpload=false;return Promise.reject(Error("Synthetic upload failure"));}return call("attach",id,input);};
   AlphaFirebase.clinicalAttachment=(_token,id,fileId)=>call("file",id,{fileId});
   AlphaFirebase.deleteClinicalRecord=(_token,id,input)=>call("delete",id,input);
   Object.assign(state,{screen:"app",role:"admin",page:"patient-records",subview:"list",filter:"info",search:"",patientRecordsMonth:"2026-11",formDirty:false,syncGeneration:1,firebase:{uid:"reviewer",idToken:"synthetic"}});
   Object.assign(data,{patients:[{id:"PAT-ONE",userId:"patient-one",name:"Synthetic Patient",email:"synthetic@example.test",status:"active"},{id:"PAT-TWO",userId:"patient-two",name:"Pending Patient",status:"active"}],medicalRecords:[originalForm,{id:"pending",userId:"patient-two",recordType:"patient_medical_record",patientSubmitted:true,status:"Pending"}],notifications:[],staff:[],appointments:[],inventory:[],supplies:[],adminProfile:{name:"Synthetic Reviewer",accountType:"Admin"},profile:{name:"Synthetic Staff",accountType:"Staff"}});
   render();check(document.querySelectorAll("[data-patient-view]").length===1,"Only approved patients enter Patient Records");
   const original=JSON.stringify(data.medicalRecords);
   state.patientRecordsMonth="2026-12";render();check(!document.querySelector("[data-patient-view]")&&data.patients.length===2,"Month changes filter rather than delete patients");
   state.patientRecordsMonth="2026-11";render();await click('[data-patient-view="PAT-ONE"]');
   await click('[data-detail-filter="medical_forms"]');await click('[data-smpe-open="form-one"]');await click("[data-smpe-back]");
   check(state.filter==="medical_forms"&&state.selectedId==="PAT-ONE","Form Back returns to the selected patient");
   await click('[data-detail-filter="clinical_history"]');
   await click("[data-clinical-action]");await wait('[name="serviceIds"]');
   await click('[form="clinicalServiceForm"]');check(document.querySelector("[data-clinical-error]").textContent.includes("at least one"),"At least one service is required");
   await select("consultation");await select("xray");
   check(document.querySelector("[data-clinical-count]").textContent==="2 services selected","Multiple services can be selected with one click each");
   const serviceWidth=document.querySelector(".clinical-service-modal").getBoundingClientRect().width;
   await click('[form="clinicalServiceForm"]');await wait('[name="vital_weight"]');
   check(document.querySelector(".clinical-vitals-modal").getBoundingClientRect().width===serviceWidth,"Record Vital Signs matches the Select Services box width");
   check(document.querySelector('[name="vital_weight"]').value==="62.5"&&document.querySelectorAll('[name^="vital_"]').length===6,"Previous form measurements copy into the six visit vital fields");
   check(!document.querySelector('[name^="note_"]'),"First step focuses on vital signs");
   edit('[name="vital_weight"]',"63.2");
   const backToServices=document.querySelector('[data-clinical-back-services]'),backArrow=getComputedStyle(backToServices,'::before');
   check(backToServices.textContent==='Back'&&backToServices.classList.contains('clinic-back-button')&&backArrow.maskImage.startsWith('url("data:image/svg+xml,')&&backArrow.width==='16px','Record Vital Signs Back keeps its label and the shared local arrow');
   await click("[data-clinical-back-services]");await wait('[name="serviceIds"]');
   check(document.querySelector('[form="clinicalServiceForm"]').textContent==='Continue','The service selection action is labeled Continue');
   check(document.querySelectorAll('[name="serviceIds"]:checked').length===2&&document.querySelector("[data-clinical-count]").textContent==="2 services selected","Back restores the selected services");
   check((await call("snapshot")).records.length===0,"Back does not create an unfinished visit");
   await click(".clinical-record-modal .modal-close");
   check(document.querySelector("[data-clinical-confirmation]"),"Back retains unsaved-change protection for entered vital signs");
   await click("[data-clinical-confirm-cancel]");
   await click('[form="clinicalServiceForm"]');await wait('[name="vital_weight"]');
   check(document.querySelector('[name="vital_weight"]').value==="63.2","Continue preserves vital signs entered before Back");
   check(document.querySelector('.clinical-vitals-modal [form="clinicalRecordForm"][value="draft"]').textContent==='Save','Record Vital Signs uses the Save label with its existing draft action');
   check(window.clinicalActionIcon(document.querySelector('[form="clinicalRecordForm"][value="draft"]')),'Save shows its local icon');
   window.failSave=true;await click('[form="clinicalRecordForm"][value="draft"]');
   check(document.querySelector("[data-clinical-error]").textContent.includes("Synthetic save failure")&&(await call("snapshot")).records.length===1,"A failed initial update preserves the already-created visit for retry");
   await click("[data-clinical-back-services]");await wait('[name="serviceIds"]');
   await click('[form="clinicalServiceForm"]');await wait('[name="vital_weight"]');
   await click('[form="clinicalRecordForm"][value="draft"]');await wait('[name^="note_"]');
   check((await call("snapshot")).records.length===1&&document.querySelector('[name="vital_weight"]').value==="63.2","Back after an initial save failure reuses the same visit and entered measurements");
   check(document.querySelector(".clinical-record-modal .clinical-status").textContent==="In progress","Save keeps the visit In progress");
   check(!document.querySelector("[data-clinical-release]")&&document.querySelector('[value="awaiting_review"]'),"In progress shows Finish and Request Review without a premature Complete button");
   for(const [selector,label]of [['[value="draft"]','Save Draft'],['[value="awaiting_review"]','Finish & Request Review'],['[data-clinical-delete]','Delete Record']]){
    const button=document.querySelector('.clinical-record-modal .modal-footer '+selector);
    check(button.textContent===label&&window.clinicalActionIcon(button),label+' keeps its label and displays an icon');
   }
   check((await call("snapshot")).released.length===0,"Saving alone never publishes a patient result");
   await select("ecg");await click(".clinical-record-modal .modal-close");
   check(document.querySelector("[data-clinical-confirmation]"),"Unsaved service changes ask before closing");
   await click("[data-clinical-confirm-cancel]");check(document.querySelector('[name="serviceIds"][value="ecg"]').checked,"Keep Editing retains selected services");
   const attach=(name,mime,base64,serviceId)=>{
    document.querySelector("#clinicalAttachmentService").value=serviceId;
    const transfer=new DataTransfer();transfer.items.add(new File([Uint8Array.from(atob(base64),char=>char.charCodeAt(0))],name,{type:mime}));
    const input=document.querySelector("[data-clinical-file]");input.files=transfer.files;input.dispatchEvent(new Event("change",{bubbles:true}));
   };
   const pendingImages = () => [...document.querySelectorAll("[data-clinical-pending-files] img[data-clinical-pending-image]")];
   attach("X-ray result.png","image/png",image,"xray");
   const [pendingImage] = pendingImages();
   check(pendingImage && !pendingImage.closest(".clinical-attachment-row").querySelector("[data-clinical-file-open]"),"Choosing a picture displays it inline without a View Image button");
   await pendingImage.decode();
   check(pendingImage.naturalWidth===1 && (await call("snapshot")).files===0,"Selected pictures decode before any upload");
   attach("Additional X-ray.png","image/png",image,"xray");
   const secondImage = pendingImages()[1];
   check(secondImage,"A second selected picture appears alongside the first");
   await secondImage.decode();
   secondImage.closest(".clinical-attachment-row").querySelector("[data-clinical-pending-remove]").click();
   check(pendingImages().length===1 && !document.querySelector("[data-clinical-pending-files]").textContent.includes("Additional X-ray"),"Removing a picture removes just its inline preview");
   window.failUpload=true;
   await click('[form="clinicalRecordForm"][value="draft"]');
   check(document.querySelector("[data-clinical-error]").textContent.includes("Synthetic upload failure")&&document.querySelector("[data-clinical-pending-files]").textContent.includes("X-ray result"),"Upload failure keeps the pending file and unsent record");
   await pendingImages()[0].decode();
   check(pendingImages()[0].naturalWidth===1,"The picture remains visible after an upload failure");
   await click('[form="clinicalRecordForm"][value="draft"]');await wait("[data-clinical-file-open]");
   check(document.querySelectorAll("[data-clinical-file-row]").length===1 && pendingImages().length===0,"Retry confirms one attachment and clears its pending preview");
   await click("[data-clinical-file-open]");await document.querySelector(".clinical-image-preview img").decode();
   check(document.querySelector(".clinical-image-preview img").naturalWidth===1,"An attached image decodes inside its visit");
   await select("xray");check(document.querySelector('[name="serviceIds"][value="xray"]').checked,"A service cannot be removed while it still has an attached file");
   await click("[data-clinical-file-remove]");await select("xray");await click('[form="clinicalRecordForm"][value="draft"]');
   check(!document.querySelector('[name="serviceIds"][value="xray"]').checked&&!document.querySelector("[data-clinical-file-row]"),"Service/file removal is saved without deleting the original medical form");
   attach("ECG result.png","image/png",image,"ecg");
   attach("Consultation result.pdf","application/pdf",pdf,"consultation");
   const pdfButton = [...document.querySelectorAll('[data-clinical-pending-files] [data-clinical-file-open]')].find(button => button.textContent === 'View PDF');
   check(pdfButton && pendingImages().length===1,"PDFs keep View PDF beside the inline picture");
   await click('[data-clinical-file-open="'+pdfButton.dataset.clinicalFileOpen+'"]');
   const pdfCanvas=await wait(".clinical-pdf-preview canvas:not([hidden])");
   check(pdfCanvas.getContext("2d").getImageData(0,0,pdfCanvas.width,pdfCanvas.height).data.some((value,index)=>index%4===0&&value<100),"Selected PDFs paint their content inside the visit before upload");
   await click("[data-pdf-next]"); await wait("[data-pdf-previous]");
   check(document.querySelector(".clinical-pdf-preview [role=status]").textContent==="Page 2 of 2","The preview can step through multiple PDF pages");
   edit('[name="note_findings"]',"Synthetic reviewed findings");window.failSave=true;
   await click('[form="clinicalRecordForm"][value="draft"]');
   check(document.querySelector('[name="note_findings"]').value==="Synthetic reviewed findings"&&document.querySelectorAll("[data-clinical-pending-remove]").length===2,"A failed record save retains notes and both selected files");
   await click('[form="clinicalRecordForm"][value="draft"]');
   check(document.querySelectorAll("[data-clinical-file-row]").length===2,"Both service-linked result files are saved");
   await click('[form="clinicalRecordForm"][value="awaiting_review"]');
   check((await call("snapshot")).released.length===0&&document.querySelector("[data-clinical-release]"),"Review submission remains private and exposes Send only for an authorized reviewer");
   check(!document.querySelector('[value="awaiting_review"]')&&document.querySelector(".clinical-record-modal .clinical-status").textContent==="Awaiting clinical review","Awaiting review replaces Finish and Request Review with Complete and Send");
   const sendButton=document.querySelector('[data-clinical-release]');
   check(sendButton.textContent==='Complete & Send to Patient'&&window.clinicalActionIcon(sendButton),'The reviewer send button has its own local icon');
   await click('[form="clinicalRecordForm"][value="draft"]');
   check(document.querySelector('[value="awaiting_review"]')&&!document.querySelector("[data-clinical-release]"),"Saving as a draft restores the Request Review step");
   await click('[form="clinicalRecordForm"][value="awaiting_review"]');
   attach("Pending additional result.png","image/png",image,"ecg");window.failUpload=true;await click("[data-clinical-release]");
   check(document.querySelector("[data-clinical-error]").textContent.includes("Synthetic upload failure")&&document.querySelector('[value="awaiting_review"]')&&!document.querySelector("[data-clinical-release]")&&document.querySelector(".clinical-record-modal .clinical-status").textContent==="In progress","A failed completion upload shows the saved draft stage and keeps the pending file");
   await click("[data-clinical-pending-remove]");
   await click('[form="clinicalRecordForm"][value="awaiting_review"]');
   edit('[name="note_findings"]',"Synthetic final reviewed findings");window.failRelease=true;await click("[data-clinical-release]");
   check(document.querySelector("[data-clinical-error]").textContent.includes("Synthetic completion failure")&&(await call("snapshot")).released.length===0,"A failed completion keeps the latest saved preparation private and can be retried");
   await click("[data-clinical-release]");await wait("[data-clinical-result]");
   check(!document.querySelector("#clinicalRecordForm, [data-clinical-delete]")&&document.querySelector("[data-clinical-result]").textContent.includes("Synthetic final reviewed findings"),"Complete and Send saves the latest reviewed entries and makes the result read-only");
   const sent=await call("snapshot");window.releasedVisitId=sent.released[0].id;
   check(sent.released.length===1&&sent.released[0].services.length===2&&sent.released[0].attachments.length===2&&sent.other.length===0,"Patient projection contains only their released services, measurements and files");
   check(JSON.stringify(data.medicalRecords)===original,"Original examination forms and measurements remain unchanged");
   await click(".clinical-record-modal [data-close-modal]");
   await click("[data-clinical-action]");await select("lab");await click('[form="clinicalServiceForm"]');await click('[form="clinicalRecordForm"][value="draft"]');
   check(!document.querySelector("[data-clinical-release]")&&document.querySelector('[value="awaiting_review"]'),"Laboratory drafts also require Finish and Request Review first");
   await click('[form="clinicalRecordForm"][value="awaiting_review"]');
   check(document.querySelector("[data-clinical-release]").textContent.includes("Complete"),"An authorized reviewer can complete the laboratory visit after requesting review");
   await click("[data-clinical-release]");await wait("[data-clinical-result]");
   check((await call("snapshot")).released.length===2&&document.querySelector("[data-clinical-result]").textContent.includes("Complete Laboratory"),"Completing the laboratory draft saves, reviews and publishes its own immutable patient record");
   await click(".clinical-record-modal [data-close-modal]");
   await click("[data-clinical-action]");await select("ecg");await click('[form="clinicalServiceForm"]');await click('[form="clinicalRecordForm"][value="draft"]');
   await click("[data-clinical-delete]");await click("[data-clinical-confirm-cancel]");check(document.querySelector("#clinicalRecordForm"),"Cancel deletion retains the exact visit");
   await click("[data-clinical-delete]");await click("[data-clinical-delete-confirm]");
   check(!document.querySelector(".clinical-record-modal")&&(await call("snapshot")).records.some(row=>row.deletedAt),"Confirmed deletion removes only the unreleased visit, retaining its audit record");
   Object.assign(state,{role:"staff",firebase:{uid:"staff",idToken:"synthetic"},syncGeneration:2});renderAtWorkspaceTop();
   await click("[data-clinical-action]");await select("ecg");await click('[form="clinicalServiceForm"]');await click('[form="clinicalRecordForm"][value="draft"]');await click('[form="clinicalRecordForm"][value="awaiting_review"]');
   check(!document.querySelector("[data-clinical-release]"),"Ordinary staff cannot bypass clinical review");
   check(!document.querySelector('[value="awaiting_review"]')&&document.querySelector(".clinical-record-modal .clinical-status").textContent==="Awaiting clinical review","Ordinary staff see the waiting status without a duplicate Request Review action");
   window.layoutVisitId=(await call("snapshot")).records.find(row=>!row.deletedAt&&row.status==="awaiting_review").id;
   closeModal();Object.assign(state,{role:"admin",firebase:{uid:"reviewer",idToken:"synthetic"},syncGeneration:3});renderAtWorkspaceTop();
   window.startClinicalLayout=async mode=>{
    closeModal();state.formDirty=false;
    if(mode==="record"||mode==="released"){document.querySelector('[data-clinical-open="'+(mode==="released"?window.releasedVisitId:window.layoutVisitId)+'"]').click();return;}
    await click("[data-clinical-action]");await wait('[name="serviceIds"]');
    if(mode==="vitals"){await select("ecg");await click('[form="clinicalServiceForm"]');}
   };
   window.compareClinicalCards=async()=>{
    closeModal();state.formDirty=false;const patient=state.selectedId,formsBefore=JSON.stringify(data.medicalRecords);
    await click('[data-detail-filter="medical_forms"]');
    const form=document.querySelector('.patient-medical-forms-card'),formBody=form.querySelector('.card-body'),formStyle=getComputedStyle(form),formTitle=getComputedStyle(form.querySelector('h3')),formButton=getComputedStyle(form.querySelector('[data-smpe-open]'));
    const reference={background:formStyle.backgroundColor,border:formStyle.borderColor,radius:formStyle.borderRadius,shadow:formStyle.boxShadow,padding:getComputedStyle(formBody).paddingLeft,width:form.getBoundingClientRect().width,columns:getComputedStyle(form.parentElement).gridTemplateColumns,gap:getComputedStyle(form.parentElement).gap,titleSize:formTitle.fontSize,titleLine:formTitle.lineHeight,buttonBackground:formButton.backgroundColor,buttonColor:formButton.color};
    await click('[data-detail-filter="clinical_history"]');await wait('[data-clinical-open]');await document.fonts.ready;await new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve)));
    const cards=[...document.querySelectorAll('.clinical-history-card')],grid=document.querySelector('.clinical-history'),styles=cards.map(card=>getComputedStyle(card));
    return{records:cards.length>=3,background:styles.every(style=>style.backgroundColor===reference.background),box:styles.every(style=>style.borderColor===reference.border&&style.borderRadius===reference.radius&&style.boxShadow===reference.shadow&&style.paddingLeft===reference.padding),grid:getComputedStyle(grid).gridTemplateColumns===reference.columns&&getComputedStyle(grid).gap===reference.gap,width:cards.every(card=>Math.abs(card.getBoundingClientRect().width-reference.width)<=1),typography:cards.every(card=>{const style=getComputedStyle(card.querySelector('h3'));return style.fontSize===reference.titleSize&&style.lineHeight===reference.titleLine;}),actions:cards.every(card=>{const button=card.querySelector('[data-clinical-open]'),style=getComputedStyle(button);return style.backgroundColor===reference.buttonBackground&&style.color===reference.buttonColor&&['View Record','Continue Record'].includes(button.textContent)&&button.getBoundingClientRect().left>card.getBoundingClientRect().left&&Math.abs(button.getBoundingClientRect().bottom-(card.getBoundingClientRect().bottom-21))<=1;}),fit:cards.every(card=>{const bounds=card.getBoundingClientRect();return bounds.left>=0&&bounds.right<=innerWidth+1&&card.scrollWidth<=card.clientWidth+1&&[...card.querySelectorAll('h3,p,small,button')].every(node=>node.scrollWidth<=node.clientWidth+1);}),unchanged:state.selectedId===patient&&JSON.stringify(data.medicalRecords)===formsBefore};
   };
   return count;
  },{originalForm,image,pdf});
  const reportRoot = structuredClone(root);
  reportRoot.clinicalVisits.boundary = {userId:"patient-one",visitAt:"2026-10-31T16:00:00Z",services:[{id:"xray",name:"Digital X-Ray"},{id:"lab",name:"Complete Laboratory"}]};
  reportRoot.clinicalVisits.previous = {userId:"patient-two",visitAt:"2026-10-31T15:59:59Z",serviceName:"Exclude previous month"};
  for (let index = 1; index <= 65; index++) reportRoot.clinicalVisits["sample"+index] = {userId:"patient-one",visitAt: new Date(NOW + index * 60000).toISOString(),serviceId:"xray",serviceName:"Digital X-Ray"};
  let reportHandler;
  registerClinicalRoutes({get(route, handler){if (route.endsWith("/report")) reportHandler=handler;},post(){},put(){}}, { now:()=>NOW });
  let report;
  await reportHandler({ query:{month:"2026-11"}, staffAccess:{actor:{uid:"reviewer"}, database:{ref:()=>({get:async()=>({val:()=>reportRoot})})}} }, {
    set(){}, status(code){throw Error("Report failed with status "+code);}, json(value){report=value;},
  });
  assert.equal(report.month,"2026-11");
  const xray=report.groups.find(group=>group.serviceName==="Digital X-Ray");
  assert.equal(xray.entries.length,66);
  assert.deepEqual(xray.entries[0],{patientName:"Synthetic Patient",visitAt:"2026-10-31T16:00:00.000Z"});
  assert(!report.groups.some(group=>group.serviceName==="Exclude previous month"));
  assert(report.groups.find(group=>group.serviceName==="Complete Laboratory").entries.some(entry=>entry.visitAt===xray.entries[0].visitAt));
  const reportPdf=await createPatientVisitHistoryPdf(BrowserWindow,{format:"pdf",month:report.month,groups:report.groups},new Date(NOW));
  assert((await PDFDocument.load(reportPdf)).getPageCount()>1,"Long service groups span multiple PDF pages");
  fs.writeFileSync(path.join(output,"monthly-report.pdf"),reportPdf);
  await evaluate(async () => {
    await window.startClinicalLayout("released");
    const button = [...document.querySelectorAll('[data-clinical-file-open]')].find(control=>control.textContent==="View PDF");
    button.click();
    for (let wait = 0; wait < 100 && !document.querySelector(".clinical-pdf-preview canvas:not([hidden])"); wait++) await new Promise(resolve=>setTimeout(resolve,20));
    const preview=document.querySelector(".clinical-pdf-preview");
    if (!preview?.querySelector("canvas:not([hidden])")) throw Error("Saved PDF does not render inside the visit");
    preview.closest("[data-clinical-file-preview]").scrollIntoView({block:"start"});
  });
  await capture("saved-result-pdf.png");
  let layouts=0;const serviceWidths=new Map();
  for(const [width,height]of [[1280,940],[860,620],[390,844]])for(const theme of ["light","dark"])for(const mode of ["service","vitals","record","released"]){
   win.setContentSize(width,height);
   const result=await evaluate(async({mode,theme})=>{
    await window.startClinicalLayout(mode);document.documentElement.dataset.theme=theme;await document.fonts.ready;
    await new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve)));
    const modal=document.querySelector(".clinical-record-modal"),body=modal.querySelector(".modal-body"),box=modal.getBoundingClientRect();
    const fields=[...modal.querySelectorAll("input:not([type=file]),select,textarea")].filter(field=>field.getClientRects().length);
    const fits=fields.every(field=>{const b=field.getBoundingClientRect();return b.left>=box.left&&b.right<=box.right+1;});
    const backdrop=modal.parentElement;backdrop.scrollTop=backdrop.scrollHeight;
    const footer=modal.querySelector(".modal-footer");footer.scrollIntoView({block:"nearest",behavior:"instant"});
    const accessible=[...footer.querySelectorAll("button")].every(button=>{const b=button.getBoundingClientRect();return b.left>=0&&b.right<=innerWidth+1&&button.scrollWidth<=button.clientWidth+1;});
    const actionIcons=[...footer.querySelectorAll('button:is([form="clinicalRecordForm"],[data-clinical-release],[data-clinical-delete])')];
    const iconsFit=actionIcons.every(button=>{
     const style=getComputedStyle(button),text=document.createRange();
     text.selectNodeContents(button);
     return window.clinicalActionIcon(button)&&text.getBoundingClientRect().width+16+parseFloat(style.columnGap)<=button.clientWidth-parseFloat(style.paddingLeft)-parseFloat(style.paddingRight)+1;
    });
    return{noHorizontalOverflow:body.scrollWidth<=body.clientWidth+1&&modal.scrollWidth<=modal.clientWidth+1,fieldsFit:fits,footerAccessible:accessible,iconsFit,boxed:getComputedStyle(modal.querySelector(".modal-close")).borderRadius==="10px",modalWidth:box.width};
   },{mode,theme});
   if(mode==="service")serviceWidths.set(width+theme,result.modalWidth);
   if(mode==="vitals")assert.equal(result.modalWidth,serviceWidths.get(width+theme),"Matching Select Services / Record Vital Signs widths at "+width+" "+theme);
   delete result.modalWidth;
   if(Object.values(result).some(passed=>!passed))await capture("workflow-debug-"+mode+"-"+width+"-"+theme+".png");
   for(const[name,passed]of Object.entries(result))assert.equal(passed,true,name+" "+mode+" "+width+" "+theme);
   await capture("workflow-"+mode+"-"+width+"-"+theme+".png");layouts++;
  }
  let cardLayouts=0;
  for(const [width,height]of [[1280,940],[860,620],[390,844]])for(const theme of ["light","dark"]){
   win.setContentSize(width,height);
   const result=await evaluate(async theme=>{document.documentElement.dataset.theme=theme;return window.compareClinicalCards();},theme);
   if(Object.values(result).some(passed=>!passed))await capture("visit-cards-debug-"+width+"-"+theme+".png");
   for(const[name,passed]of Object.entries(result))assert.equal(passed,true,name+" Medical Form / visit card match "+width+" "+theme);
   await capture("visit-cards-"+width+"-"+theme+".png");cardLayouts++;
  }
  assert.deepEqual(root.medicalRecords["form-one"],originalForm);
  assert.equal(c.releasedHistory(root.clinicalVisits,"patient-one").length,2);
  safeWrite(1,"PASS: "+checks+" real multi-service/vitals/save/add-remove/file/retry/review/send/privacy checks, "+layouts+" responsive dialog layouts and "+cardLayouts+" Medical Form / visit-card comparison layouts. Real backend business rules with isolated synthetic IPC; all external network blocked.\nQA output: "+output+"\n");
 }finally{ipcMain.removeHandler("clinical-workflow-test");win.destroy();}
}).then(()=>app.quit()).catch(error=>{safeWrite(2,String(error.stack||error)+"\n");app.exit(1);});
