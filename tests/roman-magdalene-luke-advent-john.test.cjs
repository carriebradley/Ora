const {test}=require('node:test'),assert=require('node:assert/strict'),crypto=require('node:crypto');
const L=require('../calendar'),H=require('../hours'),R=require('../roman-office-texts');
const hash=v=>crypto.createHash('sha256').update(JSON.stringify(v)).digest('hex');
const fields=
{
  "0722-mp": {
    "antiphons": "99fe2e1c441197fe93664b18a503b92c582bfd2b9e52890d931e8a6345884817",
    "psalmodyRefs": "3933090889143577501088e3a692457da83558c29f818ca8f68399b5cc0ae26d",
    "responsory": "8dddfc6e5c391ba527282ccea380e5f8f4f4a7d26d1b303c7921a37722d622b6",
    "gospelAntiphon": "48835e646020f3b6621893a8ff26b17486b17786e28430b80e2c03cbe2207aa5",
    "intercessions": "70e3cc72bde84532dc3bf2b16e04ddc4b7ab7d105c9fc0914512e3279ddd9fd6",
    "collect": "0da005fc3c7e55ae57f6f1458de2e0a9710ee728b1af8d90cf631a4664eb929c"
  },
  "0722-ep2": {
    "antiphons": "f292bc8adfa1d0ab5135c323138794a5f0b6057f61502416961ca7ac82480f6a",
    "psalmodyRefs": "7b473349e871025ed004ae904f134d69b363842f4c32a280f0737f9a6fe5ad46",
    "responsory": "a8d2ed171609f7ddaa92b35d31528341ec803045b4646d12b0975a15d5f36280",
    "gospelAntiphon": "cd7faa41855e609650307d11c39615e416ca68f953476f0116c5816778297b14",
    "intercessions": "6ff57cdb47ca07d97846a08ff3358da6225863e0c71ca191dc8336ccc5180591",
    "collect": "0da005fc3c7e55ae57f6f1458de2e0a9710ee728b1af8d90cf631a4664eb929c"
  },
  "1018-mp": {
    "antiphons": "51b1ec26b0c9b8fb46611263dcde1e81bcfea3e05b37491f486dd25d172ca4e7",
    "psalmodyRefs": "3933090889143577501088e3a692457da83558c29f818ca8f68399b5cc0ae26d",
    "responsory": "20046042c3c39fc661246516ca20711f3c380a9e4e3abd8e8740e309c3441a66",
    "gospelAntiphon": "d3b21286fb128b27a2f65081870a3f3b8985fec73f5f5e2f79ac1474a5601a2d",
    "intercessions": "6929ead48bec5795bffb5b814051c1c85078b42b7fcd0ed9aba83d4888a673b2",
    "collect": "7e58401e406f4253dd5e606074afd97e3023fa9d02e810d8586e6a535bbd7912"
  },
  "1018-ep2": {
    "antiphons": "768c0e92d3009cb6a8913fc4a5c6b6a16f41e8852ac4f96836f1bc311c6b9f8a",
    "psalmodyRefs": "2512b88a0605cc18b340ebe524ebd0ec13cef9a9d3067193e996e3d1bc7e7c8d",
    "responsory": "fdc9755391bdd1e45634f9397d1c63e6279b10fdc62da470ba503e7c8e5277fc",
    "gospelAntiphon": "7ebbc1fc4e610976111891423051088dc10693bbcb3306df88fe2d1bbba5e8eb",
    "intercessions": "59a7ee3f1d6246b5932a1221f8bf1859023c2cbed670f043a538abed8f33d14d",
    "collect": "7e58401e406f4253dd5e606074afd97e3023fa9d02e810d8586e6a535bbd7912"
  },
  "1227-ep2": {
    "intercessions": "70f57617c5bcf8a3706b14626f303ba6eb2eda8084d83c08e2a8f308d70dc9e6"
  },
  "1220-adv-w04-mon-ep": {
    "intercessions": "032857e1cfc8194064a0b951bb3a1ada25f6ce25fae6d3290a6a37aa0b907ee0"
  }
};
test('Feast and date proper fields match the directly verified witnesses',()=>{
 for(const [date,w,id] of [['2027-07-22','L','0722-mp'],['2027-07-22','V','0722-ep2'],['2027-10-18','L','1018-mp'],['2027-10-18','V','1018-ep2'],['2027-12-20','V','1220-adv-w04-mon-ep'],['2027-12-27','V','1227-ep2']]){
  const d=new Date(date),p=H.modernPsalmody(L,d,w,{}),r=R.select(L,p.d,w,{},p);
  assert.equal(r.id,id);
  for(const [f,v] of Object.entries(fields[id]))assert.equal(hash(r[f]),v,id+' '+f);
  assert.doesNotMatch(H.modern(L,d,w,{}),/roman-office-coverage|data-ref=/);
 }
});
test('Fixed feast forms do not override Sundays or anticipated Sunday offices',()=>{
 for(const [date,w] of [['2028-07-22','V'],['2029-07-22','L'],['2026-10-18','L'],['2031-10-18','V']]){
  const d=new Date(date),p=H.modernPsalmody(L,d,w,{}),r=R.select(L,p.d,w,{},p);
  assert.doesNotMatch(r?.id||'',/^(0722|1018)-/);
 }
});
