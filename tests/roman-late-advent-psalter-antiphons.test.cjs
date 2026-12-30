const {test}=require('node:test'),assert=require('node:assert/strict');
const H=require('../hours'),L=require('../calendar'),R=require('../roman-office-texts');
const S={epiphany:'sunday',ascension:'sunday',corpus:'sunday'},D=s=>new Date(s+'T00:00:00Z');
test('late Advent weekday psalm antiphons follow verified week and weekday, independent of civil-date propers',()=>{
 const rows=[['17','L','1218-adv-w03-fri-mp'],['17','V','1218-adv-w03-fri-ep'],['18','L','1219-adv-w03-sat-mp'],
 ['20','L','1221-adv-w04-mon-mp'],['20','V','1221-adv-w04-mon-ep'],['21','L','1222-adv-w04-tue-mp'],['21','V','1222-adv-w04-tue-ep'],
 ['22','L','1223-adv-w04-wed-mp'],['22','V','1223-w04-wed-ep']];
 for(const [dd,w,id] of rows){
   const d=D('2027-12-'+dd),p=H.modernPsalmody(L,d,w,S),o=R.select(L,p.d,w,S,p),source=R.record(id);
   assert.deepEqual(o?.antiphons,source.antiphons,dd+w);
   assert.deepEqual(o.psalmodyRefs,source.psalmodyRefs);
   assert.match(o.collectSource,/Notitiae-240-241-242-1986\.pdf#page=/);
   if(dd==='20'&&w==='L')assert.notEqual(o.gospelAntiphon,source.gospelAntiphon,'weekday psalter must not supply date-specific Gospel antiphon');
   const h=H.modern(L,d,w,S),warnings=h.match(/<details class="roman-office-coverage">([\s\S]*?)<\/details>/)?.[1]||'';
   assert.doesNotMatch(warnings,/Psalm and canticle antiphons/);
   assert.doesNotMatch(h,/data-ref=/);
 }
});
test('late Advent psalter reuse excludes Sunday, December 24, and first vespers',()=>{
 for(const [dd,w] of [['18','V'],['19','L'],['19','V'],['24','L'],['24','V'],['16','L']]){
  const d=D('2027-12-'+dd),p=H.modernPsalmody(L,d,w,S),o=R.select(L,p.d,w,S,p);
  assert.ok(!o?.psalmodySource,dd+w);
 }
});
