"use strict";
const { app, BrowserWindow } = require("electron"), assert = require("node:assert/strict"), fs = require("node:fs"), path = require("node:path");
const { installTestLifecycle, safeWrite } = require("./electron-test-lifecycle.cjs");
installTestLifecycle(app); app.disableHardwareAcceleration();
const output = path.join(__dirname,"../out/home-appointment-manage-qa"); fs.mkdirSync(output,{recursive:true});
app.whenReady().then(async()=>{
  const win = new BrowserWindow({show:false,width:1280,height:900,webPreferences:{sandbox:true,contextIsolation:true,nodeIntegration:false,backgroundThrottling:false,offscreen:true,partition:'home-manage-offline-'+process.pid}});
  win.webContents.session.webRequest.onBeforeRequest((details,done)=>done({cancel:!/^(file|data):/.test(details.url)}));
  const evaluate=(fn,value)=>win.webContents.executeJavaScript('('+fn.toString()+')('+JSON.stringify(value)+')');
  try {
    await win.loadFile(path.join(__dirname,'../src/index.html'));
    await win.webContents.insertCSS('*,*::before,*::after{transition:none!important;animation:none!important}');
    await evaluate(()=>{
      document.querySelector('#introSplash')?.remove(); stopRealtimeSync(); scheduleRealtimePoll=()=>{};
      ensureFirebaseSession=async()=>{}; renewSecureDesktopSession=async()=>{}; loadFirebaseData=async()=>false;
      saveLocalData=()=>{};
      window.__notices=[]; toast=(...args)=>window.__notices.push(args);
      window.__prepare=(status='pending',extras={})=>{
        if(state.appointmentContact) closeAppointmentContact();
        if(state.appointmentAction) cancelHomeAppointmentAction({force:true}); closeModal();
        Object.assign(state,{screen:'app',page:'appointments',role:'staff',appointmentView:'mobile',appointmentListView:'ongoing',appointmentServiceFilter:'all',appointmentDateMode:'all',appointmentStatusFilter:'all',appointmentDoctorFilter:'all',search:'',filter:'all',subview:'list',formDirty:false,charts:[],chartMap:{},pendingRemoteData:null,syncGeneration:1,firebase:{uid:'synthetic-staff',idToken:'synthetic-token',expiresAt:Date.now()+3600000}});
        Object.assign(data,{patients:[],queue:[],services:[],appointments:[],medicalRecords:[],inventory:[],staff:[],schedules:[],transactions:[],auditLogs:[],notifications:[],profile:{name:'Synthetic Staff'}});
        const row={id:'synthetic-home',recordKey:'synthetic-home',appointmentNumber:'APT-SYNTHETIC',userId:'synthetic-patient',patientName:'Synthetic Patient',serviceName:'Vaccination Services',bookingSource:'mobile',visitType:'home_service',status,date:'2027-02-10',scheduledAt:'2027-02-10T07:00:00+08:00',startTime:'07:00',endTime:'08:00',updatedAt:'2026-10-25T01:00:00Z',...extras};
        data.appointments=[row]; window.__remote={...row}; window.__writes=[]; window.__notices=[]; window.__mode='success'; window.__override={};
        render(); appointmentDetailsDialog(row.id); window.__original=document.querySelector('.home-appointment-manage-modal');
      };
      AlphaFirebase.getLiveAppointment=async()=>({...window.__remote});
      AlphaFirebase.loadBookingSlots=async()=>({slots:[{id:'slot-test',startTime:'08:00',endTime:'09:00',status:'available',remaining:1},{id:'full',startTime:'09:00',endTime:'10:00',status:'full',remaining:0}]});
      const write=async(token,id,input,schedule=false)=>{
        window.__writes.push({token,id,input,schedule});
        if(window.__mode==='pending') await new Promise(resolve=>{window.__finish=resolve;});
        if(window.__mode==='failure') throw Error('Synthetic save unavailable');
        if(window.__mode==='missing') return {ok:true};
        const saved={...window.__remote,id:'legacy-embedded-id',status:schedule?'scheduled':input.status,updatedAt:'2026-10-25T02:00:00Z',...(schedule?{scheduledAt:input.scheduledAt,appointmentDate:input.scheduledAt.slice(0,10)}:{}),...window.__override};
        delete saved.requestedScheduledAt;
        window.__remote={...saved,id,recordKey:id}; return {ok:true,appointment:saved};
      };
      AlphaFirebase.updateAppointmentDecision=(...args)=>write(...args);
      AlphaFirebase.rescheduleAppointment=(...args)=>write(...args,true);
      AlphaFirebase.sendAppointmentUpdate=async(token,id,input)=>{ const result=await write(token,id,{...input,status:window.__remote.status}); result.appointment.staffUpdate=input.message; return result; };
      window.__prepare();
    });
    const checks=await evaluate(async()=>{
      let count=0;const check=(ok,message)=>{if(!ok)throw Error(message);count++;};
      const settle=()=>new Promise(resolve=>setTimeout(resolve,80));
      const modal=()=>document.querySelector('.home-appointment-manage-modal'), same=()=>modal()===window.__original;
      const action=type=>{const button=modal().querySelector(`[data-home-appointment-action="${type}"]`);if(!button)throw Error('Missing action '+type+': '+modal().querySelector('.modal-footer').textContent);button.click();};
      const cancel=()=>{const button=document.querySelector('[data-home-appointment-action-cancel]');if(!button)throw Error('Missing cancel '+JSON.stringify(state.appointmentAction));button.click();};
      const confirm=async()=>{const button=document.querySelector('[data-home-appointment-action-confirm]');if(!button)throw Error('Missing confirm for '+state.appointmentAction?.type);button.click();await settle();};
      const status=()=>appointmentStatus(data.appointments[0]);await settle();
      check(modal().querySelector('.modal-close')&&getComputedStyle(modal().querySelector('.modal-close')).backgroundColor==='rgba(0, 0, 0, 0)','Transparent close button');
      check(!modal().querySelector('[data-appointment-history]')&&!/Start Service|Check In/.test(modal().textContent),'No home History, Start Service or Check In');
      check(document.querySelector('[data-appointment-view]').textContent==='Manage','Ongoing rows use Manage');
      for(const type of ['approve','cancel','reschedule']){
        action(type);await settle();
        check(same()&&modal().querySelector('[role="alertdialog"]')&&modal().querySelector('.modal-body').inert,type+' is nested inside same Manage');
        check(document.activeElement.matches('[data-home-appointment-action-cancel]'),'Safe initial Cancel focus');
        cancel();check(same()&&!state.appointmentAction&&status()==='pending'&&!window.__writes.length,'Cancel preserves parent and status');
      }
      action('approve');document.activeElement.dispatchEvent(new KeyboardEvent('keydown',{key:'Escape',bubbles:true}));check(same()&&!state.appointmentAction,'Escape cancels only nested dialog');
      action('approve');modal().querySelector('.appointment-action-layer').click();check(same()&&!state.appointmentAction,'Nested backdrop keeps parent');
      action('approve');closeModal();check(same()&&!state.appointmentAction,'Generic close preserves parent');
      action('approve');await confirm();
      check(same()&&!state.appointmentAction&&status()==='scheduled'&&!!modal().querySelector('[data-home-appointment-action="complete"]'),'Approve refreshes same Manage to Complete Appointment');
      check(modal().textContent.includes('Approved')&&document.querySelector('.appointments-table tbody').textContent.includes('Approved'),'Approved is consistent in detail and list');
      check(data.appointments.length===1&&data.appointments[0].id==='synthetic-home'&&!data.queue.length,'Canonical ID retained; no queue/duplicate');
      action('complete');cancel();check(same()&&status()==='scheduled'&&window.__writes.length===1,'Cancel Complete keeps Approved');
      action('complete');await confirm();check(same()&&status()==='completed'&&!modal().querySelector('[data-home-appointment-action]'),'Completion stays in parent and removes further actions');
      check(!document.querySelector('[data-appointment-view="synthetic-home"]'),'Completed booking leaves ongoing');
      state.appointmentListView='history';render();check(document.querySelector('[data-appointment-view="synthetic-home"]')?.textContent==='View','Completed record remains in Home Service History');
      for(const legacy of ['checked_in','in_progress']){window.__prepare(legacy);await settle();action('complete');await confirm();check(same()&&status()==='completed','Legacy '+legacy+' can complete without Start Service');}
      window.__prepare();await settle();action('cancel');document.querySelector('#homeAppointmentReason').value='Synthetic reason';await confirm();check(same()&&status()==='cancelled'&&window.__writes[0].input.reason==='Synthetic reason','Cancellation keeps record and reason');
      window.__prepare();await settle();window.__mode='failure';action('approve');await confirm();
      check(same()&&status()==='pending'&&!!modal().querySelector('.queue-action-error'),'Failure leaves status and nested dialog');
      check(getComputedStyle(modal().querySelector('.queue-action-error')).color==='rgb(180, 35, 24)','Failure is red inline');
      window.__mode='success';await confirm();check(same()&&status()==='scheduled','Retry succeeds in same Manage');
      for(const invalid of ['missing','wrong-status','wrong-patient','wrong-record']){
        window.__prepare();await settle();window.__mode=invalid==='missing'?'missing':'success';
        if(invalid==='wrong-status')window.__override={status:'pending'};
        if(invalid==='wrong-patient')window.__override={userId:'another-patient'};
        if(invalid==='wrong-record')window.__override={id:'other',recordKey:'other',appointmentNumber:'APT-OTHER'};
        action('approve');await confirm();check(state.appointmentAction&&status()==='pending'&&!window.__notices.length,invalid+' response never invents success');
      }
      window.__prepare();await settle();action('approve');window.__remote.status='approved';await confirm();
      check(!window.__writes.length&&!!modal().querySelector('.queue-action-error'),'Fresh status change prevents stale write');cancel();check(same()&&status()==='scheduled'&&!!modal().querySelector('[data-home-appointment-action="complete"]'),'Cancel refreshes latest saved status');
      window.__prepare();await settle();window.__mode='pending';action('approve');const first=submitHomeAppointmentAction();await settle();const second=await submitHomeAppointmentAction();
      check(second===false&&window.__writes.length===1&&[...modal().querySelectorAll('.appointment-action-layer button')].every(button=>button.disabled),'Duplicate save suppressed and busy controls disabled');
      closeModal();check(same()&&!!state.appointmentAction,'Busy save cannot dismiss');window.__finish();await first;check(same()&&status()==='scheduled','Busy save completes in place');
      for(const kind of ['owner','generation','logout','replacement','role']){
        window.__prepare();await settle();window.__mode='pending';action('approve');const pending=submitHomeAppointmentAction();await settle();
        if(kind==='owner')state.firebase.uid='other-staff';if(kind==='generation')state.syncGeneration++;if(kind==='logout'){state.screen='login';state.firebase=null;}if(kind==='replacement')showModal({title:'Other dialog',body:'Synthetic replacement'});if(kind==='role')state.role='patient';
        window.__finish();await pending;check(status()==='pending'&&!window.__notices.length,kind+' discards obsolete reply');
      }
      window.__prepare('reschedule_requested',{requestedScheduledAt:'2027-02-11T08:00:00+08:00'});await settle();action('approve');await confirm();
      check(same()&&status()==='scheduled'&&window.__writes[0].schedule&&window.__writes[0].input.scheduledAt==='2027-02-11T08:00:00+08:00','Approve requested time uses schedule API');
      window.__prepare('reschedule_requested');await settle();action('approve');await confirm();check(state.appointmentAction&&!!modal().querySelector('.queue-action-error')&&!window.__writes.length,'Missing requested time blocks approval');
      window.__prepare();await settle();action('reschedule');await settle();
      check([...document.querySelector('#newSlot').options].some(option=>option.disabled&&option.textContent.includes('Fully booked')),'Full reschedule time disabled');
      document.querySelector('#newDate').value='2027-02-12';document.querySelector('#newSlot').value='slot-test|08:00|09:00';await confirm();
      check(same()&&window.__writes[0].schedule&&window.__writes[0].input.scheduledAt==='2027-02-12T00:00:00.000Z','Manual nested reschedule saves selected PH time');
      window.__prepare();await settle();action('cancel');document.querySelector('[data-home-appointment-action-confirm]').focus();
      document.activeElement.dispatchEvent(new KeyboardEvent('keydown',{key:'Tab',bubbles:true,cancelable:true}));check(document.activeElement.id==='homeAppointmentReason','Tab wraps inside all nested controls');
      document.activeElement.dispatchEvent(new KeyboardEvent('keydown',{key:'Tab',shiftKey:true,bubbles:true,cancelable:true}));check(document.activeElement.matches('[data-home-appointment-action-confirm]'),'Shift Tab wraps backward');
      cancel();modal().querySelector('.home-appointment-cancel').click();check(!modal()&&!state.appointmentDetailView,'Parent Cancel closes after confirmation dismissed');
      for(const role of ['admin','staff']) for(const finalStatus of ['completed','cancelled','expired','no_show']){
        window.__prepare(finalStatus,{completedAt:finalStatus==='completed'?'2027-02-10T00:45:00Z':undefined});state.role=role;closeModal();state.appointmentListView='history';render();await settle();
        const before=JSON.stringify(data.appointments), view=document.querySelector('[data-appointment-view="synthetic-home"]');
        check(view?.dataset.appointmentReadOnly==='true',role+' '+finalStatus+' row is explicitly read-only');view.click();await settle();
        check(modal().classList.contains('appointment-manage-modal')&&modal().classList.contains('appointment-history-detail-modal'),role+' '+finalStatus+' history uses shared Queue Manage style');
        check(!modal().querySelector('[data-home-appointment-action],[data-appointment-status],[data-appointment-history]')&&modal().querySelector('.modal-footer').textContent.trim().replace(/\s+/g,' ')==='ContactExport PDFCancel',role+' '+finalStatus+' footer retains read-only Contact/PDF/Cancel');
        check(state.appointmentDetailView.readOnly&&beginHomeAppointmentAction('synthetic-home','complete')===false&&!window.__writes.length,role+' '+finalStatus+' cannot mutate through Manage controller');
        check(modal().textContent.includes('History record')&&modal().textContent.includes('HOME SERVICE HISTORY'),role+' '+finalStatus+' record heading is clear');
        check(getComputedStyle(modal().querySelector('.modal-close'),'::before').content.includes('×'),role+' '+finalStatus+' close X renders without icon CDN');
        modal().querySelector('.home-appointment-cancel').click();check(!modal()&&JSON.stringify(data.appointments)===before,role+' '+finalStatus+' Cancel leaves record unchanged');
      }
      window.__prepare('scheduled');await settle();appointmentDetailsDialog('synthetic-home',{readOnly:true});
      check(beginHomeAppointmentAction('synthetic-home','complete')===false,'History stays read-only');
      window.__prepare('scheduled',{appointmentDate:bookingScheduleToday(),date:bookingScheduleToday(),scheduledAt:bookingScheduleToday()+'T07:00:00+08:00',homeServiceAddress:'Synthetic visit address',contactNumber:'09000000000',phone:'09000000000'});await settle();
      check(modal().textContent.includes('Synthetic visit address')&&modal().querySelector('a[href="tel:09000000000"]'),'Saved address and manual phone link are visible');
      action('on_the_way');await settle();check(modal().querySelector('.appointment-action-confirmation').textContent.includes('departing'),'Departure needs explicit confirmation');await confirm();
      check(status()==='on_the_way'&&same(),'On the Way saves without replacing Manage');
      const beforeDraft=window.__writes.length;
      action('update');await settle();
      const generated=document.querySelector('#homeAppointmentReason').value;
      check(generated.includes('Synthetic Patient')&&generated.includes('Vaccination Services')&&generated.includes('APT-SYNTHETIC'),'Update opens with a patient-specific generated draft');
      check(generated.includes('Our staff is on the way')&&generated.length<=500,'Draft uses actual saved departure status and fits update limit');
      check(window.__writes.length===beforeDraft,'Generating a draft never sends it automatically');
      cancel();check(window.__writes.length===beforeDraft,'Cancelling the draft sends nothing');
      action('update');await settle();check(document.querySelector('#homeAppointmentReason').value===generated,'Reopening generates the saved appointment draft');
      document.querySelector('#homeAppointmentReason').value='';await confirm();
      check(window.__writes.length===beforeDraft&&document.querySelector('#homeAppointmentReason').value==='','An empty edited message stays empty and cannot send');
      document.querySelector('#homeAppointmentReason').value='Synthetic delay: traffic.';window.__mode='failure';await confirm();
      check(!!state.appointmentAction&&document.querySelector('#homeAppointmentReason').value==='Synthetic delay: traffic.','A failed send preserves staff edits instead of regenerating them');
      window.__mode='success';await confirm();
      check(same()&&status()==='on_the_way'&&data.appointments[0].staffUpdate==='Synthetic delay: traffic.','Delay update appears in details without changing status');
      check(window.__writes.at(-1).input.message==='Synthetic delay: traffic.'&&window.__writes.at(-1).id==='synthetic-home','Only the reviewed message is sent to the canonical appointment');
      window.__prepare('scheduled');await settle();appointmentDetailsDialog('synthetic-home',{readOnly:true});
      check(beginHomeAppointmentAction('synthetic-home','complete')===false&&!modal().querySelector('[data-home-appointment-action]'),'Explicitly read-only legacy details cannot complete');
      window.__prepare('completed');await settle();closeModal();appointmentDetailsDialog('synthetic-home');
      document.querySelector('.modal-close').click();check(!modal()&&!state.appointmentDetailView,'History X closes and clears view state');
      for(const role of ['admin','staff'])for(const finalStatus of ['scheduled','completed','cancelled','expired']){
        window.__prepare(finalStatus,{email:'synthetic.contact@example.invalid',phone:'+00 000 000 0000',notes:'Synthetic contact notes'});state.role=role;await settle();
        const before=JSON.stringify(data.appointments),view=state.appointmentDetailView;
        const open=()=>modal().querySelector('[data-contact-patient]').click();
        const contact=()=>modal().querySelector('.appointment-contact-layer');
        open();check(same()&&contact()?.querySelector('[role="dialog"][aria-modal="true"]')&&modal().querySelector('.modal-body').inert,role+' '+finalStatus+' Contact is inside original Manage');
        check(contact().textContent.includes('synthetic.contact@example.invalid')&&contact().querySelector('a[href^="tel:"]')&&contact().querySelector('a[href^="mailto:"]'),'Contact retains available phone/email');
        check(document.activeElement.matches('.queue-action-confirm-buttons [data-appointment-contact-close]')&&!contact().querySelector('i,svg'),'Contact starts on plain Close');
        check(beginHomeAppointmentAction('synthetic-home','approve')===false,'Cannot open another action over Contact');
        const originalLayer=contact();render();check(same()&&contact()===originalLayer&&state.appointmentDetailView===view,'Background render preserves Contact and parent');
        const last=contact().querySelector('a[href^="mailto:"]');last.focus();last.dispatchEvent(new KeyboardEvent('keydown',{key:'Tab',bubbles:true,cancelable:true}));
        check(document.activeElement.matches('.appointment-contact-header [data-appointment-contact-close]'),'Contact Tab wraps to X');
        document.activeElement.dispatchEvent(new KeyboardEvent('keydown',{key:'Tab',shiftKey:true,bubbles:true,cancelable:true}));check(document.activeElement===last,'Contact Shift Tab includes links');
        for(const close of ['button','x','escape','backdrop','parent-backdrop','generic']){
          if(!contact())open();
          if(close==='button')contact().querySelector('.queue-action-confirm-buttons button').click();
          if(close==='x')contact().querySelector('.appointment-contact-header button').click();
          if(close==='escape')document.activeElement.dispatchEvent(new KeyboardEvent('keydown',{key:'Escape',bubbles:true,cancelable:true}));
          if(close==='backdrop')contact().click();
          if(close==='parent-backdrop')document.querySelector('[data-modal-backdrop]').click();
          if(close==='generic')closeModal();
          check(same()&&!state.appointmentContact&&!contact()&&!modal().querySelector('.modal-body').inert&&modal().getAttribute('aria-modal')==='true',close+' closes only Contact');
          check(document.activeElement.matches('[data-contact-patient]')&&state.appointmentDetailView===view&&JSON.stringify(data.appointments)===before&&!window.__writes.length,'Contact restores focus, same view and unchanged record');
        }
        check(finalStatus==='scheduled'||state.appointmentDetailView.readOnly&&!modal().querySelector('[data-home-appointment-action]'),'History stays read-only after Contact');
      }
      window.__prepare('scheduled');await settle();modal().querySelector('[data-contact-patient]').click();
      check(!modal().querySelector('.appointment-contact-layer a')&&modal().querySelector('.appointment-contact-layer').textContent.includes('No phone saved'),'Missing contacts never produce Call/Email links');closeAppointmentContact();
      action('complete');check(contactPatientDialog('synthetic-home')===false&&!!state.appointmentAction&&!state.appointmentContact,'Contact does not replace active confirmation');cancel();
      modal().querySelector('[data-contact-patient]').click();data.appointments[0].status='completed';render();
      check(!!state.appointmentContact,'Background update does not dismiss Contact');closeAppointmentContact();check(same()&&state.appointmentDetailView.readOnly&&!modal().querySelector('[data-home-appointment-action]'),'Closing Contact refreshes parent to saved terminal state');
      for(const kind of ['owner','generation','logout','replacement','role']){
        window.__prepare('scheduled');await settle();modal().querySelector('[data-contact-patient]').click();
        if(kind==='owner')state.firebase.uid='other-staff';if(kind==='generation')state.syncGeneration++;if(kind==='logout'){state.screen='login';state.firebase=null;}if(kind==='role')state.role='patient';
        if(kind==='replacement')showModal({title:'Other dialog',body:'Synthetic replacement'});
        if(kind==='owner'||kind==='generation')render();else closeAppointmentContact();
        check(!state.appointmentContact&&!modal(),kind+' cannot restore old Contact or patient details');
        if(kind==='replacement')check(document.querySelector('.modal-body')?.textContent==='Synthetic replacement','Late Contact close never dismisses replacement');
      }
      window.__prepare();await settle();closeModal();data.appointments[0].bookingSource='desktop';delete data.appointments[0].visitType;
      contactPatientDialog('synthetic-home');check(!document.querySelector('.appointment-contact-layer')&&document.querySelector('#activeModalTitle')?.textContent==='Contact Synthetic Patient','Standalone legacy Contact still works');closeModal();
      return count;
    });
    assert.ok(checks>=40);
    for(const width of [1280,860,390])for(const theme of ['light','dark']){
      win.setContentSize(width,900);
      const fits=await evaluate(async({theme})=>{
        window.__prepare('approved');document.documentElement.dataset.theme=theme;await new Promise(resolve=>setTimeout(resolve,90));
        const modal=document.querySelector('.home-appointment-manage-modal'),footer=modal.querySelector('.modal-footer'),m=modal.getBoundingClientRect(),f=footer.getBoundingClientRect();
        const parent=m.left>=0&&m.right<=innerWidth&&m.top>=0&&m.bottom<=innerHeight&&f.bottom<=m.bottom&&footer.scrollWidth<=footer.clientWidth;
        modal.querySelector('[data-home-appointment-action="complete"]').click();await document.fonts.ready;
        const nested=modal.querySelector('.appointment-action-confirmation'),b=nested.getBoundingClientRect();
        return parent&&b.left>=m.left&&b.right<=m.right&&b.top>=m.top&&b.bottom<=m.bottom&&nested.scrollWidth<=nested.clientWidth&&!nested.querySelector('i,svg');
      },{theme});
      assert.equal(fits,true,'Nested and parent fit '+width+' '+theme);
      await new Promise(resolve=>setTimeout(resolve,160));
      await new Promise(resolve=>{win.webContents.once('paint',resolve);win.webContents.invalidate();});
      fs.writeFileSync(path.join(output,'complete-'+width+'-'+theme+'.png'),(await win.webContents.capturePage(undefined,{stayHidden:true,stayAwake:true})).toPNG());
    }
    for(const width of [1280,846,390])for(const theme of ['light','dark']){
      win.setContentSize(width,width===846?610:900);
      const fits=await evaluate(async({theme})=>{
        window.__prepare('completed',{patientName:'Synthetic History Patient',email:'synthetic.history.patient@example.invalid',phone:'Synthetic contact',completedAt:'2027-02-10T00:45:00Z',notes:'Synthetic historical notes'});
        closeModal();state.appointmentListView='history';render();document.documentElement.dataset.theme=theme;
        document.querySelector('[data-appointment-view="synthetic-home"]').click();await document.fonts.ready;await new Promise(resolve=>setTimeout(resolve,120));
        const modal=document.querySelector('.appointment-history-detail-modal'),m=modal.getBoundingClientRect(),footer=modal.querySelector('.modal-footer'),f=footer.getBoundingClientRect(),body=modal.querySelector('.modal-body');
        const buttons=[...footer.querySelectorAll('button')];
        const geometry=m.left>=0&&m.right<=innerWidth&&m.top>=0&&m.bottom<=innerHeight&&body.scrollWidth<=body.clientWidth&&f.bottom<=m.bottom&&buttons.every(button=>{const b=button.getBoundingClientRect();return b.left>=m.left&&b.right<=m.right&&button.scrollWidth<=button.clientWidth;});
        const lined=[...modal.querySelectorAll('.info-block')].every(panel=>getComputedStyle(panel).borderTopWidth==='1px'&&getComputedStyle(panel.querySelector('h4')).borderBottomWidth==='1px');
        const transparent=getComputedStyle(modal.querySelector('.modal-close')).backgroundColor==='rgba(0, 0, 0, 0)';
        return geometry&&lined&&transparent&&!footer.querySelector('i,svg')&&!modal.querySelector('[data-home-appointment-action]');
      },{theme});
      assert.equal(fits,true,'History popup fits and matches lined Queue Manage '+width+' '+theme);
      await new Promise(resolve=>{win.webContents.once('paint',resolve);win.webContents.invalidate();});
      fs.writeFileSync(path.join(output,'history-'+width+'-'+theme+'.png'),(await win.webContents.capturePage(undefined,{stayHidden:true,stayAwake:true})).toPNG());
    }
    for(const status of ['scheduled','completed'])for(const width of [1280,846,390])for(const theme of ['light','dark']){
      win.setContentSize(width,width===846?610:900);
      const fits=await evaluate(async({theme,status})=>{
        window.__prepare(status,{patientName:'Synthetic Contact Patient',email:'synthetic.long.contact.address@example.invalid',phone:'+00 000 000 0000',notes:'Synthetic contact details. '.repeat(14)});state.theme=theme;document.documentElement.dataset.theme=theme;
        await new Promise(resolve=>setTimeout(resolve,90));document.querySelector('[data-contact-patient]').click();await document.fonts.ready;
        const parent=document.querySelector('.appointment-manage-modal'),nested=parent.querySelector('.appointment-contact-confirmation'),p=parent.getBoundingClientRect(),n=nested.getBoundingClientRect();
        const list=nested.querySelector('.info-list');list.scrollTop=list.scrollHeight;
        const buttons=[...nested.querySelectorAll('.queue-action-confirm-buttons button,.queue-action-confirm-buttons a')];
        return document.documentElement.dataset.theme===theme&&n.left>=p.left&&n.right<=p.right&&n.top>=p.top&&n.bottom<=p.bottom&&nested.scrollWidth<=nested.clientWidth&&list.scrollWidth<=list.clientWidth&&buttons.every(button=>{const b=button.getBoundingClientRect();return b.left>=n.left&&b.right<=n.right&&b.top>=n.top&&b.bottom<=n.bottom;});
      },{theme,status});
      assert.equal(fits,true,'Contact fits inside '+status+' details '+width+' '+theme);
      await new Promise(resolve=>setTimeout(resolve,180));
      assert.equal(await evaluate(()=>!!document.querySelector('.appointment-contact-layer [role="dialog"]')),true,'Contact remains open before capture');
      // Drain pending offscreen frames after resize/theme changes before capturing this dialog.
      for(let frame=0;frame<3;frame++){
        await new Promise(resolve=>{win.webContents.once('paint',resolve);win.webContents.invalidate();});
        await new Promise(resolve=>setTimeout(resolve,80));
      }
      fs.writeFileSync(path.join(output,'contact-'+status+'-'+width+'-'+theme+'.png'),(await win.webContents.capturePage(undefined,{stayHidden:true,stayAwake:true})).toPNG());
    }
    await evaluate(()=>{closeAppointmentContact();cancelHomeAppointmentAction({force:true});closeModal();state.firebase=null;stopRealtimeSync();clearTimeout(formDraftSaveTimer);resetTvExitControls();});
    safeWrite(1,'PASS: '+checks+' ongoing/history Manage and Contact workflow checks and 24 responsive/theme checks. History stays read-only; offline synthetic data only.\nQA output: '+output+'\n');
  }finally{if(!win.isDestroyed())win.destroy();}
}).then(()=>app.quit()).catch(error=>{safeWrite(2,String(error.stack||error)+'\n');app.exit(1);});
