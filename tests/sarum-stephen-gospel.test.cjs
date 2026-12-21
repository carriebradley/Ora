'use strict';
// Sarum Masses of St. Stephen (December 26) and the Invention of St. Stephen (August 3):
// the Gospel, St. Matthew xxiii. 34–39, is bundled whole so it opens offline on a first visit.
// Sources recorded for this change:
//  - Warren, The Sarum Missal in English (1911), Part I p. 107 (Dec. 26) and Part II p. 439 (Aug. 3) print only
//    "St. Mat. xxiii. 34–39. Wherefore, behold I send … name of the Lord."
//  - Dickinson, Missale ad usum Sarum (archive.org dusumins00cath) prints the whole Gospel: Mass of St. Stephen,
//    pp. 64–65, and In Inventione Sancti Stephani, col. 840. Both begin "Ecce ego mitto" (after the formula
//    "In illo tempore, Dixit Jesus turbis Judaeorum et principibus sacerdotum") and end "Benedictus qui venit in nomine Domini".
//  - Text: Douay-Rheims, 1899 American Edition, six full verses. Verse 38 reads "your house"; the Bible-API
//    transcription's "you house" is a typo, checked against the 1899 Benziger printing (archive.org holybibletransla00denv).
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
const mass=iso=>S.sarum(date(iso)).mass;
const part=(iso,re)=>mass(iso).parts.find(p=>re.test(p.k));

const app=fs.readFileSync(require.resolve('../app.js'),'utf8');
const esc=s=>String(s).replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
const mStart=app.indexOf('  function sarumMassHTML(v) {'),mEnd=app.indexOf('  /* ---------- at-a-glance: today',mStart);
assert.ok(mStart>=0&&mEnd>mStart);
const massHTML=new Function('esc','displayTitle',app.slice(mStart,mEnd)+'\nreturn sarumMassHTML;')(esc,String);
const html=iso=>massHTML({sarum:S.sarum(date(iso))});

const VERSES=[
 'Therefore behold I send to you prophets, and wise men, and scribes: and some of them you will put to death and crucify, and some you will scourge in your synagogues, and persecute from city to city:',
 'That upon you may come all the just blood that hath been shed upon the earth, from the blood of Abel the just, even unto the blood of Zacharias the son of Barachias, whom you killed between the temple and the altar.',
 'Amen I say to you, all these things shall come upon this generation.',
 'Jerusalem, Jerusalem, thou that killest the prophets, and stonest them that are sent unto thee, how often would I have gathered together thy children, as the hen doth gather her chickens under her wings, and thou wouldest not?',
 'Behold, your house shall be left to you, desolate.',
 'For I say to you, you shall not see me henceforth till you say: Blessed is he that cometh in the name of the Lord.'
];
const DAYS=[
 ['2026-12-26','St. Stephen, First Martyr (Stephenmas)','St. Mat. xxiii. 34–39',/Part I, p\. 107/,/pp\. 64–65/],
 ['2027-08-03','Invention of St. Stephen, Protomartyr','St. Matt, xxiii. 34–39',/Part II, p\. 439/,/col\. 840/]
];

