const {test}=require('node:test'),assert=require('node:assert/strict');
const H=require('../hours'),L=require('../calendar'),R=require('../roman-office-texts'),O=require('../roman-office');
const S={epiphany:'sunday',ascension:'sunday',corpus:'sunday'},D=s=>new Date(s+'T00:00:00Z');
test('Saint Lucy Lauds retains weekday psalmody and verified Common of One Martyr responses and petitions',()=>{
 for(const iso of ['2025-12-13','2027-12-13','2028-12-13','2029-12-13','2030-12-13','2033-12-13']){
  const d=D(iso),p=H.modernPsalmody(L,d,'L',S),r=O.properReading(L,p.d,'L',S,p.first),o=R.select(L,p.d,'L',S,p),common=R.record('1112-mp');
  assert.equal(L.roman(p.d,S).title,'Saint Lucy, Virgin and Martyr');
  assert.equal(r.ref,'2 Corinthians 1:3-5');
  assert.equal(o?.id,'1213-mp');
  assert.equal(o.responsory,common.responsory);
  assert.equal(o.intercessions,common.intercessions);
  const source=p.pw===3&&p.dow===2?R.record('adv-w03-tue-mp'):R.psalter(p.pw,p.dow,'L',p.first);
  assert.deepEqual(o.antiphons,source.antiphons);
  assert.deepEqual(o.psalmodyRefs,source.psalmodyRefs);
  assert.ok(!o.gospelAntiphon&&!o.collect);
  const html=H.modern(L,d,'L',S),warn=html.match(/<details class="roman-office-coverage">([\s\S]*?)<\/details>/)[1];
  assert.doesNotMatch(html,/data-ref=/);
  assert.deepEqual([...warn.matchAll(/<li>(.*?)<\/li>/g)].map(x=>x[1]),['Benedictus antiphon','Concluding prayer']);
 }
});
test('Lucy morning Common never replaces Sunday, Vespers or other saints',()=>{
 for(const [iso,w] of [['2026-12-13','L'],['2027-12-13','V'],['2025-12-13','V'],['2027-12-14','L']]){
  const p=H.modernPsalmody(L,D(iso),w,S);assert.notEqual(R.select(L,p.d,w,S,p)?.id,'1213-mp');
 }
});
