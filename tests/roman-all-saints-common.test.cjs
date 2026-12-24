const {test}=require('node:test'),assert=require('node:assert/strict');
const H=require('../hours'),L=require('../calendar'),R=require('../roman-office-texts'),O=require('../roman-office');
const S={epiphany:'sunday',ascension:'sunday',corpus:'sunday'},D=s=>new Date(s+'T00:00:00Z');
test('All Saints Lauds uses its witnessed complete responsory without borrowing other propers',()=>{
 for(const iso of ['2026-11-01','2027-11-01','2031-11-01']){
  const d=D(iso),p=H.modernPsalmody(L,d,'L',S),r=R.select(L,p.d,'L',S,p);
  assert.equal(r.id,'1101-mp');
  assert.equal(r.responsory,R.record('1124-ep2').responsory);
  assert.equal(O.properReading(L,p.d,'L',S,p.first).ref,'Ephesians 1:17-18');
  assert.ok(!r.antiphons&&!r.gospelAntiphon&&!r.collect&&!r.intercessions);
  const html=H.modern(L,d,'L',S);
  const warn=html.match(/<details class="roman-office-coverage">([\s\S]*?)<\/details>/)[1];
  assert.deepEqual([...warn.matchAll(/<li>(.*?)<\/li>/g)].map(x=>x[1]),['Psalm and canticle antiphons','Benedictus antiphon','Intercessions','Concluding prayer']);
 }
});
test('All Saints responsory is not selected for either Vespers or neighboring days',()=>{
 for(const [iso,w] of [['2027-10-31','V'],['2027-11-01','V'],['2027-10-31','L'],['2027-11-02','L'],['2027-11-02','V']]){
  const p=H.modernPsalmody(L,D(iso),w,S);assert.notEqual(R.select(L,p.d,w,S,p)?.id,'1101-mp',iso+w);
 }
});
