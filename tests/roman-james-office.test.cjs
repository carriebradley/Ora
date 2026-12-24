const {test}=require('node:test'),assert=require('node:assert/strict');
const H=require('../hours'),L=require('../calendar'),R=require('../roman-office-texts'),O=require('../roman-office');
const S={epiphany:'sunday',ascension:'sunday',corpus:'sunday'},D=s=>new Date(s+'T00:00:00Z');
test('Saint James observed feast uses the apostolic common and correct Scripture offline',()=>{
 for(const iso of ['2028-07-25','2029-07-25','2030-07-25'])for(const w of ['L','V']){
  const d=D(iso),p=H.modernPsalmody(L,d,w,S),o=L.roman(p.d,S),r=R.select(L,p.d,w,S,p),morning=w==='L';
  assert.equal(o.title,'Saint James, Apostle',iso);
  assert.deepEqual(p.items,morning?['p62(2-9)','c210','p149']:['p115','p125','b:Canticle · Ephesians 1|Ephesians 1:3-10'],iso);
  assert.equal(O.properReading(L,p.d,w,S,p.first)?.ref,morning?'Ephesians 2:19-22':'Ephesians 4:11-13');
  assert.equal(r.id,morning?'0725-mp':'0725-ep2');
  assert.equal(r.responsory,R.record(morning?'0222-mp':'0503-ep2').responsory);
  assert.equal(r.intercessions,R.record(morning?'0222-mp':'0503-ep2').intercessions);
  assert.ok(!r.antiphons&&!r.gospelAntiphon&&!r.collect);
  const h=H.modern(L,d,w,S);assert.ok(!/data-ref=|Intercessions \(devotional\)|Short responsory \(traditional\)/.test(h));assert.ok(h.includes('Some appointed texts are missing'));
 }
});
test('Saint James never overrides Sunday or Saturday First Vespers',()=>{
 for(const [iso,w] of [['2026-07-25','V'],['2027-07-25','L'],['2027-07-25','V'],['2028-07-24','V'],['2028-07-26','L']]){
  const d=D(iso),p=H.modernPsalmody(L,d,w,S);
  assert.ok(!/^0725-/.test(R.select(L,p.d,w,S,p)?.id||''),iso+' '+w);
 }
});
