const {test}=require('node:test'),assert=require('node:assert/strict');
const H=require('../hours'),L=require('../calendar'),R=require('../roman-office-texts'),O=require('../roman-office'),SR=require('../roman-short-readings');
const S={epiphany:'sunday',ascension:'sunday',corpus:'sunday'},D=s=>new Date(s+'T00:00:00Z');
test('Saint Martin of Tours celebrates the proper psalmody and short readings, and verified Common prayers',()=>{
 for(const iso of ['2026-11-11','2027-11-11','2030-11-11']){
  const d=D(iso);
  for(const w of ['L','V']){
   const p=H.modernPsalmody(L,d,w,S),m=w==='L',r=O.properReading(L,p.d,w,S,p.first),o=R.select(L,p.d,w,S,p);
   assert.deepEqual(p.items,m?['p62(2-9)','c210','p149']:['p14','p111','b:Canticle · Revelation 15|Revelation 15:3-4']);
   assert.equal(r.ref,m?'Hebrews 13:7-8':'1 Peter 5:1-4');
   if(m){assert.match(r.text,/the same for ever\.$/);assert.doesNotMatch(r.text,/divers and strange doctrines/);}
   else assert.deepEqual(r,SR.records['1 Peter 5:1-4']);
   const common=R.record(m?'1203-mp':'1203-ep2');
   assert.equal(o.id,m?'1111-mp':'1111-ep2');
   assert.equal(o.responsory,common.responsory);
   assert.equal(o.intercessions,common.intercessions);
   assert.ok(!o.antiphons&&!o.gospelAntiphon&&!o.collect);
   const html=H.modern(L,d,w,S),warn=html.match(/<details class="roman-office-coverage">([\s\S]*?)<\/details>/)[1];
   assert.doesNotMatch(html,/data-ref=/);
   assert.deepEqual([...warn.matchAll(/<li>(.*?)<\/li>/g)].map(x=>x[1]),['Psalm and canticle antiphons',m?'Benedictus antiphon':'Magnificat antiphon','Concluding prayer']);
   assert.match(html,m?/Sunday Psalter · Week I/:/Proper psalmody/);
  }
 }
});
test('Saint Martin propers do not leak to Sunday or neighboring dates',()=>{
 for(const [iso,w] of [['2029-11-11','L'],['2029-11-11','V'],['2028-11-11','V'],['2027-11-10','L'],['2027-11-12','V']]){
  const p=H.modernPsalmody(L,D(iso),w,S);assert.notEqual(L.roman(p.d,S).title,'Saint Martin of Tours, Bishop',iso+w);
  assert.ok(!/^1111-/.test(R.select(L,p.d,w,S,p)?.id||''));
 }
});
