const {test}=require('node:test'),assert=require('node:assert/strict');
const H=require('../hours'),L=require('../calendar'),R=require('../roman-office-texts');
const S={epiphany:'sunday',ascension:'sunday',corpus:'sunday'},D=s=>new Date(s+'T00:00:00Z');
const hash=v=>require('node:crypto').createHash('sha256').update(JSON.stringify(v)).digest('hex');
const exact={
  "2027-11-02-L": {
    "collect": "f368d91b2621855beb5c660a92c3f6787e842c43e816df26374978cf3967d688",
    "antiphons": "013ac8ce81bdaa88b9cfe6e76b56c147c36cc701299071054ed260176d79e496",
    "gospelAntiphon": "5a50f6aaebe7e5b553e11fa4551e5d9e61bbf83680fdfb159c21fadedc00388a",
    "responsory": "91c5eac511751b0f81c28e5d0bd55b69b5db5679f8708296286ca0623a49792a",
    "intercessions": "a5e027d1197bcd0a5b0e4d3c39c5846964df6b5ce5e9623fc8fd9e8d0f2162fe"
  },
  "2027-11-02-V": {
    "collect": "f368d91b2621855beb5c660a92c3f6787e842c43e816df26374978cf3967d688",
    "antiphons": "6bc167679ad4c6d334a8fffae6a588a2009221d9761e8446b370c2d4ced6ed70",
    "gospelAntiphon": "32bfa3116e13cd7f1cdc527d42ef7dfa964023aa01648ac6cbaac2801ac6f4a3",
    "responsory": "2871ca7ec1870bd8610bce5062f656053171f5f0c66651ee573dc7afbd1bb10b",
    "intercessions": "30d68e845d517e8f4b395984874ec0c7ab25bcf64a6fd2397d02245c293e43b8"
  },
  "2027-11-04-L": {
    "collect": "c1d180ad91954a3a67a18199d769c0c1b507132c05cc56de2befbacc09a0abfb",
    "antiphons": "2e3bf8a98b24d2e33a13465849b325fe9fd975020eb916a13f46e8e06fc725e2",
    "gospelAntiphon": "2c9051038de23fce19d68bf647249150fb28514d2bd5a2f44670199d0263754b",
    "responsory": "397ebdb8f874e97005be0c3432592015d6dbe223f0d857efe1ad884a55abe21a",
    "intercessions": "665b7b8c8196f3d3767deee2acb94e0145cc5520ec0d3840f38fc945a7b58f3c"
  },
  "2027-11-04-V": {
    "collect": "c1d180ad91954a3a67a18199d769c0c1b507132c05cc56de2befbacc09a0abfb",
    "antiphons": "5be1355ee0db08500a50ff6686ed53f30c95a68a0deff15961ff2aa4e4b622a4",
    "gospelAntiphon": "96b88e55d9e4400e359b8df1b141400ea4279a29c37ffc19a42a45679c1517d4",
    "responsory": "109665ceccc263731f2548a5883c0dea8adeb78897d179780319e0f8bd7e3b67",
    "intercessions": "bf76203efce1c983192615042562572c76c9dfe3aa6875e8a755c5e13e843865"
  },
  "2027-11-09-L": {
    "collect": "052390cb5801cbf2fc94758afe85bd67edac208a10b6bebaa3a0c2dc2f564061",
    "antiphons": "c9d5635dce9f7d4fd176797c789e25eb539db62c3c39bb742132498aacc796d2",
    "gospelAntiphon": "cc54f20981f1b215d9411691c9f71dcbe18a636874c3f1e2b584f5dc2c8bd092",
    "responsory": "dfed756dd4c580f032b6a68666b00437db1842b63b640164c49673112e027ed4",
    "intercessions": "a5e657f1a36aa04e019b25ec8f23af488b19f821dcdfcf41b8afc68e9fbe2f6d"
  },
  "2027-11-09-V": {
    "collect": "052390cb5801cbf2fc94758afe85bd67edac208a10b6bebaa3a0c2dc2f564061",
    "antiphons": "45f0c329700fcc6470b601aa61226438fde1f22576a6e51c207969d84ac0403d",
    "gospelAntiphon": "6674f9c12228ed9ca1e5693c1e8f35635a58014c01dd841822d97fdc0102998b",
    "responsory": "51c0d7aeb682b4fe162fdffc709811f4c9752d52a3b5dabf8ea4c0d8dac47364",
    "intercessions": "4132e8be388d14f9f369b0c7ee6bb8d2a25f70c70cc967e218b11cb3d0c6cdb1"
  },
  "2027-11-10-L": {
    "collect": "f0167e6ed44a275b18a29e90fec74f03b46c1b6bb8dc3b8b08d4cce5e85de6ac",
    "antiphons": "aa2109b1a94d00377a6c2e62d0fd1d813ad83f34b54e6a855b405ea58551bbab",
    "gospelAntiphon": "e8a1cd71c542e33a2ca5a5f90b86abf09ba9dee40ea337583a886a152d020f96",
    "responsory": "74aa983838214bb22668bb744fb7fa75493a95cef9fb46d61e1a6ae966f4ad7c",
    "intercessions": "770e592281302916486f4e9934735733f3e6b46b95f4950c2aec6dcd20212ac5"
  },
  "2027-11-10-V": {
    "collect": "f0167e6ed44a275b18a29e90fec74f03b46c1b6bb8dc3b8b08d4cce5e85de6ac",
    "antiphons": "3055cfa5ce176b825826ed4e08b2c0a7657875cc84263aadfeb94d3de6d45ae6",
    "gospelAntiphon": "7f880f9c163d0a9bbce1279292e30e90c10eb9adf2048f51189153a97b8e7182",
    "responsory": "300b3a53b671c269fa1167c5b62142ba9dce4b09b9463ccd8f714d1d40092f2c",
    "intercessions": "6ca325603917ed9a42d408f9fe3902b4ce042f928bd319e453a6487c8a93da75"
  }
};
test('November feasts and memorials use the witnessed First Edition selections, complete offline',()=>{
 for(const [key,hashes] of Object.entries(exact)){
  const w=key.slice(-1),d=D(key.slice(0,10)),p=H.modernPsalmody(L,d,w,S),r=R.select(L,p.d,w,S,p);
  assert.ok(r,key);
  for(const [k,h] of Object.entries(hashes))assert.equal(hash(r[k]),h,key+' '+k);
  assert.doesNotMatch(H.modern(L,d,w,S),/roman-office-coverage|data-ref=/);
  if(['11-04','11-10'].includes(key.slice(5,10))){
   const base=R.psalter(p.pw,p.dow,w,p.first);
   assert.deepEqual(r.antiphons,base.antiphons);
   assert.equal(r.responsory,base.responsory);
   assert.equal(r.intercessions,base.intercessions);
  }
 }
});
test('All Souls and Lateran never displace Sunday individual Office or First Vespers',()=>{
 for(const [s,w] of [['2025-11-02','L'],['2025-11-02','V'],['2031-11-02','L'],['2031-11-02','V'],['2027-11-03','L'],['2027-11-08','V'],['2027-11-10','L']]){
  const p=H.modernPsalmody(L,D(s),w,S);assert.doesNotMatch(R.select(L,p.d,w,S,p)?.id||'',/^(1102|1109)-/);
 }
 const p=H.modernPsalmody(L,D('2025-11-08'),'V',S);assert.equal(p.first,true);
 assert.notEqual(R.select(L,p.d,'V',S,p)?.id,'1109-ep2');
});
