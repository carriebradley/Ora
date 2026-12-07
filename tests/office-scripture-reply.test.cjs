'use strict';
// Douay–Rheims Office Scripture is shown whole or not at all. Synthetic replies only: no network or books.
// Chapter lengths cited below are from the pinned table (seven1m/open-bibles 3c3298f, eng-dra.usfx.xml).
const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const text=fs.readFileSync(require.resolve('../app.js'),'utf8');
const start=text.indexOf('  const asvCache = {};'),end=text.indexOf('  /* ---------- Divine Office recordings',start);
assert.ok(start>=0&&end>start);
const script=text.slice(start,end);
const esc=s=>String(s).replace(/[&<>]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;'}[c]));
// verses('ISA',[46,1,12]) is a reply holding Isaiah 46:1-12.
const verses=(book,...runs)=>({verses:runs.flatMap(([chapter,from,to])=>Array.from({length:to-from+1},(_,i)=>({
 book_id:book,chapter,verse:from+i,text:`Fictional ${book} ${chapter}:${from+i}.`})))});
// saved holds text an earlier build stored, as reference → reply; online:false makes every request fail.
function office(ref,replies,{saved={},online=true}={}){
 const cache=new Map(Object.entries(saved).map(([key,reply])=>['ora.dra.'+key,html(reply)])),requests=[];let click=null;
 const el={dataset:{ref,tr:'dra'},innerHTML:'',isConnected:true,
  set textContent(v){this.innerHTML=String(v)},get textContent(){return this.innerHTML},
  closest:s=>s==='.divine-office-card'?{}:s==='.asv[data-ref]'?el:null,
  querySelector:()=>/data-asv-retry/.test(el.innerHTML)?{focus(){}}:null,setAttribute(){},focus(){}};
 const document={querySelectorAll:s=>s.includes('data-asv-offline')?[]:(el.dataset.done?[]:[el]),
  addEventListener:(type,fn)=>{if(type==='click')click=fn;}};
 const store={get:(key,def)=>cache.has(key)?cache.get(key):def,set:(key,value)=>cache.set(key,value)};
 const fetch=async url=>{
  const asked=decodeURIComponent(url.split('bible-api.com/')[1].split('?')[0]);requests.push(asked);
  if(!online)throw new TypeError('Failed to fetch');
  const reply=replies[asked].shift();
  return {ok:true,json:async()=>reply};
 };
 const api=new Function('document','navigator','window','fetch','store','esc',script+'\nreturn {hydrateAsv};')(
  document,{onLine:online},{addEventListener(){}},fetch,store,esc);
 const settle=async()=>{for(let i=0;i<12;i++)await new Promise(r=>setImmediate(r));};
 return {el,cache,requests,load:()=>api.hydrateAsv(),
  retry:async()=>{click({target:{closest:s=>s==='[data-asv-retry]'?{closest:()=>el}:null}});await settle();}};
}
// The form asvText saves: <sup>verse</sup>text, joined by spaces.
const html=reply=>reply.verses.map(v=>`<sup>${v.verse}</sup>${esc(v.text)}`).join(' ');
const refused=(a,message)=>{
 assert.match(a.el.innerHTML,/data-asv-retry/,message);
 assert.doesNotMatch(a.el.innerHTML,/Fictional/,message+': none of the reply is shown');
};

test('Saturday Week IV Lauds fetches all five Ezekiel verses under the supported book name',async()=>{
 const H=require('../hours.js'),L=require('../calendar.js');
 const date=new Date('2027-05-29T00:00:00Z');
 const options={epiphany:'sunday',ascension:'sunday',corpus:'sunday'};
 const psalmody=H.modernPsalmody(L,date,'L',options);
 assert.equal(psalmody.pw,4);
 assert.equal(psalmody.items[1],'b:Canticle · Ezekiel 36|Ezekiel 36:24-28');
 const lauds=H.modern(L,date,'L',options);
 const ref=lauds.match(/Canticle · Ezekiel 36<\/div><div class="asv" data-ref="([^"]+)" data-tr="dra"/)?.[1];
 assert.equal(ref,'Ezekiel 36:24-28');
 const reply=verses('EZK',[36,24,28]);
 const a=office(ref,{[ref]:[reply]});
 await a.load();
 assert.deepEqual(a.requests,['Ezekiel 36:24-28']);
 assert.equal(a.el.innerHTML.split('<div')[0],html(reply));
});

