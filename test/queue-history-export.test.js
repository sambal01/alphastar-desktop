"use strict";
const test=require("node:test"),assert=require("node:assert/strict"),fs=require("node:fs/promises"),path=require("node:path"),os=require("node:os"),{inflateRawSync}=require("node:zlib"),{pathToFileURL}=require("node:url");
const {MAX_ROWS,validatePayload,filterSummary,exportFilename,buildQueueHistoryWorkbook,buildPdfHtml,createQueueHistoryPdf,registerQueueHistoryExports}=require("../queue-history-export");
const row={queueNo:"A-00001",patientName:"Synthetic Patient",date:"Oct 24, 2026",service:"ECG",floor:"1st Floor",room:"Room 101",status:"Completed"};
const payload=(patch={})=>({format:"xlsx",rows:[row],filters:{search:"Synthetic",status:"completed",service:"ECG"},...patch});
function entries(buffer){const files={};let offset=0;while(buffer.readUInt32LE(offset)===0x04034b50){const size=buffer.readUInt32LE(offset+18),n=buffer.readUInt16LE(offset+26),extra=buffer.readUInt16LE(offset+28),name=buffer.subarray(offset+30,offset+30+n).toString(),start=offset+30+n+extra;files[name]=inflateRawSync(buffer.subarray(start,start+size)).toString();offset=start+size;}return files;}

test("Queue History is a real styled XLSX with seven display fields including the queue date, literal IDs and frozen/filterable headers",()=>{
  const files=entries(buildQueueHistoryWorkbook(payload({rows:[row,{...row,queueNo:"00002",status:"Cancelled"}]}))),sheet=files["xl/worksheets/sheet1.xml"];
  assert.match(files["xl/workbook.xml"],/sheet name="Queue History"/);assert.match(files["xl/workbook.xml"],/Print_Titles/);
  for(const label of ["Queue No.","Patient Name","Queue date","Current Service","Current Floor","Room / Department","Status"])assert.ok(sheet.includes(label),label);
  assert.match(sheet,/autoFilter ref="A7:G9"/);assert.match(sheet,/dimension ref="A1:G9"/);assert.match(sheet,/mergeCell ref="A4:G4"/);assert.match(sheet,/xSplit="2" ySplit="7"/);assert.match(sheet,/orientation="landscape"/);
  assert.match(sheet,/Oct 24, 2026/);
  assert.match(sheet,/<c r="A9"[^>]*t="inlineStr"[^>]*>[\s\S]*?00002/);assert.match(files["xl/styles.xml"],/numFmtId="49"/);
  assert.match(sheet,/<c r="E3"><v>2<\/v>/);assert.match(sheet,/Search: Synthetic; Status: Completed; Service: ECG/);
  assert.equal(filterSummary({}),"All loaded queue history");assert.match(exportFilename("pdf",new Date("2026-10-23T16:02:03Z")),/2026-10-24-00-02-03.pdf/);
});

test("exports whitelist fields, escape HTML/XML, retain formula-like text and wrap long search metadata",()=>{
  const p=payload({rows:[{...row,patientName:'=HYPERLINK("https://example.invalid")',room:'<script>bad()</script>',userId:"NEVER-EXPORT-USER",medicalHistory:"NEVER-EXPORT-ANSWERS",pin:"NEVER-EXPORT-PIN"}],filters:{search:"Synthetic ".repeat(90)}});
  const files=entries(buildQueueHistoryWorkbook(p)),sheet=files["xl/worksheets/sheet1.xml"];
  assert.deepEqual(Object.keys(validatePayload(p).rows[0]),Object.keys(row));assert.match(sheet,/t="inlineStr".*=HYPERLINK/);
  assert.match(sheet,/&lt;script&gt;/);assert.doesNotMatch(Object.values(files).join(),/<f>|NEVER-EXPORT|externalLink|<script>/);
  assert.ok(Number(sheet.match(/<row r="4" ht="([0-9]+)"/)[1])>90);
  const html=buildPdfHtml(validatePayload(p),new Date(),"synthetic-logo","synthetic-font");assert.match(html,/&lt;script&gt;/);assert.doesNotMatch(html,/<script>|NEVER-EXPORT/);
});

test("queue date is validated and included in both export filter summaries without adding hidden row fields",()=>{
  const p=payload({filters:{date:"2026-10-24"}}),input=validatePayload(p);
  assert.equal(input.filters.date,"2026-10-24");assert.deepEqual(Object.keys(input.rows[0]),Object.keys(row));
  assert.match(entries(buildQueueHistoryWorkbook(p))["xl/worksheets/sheet1.xml"],/Queue date: 2026-10-24/);
  assert.match(buildPdfHtml(input,new Date(),"synthetic-logo","synthetic-font"),/Queue date: 2026-10-24/);
  for(const date of ["2026-02-29","2026-02-30","2026-13-01","10/24/2026","0000-01-01","2026-10-24T00:00:00Z"]) assert.throws(()=>validatePayload(payload({filters:{date}})),/date|invalid/);
  assert.equal(validatePayload(payload({filters:{date:"2028-02-29"}})).filters.date,"2028-02-29");
});

test("ongoing statuses, invalid/empty/oversized rows and invalid filters are rejected without silent truncation",()=>{
  for(const p of [null,payload({format:"csv"}),payload({rows:[]}),payload({rows:Array(MAX_ROWS+1).fill(row)}),payload({rows:[null]}),payload({rows:[{...row,status:"Waiting"}]}),payload({rows:[{...row,room:{}}]}),payload({rows:[{...row,patientName:"x".repeat(501)}]}),payload({filters:{status:"serving"}})])assert.throws(()=>validatePayload(p));
  assert.equal(validatePayload(payload({rows:[{status:"Completed"}]})).rows[0].queueNo,"");
});

