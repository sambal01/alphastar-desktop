"use strict";
const test = require("node:test"), assert = require("node:assert/strict"), fs = require("node:fs"), path = require("node:path"), vm = require("node:vm");
const source = fs.readFileSync(path.join(__dirname, "../src/js/human-chat.js"), "utf8");
const smartReplies = require("../src/js/human-chat-smart-replies");
const tick = () => new Promise(resolve => setImmediate(resolve));
const deferred = () => { let resolve, reject; const promise = new Promise((yes, no) => { resolve = yes; reject = no; }); return { promise, resolve, reject }; };
const a = "a".repeat(64), b = "b".repeat(64);
const summary = (id, name) => ({ id, provider: "alphastar", source: "mobile", status: "connected", cycle: 1, canReply: true, visitorName: name, visitorEmail: "synthetic@example.test", updatedAt: "2026-11-02T05:00:00Z" });
const message = (id, text) => ({ id, text, sender: "visitor", time: "2026-11-02T05:00:00Z" });

function harness(api = {}, session = async () => true) {
  const events = {}, state = { owner: "synthetic-staff", selected: "", visible: true, hidden: false, intervalStarts: 0 };
  let uuid = 0, clock = Date.now();
  class ChatDate extends Date { static now() { return clock; } }
  const calls = { inbox: 0, detail: [], send: [], read: [], typing: [], unread: 0 };
  const context = vm.createContext({ window: { AlphaHumanSmartReplies: smartReplies, addEventListener: (name, fn) => { events[name] = fn; } }, Date: ChatDate, crypto: { randomUUID: () => `00000000-0000-4000-8000-${String(++uuid).padStart(12, "0")}` },
    document: { get hidden() { return state.hidden; }, addEventListener: (name, fn) => { events[name] = fn; }, querySelector: () => null }, setInterval: fn => { state.intervalStarts++; state.poll = fn; return 1; }, clearInterval() {}, setTimeout, clearTimeout,
    AlphaFirebase: {
      humanChatRead: async (_token, id, sequence) => { calls.read.push({ id, sequence }); return api.read ? api.read(id, sequence) : {}; },
      humanChatUnread: async ()=>{calls.unread++;return api.unread?api.unread():{unread:[]};},
      humanChatTyping: async (_token, id, body) => { calls.typing.push({ id, ...body }); return {}; },
      humanChatConnect: async (_token, id, cycle, identity) => api.connect ? api.connect(id, cycle, identity) : {},
      humanChatEnd: async (_token, id, cycle) => api.end ? api.end(id, cycle) : {},
      humanChats: async (_token, before) => { calls.inbox++; return api.inbox ? api.inbox(before) : { conversations: [summary(a, "Patient A"), summary(b, "Patient B")] }; },
      humanChat: async (_token, id, before) => { calls.detail.push({ id, before }); return api.detail ? api.detail(id, before) : { conversation: { ...summary(id, id === a ? "Patient A" : "Patient B"), messages: [message("1", id === a ? "Private A" : "Private B")] } }; },
      humanChatSend: async (_token, id, text, clientId) => { calls.send.push({ id, text, clientId }); return api.send ? api.send(id, text, clientId) : { message: { ...message("sent-" + calls.send.length, text), sender: "staff" } }; },
    } });
  vm.runInContext(source, context);
  const chat = context.window.AlphaHumanChat;
  const mount = () => chat.mount({ owner: state.owner, currentOwner: () => state.owner, token: () => "synthetic-token", ensureSession: session, isCurrent: () => state.visible, onSelect: id => { state.selected = id; } });
  const click = id => events.click({ target: { closest: () => ({ dataset: { humanOpen: id }, closest: () => true, hasAttribute: () => false }) } });
  const form = () => ({ matches: () => true, dataset: { humanChatId: state.selected }, querySelector: () => ({}) });
  const type = value => events.input({ target: { matches: selector => selector === ".human-chat-composer textarea", value, closest: form } });
  const send = () => events.submit({ target: form(), preventDefault() {} });
  const refresh = () => { clock += 3000; state.poll(); };
  const earlier = () => events.click({ target: { closest: () => ({ dataset: {}, closest: () => true, hasAttribute: name => name === "data-human-earlier" }) } });
  const useReply = (sourceId = "1", chatId = state.selected) => events.click({ target: { closest: () => ({ dataset: { humanSmartReply: sourceId, humanChatId: chatId }, closest: () => true, hasAttribute: name => name === "data-human-smart-reply" }) } });
  const action = (name, data = {}) => events.click({ target: { closest: () => ({ dataset: data, closest: () => true, hasAttribute: key => key === name }) } });
  return { chat, calls, state, mount, click, type, send, refresh, earlier, useReply, events, action };
}

