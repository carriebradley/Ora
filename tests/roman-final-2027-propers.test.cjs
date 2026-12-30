const {test}=require('node:test'),assert=require('node:assert/strict'),crypto=require('node:crypto');
const L=require('../calendar'),H=require('../hours'),R=require('../roman-office-texts');L.setData(require('../data'));
const hash=v=>crypto.createHash('sha256').update(JSON.stringify(v)).digest('hex'),S={epiphany:'sunday',ascension:'thursday',corpus:'sunday'};
const fields=
{
  "2027-07-14-L": {
    "collect": "938c264f743d5cfb9ca69ece925464fa7a276d120e61c1a2b2f6d1da51b2a47d"
  },
  "2027-07-14-V": {
    "collect": "938c264f743d5cfb9ca69ece925464fa7a276d120e61c1a2b2f6d1da51b2a47d"
  },
  "2027-07-26-L": {
    "collect": "091c66c04690058adce4ab13b3991f2e1e8bc063c754ece74b0ff0a0798bdef5",
    "gospelAntiphon": "b25fedc23ab0c8ffdc987325bbb777308248f5573b5659566e59da2352dc8fb8"
  },
  "2027-07-26-V": {
    "collect": "091c66c04690058adce4ab13b3991f2e1e8bc063c754ece74b0ff0a0798bdef5",
    "gospelAntiphon": "ca640e6528d6b121668032f44ad8d87deab787ef5137c6bcb4250da98305b25a"
  },
  "2027-07-31-L": {
    "collect": "60cc70ba1f561abb300ee600158d62ae562fde6f444e51af0a545d4ca3a68b2a",
    "gospelAntiphon": "63881e9611c2892bd4b2ee6f43b6b45e3f26da52b490dcece7eafc9491d9e712"
  },
  "2027-09-16-L": {
    "collect": "0da4dbb4f29f738a98810f8ad2a9ee97246473333605b5064b0af9872a958978",
    "gospelAntiphon": "0af102b732eea0621019f65b108d5c89f134172e31c23521687fc29a3c553d7b"
  },
  "2027-09-16-V": {
    "collect": "0da4dbb4f29f738a98810f8ad2a9ee97246473333605b5064b0af9872a958978",
    "gospelAntiphon": "e9a1af28792dbe3a1c87b972b71da5ef87ea1870a1c6122333383e8b57a6c931"
  },
  "2027-09-20-L": {
    "collect": "000c295354175dbb8bb51c15a88eb4978376164e4a3b81fcba707168636b9e0a"
  },
  "2027-09-20-V": {
    "collect": "000c295354175dbb8bb51c15a88eb4978376164e4a3b81fcba707168636b9e0a"
  },
  "2027-09-21-L": {
    "collect": "91ba4c89de018b58e3747010aa9e549d85fdb95b61d5fe2f568544f2baf869a6",
    "gospelAntiphon": "23d82fd0f02e2df4cc6e871a139f501f3236ac815a08064a0c8f396f79cdd693"
  },
  "2027-09-21-V": {
    "collect": "91ba4c89de018b58e3747010aa9e549d85fdb95b61d5fe2f568544f2baf869a6"
  },
  "2027-09-23-L": {
    "collect": "2a971a78f91d09712eea69e02367811943888bb168f834764725dee59a32c808"
  },
  "2027-09-23-V": {
    "collect": "2a971a78f91d09712eea69e02367811943888bb168f834764725dee59a32c808"
  },
  "2027-09-27-L": {
    "collect": "b3d4b3026f7d4a489460c2e53b1e85162cfe8269a588572f57a6811388c37dab",
    "gospelAntiphon": "8df0819d4c0cfa5e481be6216b02c71931b374f59e6d2cac561621e6f30e4ed1"
  },
  "2027-09-27-V": {
    "collect": "b3d4b3026f7d4a489460c2e53b1e85162cfe8269a588572f57a6811388c37dab",
    "gospelAntiphon": "720a72868e186890f183d66d74dfc0d456ac1a1c44c8213f4abd94c02da37399"
  },
  "2027-10-04-V": {
    "gospelAntiphon": "9263c38d42fc4010b15f704d097d3e8b92ffd01f57a45536847b7545786b9703"
  },
  "2027-11-22-L": {
    "collect": "aa1b7d032b3c74e54954c3c089a09413417900c6591c1058570165019ade96bb"
  },
  "2027-11-22-V": {
    "collect": "aa1b7d032b3c74e54954c3c089a09413417900c6591c1058570165019ade96bb"
  }
};
test('18 retained Hours have all 26 exact previously missing Proper fields',()=>{
 for(const [key,values] of Object.entries(fields)){
  const d=new Date(key.slice(0,10)),w=key.slice(-1),p=H.modernPsalmody(L,d,w,S),r=R.select(L,p.d,w,S,p);
  for(const [f,v] of Object.entries(values)){assert.ok(r[f],key+' '+f);assert.equal(hash(r[f]),v,key+' '+f);assert.match(r[f+'Source'],/^https:/);}
  assert.doesNotMatch(H.modern(L,d,w,S),/roman-office-coverage|data-ref=/);
 }
});
test('Fixed date propers never override Sunday or anticipated Sunday prayer',()=>{
 for(const [date,w] of [['2026-07-26','L'],['2025-07-26','V'],['2026-09-27','L'],['2025-09-27','V'],['2027-07-31','V'],['2026-11-22','L'],['2029-09-23','L']]){
  const d=new Date(date),p=H.modernPsalmody(L,d,w,S),r=R.select(L,p.d,w,S,p),id=R.properId(L,p.d,w,S,p.first);
  assert.doesNotMatch(id,/^(0726|0927|0731|1122|0923)-/);
  assert.ok(r);
 }
});