test("preload and main register only the new Queue History native export channel",async()=>{
  assert.match(await fs.readFile(path.join(__dirname,"../preload.js"),"utf8"),/exportQueueHistory:.*ipcRenderer.invoke\("desktop:queue-history-export", payload\)/);
  assert.match(await fs.readFile(path.join(__dirname,"../main.js"),"utf8"),/registerQueueHistoryExports\(\{ ipcMain, BrowserWindow, dialog \}, mainWindow\)/);
});
function native(choice={canceled:true}){let handler,calls=0,windows=0;const frame={},contents={mainFrame:frame,getURL:()=>pathToFileURL(path.join(__dirname,"../src/index.html")).href};
  class PdfWindow{constructor(){windows++;this.webContents={setWindowOpenHandler(){},session:{webRequest:{onBeforeRequest(){}}},on(){},printToPDF:async()=>Buffer.from("%PDF-synthetic")};}async loadURL(){}isDestroyed(){return false;}destroy(){}}
  registerQueueHistoryExports({ipcMain:{removeHandler(){},handle:(name,fn)=>{assert.equal(name,"desktop:queue-history-export");handler=fn;}},BrowserWindow:PdfWindow,dialog:{showSaveDialog:async(_win,options)=>{calls++;assert.match(options.title,/Export Queue History to/);assert.deepEqual(options.properties,["showOverwriteConfirmation"]);return typeof choice==="function"?choice():choice;}}},{webContents:contents});
  return{invoke:(p=payload(),event={sender:contents,senderFrame:frame})=>handler(event,p),contents,frame,calls:()=>calls,windows:()=>windows};
}
test("Cancel writes nothing in either format; explicit Save writes XLSX/PDF and reports path/extension failures honestly",async()=>{
  const dir=await fs.mkdtemp(path.join(os.tmpdir(),"alphastar-queue-exports-test-")),excel=path.join(dir,"queue.xlsx"),pdf=path.join(dir,"queue.pdf");
  try{
    const canceled=native();for(const format of ["xlsx","pdf"])assert.deepEqual(await canceled.invoke(payload({format})),{canceled:true});assert.equal(canceled.windows(),0);assert.deepEqual(await fs.readdir(dir),[]);
    assert.equal((await native({canceled:false,filePath:excel}).invoke()).ok,true);assert.ok(entries(await fs.readFile(excel))["xl/workbook.xml"]);
    assert.equal((await native({canceled:false,filePath:pdf}).invoke(payload({format:"pdf"}))).ok,true);assert.match((await fs.readFile(pdf)).toString(),/^%PDF/);
    assert.match((await native({canceled:false,filePath:pdf}).invoke()).error,/\.xlsx filename/);
    const failed=await native({canceled:false,filePath:path.join(dir,"missing","queue.xlsx")}).invoke();assert.equal(failed.ok,false);assert.doesNotMatch(failed.error,/ENOENT|C:\\/);
  }finally{await fs.rm(excel,{force:true});await fs.rm(pdf,{force:true});await fs.rmdir(dir);}
});
test("untrusted windows/subframes/origins, invalid data and concurrent requests cannot open extra Save dialogs",async()=>{
  const f=native();await assert.rejects(f.invoke(payload(),{sender:{},senderFrame:f.frame}),/Untrusted/);await assert.rejects(f.invoke(payload(),{sender:f.contents,senderFrame:{}}),/Untrusted/);f.contents.getURL=()=>"https://example.invalid";await assert.rejects(f.invoke(),/Untrusted/);assert.equal(f.calls(),0);
  const empty=native();assert.equal((await empty.invoke(payload({rows:[]}))).ok,false);assert.equal(empty.calls(),0);
  let finish;const busy=native(()=>new Promise(resolve=>{finish=resolve;})),one=busy.invoke();assert.match((await busy.invoke()).error,/already open/);assert.equal(busy.calls(),1);finish({canceled:true});await one;await busy.invoke(payload({rows:[]}));assert.equal(busy.calls(),1);
});
test("PDF generation is sandboxed, script-free, offline, paginated and landscape with safe metadata",async()=>{
  let html,settings,filter,destroyed=false;
  class PdfWindow{constructor(options){assert.equal(options.show,false);for(const key of ["sandbox","contextIsolation"])assert.equal(options.webPreferences[key],true);for(const key of ["javascript","nodeIntegration"])assert.equal(options.webPreferences[key],false);this.webContents={setWindowOpenHandler:fn=>assert.equal(fn().action,"deny"),session:{webRequest:{onBeforeRequest:fn=>{filter=fn;}}},on(){},printToPDF:async options=>{settings=options;return Buffer.from("%PDF-test");}};}async loadURL(url){html=decodeURIComponent(url.split("charset=utf-8,")[1]);}isDestroyed(){return destroyed;}destroy(){destroyed=true;}}
  await createQueueHistoryPdf(PdfWindow,payload({format:"pdf",rows:[{...row,patientName:"<script>bad()</script>"}]}));
  assert.equal(settings.pageSize,"A4");assert.equal(settings.landscape,true);assert.equal(settings.generateTaggedPDF,true);assert.equal(destroyed,true);assert.match(settings.footerTemplate,/Confidential Queue History/);assert.match(settings.footerTemplate,/pageNumber/);
  assert.match(html,/<title>Queue History - Alphastar<\/title>/);assert.match(html,/thead\{display:table-header-group\}/);assert.match(html,/&lt;script&gt;/);assert.doesNotMatch(html,/<script>/);
  filter({url:"https://example.invalid"},reply=>assert.equal(reply.cancel,true));filter({url:"data:image/png;base64,test"},reply=>assert.equal(reply.cancel,false));
});
