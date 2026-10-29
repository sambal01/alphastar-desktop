"use strict";
const {app,BrowserWindow}=require("electron"),fs=require("node:fs"),path=require("node:path"),assert=require("node:assert/strict");
const {installTestLifecycle,safeWrite}=require("./electron-test-lifecycle.cjs");
const {buildQueueHistoryWorkbook,createQueueHistoryPdf}=require("../queue-history-export");
installTestLifecycle(app);app.disableHardwareAcceleration();
const output=path.join(__dirname,"../out/queue-history-export-qa");fs.mkdirSync(output,{recursive:true});
app.whenReady().then(async()=>{
  const win=new BrowserWindow({show:false,width:1280,height:940,webPreferences:{sandbox:true,contextIsolation:true,nodeIntegration:false,backgroundThrottling:false,offscreen:true,partition:"queue-history-export-test-"+process.pid}});
  win.webContents.session.webRequest.onBeforeRequest((details,done)=>done({cancel:!details.url.startsWith("file:")&&!details.url.startsWith("data:")}));
  const evaluate=(fn,arg)=>win.webContents.executeJavaScript("("+fn.toString()+")("+JSON.stringify(arg)+")");
  try{
    await win.loadFile(path.join(__dirname,"../src/index.html"));
    await win.webContents.insertCSS("*,*::before,*::after{transition:none!important;animation:none!important}");
    await evaluate(()=>{
      document.querySelector("#introSplash")?.remove();stopRealtimeSync();scheduleRealtimePoll=()=>{};loadFirebaseData=async()=>true;
      Object.assign(state,{screen:"app",page:"inventory",role:"admin",filter:"all",subview:"list",search:"",formDirty:false,charts:[],chartMap:{},pendingRemoteData:null});
      Object.assign(data,{queue:[
        {id:"done",queueNo:"A-00002",patientName:"Zelda Synthetic",serviceName:"ECG",status:"done",floor:"1st Floor",room:"Room 101",checkedInAt:"2026-10-23T16:00:00Z",updatedAt:"2026-10-25T03:00:00Z",userId:"NEVER-EXPORT-ID",medicalHistory:{answer:"NEVER-EXPORT-ANSWERS"}},
        {id:"cancelled",queueNo:"A-00001",patientName:"Alpha Synthetic",serviceName:"X-Ray",status:"canceled",floor:"2nd Floor",department:"Imaging",queueDate:"2026-10-23"},
        {id:"older",queueNo:"A-00003",patientName:"Middle Synthetic",status:"completed",createdAt:"2026-10-23T15:59:59Z"},
        {id:"waiting",queueNo:"A-00004",patientName:"NEVER-EXPORT-ONGOING",serviceName:"ECG",status:"waiting",floor:"1st Floor",room:"Room 101"}
      ],patients:[],medicalRecords:[],appointments:[],staff:[],notifications:[],auditLogs:[],inventory:[],transactions:[],schedules:[],profile:{name:"Synthetic Staff"},adminProfile:{name:"Synthetic Admin"}});
      window.__queuePayloads=[];window.__queueNotices=[];toast=(...args)=>window.__queueNotices.push(args);
      window.desktopBridge={exportQueueHistory:async payload=>{window.__queuePayloads.push(payload);return{canceled:true};}};render();
    });
    await evaluate(async()=>{
      const check=(value,message)=>{if(!value)throw Error(message);};
      const wait=async()=>{for(let i=0;i<100&&state.queueHistoryExportBusy;i++)await new Promise(resolve=>setTimeout(resolve,10));check(!state.queueHistoryExportBusy,"Export completes");};
      const select=(id,value)=>{const input=document.querySelector(id);input.value=value;input.dispatchEvent(new Event("change",{bubbles:true}));};
      const search=async value=>{const input=document.querySelector("#queueHistorySearch");input.value=value;input.dispatchEvent(new Event("input",{bubbles:true}));await new Promise(resolve=>setTimeout(resolve,300));};
      const before=JSON.stringify(data.queue);
      for(const role of ["admin","staff"]){
        Object.assign(state,{role,page:"inventory",filter:"all",queueMenuOpen:false,search:"",syncGeneration:(state.syncGeneration||0)+1,firebase:{uid:"synthetic-"+role,idToken:"fake",expiresAt:Date.now()+3600000}});render();
        document.querySelector('.nav-list [data-nav="queue"]').click();document.querySelector('[data-queue-view="history"]').click();
        check(document.querySelector(".page-heading h1").textContent==="Queue History"&&document.querySelectorAll("[data-queue-history-export]").length===2,role+" reaches both history export controls");
        const recordedDate = document.querySelector('[data-queue-manage="done"]').closest("tr").querySelector(".queue-date-cell time");
        check(document.querySelectorAll(".queue-history-table th").length === 8 && recordedDate?.dateTime === "2026-10-24" && recordedDate.textContent === "Oct 24, 2026", "History rows show the recorded queue date in Philippine time");
        for(const format of ["xlsx","pdf"]){
          document.querySelector('[data-queue-history-export="'+format+'"]').click();await wait();
          const p=window.__queuePayloads.at(-1);check(p.format===format&&p.rows.map(r=>r.queueNo).join(",")==="A-00001,A-00003,A-00002","Export shares alphabetical visible history order");
          check(p.rows[0].status==="Cancelled"&&p.rows[2].status==="Completed","Legacy statuses normalized like the table");
          check(p.rows[0].room==="Imaging"&&p.rows[1].service==="Clinic visit"&&p.rows[1].floor==="Unassigned","Displayed field fallbacks match");
          check(!JSON.stringify(p).includes("NEVER-EXPORT")&&p.rows.every(r=>Object.keys(r).length===7),"Only history display fields including the queue date; no ongoing entries or hidden data");
          check(p.rows[0].date === "Oct 23, 2026" && p.rows[2].date === "Oct 24, 2026", "Each exported date matches its recorded Philippine queue day");
        }
        check(window.__queueNotices.length===0,"Cancel never announces a saved file");
        select("#queueHistoryStatus","cancelled");select("#queueHistoryService","X-Ray");await search("A-00001");
        for(const format of ["xlsx","pdf"]){document.querySelector('[data-queue-history-export="'+format+'"]').click();await wait();const p=window.__queuePayloads.at(-1);check(p.rows.length===1&&p.rows[0].queueNo==="A-00001"&&p.filters.search==="A-00001"&&p.filters.status==="cancelled"&&p.filters.service==="X-Ray","Search/status/service combine in "+format);}
        const date=document.querySelector('#queueHistoryDate');date.focus();
        for(const value of ['0002-10-23','0020-10-23','0202-10-23','2026-10-23']){
          date.value=value;date.dispatchEvent(new Event('input',{bubbles:true}));date.dispatchEvent(new Event('change',{bubbles:true}));
          check(date.isConnected&&date===document.querySelector('#queueHistoryDate')&&document.activeElement===date,role+' can type a complete date without losing the field or focus');
        }
        for(const format of ['xlsx','pdf']){document.querySelector('[data-queue-history-export="'+format+'"]').click();await wait();const p=window.__queuePayloads.at(-1);check(p.rows.length===1&&p.rows[0].queueNo==='A-00001'&&p.filters.date==='2026-10-23','Queue date combines with all three existing filters in '+format);}
        date.value='';date.setCustomValidity('Incomplete date');date.dispatchEvent(new Event('change',{bubbles:true}));
        check(state.queueHistoryDateFilter==='2026-10-23'&&date.getAttribute('aria-invalid')==='true','Incomplete dates do not silently clear the filter');
        date.setCustomValidity('');date.value='2026-10-24';date.dispatchEvent(new Event('change',{bubbles:true}));
        check(document.querySelector('.queue-history-table').textContent.includes('No matching completed or cancelled')&&[...document.querySelectorAll('[data-queue-history-export]')].every(button=>button.disabled),'A date with no combined matches is empty and cannot export');
        date.value='';date.dispatchEvent(new Event('input',{bubbles:true}));check(state.queueHistoryDateFilter===''&&!date.hasAttribute('aria-invalid')&&document.querySelector('[data-queue-manage="cancelled"]'),'Clearing the date restores the other filters without marking a record dirty');
        select('#queueHistoryStatus','all');select('#queueHistoryService','all');await search('');
        select('#queueHistoryDate','2026-10-24');check(document.querySelectorAll('.queue-history-table [data-queue-manage]').length===1&&document.querySelector('[data-queue-manage="done"]'),'Midnight in Manila filters by check-in, not the latest status update');
        document.querySelector('[data-queue-history-export="pdf"]').click();await wait();check(window.__queuePayloads.at(-1).rows.length===1&&window.__queuePayloads.at(-1).rows[0].queueNo==='A-00002','Date-filtered export matches the visible patient');
        check(!state.formDirty,'Queue date is a filter, not an edit');
        await search("no matching history");check([...document.querySelectorAll("[data-queue-history-export]")].every(button=>button.disabled),"Empty matches disable both exports");
        document.querySelector('[data-queue-view="ongoing"]').click();check(!document.querySelector("[data-queue-history-export], #queueHistoryDate")&&state.queueHistoryDateFilter===''&&document.querySelector('[data-queue-manage="waiting"]'),"Ongoing queue clears history date and keeps its existing live controls");
        document.querySelector('[data-queue-view="history"]').click();
      }
      check(JSON.stringify(data.queue)===before,"Export/filtering never changes queue records or live ordering");
      window.desktopBridge.exportQueueHistory=async()=>({ok:true,filename:"synthetic-queue.pdf"});document.querySelector('[data-queue-history-export="pdf"]').click();await wait();check(window.__queueNotices.at(-1)[0]==="PDF saved: synthetic-queue.pdf","Successful Save names the file");
      window.desktopBridge.exportQueueHistory=async()=>{throw Error("Synthetic save failure");};document.querySelector('[data-queue-history-export="pdf"]').click();await wait();check(window.__queueNotices.at(-1)[1]==="error","Save failures are errors");
      let finish;window.desktopBridge.exportQueueHistory=()=>new Promise(resolve=>{finish=resolve;});
      document.querySelector('[data-queue-history-export="pdf"]').click();check([...document.querySelectorAll("[data-queue-history-export]")].every(button=>button.disabled),"Both controls lock while saving");check(await exportQueueHistory("xlsx")===false,"Duplicate request blocked");
      const count=window.__queueNotices.length;state.syncGeneration++;finish({ok:true,filename:"stale.pdf"});await wait();check(window.__queueNotices.length===count,"Session change suppresses stale completion");
    });
    for(const width of [1280,860,390])for(const theme of ["light","dark"]){
      win.setContentSize(width,940);
      const layout=await evaluate(async theme=>{
        renderAtWorkspaceTop();document.documentElement.dataset.theme=theme;await document.fonts.ready;await new Promise(resolve=>setTimeout(resolve,120));
        const controls=[...document.querySelectorAll("[data-queue-history-export]")];
        const toolbar=document.querySelector('.queue-history-toolbar'),bounds=toolbar.getBoundingClientRect(),fields=[...toolbar.querySelectorAll('input,select')],rects=fields.map(field=>field.getBoundingClientRect());
        // Queue History keeps its existing white content surface in both CSS
        // themes; use the dark-teal link color rather than pale text on white.
        const scroll=document.querySelector('.queue-history-table .queue-table-scroll'),table=scroll.querySelector('table'),tableBox=scroll.getBoundingClientRect(),dates=[...table.querySelectorAll('.queue-date-cell')],dateHead=table.querySelector('.queue-date-heading');
        const noHistorySideScroll=scroll.scrollWidth<=scroll.clientWidth+1;
        const datesFit=dates.length>0&&dates.every(cell=>{const box=cell.getBoundingClientRect(),value=cell.querySelector('time,.queue-date-empty'),rect=value.getBoundingClientRect();return rect.width>0&&rect.left>=box.left&&rect.right<=box.right+1&&rect.top>=box.top&&rect.bottom<=box.bottom+1&&parseFloat(getComputedStyle(value).fontSize)>=11;});
        const dateAligned=getComputedStyle(table).display!=='table'||dates.every(cell=>Math.abs(cell.getBoundingClientRect().left-dateHead.getBoundingClientRect().left)<1&&Math.abs(cell.getBoundingClientRect().width-dateHead.getBoundingClientRect().width)<1);
        const viewActionsFit=[...table.querySelectorAll('[data-queue-manage]')].every(button=>{const rect=button.getBoundingClientRect();return rect.left>=tableBox.left&&rect.right<=tableBox.right+1&&button.scrollWidth<=button.clientWidth+1;});
        return{noHistorySideScroll,datesFit,dateAligned,viewActionsFit,overflow:document.documentElement.scrollWidth<=innerWidth,fits:controls.every(button=>{const b=button.getBoundingClientRect();return b.left>=0&&b.right<=innerWidth&&b.width>80&&b.height>=36;}),readable:controls.every(button=>parseFloat(getComputedStyle(button).fontSize)>=13),surfaceContrast:controls.every(button=>getComputedStyle(button).color==="rgb(12, 120, 110)"),filterSizes:fields.length===4&&rects.every(b=>b.height===38&&b.left>=bounds.left&&b.right<=bounds.right),desktopAligned:innerWidth<=900||rects.every(b=>Math.abs(b.bottom-rects[0].bottom)<1),labelsFit:fields.every(field=>field.labels.length===1&&field.getBoundingClientRect().top>=field.labels[0].getBoundingClientRect().bottom)};
      },theme);
      for(const[key,value]of Object.entries(layout))assert.equal(value,true,key+" "+width+" "+theme);
      fs.writeFileSync(path.join(output,"queue-history-"+width+"-"+theme+".png"),(await win.webContents.capturePage()).toPNG());
    }
    const rows=Array.from({length:44},(_,i)=>({queueNo:"A-"+String(i+1).padStart(5,"0"),patientName:i===0?"Synthetic Patient With An Intentionally Long Name To Verify Readable Wrapping":"Synthetic Patient "+String(i+1).padStart(3,"0"),date:i===0?"Not recorded":"Oct 24, 2026",service:i===0?"Synthetic clinic service with a long descriptive name":"ECG",floor:"1st Floor",room:i===0?"Room 101 / Synthetic Department With A Long Name":"Room 101",status:i%2?"Cancelled":"Completed"}));
    const p={format:"xlsx",rows,filters:{search:"",status:"all",service:"all"}},now=new Date("2026-10-24T08:00:00Z");
    fs.writeFileSync(path.join(output,"synthetic-queue-history.xlsx"),buildQueueHistoryWorkbook(p,now));
    fs.writeFileSync(path.join(output,"synthetic-queue-history.pdf"),await createQueueHistoryPdf(BrowserWindow,{...p,format:"pdf"},now));
    await evaluate(()=>{state.firebase=null;stopRealtimeSync();clearTimeout(formDraftSaveTimer);});
    safeWrite(1,"PASS: Admin/Staff Queue History navigation and both exports, combined filters, terminal aliases, seven-field privacy boundary, no ongoing changes, cancel/save/failure, concurrent/stale requests, six viewport/theme checks, and real synthetic XLSX/PDF generation.\nQA output: "+output+"\n");
  }finally{if(!win.isDestroyed())win.destroy();}
}).then(()=>app.quit()).catch(error=>{safeWrite(2,String(error.stack||error)+"\n");app.exit(1);});
