'use strict';
// 18 December's first reading is the whole of Isaiah 46 (appointed as 46:1-13). The pinned Douay–Rheims
// (seven1m/open-bibles 3c3298f, eng-dra.usfx.xml) numbers that chapter 1–12: its verse 11 also holds modern
// 46:12 ("Hear me, O ye hardhearted, who are far from justice."), and its verse 12 is modern 46:13, ending
// "I will give salvation in Sion, and my glory in Israel." bible-api.com answers a range only when both ends
// exist, so "isaiah 46:1-13" never loads, while "isaiah 46:1-12" returns the whole chapter.
const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const vm=require('node:vm');
const L=require('../calendar.js');

L.setData(require('../data.js'));
const options={epiphany:'sunday',ascension:'thursday',corpus:'sunday',ladyDayTransfer:true};
const date=iso=>L.D(...iso.split('-').map(Number));
const context={self:{}};
vm.runInNewContext(fs.readFileSync(require.resolve('../oor.js'),'utf8'),context);
const app=fs.readFileSync(require.resolve('../app.js'),'utf8');
const start=app.indexOf('  const NAMEW = ');
const end=app.indexOf('  function sarumMassHTML(',start);
assert.ok(start>=0 && end>start);
const render=new Function('self','L','S','P','esc','bible','displayTitle',
 app.slice(start,end)+'\nreturn oorHTML;')(
 context.self,L,options,date,String,ref=>'https://example.test/'+encodeURIComponent(ref),String
);

test('18 December asks for the whole Douay chapter of Isaiah 46 and keeps the appointed citation',()=>{
 assert.equal(context.self.OOR.d18.r,'Isa 46:1-13');
 for(const iso of ['2026-12-18','2027-12-18','2028-12-18']){
  assert.equal(L.oorKey(date(iso),options),'d18',iso);
  const html=render(iso);
  assert.match(html,/>Isa 46:1-13<\/a>/,iso);
  assert.ok(html.includes('data-tr="dra" data-ref="isaiah 46:1-12"'),iso);
  assert.ok(!html.includes('isaiah 46:1-13'),iso);
 }
});