test("selection and the patient reply box are immediate without another inbox request", async () => {
  const slow = deferred(), h = harness({ detail: () => slow.promise });
  h.mount(); await tick(); h.click(a);
  assert.match(h.chat.markup(), /data-human-detail="a{64}"/);
  assert.match(h.chat.markup(), /aria-label="Message to patient"/);
  h.type("Ready to help"); h.send(); await tick();
  assert.equal(h.calls.inbox, 1);
  assert.deepEqual(h.calls.detail.map(row => row.id), [a]);
  assert.equal(h.calls.send[0].id, a);
  assert.match(h.chat.markup(), /Ready to help/);
  slow.resolve({ conversation: { ...summary(a, "Patient A"), messages: [] } }); await tick();
  assert.match(h.chat.markup(), /Ready to help/);
  h.chat.reset();
});

test("fast switching keeps each draft, reuses cached messages and isolates late responses", async () => {
  const pending = { [a]: deferred(), [b]: deferred() }, h = harness({ detail: id => pending[id].promise });
  h.mount(); await tick(); h.click(a); h.type("Draft A"); h.click(b); h.type("Draft B"); await tick();
  pending[b].resolve({ conversation: { ...summary(b, "Patient B"), messages: [message("b1", "Private B")] } }); await tick();
  pending[a].resolve({ conversation: { ...summary(a, "Patient A"), messages: [message("a1", "Private A")] } }); await tick();
  assert.doesNotMatch(h.chat.markup(), /Private A|Draft A/);
  assert.match(h.chat.markup(), /Draft B/);
  h.click(a);
  assert.match(h.chat.markup(), /Private A/);
  assert.match(h.chat.markup(), /Draft A/);
  assert.doesNotMatch(h.chat.markup(), /Private B|Draft B/);
  h.click(a); h.send(); await tick();
  assert.equal(h.calls.send[0].id, a);
  assert.equal(h.calls.send[0].text, "Draft A");
  assert.equal(h.calls.detail.length, 2);
  h.chat.reset();
});

test("message refresh does not wait for a slow inbox", async () => {
  let inbox = 0, read = 0;
  const slow = deferred(), h = harness({ inbox: () => ++inbox === 1 ? { conversations: [summary(a, "Patient A")] } : slow.promise,
    detail: id => ({ conversation: { ...summary(id, "Patient A"), messages: [message("r" + ++read, "Reply " + read)] } }) });
  h.mount(); await tick(); h.click(a); await tick(); h.refresh(); await tick();
  assert.match(h.chat.markup(), /Reply 2/);
  slow.resolve({ conversations: [summary(a, "Patient A")] }); await tick();
  h.chat.reset();
});

