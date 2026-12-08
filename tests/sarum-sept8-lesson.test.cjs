'use strict';
// September 8 Sarum Mass (Nativity of the Blessed Virgin Mary): the Lesson is looked up as Ecclus. 24:23-31
// (Vulgate/Douay numbering) and shown whole, through verse 31.
// Source check recorded for this change: Dickinson, Missale ad usum Sarum, Nativity of B.V.M. proper
// (archive.org dusumins00cath): Lesson begins "Ego quasi vitis", ends "Qui elucidant me, vitam aeternam habebunt".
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


const SARUM_MASS=shared.self.SARUM_MASS;
const lesson=iso=>epistle(iso);

test('the actual Traditional Mass for September 8, 2026 selects the Nativity feast and asks for Sirach 24:23-31',()=>{
 const day=S.sarum(date('2026-09-08'));
 assert.equal(day.title,'Nativity of the Virgin Mary & Octave');
 assert.equal(day.mass.title,'Mass of the Nativity of Blessed Mary');
 const e=lesson('2026-09-08');
 assert.ok(e,'the Nativity Mass has a Lesson');
 assert.equal(e.k,'Lesson');
 assert.equal(e.ref,'sirach 24:23-31');
 assert.doesNotMatch(e.ref,/\d{4,}/,'no run-together verse numbers');
 // Warren's displayed citation and incipit are preserved unchanged.
 assert.equal(e.pr,'Ecclus. xxiv. 17–22');
 assert.equal(e.inc,'As the vine … shall not do amiss.');
 // Another year, same feast.
 assert.equal(lesson('2027-09-08').ref,'sirach 24:23-31');
});

test('only SARUM_MASS["9/8"] changed: its Lesson ref and its note; its other parts are untouched',()=>{
 const m=SARUM_MASS['9/8'];
 assert.equal(JSON.stringify(m.parts.filter(p=>p.ref).map(p=>[p.k,p.ref])),'[["Lesson","sirach 24:23-31"],["Gospel","luke 11:27-28"]]');
 assert.equal(m.parts.length,13);
 assert.equal(m.source,'Warren, The Sarum Missal in English (1911), Part II, p. 491');
 assert.equal(m.nm,'Nativity of the Virgin Mary & Octave');
});

test('the Mass note documents the historical numbering and the Nativity witness, in one place',()=>{
 const m=S.sarum(date('2026-09-08')).mass;
 assert.match(m.note,/Source tier: English Sarum/,'the existing source note is kept');
 assert.match(m.note,/Lesson numbering/);
 assert.match(m.note,/17–22/);
 assert.match(m.note,/24:23–31/);
 assert.match(m.note,/English Bible/);
 assert.match(m.note,/Vulgate/);
 assert.match(m.note,/Dickinson/);
 assert.match(m.note,/Nativity/);
 assert.match(m.note,/separate witness from the Conception proper/);
 assert.match(m.note,/Ego quasi vitis/);
 assert.match(m.note,/Qui elucidant me, vitam aeternam habebunt/);
 assert.match(m.note,/Alia Epistola per octavas/);
 const html=massHTML({sarum:S.sarum(date('2026-09-08'))});
 assert.match(html,/Ecclus\. xxiv\. 17–22/,'the historical citation is still displayed');
 assert.doesNotMatch(html,/Vulg\. 23–31/,'the September 8 citation was not changed to the December 8 form');
 assert.match(html,/data-ref="sirach 24:23-31"/);
 assert.match(html,/About this text[\s\S]*Lesson numbering[\s\S]*Ecclus\. 24:23–31/);
});

test('the exact query is Sirach 24:23-31 and the Lesson is shown whole, ending at verse 31',async()=>{
 const ref=lesson('2026-09-08').ref,a=await hydrate(ref,verses(23,31));
 assert.deepEqual(a.requests,['sirach 24:23-31'],'exactly one lookup, with exactly this query');
 assert.doesNotMatch(a.el.innerHTML,/data-asv-retry/);
 assert.equal((a.el.innerHTML.match(/<sup>/g)||[]).length,9,'verses 23 to 31');
 assert.match(a.el.innerHTML,/<sup>23<\/sup>/);
 assert.ok(a.el.innerHTML.split('<div')[0].trimEnd().endsWith(`<sup>31</sup>${ENDING}`));
 assert.ok(a.cache.has('ora.dra.sirach 24:23-31'));
});

test('the old Sirach 24:17-22 query can no longer be produced for September 8',async()=>{
 const sarumMass=fs.readFileSync(require.resolve('../sarummass.js'),'utf8');
 assert.ok(!sarumMass.includes('sirach 24:17-22'));
 // A reply that stops at verse 30 is refused, not shown or saved.
 const a=await hydrate(lesson('2026-09-08').ref,verses(23,30));
 assert.match(a.el.innerHTML,/Text unavailable/);
 assert.equal(a.cache.size,0);
});

test('the separate octave reading is unchanged: the octave Mass has no Lesson lookup of its own',()=>{
 const o=SARUM_MASS['oct9/8'];
 assert.equal(o.title,'Mass of the Octave of the Nativity of blessed Mary');
 assert.equal(o.source,'Warren, The Sarum Missal in English (1911), Part II, p. 501');
 assert.equal(JSON.stringify(o.parts.map(p=>p.k)),'["Collect","Secret","Postcommunion"]');
 assert.ok(!o.parts.some(p=>p.ref));
 const day=S.sarum(date('2026-09-15'));
 assert.equal(day.title,'Octave Day of Nativity of the Virgin Mary');
 assert.equal(day.mass.title,'Mass of the Octave of the Nativity of blessed Mary');
 assert.equal(lesson('2026-09-15'),undefined);
 assert.doesNotMatch(o.note||'',/Lesson numbering/);
});

test('December 8 is unchanged: same entry, citation, note and query',()=>{
 const e=lesson('2026-12-08');
 assert.equal(S.sarum(date('2026-12-08')).title,'Conception of the Blessed Virgin Mary');
 assert.equal(e.k,'Epistle');
 assert.equal(e.ref,'sirach 24:23-31');
 assert.equal(e.pr,'Ecclus. xxiv. 17–22 (Vulg. 23–31)');
 assert.equal(e.inc,'As the vine … shall not do amiss.');
 const n=SARUM_MASS['12/8'].note;
 assert.match(n,/Epistle numbering/);
 assert.match(n,/cols\. 668–669/);
 assert.doesNotMatch(n,/Lesson numbering/);
 assert.equal(SARUM_MASS['12/8'].parts.length,11);
});
