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
   const selected=R.select(L,p.d,w,S,p);assert.equal(selected.id,m?'0915-mp':'0915-ep2');assert.equal(selected.antiphons.length,3);assert.equal(selected.intercessions,R.record(m?'immaculate-heart-mp':'1208-ep2').intercessions);
   const html=H.modern(L,d,w,S);
   assert.doesNotMatch(html,/data-ref=|roman-office-coverage/);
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

const exact={
  "mp": {
    "antiphons": "9cbd06eee417f1538075d34607eae23cfb12b424aa7d1e5614a0b4e2db6194ae",
    "gospelAntiphon": "26f791a4ebb5e8a62c1ac5b15ad53bc6ddb4aabf5947c8c4d864b87206b5c028",
    "responsory": "0ce6d7db05f556d46dd2e879ec3bd14312771d797efcf8a3e3ff672dded7b994",
    "collect": "97ac0b5e5315cc851dc47023cf2da2c5758fd6549f7366df456f92e3f5461852"
  },
  "ep2": {
    "antiphons": "fbb2c0b819dd42ed1d04fcfc433071e64de6d9377a739413476a8ab0faedea2c",
    "gospelAntiphon": "57ba367a23851bd5738d9e762f76eff4d9aecd3def2be3918d58fff54ccaa08e",
    "responsory": "c9264ad73c4da06ff91a2d8e4f0b89c3720cf5053cb0645aae4ae17a1e3a5f6a",
    "collect": "97ac0b5e5315cc851dc47023cf2da2c5758fd6549f7366df456f92e3f5461852"
  }
};
test('September 15 retains both verified proper forms across every transfer profile',()=>{
 const hash=v=>require('node:crypto').createHash('sha256').update(JSON.stringify(v)).digest('hex');
 for(const epiphany of ['sunday','jan6'])for(const ascension of ['sunday','thursday'])for(const corpus of ['sunday','thursday'])for(const year of [2025,2026,2027,2028,2029,2030])for(const h of ['L','V']){
  const o={epiphany,ascension,corpus},d=L.D(year,9,15),plan=H.modernPsalmody(L,d,h,o),r=R.select(L,plan.d,h,o,plan),id=R.properId(L,plan.d,h,o,plan.first),form=h==='L'?'mp':'ep2';
  if(id!=='0915-'+form||plan.first){assert.notEqual(hash(r?.collect||''),exact[form].collect);continue;}
  for(const [k,v]of Object.entries(exact[form]))assert.equal(hash(r[k]),v,id+'/'+k);
  assert.equal(r.psalmodyRefs[2],h==='L'?'Psalm 149':'Canticle – Ephesians 1:3-10');
  assert.doesNotMatch(H.modern(L,d,h,o),/roman-office-coverage|data-ref=/);
 }
});