test("failed sends retry the same reference and cannot send to the next selected patient", async () => {
  const slow = deferred(); let attempts = 0;
  const h = harness({ send: (_id, text) => { if (++attempts === 1) return slow.promise; return { message: { ...message("sent", text), sender: "staff" } }; } });
  h.mount(); await tick(); h.click(a); await tick(); h.type("Retry A"); h.send(); await tick();
  h.click(b); h.type("Draft B"); slow.reject(Error("Synthetic offline")); await tick();
  assert.doesNotMatch(h.chat.markup(), /Retry A|Message not confirmed/);
  h.click(a); h.refresh(); await tick(); assert.match(h.chat.markup(), /Message not confirmed/); h.send(); await tick();
  assert.equal(h.calls.send.length, 2);
  assert.equal(h.calls.send[0].clientId, h.calls.send[1].clientId);
  assert.ok(h.calls.send.every(row => row.id === a));
  h.click(b); assert.match(h.chat.markup(), /Draft B/);
  h.chat.reset();
});

test("typing the next message while sending does not erase it", async () => {
  const slow = deferred(), h = harness({ send: () => slow.promise });
  h.mount(); await tick(); h.click(a); await tick(); h.type("First reply"); h.send(); await tick(); h.type("Next reply");
  slow.resolve({ message: { ...message("sent", "First reply"), sender: "staff" } }); await tick();
  assert.match(h.chat.markup(), /Next reply<\/textarea>/);
  h.chat.reset();
});

test("earlier messages load without reloading the inbox and remain during later refresh", async () => {
  const h = harness({ detail: (id, before) => ({ conversation: { ...summary(id, "Patient A"), messages: [message(before ? "older" : "newer", before ? "Older saved message" : "Latest saved message")], before: before ? "" : "cursor" } }) });
  h.mount(); await tick(); h.click(a); await tick(); h.earlier(); await tick();
  assert.equal(h.calls.inbox, 1); assert.equal(h.calls.detail[1].before, "cursor");
  assert.match(h.chat.markup(), /Older saved message/); assert.doesNotMatch(h.chat.markup(), /data-human-earlier/);
  h.refresh(); await tick();
  assert.match(h.chat.markup(), /Older saved message/); assert.match(h.chat.markup(), /Latest saved message/);
  assert.doesNotMatch(h.chat.markup(), /data-human-earlier/);
  h.chat.reset();
});

test("invalid sessions do not call chat endpoints and account changes discard private cache", async () => {
  const denied = harness({}, async () => false); denied.mount(); await tick();
  assert.equal(denied.calls.inbox, 0); assert.equal(denied.calls.detail.length, 0); denied.chat.reset();
  const slow = deferred(), h = harness({ detail: () => slow.promise });
  h.mount(); await tick(); h.click(a); h.type("Old account draft"); await tick();
  h.state.owner = "other-staff"; h.mount();
  slow.resolve({ conversation: { ...summary(a, "Patient A"), messages: [message("old", "Old account private message")] } }); await tick();
  assert.doesNotMatch(h.chat.markup(), /Old account draft|Old account private message/);
  h.chat.reset();
});

test("automatic polling needs no Refresh button, survives remounts and reconnects on return", async () => {
  const h = harness(); h.mount(); await tick(); h.click(a); await tick();
  assert.doesNotMatch(h.chat.markup(), /data-human-refresh|>Refresh</);
  h.mount(); h.mount(); assert.equal(h.state.intervalStarts, 1);
  h.refresh(); await tick(); assert.equal(h.calls.inbox, 2); assert.equal(h.calls.detail.length, 2);
  h.state.hidden = true; h.refresh(); await tick(); assert.equal(h.calls.inbox, 2);
  h.state.hidden = false; h.events.visibilitychange(); await tick(); assert.equal(h.calls.inbox, 3);
  h.events.online(); await tick(); assert.equal(h.calls.inbox, 4);
  h.chat.reset();
});

