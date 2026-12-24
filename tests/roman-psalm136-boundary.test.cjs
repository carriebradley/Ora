'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict');
const L=require('../calendar.js'),H=require('../hours.js');
L.setData(require('../data.js'));
const options={epiphany:'sunday',ascension:'thursday',corpus:'sunday'};
const ids=rows=>rows.map(r=>r[0]);
const range=(a,b)=>Array.from({length:b-a+1},(_,i)=>a+i);
test('Roman Psalm 136 II ends at verse 26, not the Vulgate extra verse 27',()=>{
 const first=H.modernPsalm('135(1-9)')[0].rows,second=H.modernPsalm('135(10-26)')[0].rows;
 assert.deepEqual(ids(first),range(1,9));
 assert.deepEqual(ids(second),range(10,26));
 assert.match(second.at(-1)[2],/^Give glory to the God of heaven:/);
 assert.doesNotMatch(second.map(r=>r[2]).join(' '),/Give glory to the Lord of lords/i);
 // The legacy psalter retains the extra line and its old notation for Traditional.
 assert.match(H.H.ps['135'].at(-1)[2],/Give glory to the Lord of lords/i);
 const whole=H.modernPsalm('135')[0].rows;
 assert.equal(whole.at(-1)[0],27);
 assert.match(whole.at(-1)[2],/Give glory to the Lord of lords/i);
});
test('actual Week IV Monday Vespers respects the boundary in every season',()=>{
 for(const iso of ['2026-12-21','2027-02-01','2027-03-08','2027-04-19','2027-09-13','2027-12-20']){
  const day=new Date(iso),plan=H.modernPsalmody(L,day,'V',options);
  assert.deepEqual(plan.items.slice(0,2),['p135(1-9)','p135(10-26)']);
  const html=H.modern(L,day,'V',options);
  assert.match(html,/Give glory to the God of heaven:/);
  assert.equal(html.includes('Give glory to the Lord of lords:'),false,iso);
 }
});
