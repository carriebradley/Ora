const {test}=require('node:test'),assert=require('node:assert/strict');
const H=require('../hours'),L=require('../calendar'),R=require('../roman-office-texts'),O=require('../roman-office'),SR=require('../roman-short-readings');
const S={epiphany:'sunday',ascension:'sunday',corpus:'sunday'},D=s=>new Date(s+'T00:00:00Z');
test('Our Lady of the Rosary has its proper psalms, reading and confirmed common prayer fields',()=>{
 for(const iso of ['2026-10-07','2027-10-07','2030-10-07']){
  const d=D(iso);
  for(const w of ['L','V']){
   const p=H.modernPsalmody(L,d,w,S),m=w==='L',r=O.properReading(L,p.d,w,S,p.first),o=R.select(L,p.d,w,S,p);
   assert.deepEqual(p.items,m?['p62(2-9)','c210','p149']:['p121','p126','b:Canticle · Ephesians 1|Ephesians 1:3-10']);
   assert.equal(r.ref,m?'See Isaiah 61:10':'Galatians 4:4-5');
   if(m){assert.match(r.text,/as a bride adorned with her jewels\.$/);assert.doesNotMatch(r.text,/bridegroom|crown/);}
   else assert.deepEqual(r,SR.records['Galatians 4:4-5']);
   assert.equal(o.id,m?'1007-mp':'1007-ep2');
   assert.equal(o.responsory,R.record('0325-mp-annunciation').responsory);
   assert.equal(o.intercessions,R.record(m?'immaculate-heart-mp':'1208-ep2').intercessions);
   const hash=v=>require('node:crypto').createHash('sha256').update(JSON.stringify(v)).digest('hex');
   const exact={"mp": {"antiphons": "9b2f9483197b71e09df3a929aff62d6bdeef824b7fd5321861fd1f13cc8a0116", "gospelAntiphon": "a7d2ff7906b05e6f52b44dfdb1009ca91e8d04132ae9c5c03f330dcc508391a1"}, "ep2": {"antiphons": "d93219a3cbc2b0770bbede34ea21611b8debad4b4fd00b7d8a495c37897ddcb6", "gospelAntiphon": "36dfaee302fc0a31c37f001cb89735ace5d672f0a3a86d8bbea662469ba00a58"}};
   assert.equal(hash(o.antiphons),exact[m?'mp':'ep2'].antiphons);
   assert.equal(hash(o.gospelAntiphon),exact[m?'mp':'ep2'].gospelAntiphon);
   assert.equal(hash(o.collect),'68eb72f84b1d2126f8d9e4c605d2012440af736cb5ea0ae68ba76d33ceeba244');
   const html=H.modern(L,d,w,S);
   assert.doesNotMatch(html,/data-ref=/);
   assert.doesNotMatch(html,/roman-office-coverage/);
   assert.match(html,m?/Sunday Psalter · Week I/:/Proper psalmody/);
  }
 }
});
test('Rosary propers cannot leak to Sunday or neighboring dates',()=>{
 for(const [iso,w] of [['2029-10-07','L'],['2029-10-07','V'],['2028-10-07','V'],['2027-10-06','L'],['2027-10-08','V']]){
  const p=H.modernPsalmody(L,D(iso),w,S);assert.notEqual(L.roman(p.d,S).title,'Our Lady of the Rosary',iso+w);
  assert.ok(!/^1007-/.test(R.select(L,p.d,w,S,p)?.id||''));
 }
});