test("staff and admin names are rendered from saved message identity with escaped text", async () => {
  const h = harness({ detail: id => ({ conversation: { ...summary(id, "Patient A"), messages: [
    { ...message("staff", "Staff reply"), sender: "staff", name: "Saved Staff Name", staffRole: "staff" },
    { ...message("admin", "Admin reply"), sender: "staff", name: "Saved <Admin>", staffRole: "admin" },
    { ...message("legacy", "Older reply"), sender: "staff", name: "" },
  ] } }) });
  h.mount(); await tick(); h.click(a); await tick();
  const html = h.chat.markup();
  assert.match(html, /Saved · Staff/); assert.match(html, /Saved · Admin/);
  assert.doesNotMatch(html, /Saved Staff Name|Saved &lt;Admin&gt;/);
  assert.match(html, /<strong>Clinic staff<\/strong>/); assert.doesNotMatch(html, /Saved <Admin>/);
  h.chat.reset();
});

test("suggestions appear after patient messages but never auto-fill, overwrite or auto-send", async () => {
  const h = harness(); h.mount(); await tick(); h.click(a); await tick();
  assert.match(h.chat.markup(), /Suggested reply/); assert.equal(h.calls.send.length, 0);
  h.type("Existing draft"); h.useReply();
  assert.match(h.chat.markup(), /Existing draft\n\nCould you tell me/);
  const once = h.chat.markup(); h.useReply(); assert.equal(h.chat.markup(), once);
  assert.equal(h.calls.send.length, 0);
  h.type("Staff-reviewed wording"); h.send(); await tick();
  assert.equal(h.calls.send[0].text, "Staff-reviewed wording");
  assert.doesNotMatch(h.chat.markup(), />Suggested reply</);
  h.chat.reset();
});

test("suggestion actions reject stale context, another chat and oversized drafts", async () => {
  let latest = message("first", "Please reschedule");
  const h = harness({ detail: id => ({ conversation: { ...summary(id, "Patient"), messages: [latest] } }) });
  h.mount(); await tick(); h.click(a); await tick();
  latest = message("second", "SMPE PDF please"); h.refresh(); await tick();
  h.useReply("first"); assert.match(h.chat.markup(), /rows="2"><\/textarea>/);
  h.click(b); await tick(); h.useReply("second", a); assert.match(h.chat.markup(), /rows="2"><\/textarea>/);
  h.type("x".repeat(1990)); h.useReply("second");
  assert.match(h.chat.markup(), /Shorten your draft/); assert.match(h.chat.markup(), new RegExp("x{1990}</textarea>"));
  assert.equal(h.calls.send.length, 0);
  h.chat.reset();
});


test("waiting chats require an explicit display-name choice and history has no composer", async () => {
  let status = "waiting", identity = "";
  const data = () => ({ ...summary(a, "Patient A"), status, canReply: status === "connected", canConnect: status === "waiting", canEnd: true, messages: [], updatedAt: status === "ended" ? "2026-11-02T05:02:00Z" : status === "connected" ? "2026-11-02T05:01:00Z" : "2026-11-02T05:00:00Z" });
  const h = harness({ detail: () => ({ conversation: data() }), connect: (_id, cycle, chosen) => { assert.equal(cycle, 1); identity = chosen; status = "connected"; return { conversation: data() }; }, end: () => { status = "ended"; return { conversation: data() }; } });
  h.mount(); await tick(); h.click(a); await tick();
  assert.match(h.chat.markup(), /Your account/); assert.match(h.chat.markup(), /Alphastar Staff/);
  assert.doesNotMatch(h.chat.markup(), /human-chat-composer/);
  assert.match(h.chat.markup(), /data-human-connect disabled/);
  h.action("data-human-identity", { humanIdentity: "clinic" }); h.action("data-human-connect"); await tick();
  assert.equal(identity, "clinic"); assert.match(h.chat.markup(), /human-chat-composer/);
  h.action("data-human-end"); assert.match(h.chat.markup(), /End this conversation/);
  h.action("data-human-end-confirm"); await tick();
  assert.match(h.chat.markup(), /Chats history · read-only/); assert.doesNotMatch(h.chat.markup(), /human-chat-composer/);
  h.chat.reset();
});
test("unopened patients keep red dots; viewing one thread reads only that patient's observed sequence", async () => {
  const rows = [a, b].map(id => ({ ...summary(id, id === a ? "Patient A" : "Patient B"), visitorSequence: 1, unread: true }));
  const h = harness({ inbox: () => ({ conversations: rows }), detail: id => ({ conversation: { ...rows.find(row => row.id === id), messages: [message("visitor-" + id, "Synthetic question")] } }) });
  h.mount(); await tick();
  assert.equal(h.calls.read.length, 0);
  assert.equal((h.chat.markup().match(/data-unread="true"/g) || []).length, 2);
  h.click(a); await tick();
  assert.deepEqual(h.calls.read, [{ id: a, sequence: 1 }]);
  h.refresh(); await tick();
  assert.equal(h.calls.read.length, 1);
  assert.equal((h.chat.markup().match(/data-unread="true"/g) || []).length, 1);
  h.chat.reset();
});

