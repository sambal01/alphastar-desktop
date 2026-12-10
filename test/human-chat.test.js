const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const {registerTawkDashboard}=require('../desktop-tawk');

test('Human Chat uses its active view as the top workspace title without changing other page headings',()=>{
  const source=fs.readFileSync(path.join(__dirname,'../src/app.js'),'utf8'),start=source.indexOf('function workspacePageMeta('),end=source.indexOf('\nfunction ',start+1);
  const context=vm.createContext({state:{page:'human-chat'},pageMeta:{dashboard:['Dashboard',''],profile:['Profile','']},window:{AlphaHumanChat:{pageTitle:()=> 'Current chats'}}});
  vm.runInContext(source.slice(start,end),context);
  assert.equal(context.workspacePageMeta()[0],'Current chats');
  context.window.AlphaHumanChat.pageTitle=()=> 'Chats history';assert.equal(context.workspacePageMeta()[0],'Chats history');
  assert.equal(context.workspacePageMeta('profile')[0],'Profile');context.window.AlphaHumanChat={};assert.equal(context.workspacePageMeta()[0],'Current chats');
});

test('Chat Support workspace navigation keeps its route and never renders a red dot for staff or admin',()=>{
  const source=fs.readFileSync(path.join(__dirname,'../src/app.js'),'utf8'),start=source.indexOf('function sidebarNavItem('),end=source.indexOf('\nfunction ',start+1);
  assert.ok(start>=0&&end>start);
  const context=vm.createContext({state:{page:'dashboard',role:'staff'},window:{AlphaHumanChat:{unreadDot(){throw Error('Workspace must not request an unread badge');}}}});
  vm.runInContext(source.slice(start,end),context);
  for(const role of ['staff','admin'])for(const page of ['dashboard','human-chat']){
    context.state.role=role;context.state.page=page;
    const html=context.sidebarNavItem(['human-chat','fa-comments','Chat Support']);
    assert.match(html,/data-nav="human-chat"/);assert.match(html,/Chat Support/);assert.doesNotMatch(html,/Human Chat|human-chat-nav-dot|data-human-nav-unread/);
  }
});

test('chat notifications use Chat Support without changing their routing or action',()=>{
  const source=fs.readFileSync(path.join(__dirname,'../src/app.js'),'utf8'),start=source.indexOf('function notificationTypeMeta('),end=source.indexOf('\nfunction ',start+1),context=vm.createContext({});
  vm.runInContext(source.slice(start,end),context);
  for(const notice of [{type:'human_chat'},{referenceType:'humanChats'}]){
    const result=context.notificationTypeMeta(notice);
    assert.equal(result.label,'Chat Support');assert.equal(result.className,'human-chat');assert.equal(result.action,'Open this Chat');
  }
});
test('Human Chat summaries have the query index while summaries and messages remain server-only',()=>{
  const {rules}=JSON.parse(fs.readFileSync(path.join(__dirname,'../firebase/database.rules.json'),'utf8'));
  assert.equal(rules['.read'],false);assert.equal(rules['.write'],false);
  assert.deepEqual(rules.humanChats,{'.read':false,'.write':false,'.indexOn':['updatedAt']});
  assert.deepEqual(rules.humanChatMessages,{'.read':false,'.write':false});
  const backend=fs.readFileSync(path.join(__dirname,'../backend/src/human-chat.js'),'utf8');
  assert.match(backend,/ref\("humanChats"\)\.orderByChild\("updatedAt"\)/);
  assert.match(backend,/query\.limitToLast\(50\)\.get\(\)/);
});

test('desktop opens only the official agent dashboard and rejects untrusted frames',async()=>{
  let handler;const urls=[],frame={},webContents={mainFrame:frame};registerTawkDashboard({ipcMain:{removeHandler(){},handle(_name,fn){handler=fn;}},shell:{async openExternal(url){urls.push(url);}}},{webContents});
  await assert.rejects(()=>handler({sender:{},senderFrame:frame}));await assert.rejects(()=>handler({sender:webContents,senderFrame:{}}));
  await handler({sender:webContents,senderFrame:frame});assert.deepEqual(urls,['https://dashboard.tawk.to/']);
});
test('Human Chat escapes untrusted visitor details and saved transcript content',async()=>{
  const source=fs.readFileSync(path.join(__dirname,'../src/js/human-chat.js'),'utf8');
  let owner='staff-a'; const pending=[];
  const context=vm.createContext({window:{},Date,document:{addEventListener(){},querySelector:()=>null},setInterval:()=>1,clearInterval(){},setTimeout,clearTimeout,
    AlphaFirebase:{humanChats:()=>new Promise(resolve=>pending.push(resolve)),humanChat:async()=>({conversation:{}})}});
  vm.runInContext(source,context);const chat=context.window.AlphaHumanChat;
  chat.mount({owner,currentOwner:()=>owner,token:()=>'synthetic-token',isCurrent:()=>true});
  await new Promise(resolve=>setImmediate(resolve));
  pending[0]({configured:true,conversations:[{id:'a',provider:'alphastar',visitorName:'<img onerror="bad">',visitorEmail:'synthetic@example.test',status:'waiting'}]});await new Promise(resolve=>setImmediate(resolve));
  assert.doesNotMatch(chat.markup(),/<img onerror/);assert.match(chat.markup(),/&lt;img/);
  chat.reset();assert.doesNotMatch(chat.markup(),/synthetic@example.test/);
  chat.mount({owner:'staff-a',currentOwner:()=>owner,token:()=>'synthetic-token',isCurrent:()=>true});await new Promise(resolve=>setImmediate(resolve));owner='staff-b';pending[1]({configured:true,conversations:[{id:'b',provider:'alphastar',visitorName:'Private old-account message'}]});await new Promise(resolve=>setImmediate(resolve));
  assert.doesNotMatch(chat.markup(),/Private old-account/);
});
