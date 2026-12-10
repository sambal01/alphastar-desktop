'use strict';
const {app,BrowserWindow}=require('electron'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const {installTestLifecycle,safeWrite}=require('./electron-test-lifecycle.cjs');installTestLifecycle(app);app.disableHardwareAcceleration();
const output=path.join(__dirname,'../out/action-button-icons-qa');fs.mkdirSync(output,{recursive:true});
app.whenReady().then(async()=>{
 const win=new BrowserWindow({show:false,width:1280,height:900,webPreferences:{sandbox:true,contextIsolation:true,nodeIntegration:false,backgroundThrottling:false,offscreen:true,partition:'action-icons-'+process.pid}});
 win.webContents.session.webRequest.onBeforeRequest((details,done)=>done({cancel:!/^(file|data|blob):/.test(details.url)}));
 const evaluate=(fn,value)=>win.webContents.executeJavaScript('('+fn.toString()+')('+JSON.stringify(value)+')');
 try{
  await win.loadFile(path.join(__dirname,'../src/index.html'));await win.webContents.insertCSS('*,*::before,*::after{animation:none!important;transition:none!important;scroll-behavior:auto!important}');
  const checks=await evaluate(async()=>{
   let count=0;const check=(ok,message)=>{if(!ok)throw Error(message);count++;};
   const settle=()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve)));
   document.querySelector('#introSplash')?.remove();stopRealtimeSync();scheduleRealtimePoll=()=>{};saveLocalData=()=>true;persistFirebaseSession=()=>{};ensureFirebaseSession=async()=>{};renewSecureDesktopSession=async()=>{};firebaseSyncPaused=()=>true;toast=()=>{};
   Object.assign(state,{screen:'app',role:'admin',page:'inventory',inventoryView:'medicine',subview:'list',filter:'all',search:'',formDirty:false,medicalRecordsView:'approval',smpeFormTypeFilter:'all',syncGeneration:1,firebase:{uid:'synthetic-admin',idToken:'synthetic-token',email:'admin@example.test'}});
   const now=new Date().toISOString(),profile={userId:'synthetic-admin',name:'Synthetic Admin',email:'admin@example.test',contact:'09123456789',address:'Test address',accountType:'Admin',accountRole:'admin',photo:''};
   const form={id:'synthetic-form',recordKey:'synthetic-form',userId:'synthetic-patient',patientSubmitted:true,recordType:'patient_medical_record',examinationType:'mape',medicalRecordId:'MAPE-SYNTHETIC',status:'Pending',revision:1,submittedAt:now,personalBackground:{firstName:'Synthetic',lastName:'Patient',age:'22',emailAddress:'patient@example.test'},medicalHistory:{},medicalHistoryDetails:{},physicalAssessment:{height:'160',weight:'65',bloodPressure:'120/80'}};
   const item={id:'MED-001',name:'Sample medicine',generic:'Sample generic',category:'Sample category',unit:'Tablets',stock:12,reorder:3,expiry:'2030-12-31',supplier:'Sample supplier',location:'Cabinet A'};
   Object.assign(data,{adminProfile:profile,profile:{...profile,accountType:'Staff'},patients:[{id:'PAT-ONE',userId:'synthetic-patient',name:'Synthetic Patient',email:'patient@example.test',firstApprovedAt:now}],medicalRecords:[form],staff:[{id:'STF-001',userId:'synthetic-staff',name:'Synthetic Staff',email:'staff@example.test',contact:'09123456789',accountRole:'staff',accountType:'Staff',status:'active'}],inventory:[item],supplies:[{...item,id:'SUP-0001',name:'Sample supply',unit:'Boxes'}],appointments:[],queue:[],schedules:[],notifications:[],transactions:[],supplyTransactions:[],auditLogs:[{id:'synthetic-log',actorName:'Synthetic Admin',actorEmail:'admin@example.test',actorRole:'admin',source:'desktop',action:'login',createdAt:now,status:'success'}]});
   window.__actionPage=async mode=>{closeModal();state.formDirty=false;state.smpeSelection=null;state.subview='list';state.search='';state.filter='all';state.role='admin';state.medicalRecordsView='approval';state.page=mode==='supply'||mode==='medicine'?'inventory':mode==='approval'?'records':mode==='patients'||mode==='services'?'patient-records':mode;state.inventoryView=mode==='supply'?'supplies':'medicine';state.systemLogSection='desktop';renderAtWorkspaceTop();await settle();if(mode==='services'){document.querySelector('[data-patient-view]').click();await settle();}};
   window.__assertActionIcon=node=>{
    check(!!node,'Action button exists');const icon=getComputedStyle(node,'::before'),button=getComputedStyle(node);
    const size=node.hasAttribute('data-clinical-action')?16:14;check(icon.content==='""'&&parseFloat(icon.width)===size&&parseFloat(icon.height)===size,'Decorative icon has a stable size');
    check(icon.maskImage.startsWith('url("data:image/svg+xml,'),'Action uses an offline vector mask');
    check(icon.backgroundColor===button.color,'Icon follows the action color in either theme');
    check([...node.querySelectorAll('i')].every(old=>getComputedStyle(old).display==='none'),'An old font glyph does not duplicate the new icon');
    check(node.textContent.trim().length>0||node.getAttribute('aria-label'),'Action keeps its visible or accessible label');
   };
   for(const name of ['view','review','edit','manage','delete']){
    const url=getComputedStyle(document.documentElement).getPropertyValue('--clinic-action-'+name).trim();const image=new Image();image.src=url.slice(5,-2);await image.decode();check(image.naturalWidth>0,'Local '+name+' icon decodes without external requests');
   }
   await window.__actionPage('medicine');document.querySelector('[data-inventory-view]').click();await settle();check(!!document.querySelector('.inventory-detail-modal'),'Manage medicine still opens its original dialog');for(const selector of ['[data-inventory-edit]','[data-inventory-delete]'])window.__assertActionIcon(document.querySelector(selector));
   await window.__actionPage('supply');document.querySelector('[data-supply-manage]').click();await settle();for(const selector of ['[data-supply-edit]','[data-supply-delete]'])window.__assertActionIcon(document.querySelector(selector));
   await window.__actionPage('approval');const review=document.querySelector('[data-smpe-open]');check(getComputedStyle(review,'::before').maskImage.includes('rect'),'Review Form uses the clipboard icon');review.click();await settle();for(const selector of ['[data-smpe-edit]','[data-smpe-delete]'])window.__assertActionIcon(document.querySelector(selector));
   window.__formActionsPage=async type=>{
    await window.__actionPage('patients');const primary=getComputedStyle(document.querySelector('[data-patient-add]'));const appearance={background:primary.backgroundColor,color:primary.color};
    data.medicalRecords[0].examinationType=type;await window.__actionPage('approval');document.querySelector('[data-smpe-open]').click();await settle();return appearance;
   };
   await window.__formActionsPage('mape');const savedRecords=JSON.stringify(data.medicalRecords);document.querySelector('[data-smpe-delete]').click();await settle();check(!!document.querySelector('[data-smpe-delete-confirm]')&&document.querySelector('[data-smpe-delete-confirm]').classList.contains('btn-danger'),'Delete Form still opens the existing destructive confirmation');check(JSON.stringify(data.medicalRecords)===savedRecords,'Opening confirmation does not delete a form');closeModal();
   window.__removePhotoPage=async()=>{
    closeModal();state.formDirty=false;state.role='admin';state.page='access';state.filter='profile';state.subview='list';
    data.adminProfile.photo='data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+a9XkAAAAASUVORK5CYII=';
    renderAtWorkspaceTop();await settle();
   };
   await window.__removePhotoPage();const savedPhoto=activeProfile().photo,removePhoto=document.querySelector('[data-remove-photo]');window.__assertActionIcon(removePhoto);
   check(removePhoto.textContent.trim()==='Remove Photo','Remove Photo keeps its descriptive label');
   check(getComputedStyle(removePhoto).getPropertyValue('--clinic-action-icon').trim()===getComputedStyle(document.documentElement).getPropertyValue('--clinic-action-delete').trim(),'Remove Photo reuses the existing trash icon');
   removePhoto.click();await settle();check(!!document.querySelector('[data-confirm="removePhoto"]'),'Remove Photo still opens its existing confirmation');closeModal();
   check(activeProfile().photo===savedPhoto,'Cancelling removal preserves the existing photo');
   window.__backPage=async mode=>{
    window.__backRecovery?.close();state.screen='app';
    await window.__actionPage(mode==='medicine-add'?'medicine':mode.startsWith('supply')?'supply':mode==='account-edit'?'accounts':mode.startsWith('form')?'approval':'patients');
    const controls={'medicine-add':'[data-inventory-add]','supply-add':'[data-supply-add]','account-edit':'[data-staff-edit]','patient-add':'[data-patient-add]','patient-view':'[data-patient-view]',form:'[data-smpe-open]','form-previous':'[data-smpe-open]'};
    if(controls[mode])document.querySelector(controls[mode]).click();
    if(mode==='form-previous'){state.smpeSelection.previousFormReturn={...state.smpeSelection};renderAtWorkspaceTop();}
    if(mode==='supply-stock'){state.selectedId=data.supplies[0].id;state.supplyStockMode='add';document.querySelector('#pageContent').innerHTML=renderSupplyStock();}
    if(mode==='reset')renderPasswordReset();
    if(mode==='pin'){
     window.__backRecovery=AlphaDesktopPinRecovery.create({getAccount:()=>({uid:'synthetic-admin',email:'admin@example.test'}),request:async()=>({})});
     window.__backRecovery.open(document.querySelector('#app'));
    }
    await settle();
    return mode==='form-previous'?'[data-smpe-current]':mode==='reset'?'[data-return-login]':mode==='pin'?'[data-pin-recovery-back]':'.clinic-back-button';
   };
   return count;
  });
  let layouts=0;
  const actions={medicine:'[data-inventory-view]',supply:'[data-supply-manage]',approval:'[data-smpe-open]',patients:'[data-patient-view]',services:'[data-clinical-action]',accounts:'[data-staff-edit]',logs:'[data-log-view]',profile:'[data-remove-photo]'};
  for(const [width,height]of [[1280,900],[860,740],[390,844]])for(const theme of ['light','dark'])for(const [mode,selector]of Object.entries(actions)){
   win.setContentSize(width,height);const result=await evaluate(async({theme,mode,selector})=>{
    document.documentElement.dataset.theme=theme;await (mode==='profile'?window.__removePhotoPage():window.__actionPage(mode));await document.fonts.ready;const button=document.querySelector(selector);if(!button)throw Error('Missing '+selector+' in '+mode+' / '+theme+': '+document.querySelector('#pageContent').textContent.slice(0,700));window.__assertActionIcon(button);button.scrollIntoView({block:'center',inline:'center',behavior:'instant'});await new Promise(resolve=>requestAnimationFrame(resolve));
    const style=getComputedStyle(button),bounds=button.getBoundingClientRect(),icon=getComputedStyle(button,'::before');const range=document.createRange();range.selectNodeContents(button);const text=range.getBoundingClientRect();
    window.__actionIconMetrics={button:bounds.toJSON(),text:text.toJSON(),clientWidth:button.clientWidth,paddingLeft:style.paddingLeft,paddingRight:style.paddingRight,gap:style.columnGap,icon:icon.width};
    return{pageFits:document.documentElement.scrollWidth<=innerWidth,buttonFits:bounds.width>0&&bounds.left>=-1&&bounds.right<=innerWidth+1,textFits:text.left>=bounds.left+parseFloat(style.borderLeftWidth)-1&&text.right<=bounds.right-parseFloat(style.borderRightWidth)+1,iconFits:parseFloat(icon.width)+parseFloat(style.columnGap)+text.width<=button.clientWidth-parseFloat(style.paddingLeft)-parseFloat(style.paddingRight)+1};
   },{theme,mode,selector});
   if(Object.values(result).some(value=>!value)){fs.writeFileSync(path.join(output,'debug-'+mode+'-'+width+'-'+theme+'.png'),(await win.webContents.capturePage()).toPNG());safeWrite(2,JSON.stringify(await evaluate(()=>window.__actionIconMetrics))+'\n');}
   for(const [key,value]of Object.entries(result))assert.equal(value,true,key+' '+mode+' '+width+' '+theme);
   fs.writeFileSync(path.join(output,mode+'-'+width+'-'+theme+'.png'),(await win.webContents.capturePage()).toPNG());layouts++;
  }
  let formLayouts=0;
  for(const [width,height]of [[1280,900],[860,740],[390,844]])for(const theme of ['light','dark'])for(const type of ['smape','mape']){
   win.setContentSize(width,height);const result=await evaluate(async({theme,type})=>{
    document.documentElement.dataset.theme=theme;const primary=await window.__formActionsPage(type);await document.fonts.ready;await new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve)));
    const buttons=[...document.querySelectorAll('.smpe-detail-actions :is([data-smpe-edit],[data-smpe-delete])')];
    return{count:buttons.length===2,matchAddPatient:buttons.every(button=>{const style=getComputedStyle(button);return style.backgroundColor===primary.background&&style.color===primary.color;}),icons:buttons.every(button=>{window.__assertActionIcon(button);return getComputedStyle(button,'::before').backgroundColor==='rgb(255, 255, 255)';}),fit:buttons.every(button=>{const b=button.getBoundingClientRect();const range=document.createRange();range.selectNodeContents(button);const text=range.getBoundingClientRect();return !button.disabled&&b.left>=0&&b.right<=innerWidth+1&&text.left>b.left&&text.right<b.right;})};
   },{theme,type});
   for(const [key,value]of Object.entries(result))assert.equal(value,true,key+' form actions '+type+' '+width+' '+theme);
   fs.writeFileSync(path.join(output,'form-actions-'+type+'-'+width+'-'+theme+'.png'),(await win.webContents.capturePage()).toPNG());formLayouts++;
  }
  let backLayouts=0;
  for(const [width,height]of [[1280,900],[860,740],[390,844]])for(const theme of ['light','dark'])for(const mode of ['medicine-add','supply-add','supply-stock','account-edit','patient-add','patient-view','form','form-previous','reset','pin']){
   win.setContentSize(width,height);const result=await evaluate(async({theme,mode})=>{
    document.documentElement.dataset.theme=theme;const selector=await window.__backPage(mode);await document.fonts.ready;const button=document.querySelector(selector);if(!button)throw Error('Missing Back in '+mode);
    button.scrollIntoView({block:'center',inline:'nearest',behavior:'instant'});await new Promise(resolve=>requestAnimationFrame(resolve));
    const style=getComputedStyle(button),icon=getComputedStyle(button,'::before'),bounds=button.getBoundingClientRect(),range=document.createRange();range.selectNodeContents(button);const text=range.getBoundingClientRect();
    const image=new Image();image.src=icon.maskImage.slice(5,-2);await image.decode();
    return{localArrow:icon.content==='""'&&icon.width==='16px'&&icon.height==='16px'&&image.naturalWidth>0,color:icon.backgroundColor===style.color,alignment:['flex','inline-flex'].includes(style.display)&&style.alignItems==='center'&&style.columnGap==='7px',singleIcon:[...button.querySelectorAll('i')].every(old=>getComputedStyle(old).display==='none'),label:button.textContent.trim().length>0,fit:bounds.width>0&&bounds.left>=-1&&bounds.right<=innerWidth+1&&text.left>=bounds.left&&text.right<=bounds.right+1,cancelUnchanged:[...document.querySelectorAll('button')].filter(node=>/^(Cancel|Close)$/.test(node.textContent.trim())).every(node=>!node.classList.contains('clinic-back-button'))};
   },{theme,mode});
   for(const [key,value]of Object.entries(result))assert.equal(value,true,key+' Back '+mode+' '+width+' '+theme);
   fs.writeFileSync(path.join(output,'back-'+mode+'-'+width+'-'+theme+'.png'),(await win.webContents.capturePage()).toPNG());backLayouts++;
  }
  let patientTabLayouts=0;
  for(const [width,height]of [[1280,900],[860,740],[390,844]])for(const theme of ['light','dark'])for(const selected of ['info','medical_forms','clinical_history']){
   win.setContentSize(width,height);const result=await evaluate(async({theme,selected})=>{
    window.__backRecovery?.close();state.screen='app';document.documentElement.dataset.theme=theme;
    AlphaClinicalWorkspace.render=()=>'<section data-synthetic-visit-history>No visit records in this synthetic fixture.</section>';
    await window.__actionPage('services');const patient=state.selectedId;document.querySelector('[data-detail-filter="'+selected+'"]').click();await document.fonts.ready;await new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve)));
    const buttons=[...document.querySelectorAll('.patient-detail-tabs [data-detail-filter]')],labels=['Patient Information','Medical Form','Patient Visit History'],masks=[];
    let decoded=true;
    for(const button of buttons){const icon=getComputedStyle(button,'::before'),image=new Image();masks.push(icon.maskImage);image.src=icon.maskImage.slice(5,-2);await image.decode();decoded&&=image.naturalWidth>0;}
    return{threeTabs:buttons.length===3,labels:buttons.every((button,i)=>button.textContent===labels[i]),selection:state.filter===selected&&state.selectedId===patient&&buttons.every(button=>button.getAttribute('aria-pressed')===String(button.dataset.detailFilter===selected)),localIcons:decoded&&new Set(masks).size===3&&buttons.every(button=>{const icon=getComputedStyle(button,'::before');return icon.content==='""'&&icon.width==='18px'&&icon.height==='18px'&&icon.backgroundColor===getComputedStyle(button).color;}),fit:buttons.every(button=>{const bounds=button.getBoundingClientRect(),style=getComputedStyle(button),range=document.createRange();range.selectNodeContents(button);const text=range.getBoundingClientRect();return bounds.width>0&&bounds.left>=0&&bounds.right<=innerWidth+1&&text.left>=bounds.left&&text.right<=bounds.right+1&&18+8+text.width<=button.clientWidth-parseFloat(style.paddingLeft)-parseFloat(style.paddingRight)+1;}),pageFits:document.documentElement.scrollWidth<=innerWidth,historyView:selected!=='clinical_history'||!!document.querySelector('[data-synthetic-visit-history]')};
   },{theme,selected});
   for(const [key,value]of Object.entries(result))assert.equal(value,true,key+' patient tabs '+selected+' '+width+' '+theme);
   fs.writeFileSync(path.join(output,'patient-tabs-'+selected+'-'+width+'-'+theme+'.png'),(await win.webContents.capturePage()).toPNG());patientTabLayouts++;
  }
  safeWrite(1,'PASS: '+checks+' action-icon/decode/dialog checks, '+layouts+' list action layouts, '+formLayouts+' form action layouts, '+backLayouts+' Back navigation layouts, and '+patientTabLayouts+' patient-tab layouts/switches. Synthetic records only; all external network blocked.\nQA output: '+output+'\n');
 }finally{win.destroy();}
}).then(()=>app.quit()).catch(error=>{safeWrite(2,String(error.stack||error)+'\n');app.exit(1);});
