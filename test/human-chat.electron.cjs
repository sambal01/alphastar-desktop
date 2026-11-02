"use strict";
const {app,BrowserWindow}=require('electron'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const {installTestLifecycle,safeWrite}=require('./electron-test-lifecycle.cjs');installTestLifecycle(app);app.disableHardwareAcceleration();
const output=path.join(__dirname,'../out/human-chat-qa');fs.mkdirSync(output,{recursive:true});
app.whenReady().then(async()=>{
  const win=new BrowserWindow({show:false,width:1366,height:768,webPreferences:{sandbox:true,contextIsolation:true,nodeIntegration:false,offscreen:true,backgroundThrottling:false,partition:'human-chat-test-'+process.pid}});
  win.webContents.session.webRequest.onBeforeRequest((details,done)=>done({cancel:!/^(file|data):/.test(details.url)}));
  const evaluate=(fn,arg)=>win.webContents.executeJavaScript('('+fn.toString()+')('+JSON.stringify(arg)+')');
  try{
    await win.loadFile(path.join(__dirname,'../src/index.html'));
    await evaluate(()=>{
      document.querySelector('#introSplash')?.remove();stopRealtimeSync();scheduleRealtimePoll=()=>{};ensureFirebaseSession=async()=>true;
      Object.assign(state,{screen:'app',role:'staff',page:'human-chat',firebase:{uid:'synthetic-staff',idToken:'synthetic-token',desktopTwoFactor:true},charts:[],chartMap:{},formDirty:false,tvDisplayOpen:false,subview:'list',search:''});
      Object.assign(data,{queue:[],appointments:[],patients:[],medicalRecords:[],notifications:[],auditLogs:[],staff:[],inventory:[],transactions:[],schedules:[],profile:{name:'Synthetic Staff'}});
      window.__conversation={id:'a'.repeat(64),provider:'alphastar',source:'website',visitorName:'Synthetic <Visitor>',visitorEmail:'synthetic@example.test',status:'active',updatedAt:'2026-11-02T05:00:00Z',messages:[{id:'1'.repeat(64),sender:'visitor',text:'<script>private synthetic text</script>',time:'2026-11-02T05:00:00Z'},{id:'2'.repeat(64),sender:'staff',name:'Synthetic Staff',text:'We can help.',time:'2026-11-02T05:01:00Z'}]};
      AlphaFirebase.humanChats=async()=>({configured:true,conversations:[window.__conversation]});AlphaFirebase.humanChat=async()=>({conversation:window.__conversation});window.__sends=[];AlphaFirebase.humanChatSend=async(token,id,text,clientId)=>{window.__sends.push({id,text,clientId});const message={id:'3'.repeat(64),sender:'staff',text,time:'2026-11-02T05:02:00Z'};window.__conversation.messages.push(message);return {message};};
      render();
    });
    await new Promise(resolve=>setTimeout(resolve,250));
    await evaluate(()=>document.querySelector('[data-human-open]').click());await new Promise(resolve=>setTimeout(resolve,100));
    for(const [width,height,theme] of [[1366,768,'light'],[1024,768,'dark'],[860,620,'light']]){
      win.setContentSize(width,height);
      const result=await evaluate(theme=>{
        document.documentElement.dataset.theme=theme;
        const root=document.querySelector('.human-chat-workspace'),detail=root.querySelector('.human-chat-detail');
        return {fits:root.scrollWidth<=root.clientWidth+1&&document.documentElement.scrollWidth<=innerWidth+1,name:detail.textContent.includes('Synthetic <Visitor>'),email:detail.textContent.includes('synthetic@example.test'),messages:detail.querySelectorAll('.human-chat-message').length,escaped:!detail.querySelector('script'),human:!!document.querySelector('[data-nav="human-chat"]'),replyBox:!!detail.querySelector('textarea'),noTawk:!root.querySelector('[data-human-agent]')};
      },theme);
      assert.deepEqual(result,{fits:true,name:true,email:true,messages:2,escaped:true,human:true,replyBox:true,noTawk:true});
      await new Promise(resolve=>setTimeout(resolve,120));await new Promise(resolve=>{win.webContents.once('paint',resolve);win.webContents.invalidate();});fs.writeFileSync(path.join(output,width+'-'+theme+'.png'),(await win.webContents.capturePage(undefined,{stayHidden:true})).toPNG());
    }
    await evaluate(()=>{const field=document.querySelector('.human-chat-composer textarea');field.value='Synthetic desktop reply';field.dispatchEvent(new Event('input',{bubbles:true}));document.querySelector('[data-human-refresh]').click();});await new Promise(resolve=>setTimeout(resolve,100));
    assert.equal(await evaluate(()=>document.querySelector('.human-chat-composer textarea').value),'Synthetic desktop reply');
    await evaluate(()=>document.querySelector('.human-chat-composer').requestSubmit());await new Promise(resolve=>setTimeout(resolve,100));
    assert.equal(await evaluate(()=>window.__sends.length),1);assert.equal(await evaluate(()=>document.querySelectorAll('.human-chat-message').length),3);
    const routed=await evaluate(()=>{
      data.notifications=[{id:'synthetic-chat-alert',type:'human_chat',referenceType:'humanChats',referenceId:window.__conversation.id,title:'Human chat request',message:'A visitor needs assistance.',isRead:false}];
      showNotifications();state.notificationDetailId='synthetic-chat-alert';refreshNotificationsModal();
      const button=modalRoot.querySelector('[data-notification-open-record]');const label=button.textContent;button.click();
      return {label,page:state.page,id:state.humanChatId,closed:!notificationModalIsOpen()};
    });
    assert.deepEqual(routed,{label:'Open this Chat',page:'human-chat',id:'a'.repeat(64),closed:true});
    await evaluate(()=>{AlphaHumanChat.reset();resetWorkspaceNavigation();state.firebase=null;stopRealtimeSync();});
    safeWrite(1,'PASS: Native Human Chat inbox, escaped messages, working reply box, draft preservation, notification deep link and three responsive/theme layouts. No external requests.\n');
  }finally{win.destroy();}
}).then(()=>app.quit()).catch(error=>{safeWrite(2,String(error.stack||error)+'\n');app.exit(1);});
