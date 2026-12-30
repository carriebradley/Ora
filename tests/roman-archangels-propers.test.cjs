const {test}=require('node:test'),assert=require('node:assert/strict');
const H=require('../hours'),L=require('../calendar'),R=require('../roman-office-texts'),O=require('../roman-office');
const hash=v=>require('node:crypto').createHash('sha256').update(JSON.stringify(v)).digest('hex');
const exact={
  "L": {
    "antiphons": "0d06468c74a746c162d1b90491becd3f3fc53fa16b0ab77e5c6b8845c0bb7dde",
    "gospelAntiphon": "de6e1b0f2b48dccefedcb70c25ad19f533cdc57613512f1831f4c4cad56da650",
    "responsory": "eb2a005a0956688a568cea7fc76b09cdcac461c4d1da5f14f3b0420621ece529",
    "intercessions": "319841f62022dfa71f91f4592fd04fb890d66053e5f2dc8c4184b422f0bb004c",
    "collect": "1a280603a4ddea83894b7096e9c07c9fdd7f8d20541ce7dd07cfc27b9599b7e7",
    "psalmodyRefs": "3933090889143577501088e3a692457da83558c29f818ca8f68399b5cc0ae26d"
  },
  "V": {
    "antiphons": "16cdbf0a985415713a659c74c3bc6dfc4549d2a8e8960e4301e321cdc2dd39b6",
    "gospelAntiphon": "7102ac9cbd3783539bf036007445bce215bb8b4e7be4848e6c55fce1a8533e7d",
    "responsory": "2a470599b6f214bc2c0ffb389d97cb02823f23d22e4585368dbb1e6ec1b2f88b",
    "intercessions": "935f50121737e3d48318504b832fed3e3efe057ddcda648220d934400bb3a191",
    "collect": "1a280603a4ddea83894b7096e9c07c9fdd7f8d20541ce7dd07cfc27b9599b7e7",
    "psalmodyRefs": "225d5074dcb303cdf46f07bf1e161d53ae620ac1c1cf5ef1c9ec1504628272c3"
  }
};
test('Archangels preserve exact appointed propers and local scripture in each profile',()=>{
 for(const epiphany of ['sunday','jan6'])for(const ascension of ['sunday','thursday'])for(const corpus of ['sunday','thursday'])for(const year of [2025,2026,2027,2028,2029,2030])for(const h of ['L','V']){
  const o={epiphany,ascension,corpus},d=L.D(year,9,29),p=H.modernPsalmody(L,d,h,o),r=R.select(L,p.d,h,o,p),id=R.properId(L,p.d,h,o,p.first);
  if(id!=='0929-'+(h==='L'?'mp':'ep2')||p.first){assert.notEqual(hash(r?.collect||''),exact[h].collect);continue;}
  assert.ok(r,id);
  for(const [k,v] of Object.entries(exact[h]))assert.equal(hash(r[k]),v,id+'/'+k);
  assert.equal(O.properReading(L,p.d,h,o,p.first).ref,h==='L'?'Genesis 28:12-13a':'Revelation 1:4b-5');
  assert.doesNotMatch(H.modern(L,d,h,o),/roman-office-coverage|data-ref=/);
 }
});
