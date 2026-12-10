'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const source=fs.readFileSync(require.resolve('../../app.js'),'utf8');
function fn(name){const i=source.search(new RegExp('^(?:async )?function '+name+'\\(','m'));assert.ok(i>0,name);const r=source.slice(i),j=r.slice(1).search(/\n(?:async )?function /);return j<0?r:r.slice(0,j+1);}
function fixture(){
 const calls={render:0,confirm:[],persist:0,clear:0,toast:[]};
 const c=vm.createContext({state:{screen:'app',role:'admin',page:'accounts',search:'patient search',subview:'form',filter:'active',selectedId:'saved-patient',firebase:{uid:'admin-one'},syncGeneration:1},modalRoot:{innerHTML:''},document:{querySelector:()=>null,querySelectorAll:()=>[]},canAccessDesktopPage:page=>page==='logs'&&c.state.role==='admin',persistVisibleFormDrafts:()=>calls.persist++,clearVisibleFormDrafts:()=>calls.clear++,confirmAction:(...args)=>calls.confirm.push(args),toast:(...args)=>calls.toast.push(args),renderAtWorkspaceTop:()=>calls.render++,closeModal:()=>{c.modalRoot.innerHTML='';delete c.state.systemLogNavRequest;},syncTopbarProfileMenu(){}});
 for(const name of ['openSystemLogSection','sidebarNavItem','syncWorkspaceSidebar','handleConfirm'])vm.runInContext(fn(name),c);
 return{c,calls};
}
test('System Logs is a neutral expandable parent with three local-icon children and one selected child',()=>{
 const {c}=fixture();for(const section of ['desktop','mobile','activity']){
  Object.assign(c.state,{page:'logs',systemLogSection:section,logsMenuOpen:true});const html=c.sidebarNavItem(['logs','','System Logs']);
  assert.match(html,/data-nav="logs" aria-expanded="true" aria-controls="systemLogsMenu"/);assert.match(html,/class="records-subnav system-logs-subnav open"/);
  assert.equal((html.match(/data-system-log-section=/g)||[]).length,3);assert.equal((html.match(/class="records-subnav-btn active"/g)||[]).length,1);
  assert.match(html,new RegExp('class="records-subnav-btn active" data-system-log-section="'+section+'" aria-current="page"'));
  for(const title of ['Desktop Logs','Mobile Logs','Activity Logs'])assert.ok(html.includes(title));assert.equal((html.match(/class="workspace-icon"/g)||[]).length,5);assert.doesNotMatch(html,/<i\b|<img\b/);
 }
 c.state.logsMenuOpen=false;assert.match(c.sidebarNavItem(['logs','','System Logs']),/data-nav="logs" aria-expanded="false"/);
});
test('opening a workspace child routes to the existing logs page and preserves only its relevant filters',()=>{
 const {c,calls}=fixture();Object.assign(c.state,{logsMenuOpen:false,recordsMenuOpen:true,accessMenuOpen:true,systemLogRoleFilter:'staff',systemLogActionFilter:'inventory',systemLogDateFilter:'2026-11-19'});
 assert.equal(c.openSystemLogSection('mobile'),true);assert.equal(c.state.page,'logs');assert.equal(c.state.systemLogSection,'mobile');assert.equal(c.state.logsMenuOpen,true);assert.equal(c.state.recordsMenuOpen,false);assert.equal(c.state.accessMenuOpen,false);assert.equal(c.state.subview,'list');assert.equal(c.state.selectedId,null);assert.equal(c.state.search,'');
 c.state.search='saved search';c.state.systemLogSourceFilter='mobile';assert.equal(c.openSystemLogSection('activity'),true);assert.equal(c.state.search,'saved search');assert.equal(c.state.systemLogSourceFilter,'all');assert.equal(c.state.systemLogRoleFilter,'staff');assert.equal(c.state.systemLogDateFilter,'2026-11-19');assert.equal(calls.render,2);
 assert.equal(c.state.systemLogActionFilter,'all');c.openSystemLogSection('desktop');assert.equal(c.state.systemLogActionFilter,'login');
});
test('unsaved edits remain until confirmation and stale confirmations cannot discard another session',async()=>{
 const {c,calls}=fixture();c.state.formDirty=true;c.openSystemLogSection('activity');assert.equal(c.state.page,'accounts');assert.equal(c.state.selectedId,'saved-patient');assert.equal(calls.persist,1);assert.equal(calls.clear,0);assert.equal(calls.confirm[0][2],'systemLogSectionDiscard');
 c.state.syncGeneration++;assert.equal(await c.handleConfirm('systemLogSectionDiscard','activity'),false);assert.equal(c.state.formDirty,true);assert.equal(calls.clear,0);
 c.state.syncGeneration--;assert.equal(await c.handleConfirm('systemLogSectionDiscard','mobile'),false);assert.equal(calls.clear,0);
 assert.equal(await c.handleConfirm('systemLogSectionDiscard','activity'),true);assert.equal(c.state.page,'logs');assert.equal(c.state.systemLogSection,'activity');assert.equal(c.state.formDirty,false);assert.equal(calls.clear,1);
});
test('invalid sections, non-admin/locked sessions and pending saves or exports cannot enter a log section',()=>{
 const {c,calls}=fixture();for(const section of ['all','<script>','constructor'])assert.equal(c.openSystemLogSection(section),false);
 for(const role of ['staff','doctor','patient']){c.state.role=role;assert.equal(c.openSystemLogSection('desktop'),false);}c.state.role='admin';c.state.screen='pin-lock';assert.equal(c.openSystemLogSection('desktop'),false);c.state.screen='app';
 for(const field of ['systemLogExportBusy','smpeSaving','medicineSaving','supplySaving','supplyStockSaving','profilePhotoOperation']){c.state[field]=true;assert.equal(c.openSystemLogSection('mobile'),false,field);delete c.state[field];}
 assert.equal(calls.render,0);assert.equal(c.state.page,'accounts');assert.equal(c.state.selectedId,'saved-patient');
});
test('expanding System Logs only changes the menu, never the current form or draft',()=>{
 const {c,calls}=fixture();c.state.formDirty=true;let handler;c.document.addEventListener=(type,fn)=>{if(type==='click')handler=fn;};
 const start=source.indexOf('document.addEventListener("click",'),end=source.indexOf('document.addEventListener("input",',start);vm.runInContext(source.slice(start,end),c);
 const button={dataset:{nav:'logs'},matches:()=>false,closest:()=>null,blur(){}};const target={matches:()=>false,closest:selector=>selector.startsWith('button,')?button:null};
 handler({target});assert.equal(c.state.logsMenuOpen,true);assert.equal(c.state.page,'accounts');assert.equal(c.state.formDirty,true);assert.equal(c.state.selectedId,'saved-patient');assert.equal(calls.render,0);assert.equal(calls.clear,0);assert.equal(calls.confirm.length,0);
 handler({target});assert.equal(c.state.logsMenuOpen,false);
});
