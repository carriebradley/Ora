const {test}=require('node:test'), assert=require('node:assert/strict');
const H=require('../hours.js'),L=require('../calendar.js'),R=require('../roman-office-texts.js');
const S={epiphany:'sunday',ascension:'sunday',corpus:'sunday'};
const cases=[['2027-11-29','V'],['2027-12-02','L'],['2027-12-02','V'],['2027-12-06','L'],['2027-12-06','V'],['2027-12-11','L'],['2027-12-16','L'],['2027-12-16','V']];
function info(s,w){const d=new Date(s+'T00:00:00Z'),p=H.modernPsalmody(L,d,w,S);return {selected:R.select(L,p.d,w,S,p),html:H.modern(L,d,w,S)};}
test('eight verified early Advent responsories are bundled without borrowing other propers',()=>{
 for(const [s,w] of cases){
  const {selected:x,html}=info(s,w);
  assert.equal(x.responsory,R.record(w==='L'?'adv-w01-tue-mp':'adv-w01-tue-ep').responsory,s+w);
  assert.match(x.responsorySource,/liturgies\.net\/.*week[123]/);
  assert.equal(x.antiphons.length,3);
  for(const key of ['gospelAntiphon','intercessions','collect','readingRef'])assert.equal(x[key],undefined,s+w+key);
  assert.match(html,/<b>Responsory<\/b>/);
  assert.doesNotMatch(html,/data-ref=/);
 }
});
test('complete records, unverified early Advent and other seasons do not borrow',()=>{
 for(const [s,w] of [['2027-11-29','L'],['2027-11-30','L'],['2027-12-04','V'],['2027-12-17','V'],['2027-12-24','V'],['2027-03-04','L']]){
  assert.equal(info(s,w).selected?.responsorySource,undefined,s+w);
 }
});
