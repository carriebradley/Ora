const {test}=require('node:test'),assert=require('node:assert/strict');
const H=require('../hours.js'),L=require('../calendar.js'),R=require('../roman-office-texts.js');
L.setData(require('../data.js'));
const S={epiphany:'sunday',ascension:'thursday',corpus:'sunday'};
const selected=(s,w)=>{const p=H.modernPsalmody(L,new Date(s+'T00:00:00Z'),w,S);return R.select(L,p.d,w,S,p)};
test('Twenty-eighth and Twenty-ninth Sundays reuse the exact witnessed bundled Benedictus antiphons',()=>{
 for(const [n,dates,donor] of [[28,['2026-10-11','2027-10-10','2028-10-15'],'0621-ep2'],[29,['2026-10-18','2027-10-17','2028-10-22'],'lent-w02-wed-mp']])for(const s of dates){
  const expected=R.record(donor).gospelAntiphon,p=selected(s,'L');
  assert.equal(p.gospelAntiphon,expected,s);
  assert.equal(p.gospelAntiphonSource,'https://divineoffice.org/ord-w'+n+'-sun-mp/');
  assert.equal(p.collect,undefined,s);
  const html=H.modern(L,new Date(s+'T00:00:00Z'),'L',S);
  assert.equal(html.split(expected).length-1,2,s);
  const warning=html.match(/<details class="roman-office-coverage">[\s\S]*?<\/details>/)[0];
  assert.doesNotMatch(warning,/Benedictus antiphon/);assert.match(warning,/Concluding prayer/);
 }
});
test('Saturday and Sunday Vespers and neighboring Sunday remain untouched',()=>{
 for(const s of ['2027-10-09','2027-10-10','2027-10-16','2027-10-17'])assert.equal(selected(s,'V').gospelAntiphon,undefined,s);
 assert.notEqual(selected('2027-10-03','L').gospelAntiphon,selected('2027-10-10','L').gospelAntiphon);
 assert.equal(selected('2027-10-24','L').gospelAntiphon,undefined);
});
