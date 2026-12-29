const {test}=require('node:test'),assert=require('node:assert/strict');
const H=require('../hours.js'),L=require('../calendar.js'),R=require('../roman-office-texts.js');
const hash=v=>require('node:crypto').createHash('sha256').update(JSON.stringify(v)).digest('hex');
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
    assert.equal(hash(p.collect),'562b364db9cc01b87d06481fa68540105046c82b44494bb762e021d611957523');
    assert.equal(hash(p.gospelAntiphon),w==='L'?'8ef4a840ac66e8f833005236ab7b13555b5466f3938679b0a69a320018daa13f':'51e13eee2a69a70d17417e0c47399d404062c1dc9fe2d855f2104164e27af5b7');
    const html=H.modern(L,date(s),w,S);
    assert.doesNotMatch(html,/roman-office-coverage/);
    assert.doesNotMatch(html,/Intercessions \(devotional\)|Short responsory \(traditional\)|data-ref=/);
  }
 }
});
test('Saint Bartholomew cannot displace a Sunday or leak into neighboring dates',()=>{
 for(const s of ['2027-08-23','2027-08-25','2025-08-24','2025-08-23']){
  for(const w of ['L','V']) assert.ok(!/^0824-/.test(selected(s,w)?.id||''));
 }
});
