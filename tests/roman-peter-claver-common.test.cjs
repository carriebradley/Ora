const {test}=require('node:test'),assert=require('node:assert/strict');
const H=require('../hours'),L=require('../calendar'),R=require('../roman-office-texts');
const S={epiphany:'sunday',ascension:'thursday',corpus:'sunday'};
test('Peter Claver uses matching Common Gospel antiphons without changing weekday prayer',()=>{
 for(const year of [2026,2027,2030,2031,2032,2033])for(const hour of ['L','V']){
  const d=L.D(year,9,9),p=H.modernPsalmody(L,d,hour,S),o=R.select(L,p.d,hour,S,p),base=R.psalter(p.pw,p.dow,hour,p.first);
  assert.equal(L.roman(d,S).title,'Saint Peter Claver, Priest');
  assert.equal(o.gospelAntiphon,R.record(hour==='L'?'1117-mp':'1117-ep2').gospelAntiphon);
  assert.deepEqual(o.antiphons,base.antiphons);assert.equal(o.readingRef,base.readingRef);
  assert.equal(o.responsory,base.responsory);assert.equal(o.intercessions,base.intercessions);assert.ok(!o.collect);
  const html=H.modern(L,d,hour,S),warn=html.match(/<details class="roman-office-coverage">([\s\S]*?)<\/details>/)[1];
  assert.doesNotMatch(html,/data-ref=/);assert.deepEqual([...warn.matchAll(/<li>(.*?)<\/li>/g)].map(x=>x[1]),['Concluding prayer']);
 }
});
test('Peter Claver antiphon applies only to observed memorial, not anticipated Sunday or neighboring date',()=>{
 for(const [year,day,hour] of [[2028,9,'V'],[2029,9,'L'],[2029,9,'V'],[2027,8,'L'],[2027,10,'V']]){
  const d=L.D(year,9,day),p=H.modernPsalmody(L,d,hour,S),o=R.select(L,p.d,hour,S,p);
  assert.doesNotMatch(o?.gospelAntiphonSource||'',/0909-/);
 }
 const d=L.D(2028,9,9),p=H.modernPsalmody(L,d,'L',S);
 assert.equal(R.select(L,p.d,'L',S,p).gospelAntiphon,R.record('1117-mp').gospelAntiphon);
});
