'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const L=require('../calendar.js'), H=require('../hours.js'), R=require('../roman-office.js');
const readings=require('../roman-short-readings.js').records;
const opts={ascension:'thursday',epiphany:'sunday',corpus:'sunday'};

test('Saint Mary Magdalene keeps festive Lauds and uses her appointed Vespers psalmody',()=>{
 const d=L.D(2027,7,22);
 assert.equal(L.roman(d,opts).rank,'Feast');
 for(const [which,items,ref] of [
  ['L',['p62(2-9)','c210','p149'],'Romans 12:1-2'],
  ['V',['p121','p126','b:Canticle · Ephesians 1|Ephesians 1:3-10'],'Romans 8:28-30']
 ]){
  assert.deepEqual(H.modernPsalmody(L,d,which,opts).items,items);
  assert.equal(R.properReading(L,d,which,opts),readings[ref]);
  const html=H.modern(L,d,which,opts);
  assert.ok(html.includes('Short reading · '+ref));
  assert.doesNotMatch(html,/Short reading \(traditional chapter\)/);
  assert.doesNotMatch(html,/roman-office-coverage/);
 }
});

test('Saint Mary Magdalene readings never override a Sunday or First Vespers of Sunday',()=>{
 const sat=L.D(2028,7,22),v=H.modernPsalmody(L,sat,'V',opts);
 assert.equal(v.first,true);
 assert.equal(L.iso(v.d),'2028-07-23');
 assert.equal(R.properReading(L,v.d,'V',opts,v.first),null);
 assert.doesNotMatch(H.modern(L,sat,'V',opts),/Short reading · Romans 8:28-30/);
 const sun=L.D(2029,7,22);
 assert.match(L.roman(sun,opts).title,/Sunday/);
 assert.equal(R.properReading(L,sun,'L',opts),null);
});