test('Wednesday Week I Lauds shows the First Edition citation and fetches the corresponding Douay Judith verses',async()=>{
 const H=require('../hours.js'),L=require('../calendar.js');
 const date=new Date('2027-01-13T00:00:00Z');
 const options={epiphany:'sunday',ascension:'sunday',corpus:'sunday'};
 const lauds=H.modern(L,date,'L',options);
 const ref=lauds.match(/Canticle · Judith 16:2–3a, 13–15 · Douay–Rheims 16:2, 15–19<\/div><div class="asv" data-ref="([^"]+)" data-tr="dra"/)?.[1];
 assert.equal(ref,'Judith 16:2|Judith 16:15-19');
 const opening=verses('JDT',[16,2,2]), ending=verses('JDT',[16,15,19]);
 const a=office(ref,{'Judith 16:2':[opening],'Judith 16:15-19':[ending]});
 await a.load();
 assert.deepEqual(a.requests,['Judith 16:2','Judith 16:15-19']);
 assert.equal(a.el.innerHTML.split('<div')[0],html(opening)+' '+html(ending));
});

test('a cross-chapter reply missing its final chapter is refused, not saved, and Retry recovers',async()=>{
 const ref='1 peter 1:22-2:10',a=office(ref,{[ref]:[verses('1PE',[1,22,25]),verses('1PE',[1,22,25],[2,1,10])]});
 await a.load();
 refused(a,'1 Peter 2:1-10 missing');
 assert.equal(a.cache.size,0,'the incomplete reply is not saved');
 await a.retry();
 assert.deepEqual(a.requests,[ref,ref]);
 assert.match(a.el.innerHTML,/1PE 1:22\.[\s\S]*1PE 2:10\./);
 assert.ok(a.cache.has('ora.dra.'+ref));
});

test('a reply that stops before the final verse of an ordinary chapter is refused',async()=>{
 // Douay Isaiah 33 has 24 verses, so a reply ending at 33:15 is incomplete.
 const ref='Isaiah 33:13-16',a=office(ref,{[ref]:[verses('ISA',[33,13,15])]});
 await a.load();
 refused(a,'Isaiah 33:16 missing');
 assert.equal(a.cache.size,0);
});

test('a reply from the wrong chapter with the same verse numbers is refused',async()=>{
 const ref='Isaiah 33:13-16',a=office(ref,{[ref]:[verses('ISA',[32,13,16])]});
 await a.load();
 refused(a,'Isaiah 32:13-16 instead of 33:13-16');
 assert.equal(a.cache.size,0);
});

test('a later failed segment still discards the whole reading',async()=>{
 const one='Isaiah 61:10-11',two='Isaiah 62:1-5';
 const a=office(one+'|'+two,{[one]:[verses('ISA',[61,10,11])],[two]:[verses('ISA',[62,1,4])]});
 await a.load();
 refused(a,'Isaiah 62:5 missing');
 assert.deepEqual([...a.cache.keys()],['ora.dra.'+one],'only the complete first part is kept for Retry');
});

test('where the Douay chapter is shorter, its whole chapter is accepted',async()=>{
 // Douay Isaiah 46 has 12 verses; Douay Micah 4 has 13, so modern Micah 4:14 is Douay 5:1.
 for(const [ref,reply] of [['isaiah 46:1-13',verses('ISA',[46,1,12])],['micah 4:14-5:7',verses('MIC',[5,1,7])],
  ['jeremiah 42:1-46',verses('JER',[42,1,22])],['Sirach 36:1-5',verses('SIR',[36,1,5])],['Revelation 4:11',verses('REV',[4,11,11])]]){
  const a=office(ref,{[ref]:[reply]});
  await a.load();
  assert.doesNotMatch(a.el.innerHTML,/data-asv-retry/,ref);
  assert.match(a.el.innerHTML,/Fictional/,ref);
  assert.ok(a.cache.has('ora.dra.'+ref),ref);
 }
});

