const {test}=require('node:test'),assert=require('node:assert/strict');
const H=require('../hours'),L=require('../calendar'),R=require('../roman-office-texts');
const S={epiphany:'sunday',ascension:'sunday',corpus:'sunday'},D=s=>new Date(s+'T00:00:00Z');
test('Fourth Sunday of Advent reuses only verified Sunday fields while keeping civil-date Gospel antiphon',()=>{
 for(const [iso,w,id,benedictus] of [['2027-12-18','V','ep1',null],['2027-12-19','L','mp','1219-adv-w03-sat-mp'],['2027-12-19','V','ep2',null],['2028-12-24','L','mp','1224-adv-w04-thu-mp']]){
  const d=D(iso),p=H.modernPsalmody(L,d,w,S),o=R.select(L,p.d,w,S,p),source=R.record('1220-adv-w04-sun-'+id);
  assert.equal(L.roman(p.d,S).title,'4th Sunday of Advent');
  assert.deepEqual(o?.antiphons,source.antiphons);
  assert.deepEqual(o.psalmodyRefs,source.psalmodyRefs);
  assert.equal(o.responsory,source.responsory);
  assert.equal(o.intercessions,source.intercessions);
  assert.ok(o.collect);
  assert.equal(o.gospelAntiphon,benedictus?R.record(benedictus).gospelAntiphon:undefined);
  const h=H.modern(L,d,w,S);
  assert.doesNotMatch(h,/data-ref=/);
  const warn=h.match(/<details class="roman-office-coverage">([\s\S]*?)<\/details>/)?.[1]||'';
  for(const field of ['Psalm and canticle antiphons','Responsory','Intercessions'])assert.ok(!warn.includes(field),field);
 }
});
test('December 24 weekday Lauds uses date-specific psalm antiphons without replacing weekday psalmody',()=>{
 const source=R.record('1224-adv-w04-thu-mp');
 for(const iso of ['2025-12-24','2027-12-24','2029-12-24','2033-12-24']){
  const d=D(iso),p=H.modernPsalmody(L,d,'L',S),o=R.select(L,p.d,'L',S,p);
  assert.deepEqual(o?.antiphons,source.antiphons);
  assert.ok(!o.psalmodyRefs&&!o.psalmPrayers);assert.match(o.collectSource,/Notitiae-240-241-242-1986\.pdf#page=151$/);
  const h=H.modern(L,d,'L',S);
  assert.doesNotMatch(h,/Psalm and canticle antiphons/);
  assert.doesNotMatch(h,/data-ref=/);
 }
});

test('Fourth Sunday First Vespers preserves each civil-date O Antiphon when it falls Dec 17–23',()=>{
 const days=new Set();
 for(let y=2025;y<=2040;y++)for(let dd=17;dd<=23;dd++){
  const d=D(y+'-12-'+dd);if(d.getUTCDay()!==6)continue;
  const p=H.modernPsalmody(L,d,'V',S);
  if(!p.first||L.roman(p.d,S).title!=='4th Sunday of Advent')continue;
  const h=H.modern(L,d,'V',S);days.add(dd);
  const expected=['Wisdom','Lord and Ruler','Root of Jesse','Key of David','Orient','King of the Gentiles','Emmanuel'][dd-17];
  assert.match(h,new RegExp('O '+expected,'i'));
  assert.doesNotMatch(h,/<li>Magnificat antiphon<\/li>/);
 }
 assert.equal(days.size,7);
});
