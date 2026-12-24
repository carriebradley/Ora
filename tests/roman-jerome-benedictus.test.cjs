const {test}=require('node:test'),assert=require('node:assert/strict');
const H=require('../hours'),L=require('../calendar'),R=require('../roman-office-texts'),O=require('../roman-office');
const S={epiphany:'sunday',ascension:'thursday',corpus:'sunday'},D=s=>new Date(s+'T00:00:00Z');
test('Jerome Lauds selects verified Common of Doctors Benedictus antiphon without importing another collect',()=>{
  for(const iso of ['2026-09-30','2027-09-30','2028-09-30','2030-09-30']){
    const d=D(iso),p=H.modernPsalmody(L,d,'L',S),o=R.select(L,p.d,'L',S,p),base=R.psalter(p.pw,p.dow,'L',p.first);
    assert.equal(L.roman(p.d,S).title,'Saint Jerome, Priest and Doctor');
    assert.equal(o.gospelAntiphon,R.record('1207-mp').gospelAntiphon);
    assert.deepEqual(o.antiphons,base.antiphons);
    assert.equal(o.responsory,base.responsory);
    assert.equal(o.intercessions,base.intercessions);
    assert.ok(!o.collect);
    assert.doesNotMatch(H.modern(L,d,'L',S),/data-ref=/);
    const warn=H.modern(L,d,'L',S).match(/<details class="roman-office-coverage">([\s\S]*?)<\/details>/)[1];
    assert.deepEqual([...warn.matchAll(/<li>(.*?)<\/li>/g)].map(x=>x[1]),['Concluding prayer']);
  }
});
test('Jerome Gospel antiphon cannot overwrite Sunday or evening prayer',()=>{
  for(const [iso,hour] of [['2029-09-30','L'],['2027-09-30','V'],['2027-09-29','L'],['2027-10-01','L']]){
    const p=H.modernPsalmody(L,D(iso),hour,S),o=R.select(L,p.d,hour,S,p);
    assert.notEqual(o?.gospelAntiphonSource,'https://divineoffice.org/0930-mp/');
  }
});
