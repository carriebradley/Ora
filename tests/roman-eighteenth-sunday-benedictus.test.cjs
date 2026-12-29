const {test}=require('node:test'),assert=require('node:assert/strict');
const H=require('../hours.js'),L=require('../calendar.js'),R=require('../roman-office-texts.js');
L.setData(require('../data.js'));
const S={epiphany:'sunday',ascension:'thursday',corpus:'sunday'};
const selected=(s,w)=>{const p=H.modernPsalmody(L,new Date(s+'T00:00:00Z'),w,S);return R.select(L,p.d,w,S,p)};
test('Eighteenth Sunday in Ordinary Time uses the existing Benedictus antiphon without Easter suffix',()=>{
 const expected=R.record('easter-w03-mon-mp').gospelAntiphon.replace(/, alleluia\.$/,'.');
 for(const s of ['2026-08-02','2027-08-01','2029-08-05']){
  const p=selected(s,'L');
  assert.equal(p.gospelAntiphon,expected,s);
  assert.equal(p.gospelAntiphonSource,'https://divineoffice.org/ord-w18-sun-mp/');
  assert.equal(p.collect,undefined);
  const html=H.modern(L,new Date(s+'T00:00:00Z'),'L',S);
  assert.equal(html.split(expected).length-1,2,s);
  assert.doesNotMatch(html.match(/<details class="roman-office-coverage">[\s\S]*?<\/details>/)[0],/Benedictus antiphon/);
  assert.match(html,/Concluding prayer/);
 }
});
test('Neighboring Sundays and Vespers are unaffected, and Easter retains its Alleluia',()=>{
 // The now-verified Seventeenth Sunday has its own distinct proper.
 assert.notEqual(selected('2027-07-25','L').gospelAntiphon,R.record('easter-w03-mon-mp').gospelAntiphon.replace(/, alleluia\.$/,'.'));
 for(const [s,w] of [['2027-07-31','V'],['2027-08-01','V']])assert.equal(selected(s,w).gospelAntiphon,undefined);
 assert.notEqual(selected('2027-08-08','L').gospelAntiphon,R.record('easter-w03-mon-mp').gospelAntiphon.replace(/, alleluia\.$/,'.'));
 assert.match(selected('2027-04-12','L').gospelAntiphon,/, alleluia\.$/);
 assert.notEqual(selected('2028-08-06','L')?.gospelAntiphon,R.record('easter-w03-mon-mp').gospelAntiphon.replace(/, alleluia\.$/,'.'));
});