test("Older chats keeps historical patients available during automatic inbox refresh", async () => {
  const cursor = "2026-11-01T00:00:00Z|" + b;
  const h = harness({ inbox: before => before ? { conversations: [{ ...summary(b, "Older patient"), status: "ended" }], before: "" } : { conversations: [summary(a, "Current patient")], before: cursor } });
  h.mount(); await tick(); assert.match(h.chat.markup(), /Older chats/);
  h.action("data-human-older"); await tick(); h.action("data-human-previous");
  assert.match(h.chat.markup(), /<strong>Older<\/strong>/);
  h.refresh(); await tick(); assert.match(h.chat.markup(), /<strong>Older<\/strong>/);
  h.chat.reset();
});

test("typing is throttled and stopped on send, patient switches, blur, hiding and reset without transmitting drafts", async () => {
  const h = harness();h.mount();await tick();h.click(a);await tick();
  h.type("Private draft");h.type("Private draft changed");assert.equal(h.calls.typing.length,1);
  assert.equal(h.calls.typing[0].isTyping,true);assert.doesNotMatch(JSON.stringify(h.calls.typing),/Private draft/);
  h.click(b);await tick();assert.equal(h.calls.typing.at(-1).id,a);assert.equal(h.calls.typing.at(-1).isTyping,false);
  h.type("Another draft");h.events.focusout({target:{matches:()=>true}});assert.equal(h.calls.typing.at(-1).isTyping,false);
  h.type("Next");h.send();await tick();assert.equal(h.calls.typing.at(-1).isTyping,false);
  h.type("Hidden draft");h.state.hidden=true;h.events.visibilitychange();assert.equal(h.calls.typing.at(-1).isTyping,false);
  h.state.hidden=false;h.type("Last draft");h.chat.reset();assert.equal(h.calls.typing.at(-1).isTyping,false);
  const aRows=h.calls.typing.filter(row=>row.id===a);assert.ok(aRows[1].sequence>aRows[0].sequence);
});

test("patient avatars use full-name initials, names show first names, indicators expire and relative times keep absolute tooltips", async () => {
  const row={...summary(a,"Fredilito Sambal"),visitorInitials:"FS",typing:{visitor:{expiresAt:Date.now()+8000}},messages:[{...message("now","Synthetic"),name:"Fredilito Sambal",time:new Date().toISOString()}]};
  const h=harness({inbox:()=>({conversations:[row]}),detail:()=>({conversation:row})});h.mount();await tick();h.click(a);await tick();
  assert.match(h.chat.markup(),/>FS<\/span>/);assert.match(h.chat.markup(),/<strong>Fredilito<\/strong>/);assert.doesNotMatch(h.chat.markup(),/Fredilito Sambal/);
  assert.match(h.chat.markup(),/Fredilito is typing/);assert.match(h.chat.markup(),/Just now/);assert.match(h.chat.markup(),/data-human-time=.*datetime=.*title=/);
  h.refresh();h.refresh();h.refresh();await tick();assert.doesNotMatch(h.chat.markup(),/Fredilito is typing/);h.chat.reset();
});