test('a shorter Douay chapter does not excuse a gap, an extra verse or a wrong start',async()=>{
 for(const [ref,reply,why] of [
  ['isaiah 46:1-13',verses('ISA',[46,1,11]),'stops before the Douay chapter ends'],
  ['isaiah 46:1-13',verses('ISA',[46,1,12],[47,1,1]),'runs into the next chapter'],
  ['micah 4:14-5:7',verses('MIC',[5,2,7]),'skips Douay 5:1'],
  ['Isaiah 33:13-16',verses('ISA',[33,13,14],[33,16,16]),'skips a verse']]){
  const a=office(ref,{[ref]:[reply]});
  await a.load();
  refused(a,`${ref}: ${why}`);
  assert.equal(a.cache.size,0,why);
 }
});

test('an incomplete copy saved by an earlier build is fetched again and replaced',async()=>{
 // Saved before replies were checked: Isaiah 33:13-15 under the key for 33:13-16.
 const ref='Isaiah 33:13-16',a=office(ref,{[ref]:[verses('ISA',[33,13,16])]},{saved:{[ref]:verses('ISA',[33,13,15])}});
 await a.load();
 assert.deepEqual(a.requests,[ref]);
 assert.match(a.el.innerHTML,/<sup>16<\/sup>Fictional ISA 33:16\./);
 assert.match(a.cache.get('ora.dra.'+ref),/<sup>16<\/sup>/,'the complete reply replaces the saved copy');
});

test('an incomplete saved copy is not shown offline',async()=>{
 const ref='1 peter 1:22-2:10',a=office(ref,{},{online:false,saved:{[ref]:verses('1PE',[1,22,25])}});
 await a.load();
 assert.match(a.el.innerHTML,/Text unavailable offline/);
 assert.doesNotMatch(a.el.innerHTML,/Fictional/,'none of the incomplete copy is shown');
});

test('complete saved copies still open offline without a request',async()=>{
 for(const [ref,reply] of [['1 peter 1:22-2:10',verses('1PE',[1,22,25],[2,1,10])],['Isaiah 33:13-16',verses('ISA',[33,13,16])],
  ['isaiah 46:1-12',verses('ISA',[46,1,12])],['micah 4:14-5:7',verses('MIC',[5,1,7])],['Jeremias 31:10-14',verses('JER',[31,10,14])],
  ['Psalm 95',verses('PSA',[95,1,11])],['Revelation 4:11',verses('REV',[4,11,11])]]){
  const a=office(ref,{},{online:false,saved:{[ref]:reply}});
  await a.load();
  assert.deepEqual(a.requests,[],ref);
  assert.equal(a.el.innerHTML.split('<div')[0],html(reply),ref);
 }
});

test('a fresh reply from the wrong book is not shown or cached',async()=>{
 const ref='Isaiah 33:13-16',a=office(ref,{[ref]:[verses('JER',[33,13,16])]});
 await a.load();
 refused(a,'Jeremiah is not Isaiah');
 assert.equal(a.cache.size,0);
});

test('a verse with no words is rejected in fresh replies and old saved copies',async()=>{
 const ref='Isaiah 33:13-16',bad=verses('ISA',[33,13,16]);
 bad.verses[1].text='  ';
 const fresh=office(ref,{[ref]:[bad]});
 await fresh.load();
 refused(fresh,'fresh reply has a blank verse');
 assert.equal(fresh.cache.size,0);
 const good=verses('ISA',[33,13,16]);
 const saved=office(ref,{[ref]:[good]},{saved:{[ref]:bad}});
 await saved.load();
 assert.deepEqual(saved.requests,[ref]);
 assert.match(saved.el.innerHTML,/Fictional ISA 33:14/);
});
