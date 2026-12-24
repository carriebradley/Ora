const {test}=require('node:test'),assert=require('node:assert/strict');
const H=require('../hours'),L=require('../calendar'),R=require('../roman-office'),T=require('../roman-office-texts');
const S={epiphany:'sunday',ascension:'sunday',corpus:'sunday'},D=s=>new Date(s+'T00:00:00Z');
test('Our Lady of Guadalupe retains the proper evening psalmody and Revelation 21:2–3 offline',()=>{
 for(const iso of ['2025-12-12','2028-12-12','2029-12-12','2030-12-12','2031-12-12']){
  const d=D(iso),p=H.modernPsalmody(L,d,'V',S),o=L.roman(p.d,S);
  assert.equal(o.title,'Our Lady of Guadalupe',iso);
  assert.deepEqual(p.items,['p121','p126','b:Canticle · Ephesians 1|Ephesians 1:3-10'],iso);
  const r=R.properReading(L,p.d,'V',S,p.first);
  assert.equal(r.ref,'Revelation 21:2-3',iso);assert.equal(r.rights,'public-domain');
  assert.ok(r.text.startsWith('And I, John, saw the holy city'),iso);
  assert.ok(r.text.endsWith('God himself with them shall be their God.'),iso);
  const html=H.modern(L,d,'V',S);
  assert.ok(html.includes('Short reading · Revelation 21:2-3'),iso);
  assert.ok(!/data-ref=|And I saw no temple therein/.test(html),iso);
  assert.ok(html.includes('Some appointed texts are missing'),iso);
 }
});
test('Sunday and Saturday First Vespers retain the Advent Sunday office; Guadalupe Lauds unchanged',()=>{
 for(const iso of ['2026-12-12','2027-12-12']){
  const d=D(iso),p=H.modernPsalmody(L,d,'V',S);
  assert.ok(/Sunday of Advent/.test(L.roman(p.d,S).title),iso);
  assert.ok(!H.modern(L,d,'V',S).includes('Short reading · Revelation 21:2-3'),iso);
 }
 const d=D('2028-12-12'),p=H.modernPsalmody(L,d,'L',S),selected=T.select(L,p.d,'L',S,p);
 assert.equal(selected.id,'1212-mp');assert.equal(selected.readingRef,'Zechariah 2:14-17');
});
