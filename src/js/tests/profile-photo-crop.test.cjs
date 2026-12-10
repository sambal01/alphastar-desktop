'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),crop=require('../profile-photo-crop');
test('crop starts centered and square for landscape, portrait and square photos',()=>{
 assert.deepEqual(crop.rectangle(400,200),{x:100,y:0,size:200});
 assert.deepEqual(crop.rectangle(200,400),{x:0,y:100,size:200});
 assert.deepEqual(crop.rectangle(200,200),{x:0,y:0,size:200});
});
test('zoom and position choose the intended source pixels and remain within the image',()=>{
 assert.deepEqual(crop.rectangle(400,200,{zoom:2,x:1,y:1}),{x:300,y:100,size:100});
 for(const width of [1,100,401])for(const height of [1,100,503])for(const zoom of [-1,1,2,3,9,NaN])for(const x of [-10,0,.5,1,10,NaN]){
  const r=crop.rectangle(width,height,{zoom,x,y:x});assert.ok(r.size>0&&r.size<=Math.min(width,height));assert.ok(r.x>=0&&r.y>=0&&r.x+r.size<=width+.00001&&r.y+r.size<=height+.00001);
 }
});
test('invalid image dimensions fail before opening any preview',()=>{
 for(const size of [0,-1,NaN,Infinity,'400',undefined])assert.throws(()=>crop.rectangle(size,200),/invalid dimensions/);
});
test('a stale photo session cannot open a dialog and cancelling without a dialog is safe',async()=>{
 assert.equal(await crop.open({}, {isCurrent:()=>false}),null);assert.doesNotThrow(()=>crop.cancel());
});
