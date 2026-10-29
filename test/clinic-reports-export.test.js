'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs/promises'),os=require('node:os'),path=require('node:path'),{pathToFileURL}=require('node:url'),{inflateRawSync}=require('node:zlib');
const Reports=require('../src/js/clinic-reports'),{validatePayload,buildClinicReportWorkbook,createClinicReportPdf,registerClinicReportExports,exportFilename}=require('../clinic-reports-export');
function payload(format='xlsx',kind='monthly'){return{format,report:Reports.build({appointments:[{id:'a',date:'2026-10-22',status:'completed',patientName:'NEVER-EXPORT-PATIENT'}],queue:[],medicalRecords:[],inventory:[],transactions:[]},kind,'2026-10-22',{now:new Date('2026-10-22T04:00:00Z')})};}
function entries(buffer){const files={};let offset=0;while(buffer.readUInt32LE(offset)===0x04034b50){const size=buffer.readUInt32LE(offset+18),n=buffer.readUInt16LE(offset+26),extra=buffer.readUInt16LE(offset+28),name=buffer.subarray(offset+30,offset+30+n).toString(),start=offset+30+n+extra;files[name]=inflateRawSync(buffer.subarray(start,start+size)).toString();offset=start+size;}return files;}
test('real report XLSX has two useful worksheets, typed dates/counts, frozen headers, complete daily rows and live total formulas',()=>{
  const files=entries(buildClinicReportWorkbook(payload())),summary=files['xl/worksheets/sheet1.xml'],daily=files['xl/worksheets/sheet2.xml'];
  assert.match(files['xl/workbook.xml'],/sheet name="Summary"/);assert.match(files['xl/workbook.xml'],/sheet name="Daily Activity"/);assert.match(daily,/<c r="A9" s="6"><v>\d+<\/v>/);
  assert.match(daily,/<c r="B30" s="9"><v>1<\/v>/);assert.match(daily,/<f>SUM\(B9:B39\)<\/f><v>1<\/v>/);assert.match(daily,/autoFilter ref="A8:F39"/);assert.match(daily,/ySplit="8"/);
  assert.match(summary,/not a period-end balance/);assert.match(summary,/Scheduled appointment date/);assert.doesNotMatch(Object.values(files).join(''),/NEVER-EXPORT-PATIENT|patientName|medicalHistory|externalLink/);
  assert.equal(exportFilename(payload().report,'pdf'),'alphastar-monthly-report-2026-10-01-to-2026-10-31.pdf');
});
test('all periods export and malformed/tampered reports fail closed; unknown strings never become content or formulas',()=>{
  for(const kind of ['daily','weekly','monthly'])assert.ok(buildClinicReportWorkbook(payload('xlsx',kind)).length>1000);
  for(const p of [null,{...payload(),format:'csv'},{...payload(),report:{}},{...payload(),report:{...payload().report,start:'2026-09-01'}}])assert.throws(()=>validatePayload(p));
  const p=payload();p.report.patientName='=HYPERLINK("https://example.invalid")';p.report.title='<script>never</script>';assert.doesNotMatch(Object.values(entries(buildClinicReportWorkbook(p))).join(''),/HYPERLINK|script|example.invalid/);
});
function native(choice={canceled:true}){let handler,calls=0;const frame={},contents={mainFrame:frame,getURL:()=>pathToFileURL(path.join(__dirname,'../src/index.html')).href};registerClinicReportExports({ipcMain:{removeHandler(){},handle:(_name,fn)=>{handler=fn;}},BrowserWindow:class{constructor(){this.webContents={setWindowOpenHandler(){},session:{webRequest:{onBeforeRequest(){}}},on(){},printToPDF:async()=>Buffer.from('%PDF-synthetic')};}async loadURL(){}isDestroyed(){return false;}destroy(){}},dialog:{showSaveDialog:async(_win,options)=>{calls++;assert.match(options.title,/Export Monthly Report to PDF/);assert.deepEqual(options.filters,[{name:'PDF document',extensions:['pdf']}]);assert.deepEqual(options.properties,['showOverwriteConfirmation']);return typeof choice==='function'?choice():choice;}}},{webContents:contents});return{invoke:(p=payload('pdf'),event={sender:contents,senderFrame:frame})=>handler(event,p),contents,frame,calls:()=>calls};}
test('only an explicit Save location writes a synthetic PDF; Excel, cancellation, invalid input and extensions do not write',async()=>{
  assert.deepEqual(await native().invoke(),{canceled:true});const dir=await fs.mkdtemp(path.join(os.tmpdir(),'alphastar-report-export-')),file=path.join(dir,'synthetic.pdf');
  try{assert.equal((await native({canceled:false,filePath:file}).invoke()).ok,true);assert.match((await fs.readFile(file)).toString(),/^%PDF/);assert.match((await native({canceled:false,filePath:path.join(dir,'wrong.xlsx')}).invoke()).error,/\.pdf filename/);const f=native();assert.equal((await f.invoke({format:'pdf',report:{}})).ok,false);assert.match((await f.invoke(payload('xlsx'))).error,/PDF export only/);assert.equal(f.calls(),0);}
  finally{await fs.rm(file,{force:true});await fs.rmdir(dir);}
});
test('wrong windows/subframes/origins and simultaneous exports never open unintended dialogs',async()=>{
  const f=native();await assert.rejects(f.invoke(payload(),{sender:{},senderFrame:f.frame}),/Untrusted/);await assert.rejects(f.invoke(payload(),{sender:f.contents,senderFrame:{}}),/Untrusted/);f.contents.getURL=()=> 'https://example.invalid';await assert.rejects(f.invoke(),/Untrusted/);assert.equal(f.calls(),0);
  let finish;const busy=native(()=>new Promise(resolve=>{finish=resolve;})),one=busy.invoke();assert.match((await busy.invoke()).error,/already open/);assert.equal(busy.calls(),1);finish({canceled:true});await one;assert.equal((await busy.invoke({})).ok,false);
});
test('PDF export is offline, branded, sandboxed and paginated; it includes definitions but no raw identities',async()=>{
  let html,settings,filter,destroyed=false;
  class PdfWindow{constructor(options){assert.equal(options.show,false);assert.equal(options.webPreferences.sandbox,true);assert.equal(options.webPreferences.javascript,false);this.webContents={setWindowOpenHandler(){},session:{webRequest:{onBeforeRequest:fn=>{filter=fn;}}},on(){},printToPDF:async options=>{settings=options;return Buffer.from('%PDF-synthetic');}};}async loadURL(url){html=decodeURIComponent(url.split('charset=utf-8,')[1]);}isDestroyed(){return destroyed;}destroy(){destroyed=true;}}
  await createClinicReportPdf(PdfWindow,payload('pdf'));assert.equal(destroyed,true);assert.equal(settings.landscape,true);assert.equal(settings.pageSize,'A4');assert.match(settings.footerTemplate,/pageNumber.*totalPages/);
  for(const term of ['Monthly Report','2026-10-01','2026-10-31','Daily Activity','SMPE','Medicine Inventory','not a period-end balance'])assert.ok(html.includes(term));assert.doesNotMatch(html,/NEVER-EXPORT-PATIENT|src="https?:|<script>/);assert.match(html,/display:table-header-group/);
  filter({url:'https://example.invalid'},reply=>assert.equal(reply.cancel,true));filter({url:'data:image/png;base64,qa'},reply=>assert.equal(reply.cancel,false));
});
