const {test}=require('node:test'),assert=require('node:assert/strict');
const H=require('../hours.js'),L=require('../calendar.js'),R=require('../roman-office-texts.js');
L.setData(require('../data.js'));
const S={epiphany:'sunday',ascension:'thursday',corpus:'sunday'};
const select=(s,w)=>{const p=H.modernPsalmody(L,new Date(s+'T00:00:00Z'),w,S);return [p,R.select(L,p.d,w,S,p)]};
const cases=[
 [24,true,['2026-09-12','2027-09-11','2028-09-16'],R.record('lent-w03-tue-mp').gospelAntiphon.replace('The Lord said: Peter,','Jesus said to Peter:')],
 [26,false,['2026-09-27','2027-09-26','2028-10-01'],R.record('lent-w02-thu-mp').gospelAntiphon.trim()],
 [27,true,['2026-10-03','2027-10-02','2028-10-07'],R.record('lent-w02-fri-mp').gospelAntiphon]
];
test('Three later Sunday Magnificat antiphons are appointed to their exact Vespers form',()=>{
 for(const [n,first,days,expected] of cases)for(const s of days){
  const [p,r]=select(s,'V');assert.equal(p.first,first,s);
  assert.equal(r.gospelAntiphon,expected,s);
  assert.equal(r.gospelAntiphonSource,'https://divineoffice.org/ord-w'+n+'-sun-ep'+(first?1:2)+'/');
  if(n===24)assert.ok(r.collect,s);else assert.equal(r.collect,undefined,s);
  const html=H.modern(L,new Date(s+'T00:00:00Z'),'V',S);
  assert.equal(html.split(expected).length-1,2,s);
  if(n===24)assert.doesNotMatch(html,/roman-office-coverage/);else {
   const warning=html.match(/<details class="roman-office-coverage">[\s\S]*?<\/details>/)[0];
   assert.doesNotMatch(warning,/Magnificat antiphon/);assert.match(warning,/Concluding prayer/);
  }
 }
});
test('Neighboring Vespers form, Morning Prayer, and original Lent antiphons remain independent',()=>{
 for(const [s,w] of [['2027-09-25','V'],['2027-10-03','V'],['2027-09-26','L'],['2027-10-03','L']])assert.equal(select(s,w)[1]?.gospelAntiphon,undefined,s);
 assert.notEqual(select('2027-09-12','V')[1]?.gospelAntiphon,select('2027-09-11','V')[1]?.gospelAntiphon);
 assert.notEqual(select('2027-09-12','L')[1]?.gospelAntiphon,select('2027-09-11','V')[1]?.gospelAntiphon);
 for(const [s,donor] of [['2027-03-02','lent-w03-tue-mp'],['2027-02-25','lent-w02-thu-mp'],['2027-02-26','lent-w02-fri-mp']])assert.equal(select(s,'L')[1]?.gospelAntiphon,R.record(donor).gospelAntiphon,s);
});
