const {app,BrowserWindow}=require('electron'),fs=require('node:fs'),path=require('node:path'),vm=require('node:vm'),assert=require('node:assert/strict');
require('./electron-test-lifecycle.cjs').installTestLifecycle(app);
const root=path.resolve(__dirname,'..'),source=fs.readFileSync(path.join(root,'src/js/human-chat.js'),'utf8');
const extract=name=>{const start=source.indexOf('  function '+name+'('),end=source.indexOf('\n  }',start);return source.slice(start,end+4);};
const context=vm.createContext({previous:false,conversations:[],searches:{current:'',history:''},inboxLoading:false,olderCursor:null});
vm.runInContext(extract('listMarkup')+'\n'+extract('detailMarkup'),context);
app.disableHardwareAcceleration();
app.whenReady().then(async()=>{
 const output=path.join(root,'.tmp/forms-empty-states');fs.mkdirSync(output,{recursive:true});
 const font=fs.readFileSync(path.join(root,'src/assets/fonts/Poppins-Medium.ttf')).toString('base64');
 const css=fs.readFileSync(path.join(root,'src/styles.css'),'utf8').replaceAll('./assets/fonts/Poppins-Medium.ttf','data:font/ttf;base64,'+font);
 const win=new BrowserWindow({show:false,width:1280,height:900,webPreferences:{sandbox:true,contextIsolation:true,nodeIntegration:false}});
 try{
  for(const history of [false,true]){
   context.previous=history;
   const html='<html><head><meta charset="utf-8"><style>'+css+'</style></head><body style="padding:32px"><h1>'+(history?'Chats history':'Current chats')+'</h1><section class="human-chat-workspace"><div class="human-chat-columns"><aside class="human-chat-list">'+context.listMarkup()+'</aside><article class="human-chat-detail">'+context.detailMarkup(null)+'</article></div></section></body></html>';
   await win.loadURL('data:text/html;charset=utf-8,'+encodeURIComponent(html));
   await win.webContents.executeJavaScript('document.fonts.ready');
   const result=await win.webContents.executeJavaScript(`(()=>{const visible=[...document.querySelectorAll('.human-chat-empty-state')].filter(node=>getComputedStyle(node).display!=='none');return {text:visible.map(node=>node.textContent.trim()),fits:visible.every(node=>{const a=node.getBoundingClientRect(),b=node.parentElement.getBoundingClientRect();return a.left>=b.left&&a.right<=b.right&&a.top>=b.top&&a.bottom<=b.bottom;})};})()`);
   assert.deepEqual(result.text,history?['Select a conversation']:['No current chats','Select a conversation']);assert.equal(result.fits,true);
   fs.writeFileSync(path.join(output,history?'history.png':'current.png'),(await win.webContents.capturePage()).toPNG());
  }
  console.log('PASS: current/history empty states are visible, balanced and contained.');
 }finally{win.destroy();}
 app.quit();
}).catch(error=>{console.error(error);app.exit(1);});
