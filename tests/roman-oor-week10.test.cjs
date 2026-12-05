'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const vm=require('node:vm');
const L=require('../calendar.js');
L.setData(require('../data.js'));
const state={epiphany:'sunday',ascension:'sunday',corpus:'sunday',ladyDayTransfer:true};
const date=iso=>L.D(...iso.split('-').map(Number));
const context={self:{}};
vm.runInNewContext(fs.readFileSync(require.resolve('../oor.js'),'utf8'),context);
const app=fs.readFileSync(require.resolve('../app.js'),'utf8');
const start=app.indexOf('  function oorHTML(iso) {');
const end=app.indexOf('  function sarumMassHTML(',start);
assert.ok(start>=0&&end>start);
const render=new Function('self','L','S','P','esc','bible','displayTitle','NAMEW','oorSaint',
 app.slice(start,end)+'\nreturn oorHTML;')(
 context.self,L,state,date,String,ref=>'https://example.test/'+encodeURIComponent(ref),String,
 String,()=>null
);


const texts=require('../oortext.json');
test('Week 10 keeps the three Ignatius excerpts distinct',()=>{
 for(const [iso,key,section] of [
  ['2027-06-06','o10-0','1, 1–2, 2'],
  ['2027-06-07','o10-1','3, 1–5, 3'],
  ['2027-06-08','o10-2','6, 1–9, 3']
 ]){
  assert.equal(L.oorKey(date(iso),state),key);
  const work='To the Romans '+section;
  const sourceKey='Ignatius of Antioch|'+work;
  assert.equal(context.self.OOR[key].w,work);
  assert.match(texts[sourceKey].src,/Kirsopp Lake.*1912/);
  const html=render(iso);
  assert.ok(html.includes('data-k="'+sourceKey+'"'));
  if(key==='o10-0'){
   assert.match(texts[sourceKey].p[0],/^\[1:1\]/);
   assert.equal(texts[sourceKey].responsory,undefined);
   assert.match(html,/office-reading-excerpt-note/);
   assert.match(html,/opening greeting and omits the responsory \(Philippians 1:21; Galatians 6:14\)/);
   assert.match(html,/20270606\/readings\.htm/);
  }else{
   assert.doesNotMatch(html,/office-reading-excerpt-note/);
  }
 }
});
