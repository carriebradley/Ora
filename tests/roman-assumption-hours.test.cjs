'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const L=require('../calendar.js'), H=require('../hours.js'), R=require('../roman-office.js');
const opts={ascension:'thursday',epiphany:'sunday',corpus:'sunday'};
test('Assumption has three appointed sets across the 2027 Saturday-Sunday boundary',()=>{
 for(const [day,which,first,items,ref] of [
  [14,'V',true,['p112','p147','b:Canticle · Ephesians 1|Ephesians 1:3-10'],'Romans 8:30'],
  [15,'L',false,['p62(2-9)','c210','p149'],'See Isaiah 61:10'],
  [15,'V',false,['p121','p126','b:Canticle · Ephesians 1|Ephesians 1:3-10'],'1 Corinthians 15:22-23']
 ]){
  const date=L.D(2027,8,day),plan=H.modernPsalmody(L,date,which,opts);
  assert.equal(L.iso(plan.d),'2027-08-15');
  assert.equal(plan.first,first);
  assert.deepEqual(plan.items,items);
  const reading=R.properReading(L,plan.d,which,opts,first);
  assert.equal(reading.ref,ref);
  assert.equal(reading.rights,'public-domain');
  if(which==='L'){
   assert.match(reading.text,/robe of justice.*as a bride adorned with her jewels\.$/);
   assert.doesNotMatch(reading.text,/bridegroom/);
  }else if(first){
   assert.match(reading.text,/^And whom he predestinated, them he also called\./);
   assert.doesNotMatch(reading.text,/foreknew|all things work/);
  }else{
   assert.match(reading.text,/^And as in Adam all die/);
   assert.match(reading.text,/believed in his coming\.$/);
  }
  const html=H.modern(L,date,which,opts);
  assert.ok(html.includes('Short reading · '+ref));
  assert.match(html,/roman-office-coverage/);
 }
 assert.equal(R.properReading(L,L.D(2027,8,16),'L',opts),null);
});
