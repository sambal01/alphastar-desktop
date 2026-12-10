const test = require("node:test");
const assert = require("node:assert/strict");
const path = require("node:path");
const { pathToFileURL } = require("node:url");
const { registerSmpePdf, createSmpePdf } = require("../smpe-pdf");
function fixture(dialogResult = { canceled: true }) {
  let handler, calls = 0;
  const mainFrame = {};
  const webContents = { mainFrame, getURL: () => pathToFileURL(path.join(__dirname, "../src/index.html")).href };
  registerSmpePdf({ ipcMain: { removeHandler: () => {}, handle: (_, callback) => { handler = callback; } },
    BrowserWindow: class { constructor() { throw new Error("No PDF should be rendered after cancellation."); } },
    dialog: { showSaveDialog: async (_, options) => {
      calls++; assert.equal(options.defaultPath, "SMAPE-TEST-revision-1.pdf");
      assert.deepEqual(options.filters, [{ name: "PDF document", extensions: ["pdf"] }]);
      return typeof dialogResult === "function" ? dialogResult() : dialogResult;
    } } }, { webContents });
  const payload = { record: { id: "test", userId: "patient", patientSubmitted: true, recordType: "patient_medical_record", medicalRecordId: "SMPE-TEST", personalBackground: { firstName: "Synthetic" } } };
  return { invoke: (event = { sender: webContents, senderFrame: mainFrame }, input = payload) => handler(event, input),
    calls: () => calls, webContents, mainFrame };
}
test("native PDF cancellation returns without creating a document or writing a file", async () => {
  const f = fixture(); assert.deepEqual(await f.invoke(), { canceled: true }); assert.equal(f.calls(), 1);
});
test("untrusted windows, subframes and navigated renderer origins cannot export medical data", async () => {
  const f = fixture();
  await assert.rejects(f.invoke({ sender: {}, senderFrame: f.mainFrame }), /Untrusted/);
  await assert.rejects(f.invoke({ sender: f.webContents, senderFrame: {} }), /Untrusted/);
  f.webContents.getURL = () => "https://example.invalid/";
  await assert.rejects(f.invoke(), /Untrusted/);
  assert.equal(f.calls(), 0);
});
test("invalid PDF data never opens the Save dialog and does not expose internal failures", async () => {
  const f = fixture();
  const response = await f.invoke(undefined, { record: { patientSubmitted: true, recordType: "patient_medical_record", userId: "patient", personalBackground: { firstName: {} } } });
  assert.equal(response.ok, false); assert.equal(f.calls(), 0);
  assert.ok(!response.error.includes("metadata"));
});
test("duplicate export clicks open one native Save dialog at a time", async () => {
  let complete;
  const f = fixture(() => new Promise(resolve => { complete = resolve; }));
  const first = f.invoke();
  const second = await f.invoke();
  assert.equal(second.ok, false); assert.match(second.error, /already open/); assert.equal(f.calls(), 1);
  complete({ canceled: true }); assert.deepEqual(await first, { canceled: true });
  const third = f.invoke(); complete({ canceled: true }); await third; assert.equal(f.calls(), 2);
});

test("native PDF fills the original interactive form offline without creating a renderer", async () => {
  const {PDFDocument}=require("pdf-lib");
  for(const examinationType of ["smape","mape"]){
    const bytes=await createSmpePdf(class{constructor(){throw Error("No PDF renderer may be created.");}}, {record:{
      id:"test",userId:"test-patient",patientSubmitted:true,recordType:"patient_medical_record",examinationType,
      personalBackground:{firstName:"Fictional",presentAddress:"Synthetic street",requestedBy:"Synthetic clinic"},
      medicalHistory:{tuberculosis:"no"},physicalAssessment:{bloodPressure:"120/80"}
    }});
    assert.equal(bytes.subarray(0,5).toString(),"%PDF-");
    const document=await PDFDocument.load(bytes),form=document.getForm();
    assert.equal(document.getPageCount(),1);assert.ok(Math.abs(document.getPages()[0].getWidth()-595.2756)<.01);
    assert.equal(form.getTextField("first_name").getText(),"Fictional");
    assert.equal(form.getTextField("systolic").getText(),"120");assert.equal(form.getRadioGroup("history_06").getSelected(),"No");
  }
});
