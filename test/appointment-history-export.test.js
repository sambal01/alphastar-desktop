'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs/promises'),os=require('node:os'),path=require('node:path'),{inflateRawSync}=require('node:zlib'),{pathToFileURL}=require('node:url');
const {validatePayload,filterSummary,exportFilename,buildAppointmentHistoryWorkbook,createAppointmentHistoryPdf,registerAppointmentHistoryExports,MAX_ROWS}=require('../appointment-history-export');
const row={patientName:'Synthetic Patient',patientNo:'PAT-00001',appointmentId:'APPT-00001',service:'Vaccination Services',date:'2026-10-22',time:'9:00 AM - 10:00 AM',status:'Completed'};
const payload=(patch={})=>({format:'xlsx',rows:[row],filters:{search:'Synthetic',dateMode:'custom_range',dateFrom:'2026-10-01',dateTo:'2026-10-31',service:'Vaccination Services',status:'completed'},...patch});
function entries(buffer){const files={};let offset=0;while(buffer.readUInt32LE(offset)===0x04034b50){const size=buffer.readUInt32LE(offset+18),n=buffer.readUInt16LE(offset+26),extra=buffer.readUInt16LE(offset+28),name=buffer.subarray(offset+30,offset+30+n).toString(),start=offset+30+n+extra;files[name]=inflateRawSync(buffer.subarray(start,start+size)).toString();offset=start+size;}return files;}
test('real XLSX preserves text identifiers, numeric appointment dates, filter scope, frozen headers and repeated print titles',()=>{
  const files=entries(buildAppointmentHistoryWorkbook(payload())),sheet=files['xl/worksheets/sheet1.xml'];
  assert.match(files['xl/workbook.xml'],/sheet name="Home Service History"/);assert.match(files['xl/workbook.xml'],/Print_Titles/);assert.match(sheet,/autoFilter ref="A7:G8"/);assert.match(sheet,/xSplit="2" ySplit="7"/);
  assert.match(sheet,/<c r="B8"[^>]*t="inlineStr"/);assert.match(sheet,/PAT-00001/);assert.match(sheet,/APPT-00001/);
  assert.equal(Number(sheet.match(/<c r="E8"[^>]*><v>([^<]+)/)[1]),Date.parse(row.date)/86400000+25569);assert.match(files['xl/styles.xml'],/formatCode="yyyy-mm-dd"/);
  assert.match(sheet,/Custom Date Range; From: 2026-10-01; To: 2026-10-31; Status: completed; Service: Vaccination Services/);
  assert.match(sheet,/mergeCell ref="A4:G4"/);assert.match(files['xl/styles.xml'],/numFmtId="164"[^>]*><alignment horizontal="center"/);
  assert.match(exportFilename('pdf',new Date('2026-10-21T16:02:03Z')),/alphastar-home-service-history-2026-10-22-00-02-03.pdf/);
});
test('only history table fields are allowed; formula-like text and HTML stay escaped and never execute',()=>{
  const p=payload({rows:[{...row,patientName:'=HYPERLINK("https://example.invalid")',service:'<script>bad()</script>',notes:'CLINICAL-SECRET',phone:'SECRET-PHONE'}]});
  const sheet=entries(buildAppointmentHistoryWorkbook(p))['xl/worksheets/sheet1.xml'];assert.match(sheet,/t="inlineStr".*=HYPERLINK/);assert.match(sheet,/&lt;script&gt;/);assert.doesNotMatch(sheet,/<f>|CLINICAL-SECRET|SECRET-PHONE|<script>|externalLink/);
  assert.deepEqual(Object.keys(validatePayload(p).rows[0]).sort(),Object.keys(row).sort());assert.equal(filterSummary({}),'All loaded home service history');
});
test('long search filters remain wrapped and fully readable rather than disappearing beyond the sheet edge',()=>{
  const p=payload({filters:{search:'Synthetic '.repeat(90)}}),files=entries(buildAppointmentHistoryWorkbook(p)),sheet=files['xl/worksheets/sheet1.xml'];
  assert.ok(Number(sheet.match(/<row r="4" ht="([0-9]+)" customHeight="1">/)[1])>=84);assert.match(sheet,/<c r="A4" s="8"/);assert.match(files['xl/styles.xml'],/fontId="3"[^>]*applyAlignment="1"><alignment vertical="center" wrapText="1"/);
});
test('the preload and main process both register the home service history export bridge',async()=>{
  assert.match(await fs.readFile(path.join(__dirname,'../preload.js'),'utf8'),/exportAppointmentHistory:.*ipcRenderer.invoke\("desktop:appointment-history-export", payload\)/);
  const main=await fs.readFile(path.join(__dirname,'../main.js'),'utf8');assert.match(main,/require\("\.\/appointment-history-export"\)/);assert.match(main,/registerAppointmentHistoryExports\(\{ ipcMain, BrowserWindow, dialog \}, mainWindow\)/);
});
test('empty, pending, malformed and oversized requests fail without silent truncation; missing dates are not invented',()=>{
  for(const p of [null,payload({format:'csv'}),payload({rows:[]}),payload({rows:Array(MAX_ROWS+1).fill(row)}),payload({rows:[{...row,status:'Pending'}]}),payload({rows:[null]}),payload({rows:[{...row,service:{}}]}),payload({rows:[{...row,patientName:'x'.repeat(501)}]})])assert.throws(()=>validatePayload(p));
  for(const status of ['Completed','Expired','Cancelled','No show'])assert.equal(validatePayload(payload({rows:[{...row,status}]})).rows[0].status,status);
  const sheet=entries(buildAppointmentHistoryWorkbook(payload({rows:[{...row,date:''},{...row,date:'2026-02-31'}]})))['xl/worksheets/sheet1.xml'];assert.match(sheet,/Not scheduled/);assert.match(sheet,/2026-02-31/);assert.doesNotMatch(sheet,/NaN/);
});
function native(choice={canceled:true}){let handler,calls=0;const frame={},contents={mainFrame:frame,getURL:()=>pathToFileURL(path.join(__dirname,'../src/index.html')).href};registerAppointmentHistoryExports({ipcMain:{removeHandler(){},handle:(name,fn)=>{assert.equal(name,'desktop:appointment-history-export');handler=fn;}},BrowserWindow:class{constructor(){throw Error('Unexpected PDF generation');}},dialog:{showSaveDialog:async(_win,options)=>{calls++;assert.match(options.title,/Export Home Service History to/);return typeof choice==='function'?choice():choice;}}},{webContents:contents});return{invoke:(p=payload(),event={sender:contents,senderFrame:frame})=>handler(event,p),contents,frame,calls:()=>calls};}
test('native dialog handles cancellation, workbook saving, extension errors and filesystem failures truthfully',async()=>{
  assert.deepEqual(await native().invoke(),{canceled:true});const dir=await fs.mkdtemp(path.join(os.tmpdir(),'alphastar-appointment-export-')),file=path.join(dir,'history.xlsx');
  try{assert.equal((await native({canceled:false,filePath:file}).invoke()).ok,true);assert.ok(entries(await fs.readFile(file))['xl/workbook.xml']);assert.match((await native({canceled:false,filePath:path.join(dir,'wrong.pdf')}).invoke()).error,/\.xlsx filename/);const result=await native({canceled:false,filePath:path.join(dir,'missing','history.xlsx')}).invoke();assert.equal(result.ok,false);assert.doesNotMatch(result.error,/ENOENT|missing|C:\\/);}
  finally{await fs.rm(file,{force:true});await fs.rmdir(dir);}
});
test('only main local renderer can export; bad input and duplicate clicks do not open extra dialogs',async()=>{
  const f=native();await assert.rejects(f.invoke(payload(),{sender:{},senderFrame:f.frame}),/Untrusted/);await assert.rejects(f.invoke(payload(),{sender:f.contents,senderFrame:{}}),/Untrusted/);f.contents.getURL=()=> 'https://example.invalid';await assert.rejects(f.invoke(),/Untrusted/);assert.equal(f.calls(),0);
  const empty=native();assert.equal((await empty.invoke(payload({rows:[]}))).ok,false);assert.equal(empty.calls(),0);
  let finish;const busy=native(()=>new Promise(resolve=>{finish=resolve;})),one=busy.invoke();assert.match((await busy.invoke()).error,/already open/);assert.equal(busy.calls(),1);finish({canceled:true});await one;
});
test('PDF is sandboxed, offline, escaped, landscape A4 with repeated headers and confidential numbered footer',async()=>{
  let html,settings,filter,destroyed=false;
  class PdfWindow{constructor(options){assert.equal(options.show,false);assert.equal(options.webPreferences.sandbox,true);assert.equal(options.webPreferences.javascript,false);this.webContents={setWindowOpenHandler(){},session:{webRequest:{onBeforeRequest:fn=>{filter=fn;}}},on(){},printToPDF:async options=>{settings=options;return Buffer.from('%PDF-qa');}};}async loadURL(url){html=decodeURIComponent(url.split('charset=utf-8,')[1]);}isDestroyed(){return destroyed;}destroy(){destroyed=true;}}
  await createAppointmentHistoryPdf(PdfWindow,payload({format:'pdf',rows:[{...row,service:'<script>bad()</script>'}]}));assert.equal(destroyed,true);assert.equal(settings.landscape,true);assert.equal(settings.pageSize,'A4');assert.match(settings.footerTemplate,/pageNumber.*totalPages/);
  assert.match(html,/Home Service History/);assert.match(html,/&lt;script&gt;/);assert.doesNotMatch(html,/<script>|src="https?:/);assert.match(html,/display:table-header-group/);assert.match(html,/2026-10-22/);
  filter({url:'https://example.invalid'},reply=>assert.equal(reply.cancel,true));filter({url:'data:image/png;base64,qa'},reply=>assert.equal(reply.cancel,false));
});
