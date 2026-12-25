const {test}=require('node:test'),assert=require('node:assert/strict');
const H=require('../hours.js'),L=require('../calendar.js'),R=require('../roman-office-texts.js');
L.setData(require('../data.js'));
const S={epiphany:'sunday',ascension:'thursday',corpus:'sunday'};
const select=(s,w)=>{const p=H.modernPsalmody(L,new Date(s+'T00:00:00Z'),w,S);return [p,R.select(L,p.d,w,S,p)]};
test('Sunday 30 First Vespers uses the confirmed Magnificat antiphon at both boundaries',()=>{
 const expected=R.record('lent-w03-fri-mp').gospelAntiphon.replace('the Law?','the law?').replace('him: you','him: You').replace(/\.$/,', alleluia.');
 for(const s of ['2026-10-24','2027-10-23','2028-10-28']){
  const [p,r]=select(s,'V');assert.equal(p.first,true,s);assert.equal(L.roman(p.d,S).title,'30th Sunday in Ordinary Time',s);
  assert.equal(r.gospelAntiphon,expected,s);assert.equal(r.gospelAntiphonSource,'https://divineoffice.org/ord-w30-sun-ep1/');
  assert.equal(r.collect,undefined,s);
  const html=H.modern(L,new Date(s+'T00:00:00Z'),'V',S);
  assert.equal(html.split(expected).length-1,2,s);
  const warning=html.match(/<details class="roman-office-coverage">[\s\S]*?<\/details>/)[0];
  assert.doesNotMatch(warning,/Magnificat antiphon/);assert.match(warning,/Concluding prayer/);
 }
});
test('Sunday 30 Morning and Second Vespers remain separate; Lent donor stays intact',()=>{
 for(const s of ['2026-10-25','2027-10-24','2028-10-29'])for(const w of ['L','V'])assert.equal(select(s,w)[1]?.gospelAntiphon,undefined,s);
 assert.equal(select('2027-03-05','L')[1]?.gospelAntiphon,R.record('lent-w03-fri-mp').gospelAntiphon);
});
