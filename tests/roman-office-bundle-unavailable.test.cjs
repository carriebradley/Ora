const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const vm=require('node:vm');
const source=fs.readFileSync(require.resolve('../roman-office-texts.js'),'utf8');
const data=require('../roman-office-texts-data.js');
test('missing or incomplete Roman text bundle does not throw during script initialization',()=>{
 for(const input of [undefined,null,{}, {metadata:data.metadata}, {records:data.records},{metadata:data.metadata,records:{}}]){
  const ctx={RomanOfficeTextsData:input};
  vm.runInNewContext(source,ctx);
  assert.equal(ctx.RomanOfficeTexts,null,'missing bundle must not be represented as a usable prayer library');
 }
});
test('complete Roman text bundle remains usable',()=>{
 const ctx={RomanOfficeTextsData:data};
 vm.runInNewContext(source,ctx);
 assert.ok(ctx.RomanOfficeTexts.metadata);
 assert.ok(ctx.RomanOfficeTexts.record('1225-mp') || ctx.RomanOfficeTexts.record('ord-w01-mon-mp'));
});
