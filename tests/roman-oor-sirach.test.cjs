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


const cases=[
 ['2027-01-14','o1-4','Sir 42:15-43:12','Athanasius of Alexandria'],
 ['2027-01-15','o1-5','Sir 43:13-35','Athanasius of Alexandria'],
 ['2027-01-16','o1-6','Sir 44:1-2, 16a-45:5','Clement of Rome'],
 ['2027-06-06','o10-0','Sir 46:1-10','Ignatius of Antioch'],
 ['2027-07-10','o14-6','Sir 47:12-25','Augustine']
];
for(const [iso,key,citation,author] of cases){
 test(iso+' retains the appointed citation without a mismatched Sirach preview',()=>{
  assert.equal(L.oorKey(date(iso),state),key);
  assert.equal(context.self.OOR[key].r,citation);
  assert.equal(context.self.OOR[key].q,undefined);
  const html=render(iso);
  assert.ok(html.includes('>'+citation+'</a>'));
  assert.match(html,/office-reading-text-unavailable/);
  assert.doesNotMatch(html,/data-tr="dra"|data-ref=/);
  assert.ok(html.includes(author));
  assert.ok(html.includes('/'+iso.replaceAll('-','')+'/readings.htm'));
 });
}
