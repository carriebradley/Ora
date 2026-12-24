const {test}=require('node:test'),assert=require('node:assert/strict');
const H=require('../hours.js'),L=require('../calendar.js'),R=require('../roman-office-texts.js');
const S={epiphany:'sunday',ascension:'sunday',corpus:'sunday'};
const date=s=>new Date(s+'T00:00:00Z');
function selected(s,w){const p=H.modernPsalmody(L,date(s),w,S);return R.select(L,p.d,w,S,p);}
test('Saint Bartholomew uses the independently verified Common of Apostles without borrowing another saint’s proper',()=>{
 for(const s of ['2026-08-24','2027-08-24','2028-08-24']){
  const mp=selected(s,'L'),ep=selected(s,'V');
  assert.equal(mp.id,'0824-mp');assert.equal(ep.id,'0824-ep2');
  assert.deepEqual(mp.antiphons,R.record('easter-0514-mp').antiphons.map(a=>a.replace(/, alleluia\.$/,'.')));
  assert.equal(mp.responsory,R.record('0222-mp').responsory);
  assert.equal(mp.intercessions,R.record('easter-0514-mp').intercessions);
  assert.deepEqual(ep.antiphons,R.record('0611-ep2').antiphons);
  assert.equal(ep.responsory,R.record('1130-ep2').responsory);
  assert.equal(ep.intercessions,R.record('1130-ep2').intercessions);
  for(const [w,p,expected] of [['L',mp,'Benedictus antiphon'],['V',ep,'Magnificat antiphon']]){
    assert.equal(p.collect,undefined);assert.equal(p.gospelAntiphon,undefined);
    const html=H.modern(L,date(s),w,S);
    const warning=html.match(/<details class="roman-office-coverage">([\s\S]*?)<\/details>/)[1];
    assert.deepEqual([...warning.matchAll(/<li>(.*?)<\/li>/g)].map(x=>x[1]),[expected,'Concluding prayer']);
    assert.doesNotMatch(html,/Intercessions \(devotional\)|Short responsory \(traditional\)|data-ref=/);
  }
 }
});
test('Saint Bartholomew cannot displace a Sunday or leak into neighboring dates',()=>{
 for(const s of ['2027-08-23','2027-08-25','2025-08-24','2025-08-23']){
  for(const w of ['L','V']) assert.ok(!/^0824-/.test(selected(s,w)?.id||''));
 }
});
