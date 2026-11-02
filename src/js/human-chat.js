(function () {
  "use strict";
  let owner="",revision=0,selected="",conversations=[],conversation=null,draft="",previous=false;
  let options,timer,loading=false,sending=false,error="",lastLoad=0,pending;
  const esc=value=>String(value||"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"})[c]);
  const time=value=>Number.isFinite(Date.parse(value))?new Date(value).toLocaleString("en-PH",{timeZone:"Asia/Manila",month:"short",day:"numeric",hour:"numeric",minute:"2-digit"}):"";
  const active=()=>options?.isCurrent()&&options.owner===owner&&options.currentOwner()===owner;
  const merge=(oldRows,newRows)=>[...new Map([...oldRows,...newRows].map(row=>[row.id,row])).values()].sort((a,b)=>a.time.localeCompare(b.time)||a.id.localeCompare(b.id));
  function markup(){
    const visible=conversations.filter(row=>previous?row.provider!=="alphastar":row.provider==="alphastar");
    return `<section class="human-chat-workspace" aria-label="Human Chat"><header class="human-chat-toolbar"><button class="btn btn-secondary" data-human-previous>${previous?"Current chats":"Previous chats"}</button><button class="btn btn-secondary" data-human-refresh ${loading?"disabled":""}>Refresh</button></header>
    ${error?`<p class="human-chat-error" role="alert">${esc(error)}</p>`:""}
    <div class="human-chat-columns"><aside class="human-chat-list" aria-label="Conversations">${visible.length?visible.map(row=>`<button class="human-chat-item ${selected===row.id?"is-selected":""}" data-human-open="${esc(row.id)}" aria-pressed="${selected===row.id}"><strong>${esc(row.visitorName||"Visitor")}</strong><span>${esc(row.visitorEmail||"Email not provided")}</span><small>${esc(row.source==="mobile"?"Mobile":previous?"Previous chat":"Website")} · ${esc(time(row.updatedAt))}</small></button>`).join(""):`<div class="empty">${loading?"Loading conversations…":"No human chats yet"}</div>`}</aside>
    <article class="human-chat-detail" aria-label="Conversation details">${conversation?`<header><h2>${esc(conversation.visitorName||"Visitor")}</h2><p>${esc(conversation.visitorEmail||"Email not provided")}</p>${conversation.provider!=="alphastar"?"<small>Previous conversation · read-only</small>":""}</header><div class="human-chat-messages" role="log" aria-label="Saved messages">${conversation.before?'<button class="btn btn-secondary" data-human-earlier>Earlier messages</button>':""}${(conversation.messages||[]).map(row=>`<div class="human-chat-message ${row.sender==="staff"?"is-staff":""}"><strong>${esc(row.sender==="staff"?"Clinic staff":row.sender==="system"?"System":conversation.visitorName||"Visitor")}</strong><p>${esc(row.text)}</p><time>${esc(time(row.time))}</time></div>`).join("")||'<div class="empty">No messages yet</div>'}</div>${conversation.provider==="alphastar"?`<form class="human-chat-composer"><textarea aria-label="Reply to visitor" placeholder="Type your reply…" maxlength="2000" rows="2" ${sending?"disabled":""}>${esc(draft)}</textarea><button type="submit" class="btn" ${sending||!draft.trim()?"disabled":""}>${sending?"Sending…":"Send"}</button></form>`:""}`:'<div class="empty">Select a conversation</div>'}</article></div></section>`;
  }
  function paint(){
    if(!active())return;const node=document.querySelector(".human-chat-workspace");if(!node)return;
    const input=node.querySelector(".human-chat-composer textarea"),focused=document.activeElement===input,start=input?.selectionStart,end=input?.selectionEnd;
    const log=node.querySelector(".human-chat-messages"),atBottom=!log||log.scrollHeight-log.scrollTop-log.clientHeight<80,top=log?.scrollTop||0;
    const template=document.createElement("template");template.innerHTML=markup();const next=template.content.firstElementChild;node.replaceWith(next);
    const nextLog=next.querySelector(".human-chat-messages");if(nextLog)nextLog.scrollTop=atBottom?nextLog.scrollHeight:top;
    if(focused){const replacement=next.querySelector("textarea");replacement?.focus({preventScroll:true});replacement?.setSelectionRange(start,end);}
  }
  async function refresh(force=false,before=""){
    if(!active()||loading||!force&&Date.now()-lastLoad<2500)return;
    const currentOwner=owner,epoch=revision,id=selected;loading=true;error="";
    try{
      await options.ensureSession?.();if(!active()||owner!==currentOwner||revision!==epoch)return;
      const result=await AlphaFirebase.humanChats(options.token());if(!active()||owner!==currentOwner||revision!==epoch)return;
      conversations=result.conversations||[];lastLoad=Date.now();
      if(id){const detail=await AlphaFirebase.humanChat(options.token(),id,before);if(!active()||owner!==currentOwner||revision!==epoch)return;
        const row=detail.conversation;conversation={...row,messages:merge(conversation?.messages||[],row.messages||[]),before:before||!conversation?row.before:conversation.before};}
    }catch{if(active()&&owner===currentOwner&&revision===epoch)error="Unable to load messages. Please retry.";}
    finally{if(owner===currentOwner&&revision===epoch){loading=false;paint();}}
  }
  async function send(){
    if(!active()||sending||!draft.trim()||conversation?.provider!=="alphastar")return;
    const currentOwner=owner,epoch=revision,id=selected,text=draft.trim();
    const attempt=pending?.text===text&&pending?.chat===id?pending:{text,chat:id,id:crypto.randomUUID()};pending=attempt;sending=true;error="";paint();
    try{await options.ensureSession?.();if(!active()||owner!==currentOwner||revision!==epoch)return;
      const result=await AlphaFirebase.humanChatSend(options.token(),id,text,attempt.id);if(!active()||owner!==currentOwner||revision!==epoch)return;
      conversation.messages=merge(conversation.messages||[],[result.message]);draft="";pending=null;
    }catch{if(active()&&owner===currentOwner&&revision===epoch)error="Message not confirmed. Click Send to retry.";}
    finally{if(owner===currentOwner&&revision===epoch){sending=false;paint();}}
  }
  function reset(){revision++;clearInterval(timer);timer=null;owner="";selected="";conversations=[];conversation=null;options=null;loading=false;sending=false;draft="";pending=null;previous=false;error="";lastLoad=0;}
  function mount(next){
    if(owner!==next.owner){reset();owner=next.owner;}options=next;
    if(next.selected&&next.selected!==selected){revision++;loading=false;selected=next.selected;conversation=null;draft="";lastLoad=0;}
    clearInterval(timer);timer=setInterval(()=>{if(active()&&!document.hidden)void refresh(true);},3000);void refresh();
  }
  document.addEventListener("input",event=>{if(!active()||!event.target.matches?.(".human-chat-composer textarea"))return;draft=event.target.value;const button=event.target.closest("form").querySelector("button");if(button)button.disabled=sending||!draft.trim();});
  document.addEventListener("submit",event=>{if(event.target.matches?.(".human-chat-composer")){event.preventDefault();void send();}});
  document.addEventListener("keydown",event=>{if(event.target.matches?.(".human-chat-composer textarea")&&event.key==="Enter"&&!event.shiftKey&&!event.isComposing){event.preventDefault();void send();}});
  document.addEventListener("click",event=>{
    const button=event.target.closest?.("[data-human-open], [data-human-refresh], [data-human-previous], [data-human-earlier]");
    if(!button||!button.closest(".human-chat-workspace")||!active())return;
    if(button.hasAttribute("data-human-previous")){previous=!previous;selected="";conversation=null;draft="";options.onSelect?.("");paint();}
    else if(button.dataset.humanOpen){revision++;loading=false;sending=false;selected=button.dataset.humanOpen;conversation=null;draft="";lastLoad=0;options.onSelect?.(selected);void refresh(true);}
    else if(button.hasAttribute("data-human-earlier"))void refresh(true,conversation?.before);else void refresh(true);
  });
  window.AlphaHumanChat={markup,mount,reset};
})();
