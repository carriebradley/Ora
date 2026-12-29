'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const L=require('../calendar.js'), H=require('../hours.js'), R=require('../roman-office.js'), RT=require('../roman-office-texts.js');
const hash=v=>require('node:crypto').createHash('sha256').update(v).digest('hex');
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
  assert.doesNotMatch(html,/roman-office-coverage/);
 }
 assert.equal(R.properReading(L,L.D(2027,8,16),'L',opts),null);
});

// Exact normalized First Edition prayer hashes, from the dated eBreviary
// witnesses for August 15, 2012 and 2026. EP I is independently corroborated by the 2022 parish booklet and CarmelPrays.
const expected={
  "mp": {
    "antiphons": [
      "3e71de37eecddbafac48aa99f963934c9ffa3b1626e8630b50d3aa5a61a52220",
      "bbbe40b719863c6fcdd55f614057a70e1549fcaf01717aba01de53b04b11fb00",
      "da353033405c1b73a24113eccbec8453621e005e92fcefc2bdbb2539051ff649"
    ],
    "responsory": "6301958d7a2a3abd4f9d4c2fae0382758cd894634eb8c1ad68589d79d65765ff",
    "gospelAntiphon": "3ddb4eb02f565005f8f30f2a835739ae3f324723b27f7dd728109af5cf35edf3",
    "intercessions": "97fc762c0a7ddb59fc061c5ab014549e40a77a506064d5051800d906a328a362",
    "collect": "aa711e4d14ee1dbec6c98249a2ce53f70d6dbc64ef659d19b3c8ab0606d38d66"
  },
  "ep2": {
    "antiphons": [
      "ad7629d890eeb8406f2dbb2bdfeec4d006d0741856d61bb87654d048c6ecd5b4",
      "fca0c4b3e13e17bd68b58ffce746ade68b6c5bb38307241ca2a80ac9a3f42d6d",
      "5b8dd683bf0d01f907c6b53972d1ab3b866d959383b2659e067bfae54d212bc0"
    ],
    "responsory": "4ea1cb530e246ef3ccdc2968bd3389fefd3b4be058070eed81acea781c05ed35",
    "gospelAntiphon": "af583fb65b75beb11863367ec4288e6631cfc3a3407c0b229f23ec4dfe2503d1",
    "intercessions": "bbe0431d546aa7dd5cb8bf0f69926d9b2d41343fcd18884d093e9221f463210a",
    "collect": "aa711e4d14ee1dbec6c98249a2ce53f70d6dbc64ef659d19b3c8ab0606d38d66"
  }
};
test('Assumption Lauds and EP II retain distinct witnessed propers across years',()=>{
 for(const year of [2026,2027,2028,2029,2030])for(const hour of ['L','V']){
  const day=L.D(year,8,15),plan=H.modernPsalmody(L,day,hour,opts);
  assert.equal(plan.first,false);
  const r=RT.select(L,plan.d,hour,opts,plan),e=expected[hour==='L'?'mp':'ep2'];
  assert.equal(r.id,hour==='L'?'0815-mp':'0815-ep2');
  assert.deepEqual(r.antiphons.map(hash),e.antiphons);
  for(const field of ['responsory','gospelAntiphon','intercessions','collect'])assert.equal(hash(r[field]),e[field]);
  assert.doesNotMatch(H.modern(L,day,hour,opts),/roman-office-coverage/);
 }

});

const firstExpected={
  "antiphons": [
    "36e548ee365ff57cfa7247aefd54d8dd6b3382b052059b15f09bfc4d245a380f",
    "cc83dc87217f90de6bb21a4378865d810c4764e2e01258734302e5df71d53356",
    "a80f4118406457d4fecaa8dca08ce8e7906cbeae5a8ff5278788dab16945f564"
  ],
  "responsory": "1c25c00e5430dd2e65ae0184aae71f4bd5d3f63b87459d19fb5806bb32f4f716",
  "gospelAntiphon": "0d54f41398bcbb533e44149a5bcfaf988dec70065741e3a90cf3313932f69d18",
  "intercessions": "bbe0431d546aa7dd5cb8bf0f69926d9b2d41343fcd18884d093e9221f463210a",
  "collect": "7f2bcff26428549b3a51266ea71bfc0d4ed142d1b9150d1e7c79faae35e3fbfd"
};
test('Assumption EP I uses its distinct corroborated First Edition proper across years',()=>{
 for(const year of [2026,2027,2028,2029,2030]){
  const eve=L.D(year,8,14),plan=H.modernPsalmody(L,eve,'V',opts);
  assert.equal(plan.first,true);
  assert.equal(L.iso(plan.d),year+'-08-15');
  const r=RT.select(L,plan.d,'V',opts,plan);
  assert.equal(r.id,'0815-ep1');
  assert.deepEqual(r.antiphons.map(hash),firstExpected.antiphons);
  for(const f of ['responsory','gospelAntiphon','intercessions','collect'])assert.equal(hash(r[f]),firstExpected[f]);
  assert.notEqual(hash(r.collect),expected.ep2.collect);
  assert.equal(hash(r.intercessions),expected.ep2.intercessions);
  assert.doesNotMatch(H.modern(L,eve,'V',opts),/roman-office-coverage/);
 }
});
