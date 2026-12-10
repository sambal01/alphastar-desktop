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
      const nativeNow=Date.now;window.__chatNow=Date.now();Date.now=()=>window.__chatNow;
      const nativeInterval=window.setInterval.bind(window);
      window.setInterval=(callback,delay,...args)=>{if(delay===2000){window.__chatTick=()=>{window.__chatNow+=3000;callback(...args);};return 2147483000;}return nativeInterval(callback,delay,...args);};
      window.__restoreChatClock=()=>{Date.now=nativeNow;window.setInterval=nativeInterval;};
      Object.assign(state,{screen:'app',role:'staff',page:'dashboard',firebase:{uid:'synthetic-staff',idToken:'synthetic-token',desktopTwoFactor:true},charts:[],chartMap:{},formDirty:false,tvDisplayOpen:false,subview:'list',search:''});
      Object.assign(data,{queue:[],appointments:[],patients:[],medicalRecords:[],notifications:[],auditLogs:[],staff:[],inventory:[],transactions:[],schedules:[],profile:{name:'Synthetic Staff'}});
      window.__conversation={id:'a'.repeat(64),provider:'alphastar',source:'website',visitorName:'Synthetic <Visitor>',visitorEmail:'synthetic@example.test',status:'connected',cycle:1,canReply:true,canEnd:true,visitorSequence:1,unread:true,updatedAt:'2026-11-02T05:00:00Z',messages:[{id:'1'.repeat(64),sender:'visitor',text:'<script>private synthetic text</script>',time:'2026-11-02T05:00:00Z'},{id:'2'.repeat(64),sender:'staff',name:'Synthetic Staff',text:'We can help.',time:'2026-11-02T05:01:00Z'}]};
      AlphaFirebase.humanChats=async()=>({configured:true,conversations:[window.__conversation]});AlphaFirebase.humanChat=async()=>({conversation:window.__conversation});window.__sends=[];AlphaFirebase.humanChatSend=async(token,id,text,clientId)=>{window.__sends.push({id,text,clientId});const message={id:'3'.repeat(64),sender:'staff',name:'Server Saved Staff',staffRole:'staff',text,time:'2026-11-02T05:02:00Z'};window.__conversation.messages.push(message);return {message};};
      document.hasFocus=()=>true;
      window.__navUnread=[];
      AlphaFirebase.humanChatRead=async()=>{window.__navUnread=[];return {ok:true};};
      AlphaFirebase.humanChatUnread=async()=>({unread:window.__navUnread});
      window.__typing=[];AlphaFirebase.humanChatTyping=async(_token,id,body)=>{window.__typing.push({id,...body});return {ok:true};};
      render();
    });
    await new Promise(resolve=>setTimeout(resolve,250));
    assert.equal(await evaluate(()=>document.querySelector('[data-nav="human-chat"] [data-human-nav-unread]')),null);
    await evaluate(()=>{window.__navUnread=[{id:window.__conversation.id,sequence:1,history:false}];handleRealtimeChange(['humanChats']);});
    await new Promise(resolve=>setTimeout(resolve,100));
    assert.equal(await evaluate(()=>document.querySelector('[data-nav="human-chat"] [data-human-nav-unread]')),null);
    assert.equal(await evaluate(()=>state.page),'dashboard');
    await evaluate(async()=>{
      const check=(condition,message)=>{if(!condition)throw Error(message);};
      const navigate=page=>document.querySelector(`[data-nav="${page}"]`).click();
      const progress=()=>document.querySelector('.topbar [data-desktop-workspace-loading]');
      const originalInbox=AlphaFirebase.humanChats;
      let requests=0, finish;
      AlphaFirebase.humanChats=()=>new Promise(resolve=>{requests++;finish=resolve;});
      const waitForRequest=async()=>{
        for(let i=0;i<40&&!finish;i++)await new Promise(resolve=>setTimeout(resolve,5));
        check(finish,'Opening Chat Support refreshes its inbox');
      };
      const settle=async()=>{
        const resolve=finish;finish=null;
        resolve({conversations:[window.__conversation]});
        await new Promise(resolve=>setTimeout(resolve,0));
      };
      navigate('human-chat');await waitForRequest();
      check(!progress().hidden&&progress().getBoundingClientRect().height>0,'First inbox load shows the line under the top bar');
      await settle();check(progress().hidden,'The line clears when the first inbox load ends');

      navigate('dashboard');navigate('human-chat');await waitForRequest();
      check(!progress().hidden,'Reopening a previously loaded inbox also shows the top line');
      navigate('dashboard');
      check(progress().hidden,'Leaving Chat Support clears its line');
      navigate('human-chat');
      check(!progress().hidden&&requests===2,'Reentry shows progress for the existing inbox request');
      await settle();check(progress().hidden,'The line clears after the reopened inbox finishes');
      AlphaFirebase.humanChats=originalInbox;
    });
    await evaluate(()=>document.querySelector('[data-human-open]').click());await new Promise(resolve=>setTimeout(resolve,100));
    assert.equal(await evaluate(()=>document.querySelector('.page-heading h1').textContent),'Current chats');
    assert.equal(await evaluate(()=>document.querySelector('.human-chat-toolbar h2')),null);
    assert.equal(await evaluate(()=>document.querySelector('[data-nav="human-chat"] [data-human-nav-unread]')),null);
    for(const [width,height,theme] of [[1366,768,'light'],[1024,768,'dark'],[860,620,'light']]){
      win.setContentSize(width,height);
      await new Promise(resolve=>setTimeout(resolve,350));
      const result=await evaluate(theme=>{
        document.documentElement.dataset.theme=theme;
        const root=document.querySelector('.human-chat-workspace'),detail=root.querySelector('.human-chat-detail');
        return {fits:root.scrollWidth<=root.clientWidth+1&&document.documentElement.scrollWidth<=innerWidth+1,name:detail.querySelector('h2').textContent==='Synthetic',email:detail.textContent.includes('synthetic@example.test'),messages:detail.querySelectorAll('.human-chat-message').length,escaped:!detail.querySelector('script'),human:!!document.querySelector('[data-nav="human-chat"]'),replyBox:!!detail.querySelector('textarea'),noTawk:!root.querySelector('[data-human-agent]')};
      },theme);
      assert.deepEqual(result,{fits:true,name:true,email:true,messages:2,escaped:true,human:true,replyBox:true,noTawk:true});
      await new Promise(resolve=>setTimeout(resolve,120));await new Promise(resolve=>{win.webContents.once('paint',resolve);win.webContents.invalidate();});fs.writeFileSync(path.join(output,width+'-'+theme+'.png'),(await win.webContents.capturePage(undefined,{stayHidden:true})).toPNG());
    }
    assert.equal(await evaluate(()=>document.querySelector('[data-human-refresh]')),null);
    assert.equal(await evaluate(()=>document.querySelector('[data-human-search]')),null);
    await evaluate(()=>{const field=document.querySelector('.human-chat-composer textarea');field.value='Synthetic desktop reply';field.dispatchEvent(new Event('input',{bubbles:true}));window.__chatTick();});await new Promise(resolve=>setTimeout(resolve,100));
    assert.equal(await evaluate(()=>document.querySelector('.human-chat-composer textarea').value),'Synthetic desktop reply');
    await evaluate(()=>document.querySelector('.human-chat-composer').requestSubmit());await new Promise(resolve=>setTimeout(resolve,100));
    assert.equal(await evaluate(()=>window.__sends.length),1);assert.equal(await evaluate(()=>document.querySelectorAll('.human-chat-message').length),3);
    assert.equal(await evaluate(()=>[...document.querySelectorAll('.human-chat-message strong')].some(node=>node.textContent==='Server · Staff')),true);
    const routed=await evaluate(()=>{
      data.notifications=[{id:'synthetic-chat-alert',type:'human_chat',referenceType:'humanChats',referenceId:window.__conversation.id,title:'Human chat request',message:'A visitor needs assistance.',isRead:false}];
      showNotifications();state.notificationDetailId='native_chat_'+window.__conversation.id;refreshNotificationsModal();
      const button=modalRoot.querySelector('[data-notification-open-record]');const label=button.textContent;button.click();
      return {label,page:state.page,id:state.humanChatId,closed:!notificationModalIsOpen()};
    });
    assert.deepEqual(routed,{label:'Open',page:'human-chat',id:'a'.repeat(64),closed:true});
    win.setContentSize(1366,768);
    await evaluate(()=>{
      window.__inboxReads=0;
      window.__patientB={id:'b'.repeat(64),provider:'alphastar',source:'mobile',status:'connected',cycle:1,canReply:true,canEnd:true,visitorSequence:1,unread:true,visitorName:'Second Synthetic Patient',visitorEmail:'second@example.test',updatedAt:'2026-11-02T05:03:00Z',messages:Array.from({length:20},(_,i)=>({id:'patient-b-'+i,sender:'visitor',text:'Synthetic saved message '+i,time:'2026-11-02T05:03:00Z'}))};
      window.__legacy={id:'c'.repeat(64),provider:'tawk',visitorName:'Synthetic legacy visitor',updatedAt:'2026-11-02T05:00:00Z',messages:[]};
      window.__holdB=true;
      AlphaFirebase.humanChats=async()=>{window.__inboxReads++;if(window.__holdInbox)return new Promise(resolve=>{window.__resolveInbox=resolve;});return {conversations:[window.__conversation,window.__patientB,window.__legacy]};};
      AlphaFirebase.humanChat=async(_token,id)=>{
        if(id===window.__patientB.id&&window.__holdB)return new Promise(resolve=>{window.__resolveB=resolve;});
        return {conversation:structuredClone(id===window.__patientB.id?window.__patientB:id===window.__legacy.id?window.__legacy:window.__conversation)};
      };
      const field=document.querySelector('.human-chat-composer textarea');field.value='Draft for first visitor';field.dispatchEvent(new Event('input',{bubbles:true}));
      window.__chatTick();
    });
    await new Promise(resolve=>setTimeout(resolve,100));
    const immediate=await evaluate(()=>{
      const before=window.__inboxReads;
      document.querySelector('[data-human-open="'+window.__patientB.id+'"]').click();
      const field=document.querySelector('.human-chat-composer textarea');
      field.value='Draft for second patient';field.dispatchEvent(new Event('input',{bubbles:true}));
      return {name:document.querySelector('.human-chat-detail h2').textContent,fieldReady:!field.disabled,focused:document.activeElement===field,inboxUnchanged:before===window.__inboxReads};
    });
    assert.deepEqual(immediate,{name:'Second',fieldReady:true,focused:true,inboxUnchanged:true});
    await new Promise(resolve=>setTimeout(resolve,80));
    const cached=await evaluate(()=>{
      document.querySelector('[data-human-open="'+window.__conversation.id+'"]').click();
      const first={draft:document.querySelector('textarea').value,saved:document.querySelectorAll('.human-chat-message').length};
      document.querySelector('[data-human-open="'+window.__patientB.id+'"]').click();
      return {first,second:document.querySelector('textarea').value};
    });
    assert.deepEqual(cached,{first:{draft:'Draft for first visitor',saved:3},second:'Draft for second patient'});
    await evaluate(()=>{window.__holdB=false;window.__resolveB({conversation:structuredClone(window.__patientB)});});
    await new Promise(resolve=>setTimeout(resolve,100));
    await evaluate(()=>{
      const field=document.querySelector('.human-chat-composer textarea'),log=document.querySelector('.human-chat-messages');
      field.focus();field.setSelectionRange(3,8);log.scrollTop=100;
      window.__stableNodes={field,log,root:document.querySelector('.human-chat-workspace'),message:log.querySelector('.human-chat-message'),top:log.scrollTop};
      window.__patientB.messages.push({id:'b-incoming',sender:'visitor',text:'Synthetic incoming message while typing',time:'2026-11-02T05:04:00Z'});
      window.__holdInbox=true;
      window.__chatTick();
    });
    await new Promise(resolve=>setTimeout(resolve,100));
    const stable=await evaluate(()=>{
      const saved=window.__stableNodes,field=document.querySelector('.human-chat-composer textarea'),log=document.querySelector('.human-chat-messages');
      return {field:field===saved.field,log:log===saved.log,root:document.querySelector('.human-chat-workspace')===saved.root,message:log.querySelector('.human-chat-message')===saved.message,draft:field.value,focus:document.activeElement===field,selection:[field.selectionStart,field.selectionEnd],scroll:Math.abs(log.scrollTop-saved.top)<2,incoming:log.textContent.includes('Synthetic incoming message while typing')};
    });
    assert.deepEqual(stable,{field:true,log:true,root:true,message:true,draft:'Draft for second patient',focus:true,selection:[3,8],scroll:true,incoming:true});
    const appRefresh=await evaluate(()=>{
      const before=window.__stableNodes;
      data.notifications.push({id:'synthetic-global-refresh',title:'Synthetic refresh',message:'Synthetic only',userId:state.firebase.uid,isRead:false,read:false,createdAt:'2026-11-02T05:04:00Z'});
      render({keepWorkspaceScroll:true});
      renderWorkspacePageInPlace();
      const field=document.querySelector('.human-chat-composer textarea'),log=document.querySelector('.human-chat-messages');
      return {root:document.querySelector('.human-chat-workspace')===before.root,field:field===before.field,focus:document.activeElement===field,selection:[field.selectionStart,field.selectionEnd],draft:field.value,scroll:Math.abs(log.scrollTop-before.top)<2,badge:document.querySelector('.notification-btn').classList.contains('has-unread')};
    });
    assert.deepEqual(appRefresh,{root:true,field:true,focus:true,selection:[3,8],draft:'Draft for second patient',scroll:true,badge:true});
    await evaluate(()=>{window.__holdInbox=false;window.__resolveInbox({conversations:[window.__conversation,window.__patientB,window.__legacy]});});
    await new Promise(resolve=>setTimeout(resolve,80));
    await evaluate(()=>{
      window.__replyAttempts=[];
      AlphaFirebase.humanChatSend=async(_token,id,text,clientId)=>{
        window.__replyAttempts.push({id,text,clientId});
        if(window.__replyAttempts.length===1)throw Error('Synthetic offline');
        const message={id:'b-staff-reply',sender:'staff',name:'Server Saved Administrator',staffRole:'admin',text,time:'2026-11-02T05:05:00Z'};window.__patientB.messages.push(message);return {message};
      };
      const field=document.querySelector('.human-chat-composer textarea');field.value='Synthetic patient reply';field.dispatchEvent(new Event('input',{bubbles:true}));
      field.dispatchEvent(new KeyboardEvent('keydown',{key:'Enter',shiftKey:true,bubbles:true,cancelable:true}));
    });
    assert.equal(await evaluate(()=>window.__replyAttempts.length),0);
    await evaluate(()=>document.querySelector('.human-chat-composer textarea').dispatchEvent(new KeyboardEvent('keydown',{key:'Enter',bubbles:true,cancelable:true})));
    await new Promise(resolve=>setTimeout(resolve,80));
    assert.equal(await evaluate(()=>document.querySelector('.human-chat-composer textarea').value),'Synthetic patient reply');
    assert.match(await evaluate(()=>document.querySelector('.human-chat-error').textContent),/not confirmed/);
    await evaluate(()=>document.querySelector('.human-chat-composer').requestSubmit());
    await new Promise(resolve=>setTimeout(resolve,100));
    const sent=await evaluate(()=>({attempts:window.__replyAttempts.length,sameReference:window.__replyAttempts[0].clientId===window.__replyAttempts[1].clientId,correctPatient:window.__replyAttempts.every(row=>row.id===window.__patientB.id),cleared:document.querySelector('.human-chat-composer textarea').value==='',copies:[...document.querySelectorAll('.human-chat-message')].filter(node=>node.textContent.includes('Synthetic patient reply')).length}));
    assert.deepEqual(sent,{attempts:2,sameReference:true,correctPatient:true,cleared:true,copies:1});
    assert.equal(await evaluate(()=>[...document.querySelectorAll('.human-chat-message strong')].some(node=>node.textContent==='Server · Admin')),true);
    await evaluate(()=>{state.role='admin';render();});await new Promise(resolve=>setTimeout(resolve,80));
    assert.equal(await evaluate(()=>!!document.querySelector('.human-chat-composer textarea')),true);
    assert.equal(await evaluate(()=>document.querySelector('.human-chat-suggestion').hidden),true);
    await evaluate(()=>{
      window.__patientB.messages.push({id:'smart-request',sender:'visitor',text:'Please reschedule APT-ABCDEF123456 tomorrow',time:'2026-11-02T05:07:00Z'});
      window.__chatTick();
    });
    await new Promise(resolve=>setTimeout(resolve,100));
    const suggested=await evaluate(()=>{
      const panel=document.querySelector('.human-chat-suggestion'),field=document.querySelector('.human-chat-composer textarea');
      window.__suggestedText=panel.querySelector('p').textContent;
      const before={shown:!panel.hidden,draft:field.value,sends:window.__replyAttempts.length,referenceNotEchoed:!panel.textContent.includes('ABCDEF123456')};
      field.value='Manual introduction';field.dispatchEvent(new Event('input',{bubbles:true}));
      panel.querySelector('[data-human-smart-reply]').click();
      const once=field.value;panel.querySelector('[data-human-smart-reply]').click();
      window.__suggestedDraft=field.value;window.__smartField=field;field.setSelectionRange(3,6);
      return {before,appended:field.value==='Manual introduction\n\n'+window.__suggestedText,deduplicated:once===field.value,focused:document.activeElement===field,sends:window.__replyAttempts.length};
    });
    assert.deepEqual(suggested,{before:{shown:true,draft:'',sends:2,referenceNotEchoed:true},appended:true,deduplicated:true,focused:true,sends:2});
    await evaluate(()=>{
      window.__patientB.messages.push({id:'smart-new-topic',sender:'visitor',text:'How do I download my SMPE PDF?',time:'2026-11-02T05:08:00Z'});
      window.__chatTick();
    });
    await new Promise(resolve=>setTimeout(resolve,100));
    const updatedSuggestion=await evaluate(()=>({newTopic:document.querySelector('.human-chat-suggestion p').textContent.includes('SMAPE / MAPE PDF'),sameField:document.querySelector('.human-chat-composer textarea')===window.__smartField,draft:document.querySelector('.human-chat-composer textarea').value===window.__suggestedDraft,selection:[window.__smartField.selectionStart,window.__smartField.selectionEnd],sends:window.__replyAttempts.length}));
    assert.deepEqual(updatedSuggestion,{newTopic:true,sameField:true,draft:true,selection:[3,6],sends:2});
    for(const [width,height] of [[1366,768],[1024,768],[860,620]]){
      win.setContentSize(width,height);
      await new Promise(resolve=>setTimeout(resolve,350));
      const fit=await evaluate(()=>{
        const detail=document.querySelector('.human-chat-detail'),form=detail.querySelector('form'),box=detail.getBoundingClientRect(),composer=form.getBoundingClientRect();
        return {width:detail.scrollWidth<=detail.clientWidth+1,log:detail.querySelector('.human-chat-messages').clientHeight>=60,composer:composer.bottom<=box.bottom+1&&composer.top>=box.top};
      });
      assert.deepEqual(fit,{width:true,log:true,composer:true});
      await new Promise(resolve=>{win.webContents.once('paint',resolve);win.webContents.invalidate();});
      fs.writeFileSync(path.join(output,'smart-reply-'+width+'.png'),(await win.webContents.capturePage(undefined,{stayHidden:true})).toPNG());
    }
    await evaluate(()=>{
      window.__patientB.messages.push({id:'smart-tagalog-topic',sender:'visitor',text:'Kelan makukuha ang lab result?',time:'2026-11-02T05:09:00Z'});
      window.__chatTick();
    });
    await new Promise(resolve=>setTimeout(resolve,100));
    assert.equal(await evaluate(()=>document.querySelector('.human-chat-suggestion p').textContent.includes('pagkuha ng resulta')),true);
    for(const [width,height,theme] of [[1366,768,'light'],[1024,768,'dark'],[860,620,'light'],[620,700,'light']]){
      win.setContentSize(width,height);
      await new Promise(resolve=>setTimeout(resolve,200));
      const fit=await evaluate(theme=>{
        document.documentElement.dataset.theme=theme;
        const detail=document.querySelector('.human-chat-detail'),panel=detail.querySelector('.human-chat-suggestion'),header=panel.querySelector('.human-chat-suggestion-header'),text=panel.querySelector('p'),button=header.querySelector('button');
        const box=panel.getBoundingClientRect(),heading=header.getBoundingClientRect(),copy=text.getBoundingClientRect(),action=button.getBoundingClientRect();
        text.focus();text.scrollTop=text.scrollHeight;
        return {
          width:detail.scrollWidth<=detail.clientWidth+1&&panel.scrollWidth<=panel.clientWidth+1,
          button:action.left>=heading.left&&action.right<=heading.right+1&&action.top>=box.top&&action.bottom<=copy.top,
          padding:Math.abs(copy.left-heading.left)<1&&Math.abs(copy.right-heading.right)<1&&Math.abs((copy.left-box.left)-(box.right-copy.right))<1,
          body:copy.height>0&&copy.bottom<box.bottom&&text.scrollWidth<=text.clientWidth+1&&document.activeElement===text,
          headerFixed:Math.abs(header.getBoundingClientRect().top-heading.top)<1&&panel.scrollTop===0,
          draft:document.querySelector('.human-chat-composer textarea').value===window.__suggestedDraft,
          log:detail.querySelector('.human-chat-messages').clientHeight>=60,
          visible:detail.querySelector('.human-chat-composer').getBoundingClientRect().bottom<=innerHeight,
          sends:window.__replyAttempts.length,
        };
      },theme);
      assert.deepEqual(fit,{width:true,button:true,padding:true,body:true,headerFixed:true,draft:true,log:true,visible:true,sends:2},width+' '+theme);
      await new Promise(resolve=>{win.webContents.once('paint',resolve);win.webContents.invalidate();});
      fs.writeFileSync(path.join(output,'smart-reply-tagalog-'+width+'-'+theme+'.png'),(await win.webContents.capturePage(undefined,{stayHidden:true})).toPNG());
    }
    await evaluate(()=>{document.documentElement.dataset.theme='light';});
    win.setContentSize(1366,768);
    await new Promise(resolve=>{win.webContents.once('paint',resolve);win.webContents.invalidate();});
    fs.writeFileSync(path.join(output,'patient-reply-admin.png'),(await win.webContents.capturePage(undefined,{stayHidden:true})).toPNG());
    await evaluate(()=>{
      window.__waiting={id:'d'.repeat(64),provider:'alphastar',source:'website',visitorName:'Synthetic Waiting Visitor',visitorEmail:'waiting@example.test',status:'waiting',cycle:1,canConnect:true,canReply:false,canEnd:false,unread:true,visitorSequence:1,updatedAt:'2026-11-02T06:00:00Z',messages:[]};
      AlphaFirebase.humanChats=async()=>({conversations:[window.__conversation,window.__patientB,window.__waiting,window.__legacy]});
      const previousRead=AlphaFirebase.humanChat;
      AlphaFirebase.humanChat=async(token,id)=>id===window.__waiting.id?{conversation:structuredClone(window.__waiting)}:previousRead(token,id);
      AlphaFirebase.humanChatConnect=async(_token,id,cycle,identity)=>{
        if(!['clinic','account'].includes(identity)||cycle!==1)throw Error('Synthetic invalid choice');
        window.__connectCalls=(window.__connectCalls||0)+1;if(window.__waiting.status==='connected')throw Error('Identity already fixed');
        window.__waiting={...window.__waiting,status:'connected',canConnect:false,canReply:true,canEnd:true,connectedIdentity:identity,connectedName:identity==='clinic'?'Alphastar Staff':'Fredilito',connectedAvatar:identity==='clinic'?'clinic':'initials',connectedInitials:identity==='clinic'?'':'FS',updatedAt:identity==='clinic'?'2026-11-02T06:01:00Z':'2026-11-02T06:01:01Z'};
        return {conversation:structuredClone(window.__waiting)};
      };
      AlphaFirebase.humanChatEnd=async()=>{
        window.__waiting={...window.__waiting,status:'ended',canReply:false,canEnd:false,updatedAt:'2026-11-02T06:02:00Z',feedback:{rating:'up',comment:'Synthetic feedback'}};
        return {conversation:structuredClone(window.__waiting)};
      };
      window.__chatTick();
    });
    await new Promise(resolve=>setTimeout(resolve,100));
    await evaluate(()=>document.querySelector('[data-human-open="'+window.__waiting.id+'"]').click());
    await new Promise(resolve=>setTimeout(resolve,80));
    assert.equal(await evaluate(()=>document.querySelector('[data-human-connect]').disabled),true);
    assert.equal(await evaluate(()=>!!document.querySelector('.human-chat-composer')),false);
    assert.deepEqual(await evaluate(()=>{const select=document.querySelector('select[data-human-identity]');window.__identitySelect=select;select.value='clinic';select.dispatchEvent(new Event('change',{bubbles:true}));window.__chatTick();return {native:select.tagName,appearance:getComputedStyle(select).appearance};}),{native:'SELECT',appearance:'auto'});
    await new Promise(resolve=>setTimeout(resolve,100));
    assert.equal(await evaluate(()=>document.querySelector('select[data-human-identity]')===window.__identitySelect&&window.__identitySelect.value==='clinic'),true);
    fs.writeFileSync(path.join(output,'native-connection-select.png'),(await win.webContents.capturePage(undefined,{stayHidden:true})).toPNG());
    await evaluate(()=>document.querySelector('[data-human-connect]').click());
    await new Promise(resolve=>setTimeout(resolve,100));
    assert.equal(await evaluate(()=>!!document.querySelector('.human-chat-composer textarea')),true);
    assert.equal(await evaluate(()=>document.querySelector('.human-chat-connection').textContent.includes('Connected as Alphastar Staff')),true);
    assert.equal(await evaluate(()=>document.querySelector('select[data-human-identity]')),null);
    assert.equal(await evaluate(()=>document.querySelector('.human-chat-identity img').getAttribute('src')),'assets/alphastarlogo.png');
    await evaluate(()=>{window.__identityField=document.querySelector('.human-chat-composer textarea');window.__identityField.value='Locked identity preserves draft';window.__identityField.dispatchEvent(new Event('input',{bubbles:true}));window.__chatTick();});
    await new Promise(resolve=>setTimeout(resolve,100));
    assert.deepEqual(await evaluate(()=>({same:document.querySelector('.human-chat-composer textarea')===window.__identityField,draft:window.__identityField.value,calls:window.__connectCalls,locked:!document.querySelector('[data-human-connect],select[data-human-identity]')})),{same:true,draft:'Locked identity preserves draft',calls:1,locked:true});
    await evaluate(()=>{window.__typing=[];for(let i=0;i<4;i++)window.__chatTick();});await new Promise(resolve=>setTimeout(resolve,100));
    assert.equal(await evaluate(()=>window.__typing.length>=4&&window.__typing.every(row=>row.isTyping)),true);
    await evaluate(()=>{window.__identityField.value='';window.__identityField.dispatchEvent(new Event('input',{bubbles:true}));});
    assert.equal(await evaluate(()=>window.__typing.at(-1).isTyping),false);
    await evaluate(()=>{window.__waiting.typing={visitor:{expiresAt:Date.now()+8000}};window.__chatTick();});await new Promise(resolve=>setTimeout(resolve,100));
    assert.match(await evaluate(()=>document.querySelector('.human-chat-typing').textContent),/Synthetic is typing/);
    for(const [width,height] of [[1366,768],[860,620]]){
      win.setContentSize(width,height);
      await new Promise(resolve=>setTimeout(resolve,250));
      assert.equal(await evaluate(()=>{const identity=document.querySelector('.human-chat-connection'),detail=document.querySelector('.human-chat-detail');return identity.scrollWidth<=detail.clientWidth&&document.querySelector('.human-chat-messages').clientHeight>=60;}),true);
      await new Promise(resolve=>{win.webContents.once('paint',resolve);win.webContents.invalidate();});
      fs.writeFileSync(path.join(output,'identity-typing-'+width+'.png'),(await win.webContents.capturePage(undefined,{stayHidden:true})).toPNG());
    }
    await evaluate(()=>{window.__chatNow+=9000;window.__chatTick();});await new Promise(resolve=>setTimeout(resolve,100));
    assert.equal(await evaluate(()=>document.querySelector('.human-chat-typing').textContent),'');
    assert.equal(await evaluate(()=>window.__typing.some(row=>row.isTyping===true)),true);assert.equal(await evaluate(()=>window.__typing.some(row=>row.isTyping===false)),true);
    assert.equal(await evaluate(()=>window.__typing.some(row=>Object.hasOwn(row,'text'))),false);
    assert.equal(await evaluate(()=>document.querySelector('[data-human-end]').closest('.human-chat-header-actions')!==null),true);
    await evaluate(()=>document.querySelector('[data-human-end]').click());
    await new Promise(resolve=>setTimeout(resolve,200));
    assert.equal(await evaluate(()=>{const node=document.querySelector('.human-chat-end-confirmation'),box=node.getBoundingClientRect(),detail=document.querySelector('.human-chat-detail').getBoundingClientRect(),[left,right]=[...node.querySelectorAll('button')].map(n=>n.getBoundingClientRect());return box.height>50&&box.left>=detail.left&&box.right<=detail.right&&box.bottom<=detail.bottom&&Math.abs(left.width-right.width)<1&&Math.abs(left.height-right.height)<1&&!!document.elementFromPoint(box.left+box.width/2,box.top+box.height/2)?.closest('.human-chat-end-confirmation');}),true);
    await new Promise(resolve=>{win.webContents.once('paint',resolve);win.webContents.invalidate();});
    fs.writeFileSync(path.join(output,'end-confirmation.png'),(await win.webContents.capturePage(undefined,{stayHidden:true})).toPNG());
    await evaluate(()=>document.querySelector('[data-human-end-confirm]').click());
    await new Promise(resolve=>setTimeout(resolve,100));
    assert.equal(await evaluate(()=>!!document.querySelector('.human-chat-composer')),false);
    assert.match(await evaluate(()=>document.querySelector('.human-chat-detail').textContent),/Chats history.*read-only/);
    assert.match(await evaluate(()=>document.querySelector('.human-chat-feedback').textContent),/Synthetic feedback/);
    assert.equal(await evaluate(()=>document.querySelector('.page-heading h1').textContent),'Chats history');
    assert.equal(await evaluate(()=>document.querySelector('.human-chat-toolbar h2')),null);
    assert.deepEqual(await evaluate(()=>{
      const input=document.querySelector('[data-human-search]');window.__historySearch=input;
      const atTop=input.closest('.human-chat-list-search')===document.querySelector('.human-chat-list').firstElementChild;
      const outsideToolbar=!input.closest('.human-chat-toolbar');
      input.focus();input.value='no-match-for-synthetic';input.dispatchEvent(new Event('input',{bubbles:true}));
      const empty=document.querySelector('.human-chat-list-items').textContent.includes('No matching chats');
      input.value='waiting@example.test';input.dispatchEvent(new Event('input',{bubbles:true}));
      const matched=document.querySelectorAll('[data-human-open]').length===1;
      window.__chatTick();return {atTop,outsideToolbar,empty,matched};
    }),{atTop:true,outsideToolbar:true,empty:true,matched:true});
    await new Promise(resolve=>setTimeout(resolve,100));
    assert.equal(await evaluate(()=>document.querySelector('[data-human-search]')===window.__historySearch&&document.activeElement===window.__historySearch&&window.__historySearch.value==='waiting@example.test'),true);
    for(const [width,height]of [[1366,768],[860,620]]){
      win.setContentSize(width,height);await new Promise(resolve=>setTimeout(resolve,450));
      assert.equal(await evaluate(()=>{const field=document.querySelector('[data-human-search]').getBoundingClientRect(),list=document.querySelector('.human-chat-list').getBoundingClientRect(),items=document.querySelector('.human-chat-list-items').getBoundingClientRect();return field.left>=list.left&&field.right<=list.right&&field.top>=list.top&&field.bottom<=items.top+1&&document.documentElement.scrollWidth<=innerWidth+1;}),true);
      fs.writeFileSync(path.join(output,'history-search-'+width+'.png'),(await win.webContents.capturePage(undefined,{stayHidden:true})).toPNG());
    }
    await evaluate(()=>document.querySelector('[data-human-previous]').click());assert.equal(await evaluate(()=>document.querySelector('[data-human-search]')),null);
    assert.equal(await evaluate(()=>document.querySelector('.page-heading h1').textContent),'Current chats');
    await evaluate(()=>document.querySelector('[data-human-previous]').click());
    assert.equal(await evaluate(()=>document.querySelector('.page-heading h1').textContent),'Chats history');
    assert.equal(await evaluate(()=>document.querySelector('[data-human-search]').value),'waiting@example.test');
    await evaluate(()=>{const input=document.querySelector('[data-human-search]');input.value='';input.dispatchEvent(new Event('input',{bubbles:true}));});
    await evaluate(()=>{document.querySelector('[data-human-open="'+window.__legacy.id+'"]').click();});
    await new Promise(resolve=>setTimeout(resolve,80));
    assert.equal(await evaluate(()=>document.querySelector('.human-chat-composer')),null);
    // New history has its own badge; workspace navigation stays badge-free.
    await evaluate(()=>{
      AlphaHumanChat.reset();state.page='dashboard';state.humanChatId='';
      window.__waiting.visitorSequence=2;window.__waiting.unread=true;
      AlphaFirebase.humanChatUnread=async()=>({unread:[{id:window.__waiting.id,sequence:2,history:true}]});
      AlphaFirebase.humanChatRead=async()=>new Promise(resolve=>{window.__resolveRead=resolve;});
      render();
    });await new Promise(resolve=>setTimeout(resolve,100));
    assert.equal(await evaluate(()=>document.querySelector('[data-nav="human-chat"] [data-human-nav-unread]')),null);
    await evaluate(()=>document.querySelector('[data-nav="human-chat"]').click());await new Promise(resolve=>setTimeout(resolve,100));
    assert.equal(await evaluate(()=>document.querySelector('[data-human-previous] [data-human-nav-unread]')),null);
    assert.equal(await evaluate(()=>document.querySelector('[data-human-history-new]').hidden),true);
    await evaluate(()=>{
      window.__historyArrival={...structuredClone(window.__waiting),id:'e'.repeat(64),visitorName:'New History Patient',visitorEmail:'history@example.test',endedAt:'2026-11-03T05:00:00Z',updatedAt:'2026-11-03T05:00:00Z',unread:false};
      AlphaFirebase.humanChats=async()=>({conversations:[window.__conversation,window.__patientB,window.__waiting,window.__legacy,window.__historyArrival]});
      handleRealtimeChange(['humanChats']);
    });await new Promise(resolve=>setTimeout(resolve,100));
    assert.equal(await evaluate(()=>document.querySelector('[data-human-history-new]').hidden),false);
    assert.equal(await evaluate(()=>{const dot=document.querySelector('[data-human-history-new]'),box=dot.getBoundingClientRect(),button=dot.closest('button').getBoundingClientRect();return box.width===8&&box.height===8&&box.left>button.left&&box.right<button.right&&box.top>=button.top&&box.bottom<=button.bottom;}),true);
    fs.writeFileSync(path.join(output,'new-history-dot.png'),(await win.webContents.capturePage(undefined,{stayHidden:true})).toPNG());
    await evaluate(()=>document.querySelector('[data-human-previous]').click());
    await evaluate(()=>document.querySelector('[data-human-previous]').click());
    assert.equal(await evaluate(()=>document.querySelector('[data-human-history-new]').hidden),true);
    await evaluate(()=>window.__chatTick());await new Promise(resolve=>setTimeout(resolve,100));
    assert.equal(await evaluate(()=>document.querySelector('[data-human-history-new]').hidden),true);
    await evaluate(()=>document.querySelector('[data-human-previous]').click());
    assert.deepEqual(await evaluate(()=>{
      const item=document.querySelector('[data-human-open="'+window.__waiting.id+'"]'),dot=item.querySelector('.human-chat-unread');item.click();
      return {sameDot:document.querySelector('[data-human-open="'+window.__waiting.id+'"] .human-chat-unread')===dot,read:dot.dataset.unread,nav:document.querySelector('[data-nav="human-chat"] [data-human-nav-unread]')};
    }),{sameDot:true,read:'false',nav:null});
    await new Promise(resolve=>setTimeout(resolve,100));await evaluate(()=>{window.__resolveRead({ok:true});AlphaFirebase.humanChatRead=async()=>({ok:true});AlphaFirebase.humanChatUnread=async()=>({unread:[]});});
    await evaluate(()=>{AlphaHumanChat.reset();window.__restoreChatClock();state.humanChatId=window.__patientB.id;render();});
    await new Promise(resolve=>setTimeout(resolve,100));
    await evaluate(()=>{
      window.__automaticField=document.querySelector('.human-chat-composer textarea');
      window.__automaticField.value='Draft stays during automatic refresh';window.__automaticField.dispatchEvent(new Event('input',{bubbles:true}));
      window.__patientB.messages.push({id:'real-timer-incoming',sender:'visitor',text:'Synthetic real timer update',time:'2026-11-02T05:10:00Z'});
    });
    await new Promise(resolve=>setTimeout(resolve,3400));
    const automatic=await evaluate(()=>({incoming:document.querySelector('.human-chat-messages').textContent.includes('Synthetic real timer update'),sameField:document.querySelector('.human-chat-composer textarea')===window.__automaticField,draft:document.querySelector('.human-chat-composer textarea').value,noRefresh:!document.querySelector('[data-human-refresh]')}));
    assert.deepEqual(automatic,{incoming:true,sameField:true,draft:'Draft stays during automatic refresh',noRefresh:true});
    let toggleLayouts=0;
    for(const [width,height]of [[1280,900],[860,740],[390,844]])for(const theme of ['light','dark']){
      win.setContentSize(width,height);let colors;
      for(const view of ['Current chats','Chats history']){
        const result=await evaluate(async({theme,view})=>{
          document.documentElement.dataset.theme=theme;
          if(AlphaHumanChat.pageTitle()!==view)document.querySelector('[data-human-previous] svg').dispatchEvent(new MouseEvent('click',{bubbles:true}));
          await document.fonts.ready;await new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve)));
          const button=document.querySelector('[data-human-previous]'),icon=button.querySelector('[data-human-view-icon]'),style=getComputedStyle(button),bounds=button.getBoundingClientRect(),i=icon.getBoundingClientRect();
          return{background:style.backgroundColor,color:style.color,correct:AlphaHumanChat.pageTitle()===view&&icon.dataset.humanViewIcon===(view==='Current chats'?'history':'current'),fits:bounds.left>=0&&bounds.right<=innerWidth+1&&i.width===18&&i.height===18&&i.left>bounds.left&&i.right<bounds.right,visible:icon.getBBox().width>0&&getComputedStyle(icon).stroke===style.color,local:!button.querySelector('i,img')&&icon.getAttribute('aria-hidden')==='true'&&button.type==='button',width:bounds.width};
        },{theme,view});
        assert.equal(result.correct&&result.fits&&result.visible&&result.local,true,'Chat toggle '+width+' '+theme+' '+view);
        assert.equal(result.color,'rgb(255, 255, 255)');assert.notEqual(result.background,'rgba(0, 0, 0, 0)');
        const appearance={background:result.background,color:result.color,width:result.width};if(colors)assert.deepEqual(appearance,colors);else colors=appearance;
        fs.writeFileSync(path.join(output,'toggle-'+view.split(' ')[0].toLowerCase()+'-'+width+'-'+theme+'.png'),(await win.webContents.capturePage(undefined,{stayHidden:true})).toPNG());toggleLayouts++;
      }
    }
    await evaluate(()=>{AlphaHumanChat.reset();resetWorkspaceNavigation();state.firebase=null;stopRealtimeSync();});
    safeWrite(1,'PASS: Matching teal Current chats / Chats history buttons, distinct local icons, SVG-click switching, unchanged indicators and '+toggleLayouts+' responsive/theme toggle layouts.\n');
    safeWrite(1,'PASS: Stable native connection select, locked assistant identity, persistent draft typing and immediate clear, header End confirmation, no workspace badge, independent new-history badge and acknowledgement, patient observed-read fade, smart reply drafts, automatic polling, correct-patient retry, notification route and responsive/theme layouts. No external requests.\n');
  }finally{win.destroy();}
}).then(()=>app.quit()).catch(error=>{safeWrite(2,String(error.stack||error)+'\n');app.exit(1);});
