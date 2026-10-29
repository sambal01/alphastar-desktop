"use strict";
// Real sign-in, PIN, menu and logout handlers. All identities/data are synthetic;
// provider calls are stubbed and external requests are blocked.
const {app,BrowserWindow}=require("electron"),assert=require("node:assert/strict"),path=require("node:path");
const {installTestLifecycle,safeWrite}=require("./electron-test-lifecycle.cjs");
installTestLifecycle(app);app.disableHardwareAcceleration();
app.whenReady().then(async()=>{
  const win=new BrowserWindow({show:false,width:1280,height:940,webPreferences:{sandbox:true,contextIsolation:true,nodeIntegration:false,backgroundThrottling:false,offscreen:true,partition:"workspace-reset-offline-"+process.pid}});
  win.webContents.session.webRequest.onBeforeRequest((details,done)=>done({cancel:!details.url.startsWith("file:")&&!details.url.startsWith("data:")}));
  try{
    await win.loadFile(path.join(__dirname,"../src/index.html"));
    const result=await win.webContents.executeJavaScript("("+(async function(){
      const check=(value,message)=>{if(!value)throw Error(message);};
      const until=async predicate=>{for(let i=0;i<150&&!predicate();i++)await new Promise(resolve=>setTimeout(resolve,20));check(predicate(),"Synthetic UI operation completed");};
      document.querySelector("#introSplash")?.remove();stopRealtimeSync();
      const errors=[];window.addEventListener("error",event=>errors.push(event.message));
      startRealtimeSync=()=>{};scheduleRealtimePoll=()=>{};ensureFirebaseSession=async()=>true;
      refreshCanonicalOwnProfile=async()=>true;loadFirebaseData=async()=>true;
      AlphaFirebase.configured=()=>true;AlphaFirebase.friendlyError=error=>error.message||String(error);
      let role="admin",signIns=0,pinChecks=0,logouts=0;
      AlphaFirebase.signIn=async()=>{signIns++;return{uid:"workspace-reset-"+role,email:role+"@example.test",idToken:"synthetic-token",refreshToken:"synthetic-refresh",expiresIn:3600};};
      AlphaFirebase.getUserProfile=async()=>({role,status:"active",email:role+"@example.test",name:"Synthetic "+role});
      AlphaFirebase.startStaffTwoFactor=async()=>({configured:true});
      AlphaFirebase.verifyStaffTwoFactor=async(_token,_code,pin)=>{check(pin==="012345","PIN is still required");pinChecks++;return{deviceId:"synthetic-device",sessionId:"synthetic-session"};};
      AlphaFirebase.logoutStaffSession=async()=>{logouts++;return{};};
      const menus=["recordsMenuOpen","queueMenuOpen","appointmentsMenuOpen","accessMenuOpen","scheduleMenuOpen","sidebarOpen","profileOpen","tvDisplayOpen"];
      const checkClean=label=>{
        check(state.page==="dashboard"&&state.filter==="all"&&state.search===""&&state.subview==="list",label+": clean dashboard navigation");
        check(state.selectedId===null&&state.smpeSelection===null&&state.pendingNav===null&&!state.formDirty,label+": no retained record/draft selection");
        check(state.medicalRecordsView==="patients"&&menus.every(key=>state[key]===false),label+": every workspace menu closed");
        if(state.screen==="app"){
          check(document.querySelector('.nav-list [data-nav="dashboard"].active'),label+": Dashboard highlighted");
          check([...document.querySelectorAll('.nav-list [aria-expanded]')].every(button=>button.getAttribute("aria-expanded")==="false"),label+": no expanded sidebar groups");
          check(!document.querySelector(".patient-record-detail, .smpe-paper, .tv-display"),label+": no old clinical view");
        }
      };
      const typePin=()=>{const input=document.querySelector("#staffLoginPin");input.value="012345";input.dispatchEvent(new Event("input",{bubbles:true}));};
      const signIn=async()=>{
        Object.assign(state,{loginMode:role,rememberMe:false});render();
        document.querySelector("#loginEmail").value=role+"@example.test";
        document.querySelector("#loginPassword").value="SyntheticPasswordForOfflineTest!";
        document.querySelector("#rememberLogin").checked=false;
        document.querySelector("#loginForm").requestSubmit();await until(()=>state.screen==="otp");
        check(!document.querySelector(".app-shell"),"Workspace is unavailable before PIN verification");
        typePin();await until(()=>state.screen==="app");checkClean(role+" fresh sign-in");
      };
      let cases=0;
      for(role of ["admin","staff"]){
        await signIn();
        for(const view of ["patient-detail","smpe-history","queue-history","appointments",...(role==="admin"?["accounts"]:[])]){
          data.patients=[{id:"PAT-SYNTHETIC",userId:"synthetic-patient",name:"Synthetic Patient",age:18,sex:"Female",contact:"09000000001",email:"patient@example.test",consultations:[],prescriptions:[],labs:[]}];
          data.medicalRecords=[];saveLocalData();
          if(view==="patient-detail"||view==="smpe-history"){
            document.querySelector('.nav-list [data-nav="records"]').click();
            document.querySelector('[data-medical-records-view="'+(view==="smpe-history"?"history":"patients")+'"]').click();
            if(view==="patient-detail")document.querySelector('[data-patient-view="PAT-SYNTHETIC"]').click();
            check(state.recordsMenuOpen&&state.page==="records","Medical Records starts expanded before logout");
          }else if(view==="queue-history"){
            document.querySelector('.nav-list [data-nav="queue"]').click();document.querySelector('[data-queue-view="history"]').click();
          }else if(view==="appointments"){
            document.querySelector('.nav-list [data-nav="appointments"]').click();document.querySelector('[data-appointment-section="history"]').click();
          }else{
            document.querySelector('.nav-list [data-nav="access"]').click();document.querySelector('[data-access-view="accounts"]').click();
          }
          const page=state.page,section=state.medicalRecordsView,record=state.selectedId;
          if(view==="smpe-history"){
            const workspace=app.firstElementChild;lockDesktopWorkspace();typePin();await until(()=>state.screen==="app");
            check(state.page===page&&state.medicalRecordsView===section&&state.recordsMenuOpen&&app.firstElementChild===workspace,"PIN unlock retains the same workspace instead of applying fresh-login reset");
          }
          lastRemoteSignature=dataSignature();
          const cacheKey=accountStorageKey(DATA_KEY_BASE),cache=localStorage.getItem(cacheKey);
          const oldWorkspace=app.firstElementChild;
          document.querySelector(".sidebar-logout").click();modalRoot.querySelector("[data-close-modal]").click();
          check(state.screen==="app"&&state.page===page&&state.selectedId===record&&app.firstElementChild===oldWorkspace,"Cancel Logout preserves the exact view");
          document.querySelector(".sidebar-logout").click();modalRoot.querySelector('[data-confirm="logout"]').click();
          await until(()=>state.screen==="login");checkClean(role+" logout from "+view);
          check(!storedValue(APP_PAGE_KEY)&&!storedValue(APP_FILTER_KEY)&&!state.firebase,"Logout removes stored workspace destination/session");
          check(localStorage.getItem(cacheKey)===cache,"Navigation reset does not delete or rewrite saved patient data");
          await signIn();cases++;
        }
        // Move between roles through the same confirmed logout path.
        lastRemoteSignature=dataSignature();await handleConfirm("logout","yes");checkClean(role+" final logout");
      }
      check(errors.length===0,errors.join("; "));desktopIdleGuard.stop();clearTimeout(formDraftSaveTimer);
      return{cases,signIns,pinChecks,logouts};
    }).toString()+")()");
    assert.equal(result.cases,9);assert.equal(result.signIns,11);assert.equal(result.pinChecks,13);assert.equal(result.logouts,11);
    safeWrite(1,"PASS: Admin/Staff password + PIN login, logout/relogin from nine record/menu views, collapsed fresh dashboard, cleared selections, Cancel preservation, same-view PIN unlock, and unchanged saved patient data. Synthetic data only; no network.\n");
  }finally{if(!win.isDestroyed())win.destroy();}
}).then(()=>app.quit()).catch(error=>{safeWrite(2,String(error.stack||error)+"\n");app.exit(1);});
