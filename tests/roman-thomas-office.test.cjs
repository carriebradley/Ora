'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const L=require('../calendar.js'), H=require('../hours.js'), R=require('../roman-office.js');
const readings=require('../roman-short-readings.js').records;
const date=(y,m=7,d=3)=>L.D(y,m,d);
const opts={ascension:'thursday',epiphany:'sunday',corpus:'sunday'};

test('Saint Thomas Lauds has Sunday I psalmody and the appointed Ephesians reading',()=>{
 const d=date(2027);
 assert.deepEqual(H.modernPsalmody(L,d,'L',opts).items,['p62(2-9)','c210','p149']);
 assert.equal(R.properReading(L,d,'L',opts),readings['Ephesians 2:19-22']);
 const out=H.modern(L,d,'L',opts);
 assert.match(out,/Short reading · Ephesians 2:19-22/);
 assert.doesNotMatch(out,/Short reading \(traditional chapter\)/);
 assert.match(out,/Douay–Rheims \(alternative translation\)/);
});

test('when Saint Thomas Vespers is appointed, it uses the Apostle psalms and readings',()=>{
 for(const y of [2026,2028]){
  const d=date(y);
  const plan=H.modernPsalmody(L,d,'V',opts);
  assert.equal(plan.first,false);
  assert.deepEqual(plan.items,['p115','p125','b:Canticle · Ephesians 1|Ephesians 1:3-10']);
  assert.equal(R.properReading(L,d,'V',opts),readings['Ephesians 4:11-13']);
  assert.match(H.modern(L,d,'V',opts),/Short reading · Ephesians 4:11-13/);
 }
});

test('Saturday 2027 Vespers remains First Vespers of Sunday, not the feast',()=>{
 const d=date(2027);
 const plan=H.modernPsalmody(L,d,'V',opts);
 assert.equal(L.iso(plan.d),'2027-07-04');
 assert.equal(plan.first,true);
 assert.equal(R.properReading(L,plan.d,'V',opts,plan.first),null);
 assert.doesNotMatch(H.modern(L,d,'V',opts),/Short reading · Ephesians 4:11-13/);
 assert.equal(R.properReading(L,date(2027,7,2),'L',opts),null);
});
