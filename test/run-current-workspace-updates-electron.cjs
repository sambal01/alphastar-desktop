'use strict';
const {spawnSync}=require('node:child_process'),path=require('node:path'),fs=require('node:fs'),os=require('node:os');
const env={...process.env};delete env.ELECTRON_RUN_AS_NODE;env.ALPHASTAR_UI_TEST_PARENT_PID=String(process.pid);
const directory=fs.mkdtempSync(path.join(os.tmpdir(),'alphastar-current-workspace-')),log=path.join(directory,'output.log'),fd=fs.openSync(log,'wx');let result;
try{result=spawnSync(require('electron'),[path.join(__dirname,'current-workspace-updates.electron.cjs')],{env,stdio:['ignore',fd,fd],windowsHide:true,timeout:85000});}finally{fs.closeSync(fd);}
process.stdout.write(fs.readFileSync(log,'utf8'));if(result.error)process.stderr.write(result.error.message+'\n');
if(result.status===0&&!result.error){fs.unlinkSync(log);fs.rmdirSync(directory);}else process.stderr.write('Offline test log: '+log+'\n');process.exit(result.status??1);
