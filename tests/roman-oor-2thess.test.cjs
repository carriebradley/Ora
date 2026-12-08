'use strict';
// Friday, Week 4 in Ordinary Time (o4-5), 5 February 2027: the Office of Readings first reading, 2 Thessalonians 2:1-17.
// The Office citation stays as appointed. The Douay-Rheims numbers the modern final verse (17) as verse 16, so the
// outgoing request must end at 2:16; bible-api.com answers HTTP 404 for 2 thessalonians 2:1-17 (dra).
// Everything here is local: the "reply" is a fixture, and no network or book is used.
// Online witnesses (recorded by the owner's reviewer, not re-run by this test):
//   U.S. First Edition, Vol. III, Proper of Seasons p. 160: https://divineoffice.org/ord-w04-fri-or/
//   bible-api.com translation=dra: "2 thessalonians 2:1-17" -> 404; "2 thessalonians 2:1-16" -> 200, 16 verses, last
//   verse ending "Exhort your hearts, and confirm you in every good work and word."
const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const vm=require('node:vm');
const L=require('../calendar.js');
L.setData(require('../data.js'));
const state={epiphany:'sunday',ascension:'sunday',corpus:'sunday',ladyDayTransfer:true};
const date=iso=>L.D(...iso.split('-').map(Number));
const ISO='2027-02-05';
const context={self:{}};
vm.runInNewContext(fs.readFileSync(require.resolve('../oor.js'),'utf8'),context);
const app=fs.readFileSync(require.resolve('../app.js'),'utf8');
const esc=s=>String(s).replace(/[&<>]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;'}[c]));

// The page, built by the real oorHTML.
const a=app.indexOf('  function oorHTML(iso) {'),b=app.indexOf('  function sarumMassHTML(',a);
assert.ok(a>=0&&b>a);
const render=new Function('self','L','S','P','esc','bible','displayTitle','NAMEW','oorSaint',
 app.slice(a,b)+'\nreturn oorHTML;')(
 context.self,L,state,date,esc,ref=>'https://example.test/'+encodeURIComponent(ref),String,String,()=>null);

// The text loader, built by the real asvText/hydrateAsv. Requests are recorded; answers come from the fixture.
const c=app.indexOf('  const asvCache = {};'),d=app.indexOf('  /* ---------- Divine Office recordings',c);
assert.ok(c>=0&&d>c);
const script=app.slice(c,d);
function load(ref,replies){
 const requests=[],cache=new Map();
 const el={dataset:{ref,tr:'dra'},innerHTML:'',isConnected:true,
  set textContent(v){this.innerHTML=String(v)},get textContent(){return this.innerHTML},
  closest:s=>s==='.divine-office-card'?{}:null,querySelector:()=>null,setAttribute(){},focus(){}};
 const document={querySelectorAll:s=>s.includes('data-asv-offline')||el.dataset.done?[]:[el],addEventListener(){}};
 const store={get:(k,def)=>cache.has(k)?cache.get(k):def,set:(k,v)=>cache.set(k,v)};
 const fetch=async url=>{
  const asked=decodeURIComponent(url.split('bible-api.com/')[1].split('?')[0]);
  requests.push(asked+' '+url.split('?')[1]);
  return asked in replies?{ok:true,status:200,json:async()=>replies[asked]}:{ok:false,status:404,json:async()=>({error:'not found'})};
 };
 const api=new Function('document','navigator','window','fetch','store','esc',script+'\nreturn {hydrateAsv};')(
  document,{onLine:true},{addEventListener(){}},fetch,store,esc);
 return {el,requests,cache,run:()=>api.hydrateAsv()};
}
// Chapter 2 as the Douay numbers it: 16 verses. Verse text is fictional except the closing clause of verse 16,
// from the public-domain Douay-Rheims (1899 American Edition), which is the clause the Office ends on.
const FINAL='Exhort your hearts, and confirm you in every good work and word.';
const chapter2=through=>({verses:Array.from({length:through},(_,i)=>({book_id:'2TH',chapter:2,verse:i+1,
 text:i+1===16?'Fictional lead-in. '+FINAL:`Fictional 2TH 2:${i+1}.`}))});

test('Friday Week 4 selects o4-5 on 5 February 2027 and keeps the Office citation 2 Thess 2:1-17',()=>{
 assert.equal(L.oorKey(date(ISO),state),'o4-5');
 const html=render(ISO);
 assert.match(html,/>2 Thess 2:1-17<\/a>/);
 assert.doesNotMatch(html,/2 Thess 2:1-16/);
 assert.match(html,/Douay–Rheims this passage is numbered 2 Thessalonians 2:1-16/);
 assert.match(html,/data-tr="dra" data-ref="2 thessalonians 2:1-16"/);
 assert.doesNotMatch(html,/data-ref="2 thessalonians 2:1-17"/);
 // 5 February is also the memorial of St Agatha: the weekday's first reading stands, and her proper second reading
 // replaces the weekday's. This is existing behaviour and is asserted only so a change to either is noticed.
 assert.match(html,/Saint Agatha, Virgin and Martyr/);
 assert.match(html,/Methodius of Sicily/);
 assert.doesNotMatch(html,/A fourth-century author/);
 assert.ok(html.includes('/20270205/readings.htm'));
});

test('the outgoing request is 2 thessalonians 2:1-16 and the reading ends at the Office\'s closing clause',async()=>{
 const ref=/data-ref="([^"]+)"/.exec(render(ISO))[1];
 const page=load(ref,{'2 thessalonians 2:1-16':chapter2(16)});
 await page.run();
 assert.deepEqual(page.requests,['2 thessalonians 2:1-16 translation=dra']);
 assert.doesNotMatch(page.el.innerHTML,/data-asv-retry/);
 const shown=[...page.el.innerHTML.matchAll(/<sup>(\d+)<\/sup>/g)].map(m=>+m[1]);
 assert.deepEqual(shown,Array.from({length:16},(_,i)=>i+1));
 assert.ok(page.el.innerHTML.includes('<sup>16</sup>Fictional lead-in. '+FINAL));
 assert.ok(!page.el.innerHTML.includes('<sup>17</sup>'),'the Douay chapter has no verse 17');
 assert.ok(page.cache.has('ora.dra.2 thessalonians 2:1-16'));
});

test('the old 2:1-17 request would have failed with 404 and a reply stopping at verse 15 is refused',async()=>{
 const old=load('2 thessalonians 2:1-17',{'2 thessalonians 2:1-16':chapter2(16)});
 await old.run();
 assert.deepEqual(old.requests,['2 thessalonians 2:1-17 translation=dra']);
 assert.match(old.el.innerHTML,/data-asv-retry/);
 assert.doesNotMatch(old.el.innerHTML,/Fictional/);
 const short=load('2 thessalonians 2:1-16',{'2 thessalonians 2:1-16':chapter2(15)});
 await short.run();
 assert.match(short.el.innerHTML,/data-asv-retry/,'verse 16 missing');
 assert.doesNotMatch(short.el.innerHTML,/Fictional/);
 assert.equal(short.cache.size,0);
});
