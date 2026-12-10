'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs/promises'),os=require('node:os'),path=require('node:path'),{inflateRawSync}=require('node:zlib'),{pathToFileURL}=require('node:url');
const {validatePayload,buildSmpeHistoryWorkbook,createSmpeHistoryPdf,registerSmpeHistoryExports,exportFilename,MAX_ROWS}=require('../smpe-history-export');
const row={patientName:'Synthetic Patient',patientNo:'PAT-QA',recordId:'SMPE-QA',revision:2,submittedAt:'2026-10-20T16:30:00Z',reviewedAt:'2026-10-21T16:30:00Z',reviewer:'Synthetic Reviewer',status:'Approved'};
const payload=(patch={})=>({format:'xlsx',rows:[row],filters:{search:'Synthetic',date:'2026-10-22'},...patch});
function entries(buffer){const files={};let offset=0;while(buffer.readUInt32LE(offset)===0x04034b50){const size=buffer.readUInt32LE(offset+18),n=buffer.readUInt16LE(offset+26),extra=buffer.readUInt16LE(offset+28),name=buffer.subarray(offset+30,offset+30+n).toString(),start=offset+30+n+extra;files[name]=inflateRawSync(buffer.subarray(start,start+size)).toString();offset=start+size;}return files;}

test('history exports preserve and validate the selected review month, including all and undated archives',()=>{
  for(const month of ['2026-11','all','undated']){
    const p=payload({filters:{month}}),input=validatePayload(p);
    assert.equal(input.filters.month,month);
    const sheet=entries(buildSmpeHistoryWorkbook(p))['xl/worksheets/sheet1.xml'];
    assert.match(sheet,month==='all'?/All review months/:month==='undated'?/Undated reviews/:/Completed review month: 2026-11/);
  }
  for(const month of ['2026-00','2026-13','0000-11','2026-1',{},'invalid'])assert.throws(()=>validatePayload(payload({filters:{month}})));
});
test('SMAPE export is an actual XLSX with numeric revision/dates, filters, frozen headers and only directory fields',()=>{
  const files=entries(buildSmpeHistoryWorkbook(payload())),sheet=files['xl/worksheets/sheet1.xml'];
  assert.match(files['xl/workbook.xml'],/sheet name="SMAPE History"/);assert.match(sheet,/autoFilter ref="A7:H8"/);assert.match(sheet,/state="frozen"/);
  assert.match(sheet,/<c r="D8" s="4"><v>2<\/v>/);assert.match(sheet,/<c r="E8" s="6"><v>[0-9.]+<\/v>/);assert.match(sheet,/<c r="F8" s="6"><v>[0-9.]+<\/v>/);
  assert.equal(Number(sheet.match(/<c r="F8"[^>]*><v>([^<]+)/)[1]),Date.parse(row.reviewedAt)/86400000+25569+8/24);
  assert.match(sheet,/Completed review date: 2026-10-22/);assert.match(sheet,/Confidential SMAPE History/);
  assert.match(exportFilename('pdf',new Date('2026-10-21T16:02:03Z')),/alphastar-smape-history-2026-10-22-00-02-03.pdf/);
});
test('untrusted fields are not exported and spreadsheet formulas/HTML remain literal escaped text',()=>{
  const p=payload({rows:[{...row,patientName:'=HYPERLINK("https://example.invalid")',reviewer:'<script>bad()</script>',password:'NEVER',physicalAssessment:{height:'SECRET'}}]});
  const sheet=entries(buildSmpeHistoryWorkbook(p))['xl/worksheets/sheet1.xml'];assert.match(sheet,/t="inlineStr".*=HYPERLINK/);assert.match(sheet,/&lt;script&gt;/);assert.doesNotMatch(sheet,/<f>|NEVER|SECRET|<script>|externalLink/);
  assert.deepEqual(Object.keys(validatePayload(p).rows[0]).sort(),Object.keys(row).sort());
});
test('invalid, pending, empty and oversized history payloads are rejected rather than silently truncated',()=>{
  for(const p of [null,payload({format:'csv'}),payload({rows:[]}),payload({rows:Array(MAX_ROWS+1).fill(row)}),payload({rows:[{...row,status:'Pending Review'}]}),payload({rows:[{...row,revision:0}]}),payload({rows:[{...row,reviewer:{}}]}),payload({rows:[{...row,patientName:'x'.repeat(501)}]})])assert.throws(()=>validatePayload(p));
  const sheet=entries(buildSmpeHistoryWorkbook(payload({rows:[{...row,reviewedAt:''}]})))['xl/worksheets/sheet1.xml'];assert.match(sheet,/Not recorded/);assert.doesNotMatch(sheet,/NaN/);
});

test('All forms workbook includes both kinds, explicit form types, generic titles and all nine columns',()=>{
  const p=payload({examinationType:'all',rows:[{...row,examinationType:'smape'},{...row,recordId:'MAPE-QA',examinationType:'mape'}]});
  const files=entries(buildSmpeHistoryWorkbook(p)),sheet=files['xl/worksheets/sheet1.xml'];
  assert.match(files['xl/workbook.xml'],/sheet name="Patient History"/);
  assert.match(sheet,/autoFilter ref="A7:I9"/);assert.match(sheet,/dimension ref="A1:I9"/);
  for(const label of ['Form Type','SMAPE','MAPE','SMPE-QA','MAPE-QA'])assert.ok(sheet.includes(label),label);
  assert.match(sheet,/<c r="E8" s="4"><v>2<\/v>/);
  assert.match(exportFilename('pdf',new Date(),'all'),/alphastar-patient-forms-history/);
  for(const type of [undefined,'other'])assert.throws(()=>validatePayload({...p,rows:[{...row,examinationType:type}]}));
  assert.throws(()=>validatePayload({...p,examinationType:'smape'}));
});