test("connection choices stay open through polling, slide closed explicitly and End confirmation belongs to the header",async()=>{
 const h=harness({detail:id=>({conversation:{...summary(id,"Patient A"),canEnd:true,messages:[]}})});h.mount();await tick();h.click(a);await tick();
 h.action("data-human-menu-toggle");assert.match(h.chat.markup(),/human-chat-identity-menu is-open/);
 h.refresh();await tick();assert.match(h.chat.markup(),/human-chat-identity-menu is-open/);
 h.events.keydown({key:"Escape",target:{matches:()=>false}});assert.doesNotMatch(h.chat.markup(),/human-chat-identity-menu is-open/);
 h.action("data-human-end");assert.match(h.chat.markup(),/human-chat-header-actions[\s\S]*role="alertdialog"/);h.chat.reset();
});

test("dashboard polling shows unseen chats including history and selecting clears the observed dot before a delayed read completes",async()=>{
 const pending=deferred(),rows=[{id:a,sequence:2,history:true},{id:b,sequence:1,history:false}];
 const h=harness({unread:()=>({unread:rows}),inbox:()=>({conversations:[{...summary(a,"Patient A"),status:"ended",visitorSequence:2,unread:true},{...summary(b,"Patient B"),visitorSequence:1,unread:true}]}),detail:id=>pending.promise});
 h.state.visible=false;h.mount();await tick();assert.equal(h.calls.inbox,0);assert.equal(h.calls.unread,1);assert.doesNotMatch(h.chat.unreadDot(),/hidden/);
 h.state.visible=true;h.mount();await tick();h.click(a);
 assert.doesNotMatch(h.chat.markup(),/data-human-open="a{64}"[\s\S]*?<i class="human-chat-unread" data-unread="true"/);
 assert.doesNotMatch(h.chat.unreadDot(),/hidden/);assert.match(h.chat.unreadDot("history"),/hidden/);
 pending.resolve({conversation:{...summary(a,"Patient A"),status:"ended",visitorSequence:2,unread:true,messages:[]}});await tick();
 assert.deepEqual(h.calls.read,[{id:a,sequence:2}]);h.chat.reset();
});

test("a slow background index cannot erase newer unread messages discovered in the inbox",async()=>{
 const pending=deferred(),h=harness({unread:()=>pending.promise,inbox:()=>({conversations:[{...summary(a,"Patient A"),visitorSequence:2,unread:true}]})});
 h.mount();await tick();assert.doesNotMatch(h.chat.unreadDot(),/hidden/);
 pending.resolve({unread:[]});await tick();assert.doesNotMatch(h.chat.unreadDot(),/hidden/);h.chat.reset();
});

test("failed message reads restore the unread indicator and a successful retry clears only the observed sequence",async()=>{
 let fail=true;
 const row={...summary(a,"Patient A"),visitorSequence:2,unread:true};
 const h=harness({inbox:()=>({conversations:[row]}),detail:()=>{if(fail)throw Error("Synthetic offline");return {conversation:{...row,messages:[]}};}});
 h.mount();await tick();h.click(a);assert.match(h.chat.unreadDot(),/hidden/);await tick();
 assert.doesNotMatch(h.chat.unreadDot(),/hidden/);assert.match(h.chat.markup(),/data-unread="true"/);assert.equal(h.calls.read.length,0);
 fail=false;h.refresh();await tick();assert.match(h.chat.unreadDot(),/hidden/);assert.deepEqual(h.calls.read,[{id:a,sequence:2}]);h.chat.reset();
});

