'use strict';
const {app,BrowserWindow}=require('electron'),fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const {installTestLifecycle,safeWrite}=require('./electron-test-lifecycle.cjs');installTestLifecycle(app);app.disableHardwareAcceleration();
const {createClinicReportPdf}=require('../clinic-reports-export');
const {createWorkspaceReportPdf}=require('../workspace-reports-output');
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
      Object.assign(data,{patients:[],medicalRecords:[],appointments:[],queue:[],staff:[],auditLogs:[],notifications:[],inventory:[],transactions:[],supplies:[],supplyTransactions:[],schedules:[]});
      data.patients=[{id:'a',clinicRecordId:'clinic-a',clinicRegisteredAt:'2026-10-22',name:'NEVER-EXPORT-IDENTITY'}];
      data.supplies=[{id:'s',stock:1,reorder:4}];data.supplyTransactions=[{id:'s1',createdAt:'2026-10-22T01:00:00Z',mode:'remove',quantity:-2}];
      data.medicalRecords=[{id:'m',userId:'synthetic',patientSubmitted:true,recordType:'patient_medical_record',revision:1,status:'Approved',submittedAt:'2026-10-21T16:01:00Z',reviewedAt:'2026-10-22T04:00:00Z',medicalHistory:{private:'NEVER-EXPORT-ANSWERS'}}];
      data.inventory=[{id:'i',stock:2,reorder:5},{id:'i2',stock:0,reorder:5}];data.transactions=[{id:'t',date:'2026-10-22',type:'restock',quantity:10}];
      window.__reportPayloads=[];window.desktopBridge={exportClinicReport:async payload=>{window.__reportPayloads.push(payload);return{canceled:true};}};
      ensureFirebaseSession=async()=>{};firebaseSyncPaused=()=>false;
      window.__reportReads=0;
      AlphaFirebase.loadClinicData=async()=>{window.__reportReads++;return structuredClone(data);};
      loadFirebaseData=async()=>{throw Error('Reports must not depend on workspace synchronization.');};render();
    });
    const outputReports=await evaluate(async()=>{
      const assert=(condition,message)=>{if(!condition)throw Error(message);};
      Object.assign(state,{role:'admin',page:'dashboard',reportsMenuOpen:false,firebase:{uid:'synthetic-admin',idToken:'fake',expiresAt:Date.now()+3600000}});
      const payloads=[], visitMonths=[];
      let printerRequests=0;
      Object.assign(window.desktopBridge,{
        listReportPrinters:async()=>{printerRequests++;throw Error("No handler registered for 'desktop:workspace-report-printers'");},
        outputWorkspaceReport:async payload=>{
          payloads.push(structuredClone(payload));
          return payload.action==='print'?{ok:true,printer:'Test Printer'}:{ok:true,filename:'test.pdf'};
        },
      });
      AlphaFirebase.clinicalVisitHistoryReport=async(_token,month)=>{
        visitMonths.push(month);
        const entries=month==='2026-10'?[
          ...Array.from({length:34},(_,index)=>({patientName:'Synthetic Patient '+(index+1),visitAt:'2026-10-22T01:00:00Z'})),
          {patientName:'October Visit',visitAt:'2026-10-31T15:01:00Z'},
        ]:month==='2026-11'?[{patientName:'November Visit',visitAt:'2026-10-31T17:01:00Z'}]:[];
        return {month,groups:[{serviceName:'Digital X-Ray',entries}]};
      };
      data.medicalRecords.push({...data.medicalRecords[0],id:'mape-only',examinationType:'mape',medicalRecordId:'MAPE-QA'});
      data.inventory[0].name='Synthetic Medicine';
      data.supplies[0].name='Synthetic Supplies';
      Object.assign(data.transactions[0],{medicine:'Synthetic Medicine',after:2});
      Object.assign(data.supplyTransactions[0],{supply:'Synthetic Supplies',after:1});
      renderAtWorkspaceTop();
      document.querySelector('[data-nav="reports"]').click();
      const click=async query=>{
        const button=document.querySelector(query);assert(button&&!button.disabled,'Report action must be available: '+query);
        button.click();
        for(let i=0;i<100&&workspaceReportBusy();i++)await new Promise(resolve=>setTimeout(resolve,10));
      };
      const selectPeriod=async(kind,value)=>{
        await click('[data-clinic-report-kind="'+kind+'"]');
        const input=document.querySelector('[data-clinic-report-date]');
        assert(input?.type===(kind==='monthly'?'month':'date'),'Date control matches the period');
        input.value=value;
        input.dispatchEvent(new Event('change',{bubbles:true}));
      };
      const openReport=async (id,label)=>{
        await click('[data-workspace-report-nav="'+id+'"]');
        assert(document.querySelector('.page-heading h1').textContent===label,'Top heading matches '+label);
        assert(document.querySelector('[data-workspace-report-nav][aria-current="page"]').dataset.workspaceReportNav===id,'The selected workspace report is highlighted');
        assert(document.querySelectorAll('[data-clinic-report-kind]').length===3,'Daily, weekly and monthly are available');
        assert(document.querySelectorAll('[data-clinic-report-generate]').length===1,'One Generate Report button');
        assert(document.querySelectorAll('[data-clinic-report-print]').length===1,'One Print Report button');
        assert(!document.querySelector('[data-clinic-report-printer-options]'),'Print Report is the only print action');
        assert(document.querySelectorAll('[data-clinic-report-export="pdf"]').length===1,'One Export to PDF button');
        const content=document.querySelector('.clinic-reports');
        assert(!content.querySelector('.workspace-report-builder,.workspace-report-fields,.workspace-report-action-groups,[data-workspace-report-section]'),'The duplicate report panel is gone');
        assert(!/Report sections|Choose a printer|Refresh Printers|No handler registered|Print All|Download All as PDF/.test(content.textContent),'Removed controls and printer error do not appear');
      };
      const outputReport=async (expected,kind)=>{
        const generate='[data-clinic-report-generate]', pdf='[data-clinic-report-export="pdf"]', print='[data-clinic-report-print]';
        assert(document.querySelector(pdf).disabled&&document.querySelector(print).disabled,'Output waits for the selected report to generate');
        await click(generate);
        assert(document.querySelector('.clinic-report-state').textContent==='Generated','The report summary shows a generated result');
        const reads=window.__reportReads, visits=visitMonths.length;
        await click(print);
        await click(pdf);
        const last=payloads.at(-1), printed=payloads.at(-2);
        assert(last.action==='pdf'&&printed.action==='print'&&last.report.sections.map(item=>item.id).join()===expected,'Output contains '+expected);
        assert(last.report.period.kind===kind&&JSON.stringify(last.report)===JSON.stringify(printed.report),'Print and PDF use the generated '+kind+' snapshot');
        assert(window.__reportReads===reads&&visitMonths.length===visits,'Output does not regenerate results');
        return last.report;
      };
      await openReport('visits','Patient Visit History');
      await selectPeriod('weekly','2026-11-01');
      const weekly=await outputReport('visits','weekly');
      assert(visitMonths.join()==='2026-10,2026-11','A cross-month week loads both months once');
      assert(weekly.sections[0].groups.length===1&&weekly.sections[0].groups[0].rows.length===2,'A service has one group with visits from both months');
      assert(document.querySelector('.workspace-report-table tbody').textContent.includes('October Visit')&&document.querySelector('.workspace-report-table tbody').textContent.includes('November Visit'),'Visit results are visible');
      await selectPeriod('daily','2026-10-22');
      await outputReport('visits','daily');
      await selectPeriod('monthly','2026-10');
      const monthlyVisits=await outputReport('visits','monthly');

      await openReport('patients','Patient Records');
      await selectPeriod('weekly','2026-10-22');
      await outputReport('patients','weekly');
      await selectPeriod('monthly','2026-10');
      await outputReport('patients','monthly');
      await selectPeriod('daily','2026-10-22');
      await outputReport('patients','daily');
      assert(document.querySelector('.workspace-report-table tbody').textContent.includes('NEVER-EXPORT-IDENTITY'),'Patient registrations are visible in Patient Records');

      await openReport('stock','Medicine & Supply Stock');
      await selectPeriod('daily','2026-10-22');
      await outputReport('medicine,supplies','daily');
      await selectPeriod('monthly','2026-10');
      await outputReport('medicine,supplies','monthly');
      await selectPeriod('weekly','2026-10-22');
      await outputReport('medicine,supplies','weekly');
      assert(document.querySelectorAll('.workspace-report-result-section').length===2,'Both Stocks shows both results');
      assert(document.querySelector('.workspace-report-result-section').textContent.includes('Stock movements in period'),'Stock has current quantities and period movements');
      for(const [id,label] of [['medicine','Medicine Stock'],['supplies','Supply Stock']]){
        await click('[data-workspace-report-filter="'+id+'"]');
        assert(document.querySelector('[data-workspace-report-filter="'+id+'"]').textContent===label,'Stock selectors show the selected inventory');
        await outputReport(id,'weekly');
      }

      await openReport('forms','Medical Forms');
      await selectPeriod('daily','2026-10-22');
      await outputReport('smape,mape','daily');
      await selectPeriod('weekly','2026-10-22');
      await outputReport('smape,mape','weekly');
      await selectPeriod('monthly','2026-10');
      for(const id of ['smape','mape','forms']){
        await click('[data-workspace-report-filter="'+id+'"]');
        assert(document.querySelector('[data-workspace-report-filter="'+id+'"]').getAttribute('aria-pressed')==='true','Medical Forms shows the selected form type');
        assert(document.querySelector('.page-heading h1').textContent==='Medical Forms','Form filters keep the Medical Forms page title');
        await outputReport(id==='forms'?'smape,mape':id,'monthly');
      }
      await openReport('all','Generate All Reports');
      await selectPeriod('monthly','2026-10');
      const all=await outputReport('visits,smape,mape,patients,medicine,supplies','monthly');
      assert(document.querySelectorAll('.workspace-report-result-section').length===6,'Generate All Reports shows each report section');
      assert(printerRequests===0,'The renderer does not request a printer list');
      assert(!JSON.stringify(payloads).includes('NEVER-EXPORT-ANSWERS'),'Medical answers stay out of the report');
      data.medicalRecords.pop();
      return [monthlyVisits,all,weekly];
    });
    for(const [index,report] of outputReports.entries()){
      fs.writeFileSync(path.join(output,['workspace-visits.pdf','workspace-all.pdf','workspace-weekly.pdf'][index]),await createWorkspaceReportPdf(BrowserWindow,report));
    }
    const previewBytes=fs.readFileSync(path.join(output,'workspace-all.pdf')).toString('base64');
    await evaluate(async bytes=>{
      const check=(value,message)=>{if(!value)throw Error(message);};
      const original=window.desktopBridge.outputWorkspaceReport;
      const requests=[];
      const previewPdf=Uint8Array.from(atob(bytes),char=>char.charCodeAt(0));
      let printResult={canceled:true};
      window.desktopBridge.outputWorkspaceReport=async payload=>{
        requests.push(structuredClone(payload));
        return payload.confirmPrint?printResult:{ok:true,previewPdf};
      };
      check(await runWorkspaceReport('print'),'Print Report opens the preview');
      const preview=document.querySelector('.clinic-print-modal');
      const print=preview.querySelector('[data-clinic-preview-print]');
      const status=preview.querySelector('[role="status"]');
      const canvas=preview.querySelector('canvas');
      check(preview.querySelector('h3').textContent==='Print Preview'&&!canvas.hidden&&canvas.width>0&&!print.disabled,'Print preview shows the actual rendered report page');
      check(requests.length===1&&!requests[0].confirmPrint,'No print request before the user confirms');
      preview.querySelector('[data-clinic-preview-next]').click();
      for(let i=0;i<100&&!status.textContent.startsWith('Page 2 of');i++)await new Promise(resolve=>setTimeout(resolve,10));
      check(status.textContent.startsWith('Page 2 of'),'Next Page shows a second report page');
      await print.onclick();
      check(requests[1].confirmPrint&&!print.disabled&&preview.isConnected,'Canceling the system print dialog keeps the preview open');
      printResult={ok:false,error:'Windows could not send the report. Select an available printer or export the report to PDF.'};
      await print.onclick();
      check(!preview.querySelector('[role="alert"]').hidden&&!print.disabled,'Failure stays inside the preview and permits retry');
      printResult={ok:true};
      await print.onclick();
      check(!preview.isConnected&&requests.length===4,'A successful print closes the preview');
      check(requests.every(request=>JSON.stringify(request.report)===JSON.stringify(requests[0].report)),'Preview and retries keep the generated snapshot');
      window.desktopBridge.outputWorkspaceReport=original;
    },previewBytes);
    await evaluate(()=>document.querySelector('#toastRegion').replaceChildren());
    fs.writeFileSync(path.join(output,'workspace-report-page.png'),(await win.webContents.capturePage()).toPNG());
    await evaluate(async()=>{
      document.querySelector('[data-workspace-report-nav="stock"]').click();
      await runWorkspaceReport('generate');
      document.querySelector('#toastRegion').replaceChildren();
      await new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve)));
      await new Promise(resolve=>setTimeout(resolve,80));
    });
    fs.writeFileSync(path.join(output,'workspace-stock-report-page.png'),(await win.webContents.capturePage()).toPNG());
    await evaluate(async()=>{
      const check=(okay,message)=>{if(!okay)throw Error(message);};window.__reportCheck=check;
      try { renderClinicReports(); } catch (error) { throw Error('Report renderer: '+error.stack); }
      for(const role of ['admin','staff']){
      Object.assign(state,{role,page:'dashboard',reportsMenuOpen:false,syncGeneration:(state.syncGeneration||0)+1,clinicReportKind:'daily',clinicReportDate:'2026-10-22',clinicReportError:'',firebase:{uid:'synthetic-'+role,idToken:'fake',expiresAt:Date.now()+3600000}});render();
      check(document.querySelector('[data-nav="reports"]').textContent.includes('Generate Reports'),role+' has a Generate Reports workspace item');
      if(role==='staff')check(!document.querySelector('.nav-list [data-nav="patients"],.nav-list [data-nav="access"],.nav-list [data-nav="logs"]'),'Staff report access does not restore Patient Accounts, account controls or System Logs');
      const reportsToggle=document.querySelector('[data-nav="reports"]');
      const reportsMenu=document.querySelector('#workspaceReportsMenu');
      check(reportsToggle.getAttribute('aria-expanded')==='false'&&getComputedStyle(reportsMenu).display==='none','Report shortcuts start collapsed outside the reports page');
      reportsToggle.click();
      check(state.page==='dashboard'&&reportsToggle.getAttribute('aria-expanded')==='true'&&getComputedStyle(reportsMenu).display==='grid','Expanding reports keeps the current workspace page');
      check([...reportsMenu.querySelectorAll('button')].map(button=>button.textContent.trim()).join('|')==='Generate All Reports|Patient Visit History|Medical Forms|Patient Records|Medicine & Supply Stock','Stock reports share one workspace shortcut');
      check(reportsMenu.lastElementChild.getBoundingClientRect().bottom<=reportsMenu.closest('.nav-list').getBoundingClientRect().bottom+1,'Expanding the menu brings the last report into view');
      reportsToggle.click();
      check(state.page==='dashboard'&&getComputedStyle(reportsMenu).display==='none','Collapsing reports keeps the current workspace page');
      reportsToggle.click();
      reportsMenu.querySelector('[data-workspace-report-nav="all"]').click();
      await new Promise(resolve=>setTimeout(resolve,100));
      check(document.querySelector('.page-heading h1').textContent==='Generate All Reports',role+' Generate All Reports is reachable from the workspace');
      check(document.querySelector('.clinic-report-builder .clinic-report-tabs') && !document.querySelector('#workspaceReportHeading'), 'The original period tabs remain in the single builder');
      check(!document.querySelector('.clinic-report-overview')&&document.querySelector('[data-clinic-report-export]').disabled,'Initial page does not pretend unloaded data is zero');
      check(document.querySelector('[data-clinic-report-export="pdf"]').disabled&&document.querySelector('[data-clinic-report-export="xlsx"]').disabled,'Generate a report to enable PDF and Excel');
      const emptyIcon=document.querySelector('.clinic-report-empty-icon'),iconSvg=emptyIcon.querySelector('svg'),emptyBox=emptyIcon.closest('.clinic-report-empty').getBoundingClientRect(),iconBox=emptyIcon.getBoundingClientRect(),svgBox=iconSvg.getBoundingClientRect(),iconStyle=getComputedStyle(emptyIcon);
      check(!document.querySelector('.clinic-report-empty').textContent.includes('Appointments, queues, SMPE forms, and medicine stock. No patient names or medical answers.'),'Requested empty-report sentence is removed');
      check(iconStyle.backgroundColor==='rgba(0, 0, 0, 0)'&&iconStyle.boxShadow==='none'&&iconStyle.padding==='0px'&&iconStyle.borderTopWidth==='0px','Empty-report icon has no background tile, padding or border');
      check(iconBox.width===32&&iconBox.height===32&&svgBox.width===32&&svgBox.height===32,'Empty-report icon has a consistent visible size');
      check(Math.abs((iconBox.left+iconBox.width/2)-(emptyBox.left+emptyBox.width/2))<1,'Empty-report icon is horizontally centered');
      for(const [kind,days]of [['daily',1],['weekly',7]]){
        document.querySelector('[data-clinic-report-kind="'+kind+'"] strong').click();
        check(!currentClinicReport(),'A new selection requires generating its own snapshot');
        document.querySelector('[data-clinic-report-generate] span').click();for(let i=0;i<100&&state.clinicReportLoading;i++)await new Promise(resolve=>setTimeout(resolve,10));
        const report=currentClinicReport();check(report&&report.daily.length===days,'Correct calendar-day coverage for '+kind);check(report.counts.patients.registrations===1&&report.counts.forms.reviews===1&&report.counts.supplies.transactions===1,'Counts reflect synthetic source events');
        check(document.querySelector('.clinic-report-state').textContent==='Generated','Generated state is explicit');
        check(document.querySelector('[data-clinic-report-generate]').textContent.includes('Refresh Report'),'Generated snapshots have a clear refresh action');
        check(!/\d{4}-\d{2}-\d{2}/.test(document.querySelector('.clinic-report-range strong').textContent),'Selected dates use readable labels');
        check(document.querySelectorAll('.clinic-report-stock dd').length===10,'Current stock has a separate summary');
        check(!document.querySelector('.clinic-report-stock-heading p'),'Requested current-stock description is removed');
        check(!document.querySelector('.clinic-report-timestamp,.clinic-report-notes'),'Requested timestamp and explanation are removed');
        check(!document.querySelector('.clinic-reports').textContent.includes('Philippine time'),'Requested timezone labels are removed');
        check(!document.querySelector('.clinic-report-builder-heading p,.clinic-report-section > p,.clinic-report-table-heading > p'),'Requested helper paragraphs are removed');
        check(document.querySelectorAll('.clinic-report-daily tbody tr').length===days,'All calendar days are available');
        check(Boolean(document.querySelector('.clinic-report-daily tfoot'))===(kind!=='daily'),'Daily reports do not duplicate their one-row total');
        check(!document.querySelector('.clinic-reports').textContent.includes('NEVER-EXPORT'),'Reports never render patient identities or medical answers');
        document.querySelector('[data-clinic-report-export="xlsx"] span').click();for(let i=0;i<100&&state.clinicReportExportBusy;i++)await new Promise(resolve=>setTimeout(resolve,10));
        check(window.__reportPayloads.at(-1).format==='xlsx'&&window.__reportPayloads.at(-1).report.kind===kind,'Excel uses the generated clinic summary');
        document.querySelector('[data-clinic-report-export="pdf"] span').click();for(let i=0;i<100&&state.clinicReportExportBusy;i++)await new Promise(resolve=>setTimeout(resolve,10));
        check(!document.querySelector('[data-clinic-report-export]').disabled,'Cancel restores the PDF export control');
        document.querySelector('[data-clinic-report-print] span').click();for(let i=0;i<100&&state.clinicReportExportBusy;i++)await new Promise(resolve=>setTimeout(resolve,10));
        check(window.__reportPayloads.at(-1).format==='print'&&window.__reportPayloads.at(-1).report.kind===kind,'Print uses the generated clinic summary');
        check(!document.querySelector('[data-clinic-report-printer-options]'),'The summary uses a single print button');
      }
      }
      check(window.__reportPayloads.length===12&&window.__reportPayloads.every(p=>['print','pdf','xlsx'].includes(p.format)&&!JSON.stringify(p).includes('NEVER-EXPORT')),'Daily and weekly summary outputs contain aggregate data only');
    });
    await evaluate(async()=>{
      const check=window.__reportCheck,originalLoad=AlphaFirebase.loadClinicData;let finish;
      AlphaFirebase.loadClinicData=()=>new Promise(resolve=>{finish=resolve;});const pending=generateClinicReport();
      check(document.querySelector('.clinic-reports').getAttribute('aria-busy')==='true','Loading is announced');
      check(document.querySelector('.clinic-report-state').textContent==='Updating report','Loading does not claim fresh data');
      const loadingButton=document.querySelector('[data-clinic-report-generate]');
      check(loadingButton.getAttribute('aria-busy')==='true'&&getComputedStyle(loadingButton,'::after').content==='""','The report button shows an inline spinner during generation');
      check([...document.querySelectorAll('[data-clinic-report-kind],[data-clinic-report-date],[data-clinic-report-generate],[data-clinic-report-export]')].every(node=>node.disabled),'Conflicting actions are disabled during loading');
      for(let i=0;i<50&&!finish;i++)await new Promise(resolve=>setTimeout(resolve,10));
      finish(structuredClone(data));await pending;AlphaFirebase.loadClinicData=originalLoad;
      const readyButton=document.querySelector('[data-clinic-report-generate]');
      check(readyButton.getAttribute('aria-busy')==='false'&&getComputedStyle(readyButton,'::after').content==='none','The spinner is removed when the report is ready');
      const finishWorkspaceLoad=window.AlphaDesktopLoading.beginWorkspaceLoad(state.syncGeneration||0);
      check(!document.querySelector('.topbar [data-desktop-workspace-loading]').hidden,'The header shows a line during a pending clinic-data load');
      const showLoadingDialog=title=>showModal({title,body:'<div style="min-height:200vh">Synthetic test content</div>'});
      const topbarLine=()=>document.querySelector('.topbar [data-desktop-workspace-loading]');
      const dialogLine=()=>document.querySelector('#modalRoot .desktop-dialog-loading');
      showLoadingDialog('Loading test');
      await Promise.resolve();
      check(topbarLine().hidden&&dialogLine()?.parentElement.matches('.modal'),'Opening a dialog moves the line into it');
      const modal=document.querySelector('#modalRoot .modal');
      modal.scrollTop=500;
      check(modal.scrollTop>0&&Math.abs(dialogLine().getBoundingClientRect().top-modal.getBoundingClientRect().top)<=2,'The line stays at the visible top while the dialog scrolls');

      modal.insertAdjacentHTML('beforeend','<section role="alertdialog" aria-modal="true">Synthetic confirmation</section>');
      await Promise.resolve();
      check(dialogLine()?.parentElement.matches('[role="alertdialog"]'),'An inner confirmation shows the line in the frontmost dialog');
      showLoadingDialog('Replacement dialog');
      await Promise.resolve();
      check(dialogLine()?.parentElement.getAttribute('aria-labelledby')==='activeModalTitle','A replacement dialog keeps the line');
      renderShell();
      check(topbarLine().hidden&&dialogLine(),'Navigation rerenders preserve the pending line inside the dialog');
      closeModal();
      await Promise.resolve();
      check(!topbarLine().hidden&&!dialogLine(),'Closing the dialog returns pending progress to the workspace');
      finishWorkspaceLoad();
      check(topbarLine().hidden,'The workspace indicator clears when the load settles');

      showLoadingDialog('Dialog action');
      const actionButton=document.querySelector('#modalRoot .modal-footer button');
      let resolveAction;
      const action=window.AlphaDesktopLoading.run(actionButton,()=>new Promise(resolve=>{resolveAction=resolve;}));
      check(dialogLine()&&actionButton.getAttribute('aria-busy')==='true','A pending dialog action shows the line and button indicator');
      resolveAction();
      await action;
      check(!dialogLine()&&topbarLine().hidden&&!actionButton.hasAttribute('aria-busy'),'Both dialog indicators clear when the action finishes');
      closeModal();
      Object.assign(state,{remoteLoading:true,remoteSaving:true,localChangesPending:true});
      const before=JSON.stringify(data),pendingRemote=state.pendingRemoteData;
      const date=document.querySelector('[data-clinic-report-date]');date.focus();
      check(userIsEditing(),'Focused report date reproduces the workspace deferral condition');
      check(await generateClinicReport()===true&&currentClinicReport()&&state.clinicReportError==='','Busy synchronization and focused report dates do not produce a false connection error');
      check(JSON.stringify(data)===before&&state.pendingRemoteData===pendingRemote,'Report reads do not overwrite workspace data or pending synchronization');
      Object.assign(state,{remoteLoading:false,remoteSaving:false,localChangesPending:false});
    });
    for(const kind of ['daily','weekly','monthly'])for(const width of [1280,860,390,320])for(const theme of ['light','dark']){
      win.setContentSize(width,1000);
      const layout=await evaluate(async({theme,kind})=>{
        state.clinicReportKind=kind;state.clinicReportDate='2026-10-22';
        if(kind==='monthly')await runWorkspaceReport('generate');
        else await generateClinicReport();
        document.documentElement.dataset.theme=theme;renderAtWorkspaceTop();document.documentElement.dataset.theme=theme;
        await document.fonts.ready;await new Promise(resolve=>setTimeout(resolve,80));document.documentElement.dataset.theme=theme;
        await new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve)));await new Promise(resolve=>setTimeout(resolve,80));
        const controls=[...document.querySelectorAll('.clinic-report-tabs button,.clinic-report-controls input,.clinic-report-controls > button,[data-clinic-report-print],[data-clinic-report-export]')];
        const overflow=document.documentElement.scrollWidth<=innerWidth;
        const fits=controls.every(item=>{const b=item.getBoundingClientRect();return b.left>=0&&b.right<=innerWidth&&b.width>50;});
        if(kind==='monthly')return{overflow,fits,combined:document.querySelectorAll('.workspace-report-result-section').length===6};
        const lineColor=theme==='dark'?'rgb(67, 120, 110)':'rgb(110, 148, 139)';
        const dividers=[...document.querySelectorAll('.clinic-report-section,.clinic-report-section dl > div:not(:last-child),.clinic-report-daily td')];
        const visibleLines=dividers.every(node=>{const style=getComputedStyle(node),side=node.classList.contains('clinic-report-section')?'borderTop':'borderBottom';return style[side+'Color']===lineColor&&parseFloat(style[side+'Width'])>=1;});
        const lineResult=visibleLines||JSON.stringify(dividers.filter(node=>{const style=getComputedStyle(node),side=node.classList.contains('clinic-report-section')?'borderTop':'borderBottom';return style[side+'Color']!==lineColor||parseFloat(style[side+'Width'])<1;}).slice(0,4).map(node=>({element:node.tagName,className:node.className,top:getComputedStyle(node).borderTop,bottom:getComputedStyle(node).borderBottom})));
        const sections=[...document.querySelectorAll('.clinic-report-section')],boxes=sections.map(node=>node.getBoundingClientRect());
        const boxed=sections.length===4&&sections.every(node=>{const style=getComputedStyle(node);return ['Top','Right','Bottom','Left'].every(side=>style['border'+side+'Color']===lineColor&&parseFloat(style['border'+side+'Width'])===1);});
        const evenBoxes=boxes.every(box=>Math.abs(box.width-boxes[0].width)<1)&&(innerWidth>640?
          [0,2].every(index=>Math.abs(boxes[index].height-boxes[index+1].height)<1&&Math.abs(boxes[index].top-boxes[index+1].top)<1&&Math.abs(boxes[index].left-boxes[0].left)<1):
          boxes.every((box,index)=>Math.abs(box.left-boxes[0].left)<1&&(index===0||box.top>boxes[index-1].bottom)));
        const rowsAligned=sections.every(section=>[...section.querySelectorAll('dl > div')].every(row=>{const bounds=row.getBoundingClientRect(),label=row.querySelector('dt').getBoundingClientRect(),value=row.querySelector('dd').getBoundingClientRect();return bounds.height>=38&&label.left>=bounds.left&&value.right<=bounds.right+1&&value.left>=label.right+15;}))&&(innerWidth<=640||[0,2].every(index=>{const left=[...sections[index].querySelectorAll('dl > div')],right=[...sections[index+1].querySelectorAll('dl > div')];return right.slice(0,left.length).every((row,i)=>Math.abs(row.getBoundingClientRect().height-left[i].getBoundingClientRect().height)<1&&Math.abs(row.getBoundingClientRect().top-left[i].getBoundingClientRect().top)<1);}));
        return{overflow,fits,borderless:[...document.querySelectorAll('[data-clinic-report-export]')].every(item=>getComputedStyle(item).borderTopWidth==='0px'),simple:sections.every(node=>getComputedStyle(node).boxShadow==='none'),visibleLines:lineResult,boxed,evenBoxes,rowsAligned};
      },{theme,kind});
      for(const [key,value]of Object.entries(layout))assert.equal(value,true,key+' '+kind+' '+width+' '+theme);
      const shot=(await win.webContents.capturePage()).toPNG();
      fs.writeFileSync(path.join(output,'reports-'+kind+'-'+width+'-'+theme+'.png'),shot);
      if(kind==='monthly')fs.writeFileSync(path.join(output,'reports-'+width+'-'+theme+'.png'),shot);
      if(kind!=='monthly'&&(width===1280||width===320)){
        const stockVisible=await evaluate(async()=>{
          const stock=document.querySelector('.clinic-report-stock'),table=document.querySelector('.clinic-report-daily .table-scroll');
          let box;
          for(let attempt=0;attempt<4;attempt++){
            stock.scrollIntoView({block:'center',behavior:'instant'});
            await new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve)));
            box=stock.getBoundingClientRect();
            if(box.top>=70&&box.bottom<=innerHeight&&table.clientWidth>100&&table.scrollWidth>=table.clientWidth) return true;
          }
          return {top:box.top,bottom:box.bottom,height:innerHeight,tableWidth:table.clientWidth};
        });
        assert.equal(stockVisible,true,'Current stock and activity table remain reachable: '+kind+' '+width+' '+theme+' '+JSON.stringify(stockVisible));
        fs.writeFileSync(path.join(output,'reports-'+kind+'-'+width+'-'+theme+'-details.png'),(await win.webContents.capturePage()).toPNG());
      }
    }
    const reports=await evaluate(async()=>{
      const check=window.__reportCheck,result=[];
      for(const kind of ['daily','weekly','monthly']){state.clinicReportKind=kind;state.clinicReportDate='2026-10-22';await generateClinicReport();result.push(currentClinicReport());}
      AlphaFirebase.loadClinicData=async()=>{throw Error('Synthetic report server unavailable. Please try again.');};state.clinicReportKind='weekly';state.clinicReportDate='2026-11-01';check(await generateClinicReport()===false&&!currentClinicReport()&&document.querySelector('[role="alert"]'),'Failed refresh gives an error rather than fictional fresh counts');
      state.role='patient';render();check(!document.querySelector('.clinic-reports')&&await generateClinicReport()===false&&await exportClinicReport('pdf')===false,'Unauthorized roles cannot view, generate or export clinic reports');state.firebase=null;stopRealtimeSync();clearTimeout(formDraftSaveTimer);return result;
    });
    for(const report of reports)fs.writeFileSync(path.join(output,report.kind+'-report.pdf'),await createClinicReportPdf(BrowserWindow,{format:'pdf',report}));
    for(const width of [1280,1024,390])for(const theme of ['light','dark']){
      win.setContentSize(width,900);
      const fits=await evaluate(async({theme})=>{
        Object.assign(state,{screen:'app',role:'admin',page:'accounts',subview:'list',search:'',filter:'all',accountTypeFilter:'all',formDirty:false,firebase:{uid:'synthetic-admin',idToken:'fake',expiresAt:Date.now()+3600000}});
        data.staff=[{id:'STF-099',userId:'synthetic-staff',name:'Cara Staff',accountRole:'staff',accountType:'Staff',status:'active',email:'c@example.invalid'},
          {id:'ADM-042',userId:'synthetic-admin',name:'Ana Admin',accountRole:'admin',accountType:'Admin',status:'active',email:'a@example.invalid'},
          {id:'DR-052',userId:'synthetic-doctor',name:'Ben Doctor',accountRole:'staff',accountType:'Doctor',status:'active',email:'b@example.invalid'}];
        const before=JSON.stringify(data.staff);renderAtWorkspaceTop();await document.fonts.ready;
        await new Promise(resolve=>setTimeout(resolve,100));document.documentElement.dataset.theme=theme;
        const table=document.querySelector('.accounts-table'),cells=[...table.querySelectorAll('.account-id-cell strong')],area=table.closest('.table-scroll');
        area.scrollIntoView({block:'center',behavior:'instant'});await new Promise(resolve=>setTimeout(resolve,150));
        return table.querySelectorAll('th').length===7&&!table.querySelector('.record-row-number')&&
          cells.map(cell=>cell.textContent).join('|')==='ADM-001|DR-001|STF-001'&&cells.map(cell=>cell.title).join('|')==='ADM-042|DR-052|STF-099'&&
          [...table.querySelectorAll('[data-staff-edit]')].map(button=>button.dataset.staffEdit).join('|')==='ADM-042|DR-052|STF-099'&&
          cells.every(cell=>cell.scrollWidth<=cell.clientWidth+1)&&document.documentElement.scrollWidth<=innerWidth&&JSON.stringify(data.staff)===before;
      },{theme});
      assert.equal(fits,true,'Reseeded Account ID column fits and preserves action targets: '+width+'/'+theme);
      fs.writeFileSync(path.join(output,'account-id-reseeding-'+width+'-'+theme+'.png'),(await win.webContents.capturePage()).toPNG());
    }
    safeWrite(1,'PASS: Grouped stock reports, daily/weekly/monthly results, cross-month visits, per-report Print/PDF, 24 report layouts, and synthetic PDF generation.\nQA output: '+output+'\n');
  }finally{if(!win.isDestroyed())win.destroy();}
}).then(()=>app.quit()).catch(error=>{safeWrite(2,String(error.stack||error)+'\n');app.exit(1);});
