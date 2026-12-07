'use strict';
// December 8 Sarum Mass: the Epistle (Ecclus. 24:23-31 Vulgate/Douay) must be requested whole, through verse 31.
// Source check recorded for this change: Dickinson, Missale ad usum Sarum, Conception proper, cols. 668-669
// (archive.org dusumins00cath): Epistle begins "Ego quasi vitis", ends "Qui elucidant me, vitam aeternam habebunt".
// Replies below are synthetic fixtures: no network, no private books. Only verse 31 carries real Douay wording.
const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const vm=require('node:vm');
const L=require('../calendar.js');
L.setData(require('../data.js'));
// sarum.js reads the bundled Mass texts from self.SARUM_MASS, exactly as the browser loads sarummass.js first.
const shared=vm.createContext({self:{LitCal:L}});
vm.runInContext(fs.readFileSync(require.resolve('../sarummass.js'),'utf8'),shared);
vm.runInContext(fs.readFileSync(require.resolve('../sarum.js'),'utf8'),shared);
const S=shared.self.Sarum;
const date=iso=>L.D(...iso.split('-').map(Number));
const epistle=iso=>{const m=S.sarum(date(iso)).mass;return m&&m.parts.find(p=>/^(Epistle|Lesson)/.test(p.k));};

const app=fs.readFileSync(require.resolve('../app.js'),'utf8');
const esc=s=>String(s).replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
const start=app.indexOf('  const asvCache = {};'),end=app.indexOf('  /* ---------- Divine Office recordings',start);
assert.ok(start>=0&&end>start);
const script=app.slice(start,end);
const mStart=app.indexOf('  function sarumMassHTML(v) {'),mEnd=app.indexOf('  /* ---------- at-a-glance: today',mStart);
assert.ok(mStart>=0&&mEnd>mStart);
const massHTML=new Function('esc','displayTitle',app.slice(mStart,mEnd)+'\nreturn sarumMassHTML;')(esc,String);

const ENDING='They that explain me shall have life everlasting.';
const verses=(from,to)=>({verses:Array.from({length:to-from+1},(_,i)=>({book_id:'SIR',chapter:24,verse:from+i,
 text:from+i===31?ENDING:`Fictional Sirach 24:${from+i}.`}))});
// Runs the app's own Douay hydration for one reference against the given replies.
async function hydrate(ref,reply){
 const cache=new Map(),el={dataset:{ref,tr:'dra'},innerHTML:'',isConnected:true,
  set textContent(v){this.innerHTML=String(v)},get textContent(){return this.innerHTML},
  closest:s=>s==='.divine-office-card'?null:s==='.asv[data-ref]'?el:null,
  querySelector:()=>null,setAttribute(){},focus(){}};
 const document={querySelectorAll:s=>s.includes('data-asv-offline')?[]:(el.dataset.done?[]:[el]),addEventListener(){}};
 const store={get:(k,d)=>cache.has(k)?cache.get(k):d,set:(k,v)=>cache.set(k,v)};
 const requests=[];
 const fetch=async url=>{requests.push(decodeURIComponent(url.split('bible-api.com/')[1].split('?')[0]));return {ok:true,json:async()=>reply};};
 const api=new Function('document','navigator','window','fetch','store','esc',script+'\nreturn {hydrateAsv};')(
  document,{onLine:true},{addEventListener(){}},fetch,store,esc);
 await api.hydrateAsv();
 for(let i=0;i<12;i++)await new Promise(r=>setImmediate(r));
 return {el,cache,requests};
}

test('the actual Traditional Mass for December 8, 2026 asks for Sirach 24:23-31',()=>{
 assert.equal(S.sarum(date('2026-12-08')).title,'Conception of the Blessed Virgin Mary');
 const e=epistle('2026-12-08');
 assert.ok(e,'the Conception Mass has an Epistle');
 assert.equal(e.ref,'sirach 24:23-31');
 assert.doesNotMatch(e.ref,/\d{4,}/,'no run-together verse numbers');
 // The historical citation Warren prints, with its Vulgate equivalent, is preserved unchanged.
 assert.equal(e.pr,'Ecclus. xxiv. 17–22 (Vulg. 23–31)');
 assert.equal(e.inc,'As the vine … shall not do amiss.');
});

test('the Mass carries a short source note that separates the two numberings',()=>{
 const m=S.sarum(date('2026-12-08')).mass;
 assert.ok(m.note.length<1200,'the existing source note plus a short numbering note');
 assert.match(m.note,/Source tier: English Sarum/,'the existing source note is kept');
 assert.match(m.note,/17–22/);
 assert.match(m.note,/24:23–31/);
 assert.match(m.note,/English Bible/);
 assert.match(m.note,/Vulgate/);
 assert.match(m.note,/Dickinson/);
 assert.match(m.note,/cols\. 668–669/);
 assert.match(m.note,/Ego quasi vitis/);
 assert.match(m.note,/Qui elucidant me, vitam aeternam habebunt/);
 const html=massHTML({sarum:S.sarum(date('2026-12-08'))});
 assert.match(html,/Ecclus\. xxiv\. 17–22 \(Vulg\. 23–31\)/,'the historical citation is still displayed');
 assert.match(html,/data-ref="sirach 24:23-31"/);
 assert.match(html,/About this text[\s\S]*Epistle numbering[\s\S]*Ecclus\. 24:23–31/,'the note is shown with the Mass');
});

test('the Epistle is shown whole, ending at verse 31',async()=>{
 const ref=epistle('2026-12-08').ref,a=await hydrate(ref,verses(23,31));
 assert.deepEqual(a.requests,[ref]);
 assert.doesNotMatch(a.el.innerHTML,/data-asv-retry/);
 assert.equal((a.el.innerHTML.match(/<sup>/g)||[]).length,9,'verses 23 to 31');
 assert.match(a.el.innerHTML,/<sup>23<\/sup>/);
 assert.ok(a.el.innerHTML.split('<div')[0].trimEnd().endsWith(`<sup>31</sup>${ENDING}`),'the text ends with the intact last verse');
 assert.ok(a.cache.has('ora.dra.'+ref));
});

test('a reply that stops at verse 30 is refused, not shown or saved',async()=>{
 const ref=epistle('2026-12-08').ref,a=await hydrate(ref,verses(23,30));
 // On the Mass screen a refused reply shows the unavailable message (Retry is offered in the Office only).
 assert.match(a.el.innerHTML,/Text unavailable/);
 assert.doesNotMatch(a.el.innerHTML,/Fictional/,'none of the short reply is shown');
 assert.equal(a.cache.size,0);
});

test('the garbled lookup can no longer be produced for December 8',()=>{
 const sarumMass=fs.readFileSync(require.resolve('../sarummass.js'),'utf8');
 assert.ok(!sarumMass.includes('22123'));
 assert.ok(!sarumMass.includes('sirach 24:17-22123'));
});

test('September 8 is covered separately (tests/sarum-sept8-lesson.test.cjs)',()=>{
 // December 8 is unaffected by the September 8 fix; its own assertions are above.
 assert.equal(epistle('2026-12-08').ref,'sirach 24:23-31');
});