test('combined PDF includes both form types, labels each row and retains landscape pagination',async()=>{
  let html,settings;
  class PdfWindow{constructor(){this.webContents={setWindowOpenHandler(){},session:{webRequest:{onBeforeRequest(){}}},on(){},printToPDF:async options=>{settings=options;return Buffer.from('%PDF-qa');}};}async loadURL(url){html=decodeURIComponent(url.split('charset=utf-8,')[1]);}isDestroyed(){return false;}destroy(){}}
  await createSmpeHistoryPdf(PdfWindow,payload({format:'pdf',examinationType:'all',rows:[{...row,examinationType:'smape'},{...row,recordId:'MAPE-QA',examinationType:'mape'}]}));
  for(const text of ['Patient History','Form Type','SMPE-QA','MAPE-QA','<td>SMAPE</td>','<td>MAPE</td>'])assert.ok(html.includes(text),text);
  assert.equal(settings.landscape,true);assert.match(settings.footerTemplate,/Patient History/);
});
function native(choice={canceled:true}){let handler,calls=0;const frame={},contents={mainFrame:frame,getURL:()=>pathToFileURL(path.join(__dirname,'../src/index.html')).href};registerSmpeHistoryExports({ipcMain:{removeHandler(){},handle:(_name,fn)=>{handler=fn;}},BrowserWindow:class{constructor(){throw Error('Unexpected PDF generation');}},dialog:{showSaveDialog:async()=>{calls++;return typeof choice==='function'?choice():choice;}}},{webContents:contents});return{invoke:(p=payload(),event={sender:contents,senderFrame:frame})=>handler(event,p),contents,frame,calls:()=>calls};}
test('native Save cancellation writes nothing, successful Excel download writes a workbook, and filename extension is checked',async()=>{
  assert.deepEqual(await native().invoke(),{canceled:true});const dir=await fs.mkdtemp(path.join(os.tmpdir(),'alphastar-smpe-export-')),file=path.join(dir,'history.xlsx');
  try{const f=native({canceled:false,filePath:file});assert.equal((await f.invoke()).ok,true);assert.ok(entries(await fs.readFile(file))['xl/workbook.xml']);assert.match((await native({canceled:false,filePath:path.join(dir,'wrong.pdf')}).invoke()).error,/\.xlsx filename/);}
  finally{await fs.rm(file,{force:true});await fs.rmdir(dir);}
});
test('other windows, subframes, navigated origins, empty data and duplicate clicks cannot open unintended native dialogs',async()=>{
  const f=native();await assert.rejects(f.invoke(payload(),{sender:{},senderFrame:f.frame}),/Untrusted/);await assert.rejects(f.invoke(payload(),{sender:f.contents,senderFrame:{}}),/Untrusted/);
  f.contents.getURL=()=> 'https://example.invalid';await assert.rejects(f.invoke(),/Untrusted/);assert.equal(f.calls(),0);
  const empty=native();assert.equal((await empty.invoke(payload({rows:[]}))).ok,false);assert.equal(empty.calls(),0);
  let finish;const busy=native(()=>new Promise(resolve=>{finish=resolve;})),one=busy.invoke();assert.match((await busy.invoke()).error,/already open/);assert.equal(busy.calls(),1);finish({canceled:true});await one;
});
test('PDF export is sandboxed, offline, escaped, paginated and landscape A4 with branded heading',async()=>{
  let html,settings,filter,destroyed=false;
  class PdfWindow{constructor(options){assert.equal(options.show,false);assert.equal(options.webPreferences.sandbox,true);assert.equal(options.webPreferences.javascript,false);this.webContents={setWindowOpenHandler(){},session:{webRequest:{onBeforeRequest:fn=>{filter=fn;}}},on(){},printToPDF:async options=>{settings=options;return Buffer.from('%PDF-qa');}};}async loadURL(url){html=decodeURIComponent(url.split('charset=utf-8,')[1]);}isDestroyed(){return destroyed;}destroy(){destroyed=true;}}
  await createSmpeHistoryPdf(PdfWindow,payload({format:'pdf',rows:[{...row,reviewer:'<script>bad()</script>'}]}));assert.equal(destroyed,true);assert.equal(settings.landscape,true);assert.equal(settings.pageSize,'A4');assert.match(settings.footerTemplate,/pageNumber.*totalPages/);
  assert.match(html,/SMAPE History/);assert.match(html,/&lt;script&gt;/);assert.doesNotMatch(html,/<script>|src="https?:/);assert.match(html,/display:table-header-group/);
  filter({url:'https://example.invalid'},reply=>assert.equal(reply.cancel,true));filter({url:'data:image/png;base64,qa'},reply=>assert.equal(reply.cancel,false));
});
