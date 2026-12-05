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

test('Monday Week 33 keeps the appointed Joel citation and previews both Douay ranges from chapter 3',()=>{
 for(const iso of ['2026-11-16','2027-11-15']){
  assert.equal(L.oorKey(date(iso),state),'o33-1');
  const html=render(iso);
  assert.match(html,/>Joel 4:1-3; 9-21<\/a>/);
  assert.match(html,/Douay–Rheims this passage is numbered Joel 3:1-3; 9-21/);
  assert.match(html,/data-tr="dra" data-ref="joel 3:1-3\|joel 3:9-21"/);
  assert.doesNotMatch(html,/data-ref="joel 4:/i);
  assert.match(html,/Fulgentius of Ruspe/);
  assert.ok(html.includes('/'+iso.replaceAll('-','')+'/readings.htm'));
 }
});