test("failed read receipts restore the dot and do not hide a later patient message",async()=>{
 let fail=true,sequence=2;
 const row=()=>({...summary(a,"Patient A"),visitorSequence:sequence,unread:true});
 const h=harness({inbox:()=>({conversations:[row()]}),detail:()=>({conversation:{...row(),messages:[]}}),read:()=>{if(fail)throw Error("Synthetic offline");return {};}});
 h.mount();await tick();h.click(a);await tick();assert.doesNotMatch(h.chat.unreadDot(),/hidden/);
 fail=false;h.refresh();await tick();assert.match(h.chat.unreadDot(),/hidden/);
 h.state.visible=false;sequence=3;h.state.hidden=false;h.events.online();await tick();
 h.state.visible=true;h.mount();await tick();h.refresh();await tick();
 assert.ok(h.calls.read.some(row=>row.sequence===3));h.chat.reset();
});

test("a live patient event updates the Dashboard badge immediately without visiting Human Chat or waiting for polling",async()=>{
 let rows=[];const h=harness({unread:()=>({unread:rows})});h.state.visible=false;h.mount();await tick();
 assert.match(h.chat.unreadDot(),/hidden/);const before=h.calls.unread;
 rows=[{id:a,sequence:1,history:false}];h.chat.onLiveChange(["humanChats"]);await tick();
 assert.equal(h.calls.unread,before+1);assert.equal(h.calls.inbox,0);assert.equal(h.calls.detail.length,0);assert.doesNotMatch(h.chat.unreadDot(),/hidden/);
 h.chat.onLiveChange(["inventory"]);await tick();assert.equal(h.calls.unread,before+1);h.chat.reset();
});

test("a patient event during an unread read queues another read instead of dropping the update",async()=>{
 const pending=deferred();let count=0;const h=harness({unread:()=>++count===1?pending.promise:{unread:[{id:a,sequence:2,history:false}]}});
 h.state.visible=false;h.mount();await tick();h.chat.onLiveChange(["humanChats"]);pending.resolve({unread:[]});await tick();await tick();
 assert.equal(count,2);assert.doesNotMatch(h.chat.unreadDot(),/hidden/);h.chat.reset();
});

test("current/history searches are separate, escaped, account-scoped and do not change the selected draft",async()=>{
 const rows=[summary(a,"Fredilito Sambal"),{...summary(b,"Balmira Santos"),status:"ended"}];
 const h=harness({inbox:()=>({conversations:rows})});h.mount();await tick();h.click(a);await tick();h.type("Saved reply draft");
 const search=value=>h.events.input({target:{matches:selector=>selector==="[data-human-search]",value}});
 search("Balmira");assert.match(h.chat.markup(),/No matching chats/);assert.match(h.chat.markup(),/Saved reply draft/);
 h.action("data-human-previous");search("balmira");assert.match(h.chat.markup(),/<strong>Balmira<\/strong>/);assert.doesNotMatch(h.chat.markup(),/<strong>Fredilito<\/strong>/);
 search('<script>');assert.match(h.chat.markup(),/value="&lt;script&gt;"/);assert.doesNotMatch(h.chat.markup(),/<script>/);assert.equal(h.calls.inbox,1);
 h.action("data-human-previous");assert.match(h.chat.markup(),/value="Balmira"/);h.chat.reset();assert.doesNotMatch(h.chat.markup(),/value="Balmira"/);
});

test("an older local backend still supplies a Dashboard badge, but authentication failures never fall back",async()=>{
 const h=harness({unread:()=>{throw Object.assign(Error("Older backend"),{status:404});},inbox:()=>({conversations:[{...summary(a,"Patient A"),unread:true,visitorSequence:2}]})});
 h.state.visible=false;h.mount();await tick();assert.doesNotMatch(h.chat.unreadDot(),/hidden/);assert.equal(h.calls.read.length,0);h.chat.reset();
 const denied=harness({unread:()=>{throw Object.assign(Error("Not authorized"),{status:401});}});denied.state.visible=false;denied.mount();await tick();assert.equal(denied.calls.inbox,0);assert.match(denied.chat.unreadDot(),/hidden/);denied.chat.reset();
});
