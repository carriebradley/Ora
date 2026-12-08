'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const vm=require('node:vm');
const L=require('../calendar.js');

L.setData(require('../data.js'));
const options={epiphany:'sunday',ascension:'sunday',corpus:'sunday',ladyDayTransfer:true};
const date=iso=>L.D(...iso.split('-').map(Number));
const context={self:{}};
vm.runInNewContext(fs.readFileSync(require.resolve('../oor.js'),'utf8'),context);
const app=fs.readFileSync(require.resolve('../app.js'),'utf8');
const start=app.indexOf('  function oorHTML(iso) {');
const end=app.indexOf('  function sarumMassHTML(',start);
assert.ok(start>=0 && end>start);
const render=new Function('self','L','S','P','esc','bible','displayTitle',
 app.slice(start,end)+'\nreturn oorHTML;')(
 context.self,L,options,date,String,ref=>'https://example.test/'+encodeURIComponent(ref),String
);

test('Week 23 Sunday keeps the appointed Jeremiah citation and ends at the Office clause',()=>{
 const iso='2027-09-05';
 assert.equal(L.oorKey(date(iso),options),'o23-0');
 const html=render(iso);
 assert.match(html,/>Jer 37:21; 38:14-28<\/a>/);
 assert.match(html,/Full office \(Universalis\)/);
 assert.ok(html.includes('/20270905/readings.htm'));
 assert.match(html,/Douay–Rheims[\s\S]*1899 American Edition/);
 assert.match(html,/Jeremiah 37:20<\/h4><p class="tx"><sup>20<\/sup>Then king Sedecias commanded/);
 assert.match(html,/Jeremiah 38:14–28a<\/h4><p class="tx"><sup>14<\/sup>And king Sedecias sent/);
 assert.deepEqual([...html.matchAll(/<sup>(\d+)<\/sup>/g)].map(match=>Number(match[1])),[
  20,...Array.from({length:15},(_,i)=>14+i)
 ]);
 assert.match(html,/<sup>28<\/sup>But Jeremias remained in the entry of the prison, until the day that Jerusalem was taken\.<\/p>/);
 assert.doesNotMatch(html,/and it came to pass that Jerusalem was taken|data-tr="dra"/);
 assert.match(html,/Leo the Great/);
});

test('the adjacent Office of Readings days keep their own Jeremiah ranges',()=>{
 for(const [iso,query] of [
  ['2027-09-04','jeremiah 31:15-22|jeremiah 31:27-34'],
  ['2027-09-06','jeremiah 42:1-46|jeremiah 43:4-7']
 ]){
  const html=render(iso);
  assert.ok(html.includes(`data-ref="${query}"`),iso);
  assert.doesNotMatch(html,/office-first-reading-preview|Jeremiah 37:20/,iso);
 }
});
