const {test}=require('node:test');
const assert=require('node:assert/strict');
const L=require('../calendar.js');

// Regression anchors from the USCCB calendar for the 2027 liturgical year.
// Assert labels and their precedence without copying protected Office texts.
const title=(date,opts)=>L.roman(L.D(...date),opts).title;
test('2027 Roman temporal anchors and transferred Annunciation',()=>{
 assert.match(title([2026,11,29]),/(?:First|1st) Sunday of Advent/i);
 assert.match(title([2027,2,10]),/Ash Wednesday/i);
 assert.match(title([2027,3,25]),/Holy Thursday/i);
 assert.match(title([2027,3,28]),/Easter Sunday/i);
 assert.match(title([2027,4,5]),/Annunciation/i);
 assert.equal(title([2027,5,15]),'Saturday of the 7th Week of Easter');
 assert.match(title([2027,5,16]),/Pentecost/i);
});
test('2027 Ascension follows configured US province',()=>{
 assert.match(title([2027,5,6],{ascension:'thursday'}),/Ascension/i);
 assert.doesNotMatch(title([2027,5,6],{ascension:'sunday'}),/Ascension/i);
 assert.match(title([2027,5,9],{ascension:'sunday'}),/Ascension/i);
});

test('January 13 offers Saint Hilary without displacing the Ordinary Time weekday',()=>{
 // USCCB 2027 calendar, printed p. 15, Lectionary 307.
 const d=L.D(2027,1,13);
 for(const epiphany of ['sunday','jan6']){
  const options={epiphany};
  const day=L.roman(d,options);
  assert.equal(day.title,'Wednesday of the 1st Week in Ordinary Time');
  assert.equal(day.temporal,true);
  assert.equal(day.weekdayCycle,'I');
  assert.equal(L.oorKey(d,options),'o1-3');
  assert.deepEqual(day.also.filter(x=>x.title.includes('Hilary')),[
   {title:'Saint Hilary, Bishop and Doctor of the Church',note:'Optional commemoration'}
  ]);
 }
});

test('Saint Hilary is visible but not available as an option when a Sunday outranks him',()=>{
 const d=L.D(2030,1,13);
 const day=L.roman(d);
 assert.match(day.title,/Sunday|Baptism of the Lord/);
 assert.deepEqual(day.also.filter(x=>x.title.includes('Hilary')),[
  {title:'Saint Hilary, Bishop and Doctor of the Church',note:'Outranked — not observed this year'}
 ]);
});
