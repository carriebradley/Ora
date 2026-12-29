const {test}=require('node:test'),assert=require('node:assert/strict');
const H=require('../hours'),L=require('../calendar'),R=require('../roman-office-texts'),O=require('../roman-office'),SR=require('../roman-short-readings');
const hash=v=>require('node:crypto').createHash('sha256').update(JSON.stringify(v)).digest('hex');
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
   assert.equal(hash(o.antiphons),m?'1887c112ef49503793f09a3593fd8e351c979e4e141649ead503d30823129f66':'f9bf588d0142b9fe133a71a6d14f683d9c883b9754edd8a26de4a10b7c509293');
   assert.equal(hash(o.gospelAntiphon),m?'6cf889351014dc40dd819c243abc02f6756e6f0b524c09ddc68ffed1584db7eb':'0a15260c9d3047c83088589934691dc01901b55bf832ef5165797b0342570465');
   assert.equal(hash(o.collect),'1bcac5363968fa2facdcf8054c3ce6e4989f15daa5f888b3f42d26c61d8c8bca');
   const html=H.modern(L,d,w,S);
   assert.doesNotMatch(html,/data-ref=|roman-office-coverage/);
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
