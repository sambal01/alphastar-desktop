"use strict";
const {app,BrowserWindow}=require("electron"),fs=require("node:fs"),path=require("node:path"),assert=require("node:assert/strict");
require("./electron-test-lifecycle.cjs").installTestLifecycle(app);
const smpe=require("../src/js/smpe"),output=path.join(__dirname,"../test-results/pdf-form-layout");let win;
app.disableHardwareAcceleration();
app.whenReady().then(async()=>{
 fs.mkdirSync(output,{recursive:true});
 win=new BrowserWindow({show:false,width:1000,height:1000,webPreferences:{sandbox:true,contextIsolation:true,nodeIntegration:false,partition:"pdf-form-layout-isolated"}});
 win.webContents.session.webRequest.onBeforeRequest((req,done)=>done({cancel:!req.url.startsWith("data:")}));
 const css=fs.readFileSync(path.join(__dirname,"../src/styles.css"),"utf8");
 for(const examinationType of ["smape","mape"])for(const width of [1280,860]){
  win.setSize(width,1450);
  const record={id:"synthetic",userId:"synthetic",patientSubmitted:true,recordType:"patient_medical_record",examinationType,personalBackground:{firstName:"Synthetic",lastName:"Patient",presentAddress:"Sample Street",requestedBy:"Sample Clinic",school:"Sample School",guardianName:"Sample Guardian"},medicalHistory:{tuberculosis:"no"},physicalAssessment:{height:"166",weight:"60",bloodPressure:"120/80",pulseRate:"72",respiratoryRate:"18",temperature:"36.5"}};
  let html=smpe.recordFormHtml(record,{draft:smpe.editDraft(record)});
  const preview=examinationType.toUpperCase()+"-preview.png";
  html=html.replace("./assets/"+preview,"data:image/png;base64,"+fs.readFileSync(path.join(__dirname,"../src/assets",preview)).toString("base64"));
  await win.loadURL("data:text/html;charset=utf-8,"+encodeURIComponent(`<html><meta charset="utf-8"><style>${css}body{padding:24px;background:#e6f7f0}main{max-width:840px;margin:auto}</style><main class="smpe-document">${html}</main></html>`));
  await win.webContents.executeJavaScript("Promise.all([...document.images].map(i=>i.decode())).then(()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r))))");
  const geometry=await win.webContents.executeJavaScript(`(()=>{const paper=document.querySelector('.smpe-paper').getBoundingClientRect();return {ratio:paper.width/paper.height,overflow:document.documentElement.scrollWidth>innerWidth,inputs:[...document.querySelectorAll('.smpe-paper-input-cell')].map(el=>{const r=el.getBoundingClientRect();return r.left>=paper.left&&r.right<=paper.right+1&&r.top>=paper.top&&r.bottom<=paper.bottom+1;})}})()`);
  assert.ok(Math.abs(geometry.ratio-595.2756/841.8898)<.0001);assert.equal(geometry.overflow,false);assert.ok(geometry.inputs.every(Boolean));assert.equal(geometry.inputs.length,examinationType==="smape"?6:5);
  fs.writeFileSync(path.join(output,`${examinationType}-${width}.png`),(await win.webContents.capturePage()).toPNG());
 }
 console.log("PASS: A4 PDF-derived previews and editable vital signs align at 860 and 1280 px for both forms.");
}).then(()=>app.exit(0)).catch(error=>{console.error(error);app.exit(1);}).finally(()=>{if(win&&!win.isDestroyed())win.destroy();});
