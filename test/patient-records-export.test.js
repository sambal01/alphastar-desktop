"use strict";
const test=require("node:test"),assert=require("node:assert/strict"),fs=require("node:fs/promises"),path=require("node:path"),os=require("node:os"),{inflateRawSync}=require("node:zlib"),{pathToFileURL}=require("node:url");
const {MAX_ROWS,validatePayload,filterSummary,exportFilename,buildPatientRecordsWorkbook,buildPdfHtml,createPatientRecordsPdf,registerPatientRecordsExports}=require("../patient-records-export");
const row={patientId:"PAT-00001",fullName:"Synthetic Patient",age:"18",sex:"Female",contact:"09123456789",email:"synthetic@example.test"};
const payload=(patch={})=>({format:"xlsx",rows:[row],filters:{search:"Synthetic"},...patch});
function entries(buffer){const files={};let offset=0;while(buffer.readUInt32LE(offset)===0x04034b50){const size=buffer.readUInt32LE(offset+18),n=buffer.readUInt16LE(offset+26),extra=buffer.readUInt16LE(offset+28),name=buffer.subarray(offset+30,offset+30+n).toString(),start=offset+30+n+extra;files[name]=inflateRawSync(buffer.subarray(start,start+size)).toString();offset=start+size;}return files;}
test("Patient Records XLSX keeps identifiers/phones as text, ages numeric, scope metadata and repeatable headers",()=>{
  const files=entries(buildPatientRecordsWorkbook(payload({rows:[row,{...row,patientId:"PAT-00002",age:"0"},{...row,patientId:"PAT-00003",age:""},{...row,patientId:"PAT-00004",age:"Unknown"}]}))),sheet=files["xl/worksheets/sheet1.xml"];
  assert.match(files["xl/workbook.xml"],/sheet name="Patient Records"/);assert.match(files["xl/workbook.xml"],/Print_Titles/);
  assert.match(sheet,/autoFilter ref="A7:F11"/);assert.match(sheet,/xSplit="2" ySplit="7"/);
  assert.match(sheet,/<c r="A8"[^>]*t="inlineStr"/);assert.match(sheet,/<c r="E8"[^>]*t="inlineStr"[^>]*>[\s\S]*?09123456789/);
  assert.match(sheet,/<c r="C8"[^>]*><v>18<\/v>/);assert.match(sheet,/<c r="C9"[^>]*><v>0<\/v>/);
  assert.match(sheet,/<c r="C10"[^>]*t="inlineStr"[^>]*><is><t[^>]*><\/t>/);assert.match(sheet,/Unknown/);
  assert.match(files["xl/styles.xml"],/numFmtId="49"[^>]*applyNumberFormat="1"/);
  assert.match(sheet,/Search: Synthetic/);assert.match(sheet,/Filtered loaded directory/);
  assert.equal(filterSummary({}),"All loaded patient records");
  assert.match(exportFilename("pdf",new Date("2026-10-23T16:02:03Z")),/2026-10-24-00-02-03.pdf/);
});
test("only six directory fields survive; formula-like names, XML and long filters stay safe",()=>{
  const p=payload({rows:[{...row,fullName:'=HYPERLINK("https://example.invalid")',email:'<script>bad()</script>',password:"SECRET-PASSWORD",medicalHistory:"SECRET-SMPE",address:"SECRET-ADDRESS"}],filters:{search:"Synthetic ".repeat(90)}});
  const files=entries(buildPatientRecordsWorkbook(p)),sheet=files["xl/worksheets/sheet1.xml"];
  assert.deepEqual(Object.keys(validatePayload(p).rows[0]),Object.keys(row));
  assert.match(sheet,/t="inlineStr".*=HYPERLINK/);assert.match(sheet,/&lt;script&gt;/);
  assert.doesNotMatch(Object.values(files).join(),/<f>|SECRET-|externalLink|<script>/);
  assert.ok(Number(sheet.match(/<row r="4" ht="([0-9]+)"/)[1])>90);
  const html=buildPdfHtml(validatePayload(p),new Date(),"synthetic-logo","synthetic-font");assert.match(html,/&lt;script&gt;/);assert.doesNotMatch(html,/<script>|SECRET-/);
});
test("empty, oversized and malformed payloads are rejected without inventing or silently dropping rows",()=>{
  for(const input of [null,payload({format:"csv"}),payload({rows:[]}),payload({rows:Array(MAX_ROWS+1).fill(row)}),payload({rows:[null]}),payload({rows:[{...row,age:{}}]}),payload({rows:[{...row,fullName:"x".repeat(501)}]})])assert.throws(()=>validatePayload(input));
  assert.equal(validatePayload(payload({rows:[{}]})).rows[0].age,"");
});
test("preload and main register the scoped native Patient Records export bridge",async()=>{
  assert.match(await fs.readFile(path.join(__dirname,"../preload.js"),"utf8"),/exportPatientRecords:.*ipcRenderer.invoke\("desktop:patient-records-export", payload\)/);
  assert.match(await fs.readFile(path.join(__dirname,"../main.js"),"utf8"),/registerPatientRecordsExports\(\{ ipcMain, BrowserWindow, dialog \}, mainWindow\)/);
});
function native(choice={canceled:true}){let handler,calls=0;const frame={},contents={mainFrame:frame,getURL:()=>pathToFileURL(path.join(__dirname,"../src/index.html")).href};registerPatientRecordsExports({ipcMain:{removeHandler(){},handle:(name,fn)=>{assert.equal(name,"desktop:patient-records-export");handler=fn;}},BrowserWindow:class{constructor(){throw Error("Unexpected PDF generation");}},dialog:{showSaveDialog:async(_win,options)=>{calls++;assert.match(options.title,/Export Patient Records to/);assert.deepEqual(options.properties,["showOverwriteConfirmation"]);return typeof choice==="function"?choice():choice;}}},{webContents:contents});return{invoke:(p=payload(),event={sender:contents,senderFrame:frame})=>handler(event,p),contents,frame,calls:()=>calls};}
test("Cancel writes nothing; explicit Save creates XLSX, while extension and filesystem errors remain failures",async()=>{
  const dir=await fs.mkdtemp(path.join(os.tmpdir(),"alphastar-patient-records-test-")),file=path.join(dir,"patients.xlsx");
  try{
    assert.deepEqual(await native().invoke(),{canceled:true});assert.deepEqual(await fs.readdir(dir),[]);
    assert.equal((await native({canceled:false,filePath:file}).invoke()).ok,true);assert.ok(entries(await fs.readFile(file))["xl/workbook.xml"]);
    assert.match((await native({canceled:false,filePath:path.join(dir,"wrong.pdf")}).invoke()).error,/\.xlsx filename/);
    const failed=await native({canceled:false,filePath:path.join(dir,"missing","patients.xlsx")}).invoke();assert.equal(failed.ok,false);assert.doesNotMatch(failed.error,/ENOENT|C:\\/);
  }finally{await fs.rm(file,{force:true});await fs.rmdir(dir);}
});
test("untrusted windows/subframes/origins, empty requests and concurrent clicks cannot open extra dialogs",async()=>{
  const f=native();await assert.rejects(f.invoke(payload(),{sender:{},senderFrame:f.frame}),/Untrusted/);await assert.rejects(f.invoke(payload(),{sender:f.contents,senderFrame:{}}),/Untrusted/);f.contents.getURL=()=>"https://example.invalid";await assert.rejects(f.invoke(),/Untrusted/);assert.equal(f.calls(),0);
  const empty=native();assert.equal((await empty.invoke(payload({rows:[]}))).ok,false);assert.equal(empty.calls(),0);
  let finish;const busy=native(()=>new Promise(resolve=>{finish=resolve;})),one=busy.invoke();assert.match((await busy.invoke()).error,/already open/);assert.equal(busy.calls(),1);finish({canceled:true});await one;
});
test("PDF is offline, sandboxed, script-free, escaped, landscape A4 and confidential with numbered pages",async()=>{
  let html,settings,filter,destroyed=false;
  class PdfWindow{constructor(options){assert.equal(options.show,false);assert.equal(options.webPreferences.sandbox,true);assert.equal(options.webPreferences.javascript,false);this.webContents={setWindowOpenHandler(){},session:{webRequest:{onBeforeRequest:fn=>{filter=fn;}}},on(){},printToPDF:async options=>{settings=options;return Buffer.from("%PDF-test");}};}async loadURL(url){html=decodeURIComponent(url.split("charset=utf-8,")[1]);}isDestroyed(){return destroyed;}destroy(){destroyed=true;}}
  await createPatientRecordsPdf(PdfWindow,payload({format:"pdf",rows:[{...row,fullName:"<script>bad()</script>"}]}));
  assert.equal(settings.pageSize,"A4");assert.equal(settings.landscape,true);assert.equal(destroyed,true);assert.match(settings.footerTemplate,/Confidential Patient Records/);assert.match(settings.footerTemplate,/pageNumber/);
  assert.match(html,/thead\{display:table-header-group\}/);assert.match(html,/&lt;script&gt;/);assert.doesNotMatch(html,/<script>/);
  assert.match(html,/<title>Patient Records - Alphastar<\/title>/);
  filter({url:"https://example.invalid"},reply=>assert.equal(reply.cancel,true));filter({url:"data:image/png;base64,test"},reply=>assert.equal(reply.cancel,false));
});
test("monthly archive exports name the selected registration month and reject invalid month references", () => {
  const exports = require("../patient-records-export");
  const input = { format:"xlsx", filters:{month:"2026-11"}, rows:[{patientId:"PAT-TEST",fullName:"Synthetic Patient"}] };
  assert.equal(exports.validatePayload(input).filters.month,"2026-11");
  assert.throws(() => exports.validatePayload({...input,filters:{month:"2026-13"}}));
});
