'use strict';
const {app,BrowserWindow}=require('electron'),fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const {installTestLifecycle,safeWrite}=require('./electron-test-lifecycle.cjs');installTestLifecycle(app);app.disableHardwareAcceleration();
const {createClinicReportPdf}=require('../clinic-reports-export');
const output=path.join(__dirname,'../out/clinic-reports-qa');fs.mkdirSync(output,{recursive:true});
app.whenReady().then(async()=>{
  const win=new BrowserWindow({show:false,width:1280,height:1000,webPreferences:{sandbox:true,contextIsolation:true,nodeIntegration:false,backgroundThrottling:false,offscreen:true,partition:'clinic-reports-offline-'+process.pid}});
  win.webContents.session.webRequest.onBeforeRequest((details,done)=>done({cancel:!details.url.startsWith('file:')&&!details.url.startsWith('data:')}));
  const evaluate=(fn,arg)=>win.webContents.executeJavaScript('('+fn.toString()+')('+JSON.stringify(arg)+')');
  try{
    await win.loadFile(path.join(__dirname,'../src/index.html'));
    await win.webContents.insertCSS('*, *::before, *::after { transition: none !important; animation: none !important; }');
    await evaluate(()=>{
      document.querySelector('#introSplash')?.remove();stopRealtimeSync();scheduleRealtimePoll=()=>{};
      Object.assign(state,{screen:'app',role:'admin',page:'dashboard',subview:'list',filter:'all',search:'',formDirty:false,charts:[],chartMap:{},firebase:null,clinicReportDate:'2026-10-22'});
      Object.assign(data,{patients:[],medicalRecords:[],appointments:[],queue:[],staff:[],auditLogs:[],notifications:[],inventory:[],transactions:[],schedules:[]});
      data.appointments=[{id:'a',date:'2026-10-22',status:'completed',patientName:'NEVER-EXPORT-IDENTITY'},{id:'other',date:'2026-10-21',status:'cancelled'}];
      data.queue=[{id:'q',checkedInAt:'2026-10-21T16:00:00Z',status:'completed'}];
      data.medicalRecords=[{id:'m',userId:'synthetic',patientSubmitted:true,recordType:'patient_medical_record',revision:1,status:'Approved',submittedAt:'2026-10-21T16:01:00Z',reviewedAt:'2026-10-22T04:00:00Z',medicalHistory:{private:'NEVER-EXPORT-ANSWERS'}}];
      data.inventory=[{id:'i',stock:2,reorder:5},{id:'i2',stock:0,reorder:5}];data.transactions=[{id:'t',date:'2026-10-22',type:'restock',quantity:10}];
      window.__reportPayloads=[];window.desktopBridge={exportClinicReport:async payload=>{window.__reportPayloads.push(payload);return{canceled:true};}};
      loadFirebaseData=async()=>{state.lastRemoteRead=Date.now();return true;};render();
    });
    await evaluate(async()=>{
      const check=(okay,message)=>{if(!okay)throw Error(message);};window.__reportCheck=check;
      try { renderClinicReports(); } catch (error) { throw Error('Report renderer: '+error.stack); }
      for(const role of ['admin','staff']){
      Object.assign(state,{role,page:'dashboard',syncGeneration:(state.syncGeneration||0)+1,clinicReportKind:'daily',clinicReportDate:'2026-10-22',clinicReportError:'',firebase:{uid:'synthetic-'+role,idToken:'fake',expiresAt:Date.now()+3600000}});render();
      check(document.querySelector('[data-nav="reports"]').textContent.includes('Generate Reports'),role+' has a Generate Reports workspace item');
      if(role==='staff')check(!document.querySelector('.nav-list [data-nav="patients"],.nav-list [data-nav="access"],.nav-list [data-nav="logs"]'),'Staff report access does not restore Patient Accounts, account controls or System Logs');
      document.querySelector('[data-nav="reports"]').click();
      await new Promise(resolve=>setTimeout(resolve,100));
      check(document.querySelector('.page-heading h1').textContent==='Generate Reports',role+' Generate Reports is reachable from the workspace: '+JSON.stringify({page:state.page,title:document.querySelector('.page-heading h1').textContent,dirty:state.formDirty,modal:document.querySelector('#modalRoot').textContent}));
      check(!document.querySelector('.clinic-report-overview')&&document.querySelector('[data-clinic-report-export]').disabled,'Initial page does not pretend unloaded data is zero');
      check(document.querySelectorAll('[data-clinic-report-export]').length===1&&!document.querySelector('[data-clinic-report-export="xlsx"]')&&!document.querySelector('.clinic-reports').textContent.includes('Excel'),'Generate Reports offers PDF only, before generation');
      const emptyIcon=document.querySelector('.clinic-report-empty-icon'),iconSvg=emptyIcon.querySelector('svg'),emptyBox=emptyIcon.closest('.clinic-report-empty').getBoundingClientRect(),iconBox=emptyIcon.getBoundingClientRect(),svgBox=iconSvg.getBoundingClientRect(),iconStyle=getComputedStyle(emptyIcon);
      check(!document.querySelector('.clinic-report-empty').textContent.includes('Appointments, queues, SMPE forms, and medicine stock. No patient names or medical answers.'),'Requested empty-report sentence is removed');
      check(iconStyle.backgroundColor==='rgba(0, 0, 0, 0)'&&iconStyle.boxShadow==='none'&&iconStyle.padding==='0px'&&iconStyle.borderTopWidth==='0px','Empty-report icon has no background tile, padding or border');
      check(iconBox.width===32&&iconBox.height===32&&svgBox.width===32&&svgBox.height===32,'Empty-report icon has a consistent visible size');
      check(Math.abs((iconBox.left+iconBox.width/2)-(emptyBox.left+emptyBox.width/2))<1,'Empty-report icon is horizontally centered');
      for(const [kind,days]of [['daily',1],['weekly',7],['monthly',31]]){
        document.querySelector('[data-clinic-report-kind="'+kind+'"] strong').click();
        if(kind==='monthly'){const input=document.querySelector('[data-clinic-report-date]');check(input.type==='month','Monthly uses a month chooser');input.value='2026-10';input.dispatchEvent(new Event('change',{bubbles:true}));}
        check(!currentClinicReport(),'A new selection requires generating its own snapshot');
        document.querySelector('[data-clinic-report-generate] span').click();for(let i=0;i<100&&state.clinicReportLoading;i++)await new Promise(resolve=>setTimeout(resolve,10));
        const report=currentClinicReport();check(report&&report.daily.length===days,'Correct calendar-day coverage for '+kind);check(report.counts.queue.total===1&&report.counts.smpe.reviews===1,'Counts reflect synthetic source events');
        check(document.querySelector('.clinic-report-state').textContent==='Generated','Generated state is explicit');
        check(document.querySelector('[data-clinic-report-generate]').textContent.includes('Refresh Report'),'Generated snapshots have a clear refresh action');
        check(!/\d{4}-\d{2}-\d{2}/.test(document.querySelector('.clinic-report-range strong').textContent),'Selected dates use readable labels');
        check(document.querySelectorAll('.clinic-report-stock dd').length===4,'Current stock has a separate summary');
        check(!document.querySelector('.clinic-report-stock-heading p'),'Requested current-stock description is removed');
        check(!document.querySelector('.clinic-report-timestamp,.clinic-report-notes'),'Requested timestamp and explanation are removed');
        check(!document.querySelector('.clinic-reports').textContent.includes('Philippine time'),'Requested timezone labels are removed');
        check(!document.querySelector('.clinic-report-builder-heading p,.clinic-report-section > p,.clinic-report-table-heading > p'),'Requested helper paragraphs are removed');
        check(document.querySelectorAll('.clinic-report-daily tbody tr').length===days,'All calendar days are available');
        check(Boolean(document.querySelector('.clinic-report-daily tfoot'))===(kind!=='daily'),'Daily reports do not duplicate their one-row total');
        check(!document.querySelector('.clinic-reports').textContent.includes('NEVER-EXPORT'),'Reports never render patient identities or medical answers');
        check(document.querySelectorAll('[data-clinic-report-export]').length===1&&!document.querySelector('[data-clinic-report-export="xlsx"]')&&await exportClinicReport('xlsx')===false,'Excel remains unavailable for '+kind);
        document.querySelector('[data-clinic-report-export="pdf"] span').click();for(let i=0;i<100&&state.clinicReportExportBusy;i++)await new Promise(resolve=>setTimeout(resolve,10));
        check(!document.querySelector('[data-clinic-report-export]').disabled,'Cancel restores the PDF export control');
      }
      }
      check(window.__reportPayloads.length===6&&window.__reportPayloads.every(p=>p.format==='pdf'&&!JSON.stringify(p).includes('NEVER-EXPORT')),'Both roles export each period as aggregate-only PDF snapshots');
    });
    await evaluate(async()=>{
      const check=window.__reportCheck,originalLoad=loadFirebaseData;let finish;
      loadFirebaseData=()=>new Promise(resolve=>{finish=resolve;});const pending=generateClinicReport();
      check(document.querySelector('.clinic-reports').getAttribute('aria-busy')==='true','Loading is announced');
      check(document.querySelector('.clinic-report-state').textContent==='Updating report','Loading does not claim fresh data');
      check([...document.querySelectorAll('[data-clinic-report-kind],[data-clinic-report-date],[data-clinic-report-generate],[data-clinic-report-export]')].every(node=>node.disabled),'Conflicting actions are disabled during loading');
      finish(true);await pending;loadFirebaseData=originalLoad;
    });
    for(const kind of ['daily','weekly','monthly'])for(const width of [1280,860,390,320])for(const theme of ['light','dark']){
      win.setContentSize(width,1000);
      const layout=await evaluate(async({theme,kind})=>{
        state.clinicReportKind=kind;state.clinicReportDate='2026-10-22';await generateClinicReport();
        document.documentElement.dataset.theme=theme;renderAtWorkspaceTop();document.documentElement.dataset.theme=theme;
        await document.fonts.ready;await new Promise(resolve=>setTimeout(resolve,80));document.documentElement.dataset.theme=theme;
        await new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve)));await new Promise(resolve=>setTimeout(resolve,80));
        const controls=[...document.querySelectorAll('.clinic-report-tabs button,.clinic-report-controls input,.clinic-report-controls > button,[data-clinic-report-export]')];
        const lineColor=theme==='dark'?'rgb(67, 120, 110)':'rgb(110, 148, 139)';
        const dividers=[...document.querySelectorAll('.clinic-report-section,.clinic-report-section dl > div:not(:last-child),.clinic-report-daily td')];
        const visibleLines=dividers.every(node=>{const style=getComputedStyle(node),side=node.classList.contains('clinic-report-section')?'borderTop':'borderBottom';return style[side+'Color']===lineColor&&parseFloat(style[side+'Width'])>=1;});
        const lineResult=visibleLines||JSON.stringify(dividers.filter(node=>{const style=getComputedStyle(node),side=node.classList.contains('clinic-report-section')?'borderTop':'borderBottom';return style[side+'Color']!==lineColor||parseFloat(style[side+'Width'])<1;}).slice(0,4).map(node=>({element:node.tagName,className:node.className,top:getComputedStyle(node).borderTop,bottom:getComputedStyle(node).borderBottom})));
        const sections=[...document.querySelectorAll('.clinic-report-section')],boxes=sections.map(node=>node.getBoundingClientRect());
        const boxed=sections.length===4&&sections.every(node=>{const style=getComputedStyle(node);return ['Top','Right','Bottom','Left'].every(side=>style['border'+side+'Color']===lineColor&&parseFloat(style['border'+side+'Width'])===1);});
        const evenBoxes=boxes.every(box=>Math.abs(box.width-boxes[0].width)<1)&&(innerWidth>640?
          [0,2].every(index=>Math.abs(boxes[index].height-boxes[index+1].height)<1&&Math.abs(boxes[index].top-boxes[index+1].top)<1&&Math.abs(boxes[index].left-boxes[0].left)<1):
          boxes.every((box,index)=>Math.abs(box.left-boxes[0].left)<1&&(index===0||box.top>boxes[index-1].bottom)));
        const rowsAligned=sections.every(section=>[...section.querySelectorAll('dl > div')].every(row=>{const bounds=row.getBoundingClientRect(),label=row.querySelector('dt').getBoundingClientRect(),value=row.querySelector('dd').getBoundingClientRect();return bounds.height>=38&&label.left>=bounds.left&&value.right<=bounds.right+1&&value.left>=label.right+15;}))&&(innerWidth<=640||[0,2].every(index=>{const left=[...sections[index].querySelectorAll('dl > div')],right=[...sections[index+1].querySelectorAll('dl > div')];return right.every((row,i)=>Math.abs(row.getBoundingClientRect().height-left[i].getBoundingClientRect().height)<1&&Math.abs(row.getBoundingClientRect().top-left[i].getBoundingClientRect().top)<1);}));
        return{overflow:document.documentElement.scrollWidth<=innerWidth,fits:controls.every(item=>{const b=item.getBoundingClientRect();return b.left>=0&&b.right<=innerWidth&&b.width>50;}),borderless:[...document.querySelectorAll('[data-clinic-report-export]')].every(item=>getComputedStyle(item).borderTopWidth==='0px'),simple:sections.every(node=>getComputedStyle(node).boxShadow==='none'),visibleLines:lineResult,boxed,evenBoxes,rowsAligned};
      },{theme,kind});
      for(const [key,value]of Object.entries(layout))assert.equal(value,true,key+' '+kind+' '+width+' '+theme);
      const shot=(await win.webContents.capturePage()).toPNG();
      fs.writeFileSync(path.join(output,'reports-'+kind+'-'+width+'-'+theme+'.png'),shot);
      if(kind==='monthly')fs.writeFileSync(path.join(output,'reports-'+width+'-'+theme+'.png'),shot);
      if(width===1280||width===320){
        const stockVisible=await evaluate(async()=>{
          const stock=document.querySelector('.clinic-report-stock');stock.scrollIntoView({block:'center',behavior:'instant'});
          await new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve)));
          const box=stock.getBoundingClientRect(),table=document.querySelector('.clinic-report-daily .table-scroll');
          return box.top>=70&&box.bottom<=innerHeight&&table.clientWidth>100&&table.scrollWidth>=table.clientWidth;
        });
        assert.equal(stockVisible,true,'Current stock and activity table remain reachable: '+kind+' '+width+' '+theme);
        fs.writeFileSync(path.join(output,'reports-'+kind+'-'+width+'-'+theme+'-details.png'),(await win.webContents.capturePage()).toPNG());
      }
    }
    const reports=await evaluate(async()=>{
      const check=window.__reportCheck,result=[];
      for(const kind of ['daily','weekly','monthly']){state.clinicReportKind=kind;state.clinicReportDate='2026-10-22';await generateClinicReport();result.push(currentClinicReport());}
      loadFirebaseData=async()=>false;state.clinicReportDate='2026-11-01';check(await generateClinicReport()===false&&!currentClinicReport()&&document.querySelector('[role="alert"]'),'Failed refresh gives an error rather than fictional fresh counts');
      state.role='patient';render();check(!document.querySelector('.clinic-reports')&&await generateClinicReport()===false&&await exportClinicReport('pdf')===false,'Unauthorized roles cannot view, generate or export clinic reports');state.firebase=null;stopRealtimeSync();clearTimeout(formDraftSaveTimer);return result;
    });
    for(const report of reports)fs.writeFileSync(path.join(output,report.kind+'-report.pdf'),await createClinicReportPdf(BrowserWindow,{format:'pdf',report}));
    safeWrite(1,'PASS: Admin/Staff reports, readable daily/weekly/monthly dates, current-stock separation, concise daily totals, nested-button clicks, loading controls, aggregate-only PDF exports, Excel rejection, role/session restrictions, failed refresh, 24 viewport/theme/period layouts, and actual synthetic PDF generation.\nQA output: '+output+'\n');
  }finally{if(!win.isDestroyed())win.destroy();}
}).then(()=>app.quit()).catch(error=>{safeWrite(2,String(error.stack||error)+'\n');app.exit(1);});