for(const [iso,title,pr,warren,dickinson] of DAYS){
 test(`${iso}: the Gospel carries all six Douay verses, with its historical citation kept`,()=>{
  assert.equal(S.sarum(date(iso)).title,title);
  const g=part(iso,/^Gospel$/);
  assert.ok(g,'the Mass has a Gospel');
  assert.equal(g.pr,pr,'the historical citation is unchanged');
  assert.equal(g.inc,'Wherefore, behold I send … name of the Lord.');
  assert.equal(g.ref,'matthew 23:34-39');
  assert.equal(g.douay.translation,'Douay-Rheims');
  assert.equal(g.douay.edition,'1899 American Edition');
  assert.equal(g.douay.rights,'public-domain');
  assert.deepEqual([...g.douay.verses.map(v=>v[0])],[34,35,36,37,38,39],'six whole verses, no partial-verse trim');
  assert.deepEqual([...g.douay.verses.map(v=>v[1])],VERSES);
  assert.doesNotMatch(JSON.stringify(g.douay),/you house/);
 });

 test(`${iso}: the Mass note discloses the sources, the translation and the omitted Latin formula`,()=>{
  const n=mass(iso).note;
  assert.match(n,/Source tier: English Sarum/,'the existing source note is kept');
  assert.match(n,/Douay–Rheims \(1899 American Edition\)/);
  assert.match(n,warren);
  assert.match(n,dickinson);
  assert.match(n,/Dickinson, Missale ad usum Sarum/);
  assert.match(n,/Ecce ego mitto/);
  assert.match(n,/Benedictus qui venit in nomine Domini/);
  assert.match(n,/In illo tempore, Dixit Jesus/);
  assert.match(n,/not part of the biblical text/);
  assert.match(n,/Therefore/);
 });

 test(`${iso}: the reader shows the bundled Gospel and requests no Scripture for it`,()=>{
  const h=html(iso);
  assert.match(h,/<div class="reading-label">Gospel<\/div><div class="reading-reference">St\. Mat/);
  assert.match(h,/Wherefore, behold I send … name of the Lord\./);
  for(const [n,t] of [[34,VERSES[0]],[39,VERSES[5]]])assert.ok(h.includes(`<sup>${n}</sup>${esc(t)}`),'verse '+n);
  assert.equal((h.match(/<sup>3\d<\/sup>/g)||[]).length,6);
  assert.ok(h.includes('<sup>38</sup>Behold, your house shall be left to you, desolate.'));
  assert.doesNotMatch(h,/you house/);
  assert.match(h,/Douay-Rheims \(1899 American Edition\), public domain\. Bundled with Ora/);
  assert.doesNotMatch(h,/data-ref="matthew/,'no live Matthew lookup');
  assert.match(h,/About this text/);
 });
}

test('the Acts reading stays a separate, unchanged live lookup on both dates',()=>{
 const dec=part('2026-12-26',/^Lesson$/),aug=part('2027-08-03',/^Epistle$/);
 for(const p of [dec,aug]){
  assert.equal(p.ref,'acts 6:8-10|acts 7:54-60');
  assert.equal(p.douay,undefined,'the Acts text is not bundled by this change');
 }
 assert.equal(dec.pr,'Acts vi. 8–10 ; vii. 54–60');
 for(const iso of ['2026-12-26','2027-08-03']){
  const h=html(iso);
  assert.equal((h.match(/data-ref="acts 6:8-10\|acts 7:54-60"/g)||[]).length,1);
  assert.equal((h.match(/class="asv" data-tr="dra" data-ref=/g)||[]).length,1,'only the Acts reading is requested');
 }
});

test('only these two Masses carry bundled Douay Gospel text',()=>{
 const bundled=Object.keys(S.MASS).filter(k=>S.MASS[k].parts.some(p=>(p.k === 'Gospel') && p.douay));
 assert.deepEqual([...bundled].sort(),['12/26','8/3']);
 const sm=fs.readFileSync(require.resolve('../sarummass.js'),'utf8');
 assert.ok(!sm.includes('"douay"'),'the generated Warren file is untouched');
});

test('adjacent days keep their live Scripture lookups and notes',()=>{
 const john=part('2026-12-27',/^Gospel$/);
 assert.equal(john.ref,'john 21:19-24');
 assert.equal(john.douay,undefined);
 assert.match(html('2026-12-27'),/data-ref="john 21:19-24"/);
 const luke=part('2027-08-02',/^Gospel$/);
 assert.equal(luke.ref,'luke 19:12-28');
 assert.equal(luke.douay,undefined);
 assert.match(html('2027-08-02'),/data-ref="luke 19:12-28"/);
 for(const iso of ['2026-12-27','2027-08-02','2026-12-28'])assert.doesNotMatch(mass(iso)?mass(iso).note||'':'',/bundled in full from the Douay/);
 // The December 8 Epistle fix and the Trinity-season Gospels are unaffected.
 assert.equal(part('2026-12-08',/^Epistle$/).ref,'sirach 24:23-31');
});
