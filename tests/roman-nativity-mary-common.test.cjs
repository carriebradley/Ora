const {test}=require('node:test'),assert=require('node:assert/strict');
const H=require('../hours'),L=require('../calendar'),R=require('../roman-office-texts'),O=require('../roman-office');
const S={epiphany:'sunday',ascension:'sunday',corpus:'sunday'},D=s=>new Date(s+'T00:00:00Z');
test('September 8 uses verified proper antiphons, historical collect and Common prayer fields',()=>{
 for(const iso of ['2026-09-08','2027-09-08','2029-09-08']) for(const w of ['L','V']){
  if(iso==='2029-09-08'&&w==='V')continue; // Saturday anticipates Sunday.
  const d=D(iso),p=H.modernPsalmody(L,d,w,S),r=R.select(L,p.d,w,S,p),m=w==='L';
  assert.equal(r.id,m?'0908-mp':'0908-ep2');
  assert.equal(r.responsory,R.record(m?'1121-mp':'0531-ep2').responsory);
  assert.equal(r.intercessions,m?R.record('immaculate-heart-mp').intercessions.replace('announcing your rising,','announcing your rising.'):R.record('1208-ep2').intercessions);
  assert.equal(O.properReading(L,p.d,w,S,p.first).ref,m?'Isaiah 11:1-3a':'Romans 9:4-5');
  assert.equal(r.antiphons.length,3);assert.ok(r.gospelAntiphon&&r.collect);
  const html=H.modern(L,d,w,S);
  assert.doesNotMatch(html,/Short responsory \(traditional\)|data-ref=/);
  assert.doesNotMatch(html,/roman-office-coverage/);
 }
});
test('Sunday and neighboring days cannot inherit September 8 common fields',()=>{
 for(const [iso,w] of [['2030-09-08','L'],['2030-09-08','V'],['2029-09-08','V'],['2027-09-07','L'],['2027-09-07','V'],['2027-09-09','L'],['2027-09-09','V']]){
  const p=H.modernPsalmody(L,D(iso),w,S);assert.ok(!/^0908-/.test(R.select(L,p.d,w,S,p)?.id||''),iso+w);
 }
});

const exact={
  "mp": {
    "antiphons": "2d59242fff33504d71f89efa9c288d170f08dca89065d7c3664155d3760abd80",
    "gospelAntiphon": "ba10b9d3639516e36a3e7c255449d2ee09f4c64b0049ee7ff6e0621b17c39e40",
    "collect": "974f068b2eb5519c2e5d70839204fb47f479f2e7b69e1f1eb1c8225e2754d4f5"
  },
  "ep2": {
    "antiphons": "60f30ed5fb125425acb57e9f2e065d630e192d490e88da703d4b6a25d07d1688",
    "gospelAntiphon": "3cc470cdb50f8e4d562e53a1f0fd08f08bef9f364f7c25a11c090b7f7a44f038",
    "collect": "974f068b2eb5519c2e5d70839204fb47f479f2e7b69e1f1eb1c8225e2754d4f5"
  }
};
test('Nativity proper source fingerprints and psalmody fit every transfer profile',()=>{
 const hash=v=>require('node:crypto').createHash('sha256').update(JSON.stringify(v)).digest('hex');
 for(const epiphany of ['sunday','jan6'])for(const ascension of ['sunday','thursday'])for(const corpus of ['sunday','thursday'])for(const year of [2025,2026,2027,2028,2029,2030])for(const h of ['L','V']){
  const o={epiphany,ascension,corpus},d=L.D(year,9,8),plan=H.modernPsalmody(L,d,h,o),r=R.select(L,plan.d,h,o,plan),id=R.properId(L,plan.d,h,o,plan.first),form=h==='L'?'mp':'ep2';
  if(id!=='0908-'+form||plan.first){assert.notEqual(hash(r?.collect||''),exact[form].collect);continue;}
  for(const [k,v]of Object.entries(exact[form]))assert.equal(hash(r[k]),v,id+'/'+k);
  assert.equal(r.psalmodyRefs[2],h==='L'?'Psalm 149':'Canticle – Ephesians 1:3-10');
  assert.doesNotMatch(H.modern(L,d,h,o),/roman-office-coverage|data-ref=/);
 }
});
