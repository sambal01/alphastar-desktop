const {spawnSync}=require('node:child_process'),path=require('node:path'),env={...process.env};delete env.ELECTRON_RUN_AS_NODE;
const result=spawnSync(require('electron'),[path.join(__dirname,'medical-record-empty-states.electron.cjs')],{env,stdio:'inherit',windowsHide:true,timeout:60000});
if(result.error)console.error(result.error);process.exit(result.status??1);
