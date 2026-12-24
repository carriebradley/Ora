const {test}=require('node:test'),assert=require('node:assert/strict');
const H=require('../hours'),L=require('../calendar'),R=require('../roman-office-texts'),O=require('../roman-office');
const S={epiphany:'sunday',ascension:'sunday',corpus:'sunday'},D=s=>new Date(s+'T00:00:00Z');
test('Our Lady of Sorrows uses its proper psalmody and bounded short readings',()=>{
 for(const iso of ['2026-09-15','2027-09-15','2028-09-15']){
  const d=D(iso);
  for(const w of ['L','V']){
   const p=H.modernPsalmody(L,d,w,S),m=w==='L',r=O.properReading(L,p.d,w,S,p.first);
   assert.deepEqual(p.items,m?['p62(2-9)','c210','p149']:['p121','p126','b:Canticle · Ephesians 1|Ephesians 1:3-10']);
   assert.equal(r.ref,m?'Colossians 1:24-25':'2 Timothy 2:10-12a');
   assert.equal(r.translation,'Douay-Rheims');
   if(!m){assert.match(r.text,/we shall also reign with him\.$/);assert.doesNotMatch(r.text,/deny him/);}
   else assert.match(r.text,/fulfill the word of God[.:]$/);
   assert.equal(R.select(L,p.d,w,S,p),null);
   const html=H.modern(L,d,w,S),warn=html.match(/<details class="roman-office-coverage">([\s\S]*?)<\/details>/)[1];
   assert.doesNotMatch(html,/data-ref=/);
   assert.deepEqual([...warn.matchAll(/<li>(.*?)<\/li>/g)].map(x=>x[1]),['Psalm and canticle antiphons','Responsory',m?'Benedictus antiphon':'Magnificat antiphon','Intercessions','Concluding prayer']);
   assert.match(html,m?/Sunday Psalter · Week I/:/Proper psalmody/);
  }
 }
});
test('Sunday suppression and Saturday first Vespers keep their own appointments',()=>{
 for(const [iso,w] of [['2030-09-15','L'],['2030-09-15','V'],['2029-09-15','V'],['2027-09-14','L'],['2027-09-16','V']]){
  const p=H.modernPsalmody(L,D(iso),w,S);assert.notEqual(L.roman(p.d,S).title,'Our Lady of Sorrows',iso+w);
  assert.ok(!['Colossians 1:24-25','2 Timothy 2:10-12a'].includes(O.properReading(L,p.d,w,S,p.first)?.ref));
 }
});
