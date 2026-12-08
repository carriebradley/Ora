'use strict';
// Sarum Mass of St. John the Evangelist (December 27): the Lesson, Ecclus. xv. 1–6, is bundled so it opens offline.
// Sources recorded for this change:
//  - Warren, The Sarum Missal in English (1911), Part I p. 108: citation "Ecclus. xv. 1–6", opening and ending only (kept).
//  - Dickinson, Missale ad usum Sarum (archive.org dusumins00cath), Mass of St. John, printed pp. 66–67 in that scan: the
//    whole Lesson, "Qui timet Deum faciet bona" to "in nomine aeterno hereditabit illum", then the separate closing
//    "Dominus Deus noster". The Sarum text has no verse 2b.
//  - Text: Douay-Rheims, 1899 American Edition, Ecclesiasticus 15:1–2a, 3–6, as an ALTERNATIVE English text. It matches
//    the Bible-API Douay reply and the 1899 Benziger printing (archive.org holybibletransla00denv).
const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const vm=require('node:vm');
const L=require('../calendar.js');
L.setData(require('../data.js'));
const shared=vm.createContext({self:{LitCal:L}});
vm.runInContext(fs.readFileSync(require.resolve('../sarummass.js'),'utf8'),shared);
vm.runInContext(fs.readFileSync(require.resolve('../sarum.js'),'utf8'),shared);
const S=shared.self.Sarum;
const date=iso=>L.D(...iso.split('-').map(Number));
const day=iso=>S.sarum(date(iso));
// Values built inside the vm context carry that realm's Array prototype; compare them as plain JSON.
const plain=x=>JSON.parse(JSON.stringify(x));
const lesson=iso=>day(iso).mass.parts.find(p=>/^(Lesson|Epistle)$/.test(p.k));

const app=fs.readFileSync(require.resolve('../app.js'),'utf8');
const esc=s=>String(s).replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
const mStart=app.indexOf('  function sarumMassHTML(v) {'),mEnd=app.indexOf('  /* ---------- at-a-glance: today',mStart);
assert.ok(mStart>=0&&mEnd>mStart);
const massHTML=new Function('esc','displayTitle',app.slice(mStart,mEnd)+'\nreturn sarumMassHTML;')(esc,String);
const html=iso=>massHTML({sarum:day(iso)});

const VERSES=[
 ['1','He that feareth God, will do good: and he that possesseth justice, shall lay hold on her,'],
 ['2a','And she will meet him as an honourable mother.'],
 ['3','With the bread of life and understanding, she shall feed him, and give him the water of wholesome wisdom to drink: and she shall be made strong in him, and he shall not be moved:'],
 ['4','And she shall hold him fast, and he shall not be confounded: and she shall exalt him among his neighbours.'],
 ['5','And in the midst of the church she shall open his mouth, and shall fill him with the spirit of wisdom and understanding, and shall clothe him with a robe of glory.'],
 ['6','She shall heap upon him a treasure of joy and gladness, and shall cause him to inherit an everlasting name.']
];

