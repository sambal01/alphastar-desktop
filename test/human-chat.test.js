const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const {registerTawkDashboard}=require('../desktop-tawk');
test('desktop opens only the official agent dashboard and rejects untrusted frames',async()=>{
  let handler;const urls=[],frame={},webContents={mainFrame:frame};registerTawkDashboard({ipcMain:{removeHandler(){},handle(_name,fn){handler=fn;}},shell:{async openExternal(url){urls.push(url);}}},{webContents});
  await assert.rejects(()=>handler({sender:{},senderFrame:frame}));await assert.rejects(()=>handler({sender:webContents,senderFrame:{}}));
  await handler({sender:webContents,senderFrame:frame});assert.deepEqual(urls,['https://dashboard.tawk.to/']);
});
test('Human Chat escapes untrusted visitor details and saved transcript content',async()=>{
  const source=fs.readFileSync(path.join(__dirname,'../src/js/human-chat.js'),'utf8');
  let owner='staff-a'; const pending=[];
  const context=vm.createContext({window:{},Date,document:{addEventListener(){},querySelector:()=>null},setInterval:()=>1,clearInterval(){},
    AlphaFirebase:{humanChats:()=>new Promise(resolve=>pending.push(resolve)),humanChat:async()=>({conversation:{}})}});
  vm.runInContext(source,context);const chat=context.window.AlphaHumanChat;
  chat.mount({owner,currentOwner:()=>owner,token:()=>'',isCurrent:()=>true});
  pending[0]({configured:true,conversations:[{id:'a',visitorName:'<img onerror="bad">',visitorEmail:'synthetic@example.test',status:'active'}]});await new Promise(resolve=>setImmediate(resolve));
  assert.doesNotMatch(chat.markup(),/<img onerror/);assert.match(chat.markup(),/&lt;img/);
  chat.reset();assert.doesNotMatch(chat.markup(),/synthetic@example.test/);
  chat.mount({owner:'staff-a',currentOwner:()=>owner,token:()=>'',isCurrent:()=>true});owner='staff-b';pending[1]({configured:true,conversations:[{id:'b',visitorName:'Private old-account message'}]});await new Promise(resolve=>setImmediate(resolve));
  assert.doesNotMatch(chat.markup(),/Private old-account/);
});
