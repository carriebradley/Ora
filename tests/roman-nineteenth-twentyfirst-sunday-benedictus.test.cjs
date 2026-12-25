const {test}=require('node:test'),assert=require('node:assert/strict');
const H=require('../hours.js'),L=require('../calendar.js'),R=require('../roman-office-texts.js');
L.setData(require('../data.js'));
const S={epiphany:'sunday',ascension:'thursday',corpus:'sunday'};
const selected=(s,w)=>{const p=H.modernPsalmody(L,new Date(s+'T00:00:00Z'),w,S);return R.select(L,p.d,w,S,p)};
const a19=R.record('easter-w03-thu-mp').gospelAntiphon.replace('amen, I','amen I');
const a21=R.record('easter-w03-sat-mp').gospelAntiphon.replace(/^Simon Peter said: /,'').replace('; and we believe','. We believe').replace('you are the Christ','you are Christ');
test('Nineteenth and Twenty-first Sundays use verified existing antiphons with their appointed Alleluia',()=>{
 for(const [n,dates,expected] of [[19,['2026-08-09','2027-08-08','2028-08-13'],a19],[21,['2026-08-23','2027-08-22','2028-08-27'],a21]])for(const s of dates){
  const p=selected(s,'L');assert.equal(p.gospelAntiphon,expected,s);assert.match(expected,/, alleluia\.$/);
  assert.equal(p.gospelAntiphonSource,'https://divineoffice.org/ord-w'+n+'-sun-mp/');
  assert.equal(p.collect,undefined);
  const html=H.modern(L,new Date(s+'T00:00:00Z'),'L',S);
  assert.equal(html.split(expected).length-1,2,s);
  const warning=html.match(/<details class="roman-office-coverage">[\s\S]*?<\/details>/)[0];
  assert.doesNotMatch(warning,/Benedictus antiphon/);assert.match(warning,/Concluding prayer/);
 }
});
test('Weekday Easter and adjacent Sunday forms remain distinct',()=>{
 for(const s of ['2027-08-07','2027-08-08','2027-08-21','2027-08-22'])assert.equal(selected(s,'V').gospelAntiphon,undefined,s);
 for(const [s,id] of [['2027-04-15','easter-w03-thu-mp'],['2027-04-17','easter-w03-sat-mp']])assert.equal(selected(s,'L').gospelAntiphon,R.record(id).gospelAntiphon);
 assert.equal(selected('2027-08-29','L').gospelAntiphon,undefined);
});