for(const iso of ['2026-12-27','2027-12-27']){
 test(`${iso}: the Lesson carries Warren's citation and the pinned 1899 Douay text, without verse 2b`,()=>{
  assert.equal(day(iso).title,'St. John, Apostle and Evangelist');
  const p=lesson(iso);
  assert.equal(p.k,'Lesson');
  assert.equal(p.pr,'Ecclus. xv. 1–6','Warren’s citation is unchanged');
  assert.equal(p.inc,'He that feareth … everlasting name.');
  assert.equal(p.ref,'sirach 15:1-6');
  assert.equal(p.douay.translation,'Douay-Rheims');
  assert.equal(p.douay.edition,'1899 American Edition');
  assert.equal(p.douay.rights,'public-domain');
  assert.deepEqual(plain(p.douay.verses),VERSES);
  const all=JSON.stringify(p.douay.verses);
  assert.doesNotMatch(all,/married of a virgin|wife/,'verse 2b is omitted');
  assert.doesNotMatch(all,/Dominus|Deus noster|Qui timet/,'no Latin in the Bible text');
  assert.match(p.douay.label,/^Alternative text: Douay–Rheims, 1899 American Edition \(pinned\)/);
  assert.match(p.douay.label,/2a, 3–6/);
 });

 test(`${iso}: the note records the sources, the omitted 2b and the separate Latin closing`,()=>{
  const n=day(iso).mass.note;
  assert.match(n,/Source tier: English Sarum/,'the existing note is kept');
  assert.match(n,/Ecclus\. xv\. 1–6/);
  assert.match(n,/alternative English text/);
  assert.match(n,/Douay–Rheims \(1899 American Edition\)/);
  assert.match(n,/verses 1–2a and 3–6/);
  assert.match(n,/Dickinson, Missale ad usum Sarum/);
  assert.match(n,/Qui timet Deum faciet bona/);
  assert.match(n,/in nomine aeterno hereditabit illum/);
  assert.match(n,/omits verse 2b/);
  assert.match(n,/Dominus Deus noster/);
  assert.match(n,/not Bible text, and is not added/);
 });

 test(`${iso}: the reader shows the bundled Lesson and requests no Sirach lookup`,()=>{
  const h=html(iso);
  assert.match(h,/<div class="reading-label">Lesson<\/div><div class="reading-reference">Ecclus\. xv\. 1–6<\/div>/);
  assert.match(h,/Alternative text: Douay–Rheims, 1899 American Edition \(pinned\)/);
  const block=h.match(/<div class="asv sarum-bundled-scripture"[^>]*>([\s\S]*?)<\/div>/)[1];
  assert.equal((block.match(/<sup>/g)||[]).length,6,'six verse labels: 1, 2a, 3, 4, 5, 6');
  assert.doesNotMatch(block,/Dominus|Deus noster|Qui timet|wife|virgin/,'only Douay Bible text in the block');
  for(const [n,t] of VERSES)assert.ok(h.includes(`<sup>${n}</sup>${esc(t)}`),'verse '+n);
  assert.ok(!h.includes('<sup>2b</sup>'));
  assert.doesNotMatch(h,/data-ref="sirach/,'no live Sirach lookup');
  assert.match(h,/Douay-Rheims \(1899 American Edition\), public domain\. Bundled with Ora; no connection needed\./);
  assert.match(h,/About this text/);
  assert.match(h,/Scripture translation: Douay-Rheims/);
  assert.doesNotMatch(h,/Epistle and Gospel in full/);
 });

 test(`${iso}: the Gospel is still its own live lookup`,()=>{
  const g=day(iso).mass.parts.find(p=>p.k==='Gospel');
  assert.equal(g.ref,'john 21:19-24');
  assert.equal(g.douay,undefined);
  assert.equal((html(iso).match(/data-ref="john 21:19-24"/g)||[]).length,1);
 });
}

test('calendar precedence and every other Sarum field for December 27 are unchanged',()=>{
 const r=day('2026-12-27');
 assert.equal(r.title,'St. John, Apostle and Evangelist');
 assert.equal(r.rank,'Lesser Double');
 assert.equal(r.color,'w');
 assert.equal(r.isFeast,true);
 assert.equal(r.season,'Christmastide');
 assert.deepEqual(plain(r.also.map(a=>a.title)),['Sunday within the Octave of Christmas']);
 assert.equal(r.mass.title,'Mass of St. John the Evangelist');
 assert.equal(r.mass.source,'Warren, The Sarum Missal in English (1911), Part I, p. 108');
 assert.deepEqual(plain(r.mass.parts.map(p=>p.k)),['Introit (Office)','Collect','Lesson','Gradual','Sequence','Gospel','Offertory','Secret','Communion','Postcommunion']);
});

test('May 6 is unchanged: the Latin Gate Mass keeps its live Lesson and Ascension keeps precedence',()=>{
 // 2026: no Ascension on May 6, so the Mass of St. John before the Latin Gate is shown, with the same live Sirach lookup as before.
 const gate=day('2026-05-06');
 assert.equal(gate.title,'St. John before the Latin Gate');
 assert.equal(gate.rank,'Three lessons');
 assert.equal(gate.mass.title,'Mass of St. John before the Latin Gate');
 const p=lesson('2026-05-06');
 assert.equal(p.ref,'sirach 15:1-6');
 assert.equal(p.pr,'Ecclus. xv. 1–6');
 assert.equal(p.douay,undefined,'this patch does not bundle the Latin Gate Mass');
 assert.doesNotMatch(gate.mass.note,/alternative English text/);
 assert.match(html('2026-05-06'),/data-ref="sirach 15:1-6"/);
 assert.doesNotMatch(html('2026-05-06'),/sarum-bundled-scripture/);
 // 2027: Ascension Day falls on May 6 and still takes the Mass; St. John before the Latin Gate stays a commemoration.
 const asc=day('2027-05-06');
 assert.equal(asc.title,'Ascension Day');
 assert.equal(asc.rank,'Principal Feast');
 assert.equal(asc.mass.title,'Mass: Ascension Day');
 assert.deepEqual(plain(asc.also.map(a=>a.title)),['St. John before the Latin Gate']);
 assert.equal(lesson('2027-05-06').ref,'acts 1:1-11');
 assert.doesNotMatch(html('2027-05-06'),/sarum-bundled-scripture|Ecclus/);
});

test('only the Mass of St. John carries a bundled Lesson',()=>{
 const bundled=Object.keys(S.MASS).filter(k=>S.MASS[k].parts.some(p=>(/^(Lesson|Epistle)$/.test(p.k)) && p.douay));
 assert.deepEqual(plain(bundled),['12/27']);
 assert.ok(!fs.readFileSync(require.resolve('../sarummass.js'),'utf8').includes('"douay"'),'the generated Warren file is untouched');
});

test('neighbouring feasts keep their live lookups and unchanged notes',()=>{
 const stephen=lesson('2026-12-26'),innocents=lesson('2026-12-28');
 assert.equal(stephen.ref,'acts 6:8-10|acts 7:54-60');
 assert.equal(stephen.douay,undefined);
 assert.equal(innocents.ref,'revelation 14:1-5');
 assert.equal(innocents.douay,undefined);
 for(const iso of ['2026-12-26','2026-12-28','2026-12-08'])assert.doesNotMatch(day(iso).mass.note||'',/alternative English text/);
 assert.match(html('2026-12-26'),/data-ref="acts 6:8-10\|acts 7:54-60"/);
 assert.equal(lesson('2026-12-08').ref,'sirach 24:23-31');
});
