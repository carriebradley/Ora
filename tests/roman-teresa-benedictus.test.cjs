const {test}=require('node:test'),assert=require('node:assert/strict');
const H=require('../hours'),L=require('../calendar'),R=require('../roman-office-texts');
const S={epiphany:'sunday',ascension:'thursday',corpus:'sunday'},D=s=>new Date(s+'T00:00:00Z');
test('Teresa of Jesus Lauds uses verified Common of Doctors Gospel antiphon',()=>{
 for(const iso of ['2026-10-15','2027-10-15','2029-10-15','2030-10-15']){
  const d=D(iso),p=H.modernPsalmody(L,d,'L',S),o=R.select(L,p.d,'L',S,p),base=R.psalter(p.pw,p.dow,'L',p.first);
  assert.equal(L.roman(d,S).title,'Saint Teresa of Jesus, Virgin and Doctor');
  assert.equal(o.gospelAntiphon,R.record('1207-mp').gospelAntiphon);
  assert.deepEqual(o.antiphons,base.antiphons);
  assert.equal(o.responsory,base.responsory);assert.equal(o.intercessions,base.intercessions);assert.ok(!o.collect);
  const html=H.modern(L,d,'L',S),warn=html.match(/<details class="roman-office-coverage">([\s\S]*?)<\/details>/)[1];
  assert.doesNotMatch(html,/data-ref=/);assert.deepEqual([...warn.matchAll(/<li>(.*?)<\/li>/g)].map(x=>x[1]),['Concluding prayer']);
 }
});
test('Teresa correction never changes Sunday, Vespers, or the nearby memorial',()=>{
 for(const [iso,h] of [['2028-10-15','L'],['2027-10-15','V'],['2027-10-14','L'],['2027-10-16','L'],['2027-10-01','L']]){
  const p=H.modernPsalmody(L,D(iso),h,S); assert.notEqual(R.select(L,p.d,h,S,p)?.gospelAntiphonSource,'https://divineoffice.org/1015-mp/');
 }
});
