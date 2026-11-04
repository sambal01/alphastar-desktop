const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const smpe=require('../src/js/smpe');
test('legacy SMPE labels use SMAPE while record keys and frozen version references remain unchanged',()=>{
 const record={id:'legacy_key',recordKey:'legacy_key',medicalRecordId:'SMPE-MVT16TA0-172151',revision:1,userId:'owner',recordType:'patient_medical_record',patientSubmitted:true,status:'Approved',submittedAt:'2026-11-04T01:00:00Z'};
 const item=smpe.collect([record]).history[0];assert.equal(item.key,'legacy_key');assert.equal(item.record.medicalRecordId,'SMAPE-MVT16TA0-172151');assert.equal(smpe.versionRef(record),smpe.versionRef(item.record));assert.equal(record.medicalRecordId,'SMPE-MVT16TA0-172151');
});
test('Current chats has two balanced empty states; history omits its redundant empty-list box',()=>{
 const source=fs.readFileSync(require.resolve('../src/js/human-chat'),'utf8');
 const extract=name=>{const start=source.indexOf('  function '+name+'('),end=source.indexOf('\n  }',start);return source.slice(start,end+4);};
 const context=vm.createContext({previous:false,conversations:[],search:'',searches:{current:'',history:''},inboxLoading:false,olderCursor:null});
 vm.runInContext(extract('listMarkup')+'\n'+extract('detailMarkup'),context);
 assert.match(context.listMarkup(),/human-chat-empty-state[^>]*>No current chats/);assert.match(context.detailMarkup(null),/human-chat-empty-state[^>]*>Select a conversation/);
 context.previous=true;assert.match(context.listMarkup(),/hidden/);assert.match(context.detailMarkup(null),/Select a conversation/);
 const css=fs.readFileSync(require.resolve('../src/styles.css'),'utf8');assert.match(css,/\.human-chat-empty-state\[hidden\]\s*\{\s*display:\s*none/);
});
