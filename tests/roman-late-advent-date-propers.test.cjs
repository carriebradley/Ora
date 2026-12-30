const {test}=require('node:test'),assert=require('node:assert/strict');
const H=require('../hours.js'),L=require('../calendar.js'),R=require('../roman-office-texts.js');
const S={epiphany:'sunday',ascension:'sunday',corpus:'sunday'};
const cases=[
 ['2027-12-17','L','1217-adv-w03-thu-mp',['responsory','gospelAntiphon','intercessions']],
 ['2027-12-17','V','1217-adv-w03-thu-ep2',['gospelAntiphon','intercessions','responsory']],
 ['2027-12-18','L','1218-adv-w03-fri-mp',['responsory','gospelAntiphon','intercessions']],
 ['2027-12-21','L','1221-adv-w04-mon-mp',['responsory','gospelAntiphon','intercessions']],
 ['2027-12-21','V','1221-adv-w04-mon-ep',['responsory','gospelAntiphon','intercessions']],
 ['2027-12-22','L','1222-adv-w04-tue-mp',['responsory','gospelAntiphon','intercessions']],
 ['2027-12-22','V','1222-adv-w04-tue-ep',['responsory','gospelAntiphon','intercessions']],
 ['2027-12-23','L','1223-adv-w04-wed-mp',['responsory','gospelAntiphon','intercessions']],
 ['2027-12-23','V','1223-w04-wed-ep',['responsory','gospelAntiphon','intercessions']],
 ['2027-12-24','L','1224-adv-w04-thu-mp',['responsory','gospelAntiphon','intercessions']],
 ['2028-12-19','L','1219-adv-w03-sat-mp',['responsory','gospelAntiphon','intercessions']],
 ['2028-12-18','V','1218-adv-w03-fri-ep',['gospelAntiphon','intercessions']]
];
const date=s=>new Date(s+'T00:00:00Z');
function selected(s,w){const p=H.modernPsalmody(L,date(s),w,S);return R.select(L,p.d,w,S,p);}
test('late Advent weekdays borrow only independently verified civil-date proper fields',()=>{
 for(const [s,w,src,fields] of cases){
   const p=selected(s,w),old=R.record(src);
   assert.ok(p,s+' '+w);
   for(const field of ['responsory','gospelAntiphon','intercessions'])assert.equal(p[field],fields.includes(field)?old[field]:undefined,s+' '+w+' '+field);
   if(!s.endsWith('-12-19')){assert.match(p.collectSource,/Notitiae-240-241-242-1986\.pdf#page=/);assert.ok(p.collect);}
   else assert.equal(p.collect,undefined);
   for(const field of ['psalmPrayers','readingRef'])assert.equal(p[field],undefined,s+' '+w+' '+field);
   if(p.psalmodySource){
     assert.match(p.psalmodySource,/liturgies\.net\/.*advent\/psalms\/week[34]/);
     assert.equal(p.antiphons.length,3);
     assert.equal(p.psalmodyRefs.length,3);
   }else if(s.endsWith('-12-24')&&w==='L'){assert.deepEqual(p.antiphons,R.record('1224-adv-w04-thu-mp').antiphons);assert.equal(p.psalmodyRefs,undefined);}
   else for(const field of ['antiphons','psalmodyRefs'])assert.equal(p[field],undefined,s+' '+w+' '+field);
   assert.match(p.source,/liturgies\.net\/.*december/);
   const html=H.modern(L,date(s),w,S);
   if(p.psalmodySource||(s.endsWith('-12-24')&&w==='L'))assert.doesNotMatch(html,/Psalm and canticle antiphons/);
   else assert.match(html,/Psalm and canticle antiphons/);
   assert.doesNotMatch(html,/data-ref=/);
 }
});
test('complete records and the Sunday, Christmas, and First Vespers handoffs keep priority',()=>{
 for(const [s,w] of [['2026-12-17','L'],['2026-12-21','V'],['2026-12-23','V']]){
   const p=selected(s,w);assert.ok(p?.antiphons?.length===3);assert.ok(p.collect);
 }
 for(const [s,w] of [['2027-12-18','V'],['2027-12-19','L'],['2027-12-19','V'],['2027-12-24','V'],['2030-12-21','V'],['2031-12-21','V']]){
   const p=selected(s,w);assert.doesNotMatch(p?.source||'',/liturgies\.net\/.*december/);
 }
});
