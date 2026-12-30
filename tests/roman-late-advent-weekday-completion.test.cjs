const {test}=require('node:test'),assert=require('node:assert/strict');
const H=require('../hours'),L=require('../calendar'),R=require('../roman-office-texts'),crypto=require('node:crypto');
const S={epiphany:'sunday',ascension:'sunday',corpus:'sunday'},D=s=>new Date(s+'T00:00:00Z');
const hash=v=>crypto.createHash('sha256').update(JSON.stringify(v)).digest('hex');
const exact=
{
  "17-L": {
    "collect": "ebb3ffdcb3380c09952212d1d0137452332694d574fd25853ffc5de4384d9971",
    "antiphons": "c0838a2f947584585eacf91e6a4c327e007c47c309c943220ef8a456421e3a8e",
    "responsory": "ef93cd9d7a799ea60ae546a4caabe9a721a0dc027e26d3f55410b5ae99c2a431",
    "gospelAntiphon": "428ddad4bd74d8200168773ce1d90640010d8e396bde6a5187262716a2b6a5ff",
    "intercessions": "47a7878843e43939a669a09035c9c255ecb86c5ca680144bea210fcc3c434204"
  },
  "17-V": {
    "collect": "ebb3ffdcb3380c09952212d1d0137452332694d574fd25853ffc5de4384d9971",
    "antiphons": "c0838a2f947584585eacf91e6a4c327e007c47c309c943220ef8a456421e3a8e",
    "responsory": "d7ae56d26cdc1ca36f61077d05c29f282fcdf1641e6a343620ab01e29549258f",
    "gospelAntiphon": "5bc1f83e8b4558a8bc3eee9a7e05b1b3adeb549596f8844c0f91a2fbc43ecabb",
    "intercessions": "3b73eb9307638aa50249bd65a21ddae477492b060d4ad8ce2c1fe797f305beda"
  },
  "18-L": {
    "collect": "9e41abd8af06b69d1d017235a20b6cd75786c9bf62bc3f909383360e4245d2e5",
    "antiphons": "3086d538bb7547150fda96c28106f25281fb7214d06e3df500b7b01882a683ee",
    "responsory": "661d0acff4ab5a3f504bb9c37efe19fb1d76b0a0e518b41a4993bd29de131b5a",
    "gospelAntiphon": "b665e3dded950c1663033a9cdf09e6a9fa0719a163264200034af8af0dc1c514",
    "intercessions": "fc2f7d1f1e86d3e206349f182ca1db64754591f555baf1c13f621a19ffe40199"
  },
  "20-L": {
    "collect": "40c5bd6fef942b0012ada07bca16753f5b1b4e8430a456b6d6794ef4ae2983a6",
    "antiphons": "65dc81a247bc10f13fc56ab6aba297044fdb688abacbbbb6570d7ab91d63d080",
    "responsory": "ef93cd9d7a799ea60ae546a4caabe9a721a0dc027e26d3f55410b5ae99c2a431",
    "gospelAntiphon": "c49426cc5108c482b3dcbee5defd60946e5959c5f3584badc93b63c432fe8c62",
    "intercessions": "84757a5fc58606af6d28729f4e9830942b0536cd59d415e540a5da491b7a1773"
  },
  "20-V": {
    "collect": "40c5bd6fef942b0012ada07bca16753f5b1b4e8430a456b6d6794ef4ae2983a6",
    "antiphons": "65dc81a247bc10f13fc56ab6aba297044fdb688abacbbbb6570d7ab91d63d080",
    "responsory": "2ad50a08be6ac41efb8dc37f0d6a39125ba0da624b3a3fd47a4bcf51c2874baa"
  },
  "21-L": {
    "collect": "76cb569b7c42b7dd42c31a0c512ad00f9077b0acafdc6e61987ab1b1705d9d3b",
    "antiphons": "c418ceb8ad622797519698dc470aa883ed346eac7bd46c0d4f1f95a132df5d59",
    "responsory": "ef93cd9d7a799ea60ae546a4caabe9a721a0dc027e26d3f55410b5ae99c2a431",
    "gospelAntiphon": "4292f8fd3fa188fbe0f7313a5a7fa99daebc1cc832ecea6ab94eed613fb486b3",
    "intercessions": "f94ef6bc245c6841a74c640b9bbf7b40b8081c6a2921e076f1b372b352acd7b1"
  },
  "21-V": {
    "collect": "76cb569b7c42b7dd42c31a0c512ad00f9077b0acafdc6e61987ab1b1705d9d3b",
    "antiphons": "c418ceb8ad622797519698dc470aa883ed346eac7bd46c0d4f1f95a132df5d59",
    "responsory": "386712dc224309a8a198075444dc7f06cfc4c0af5c08071fe75b77338df67e4e",
    "gospelAntiphon": "c399355978fa490d13f03dde7e4a10e6dccb50c59abe21462a33e78b561242b2",
    "intercessions": "ff1b9e79b6ee1ed473ee95cbb2a90854893dd12c62d7e51b315ca49aa2580d3d"
  },
  "22-L": {
    "collect": "d2f27d87a1ec9200bd76a4a402af267f9c4d87a44da7c3886e43b86e3348861b",
    "antiphons": "894e77cfa6fb90b9e4cfebfa2c34b3361296cd334de7d860e84993d69be698a7",
    "responsory": "661d0acff4ab5a3f504bb9c37efe19fb1d76b0a0e518b41a4993bd29de131b5a",
    "gospelAntiphon": "e340d598dc0791309f9fe2474a77d69fcc97ee1d7146ad2ea8cafec87021c7ad",
    "intercessions": "68dfe0cc7aa6815b75c2dde95cc4189ee7be08b83e024e35573cde48f8448f4b"
  },
  "22-V": {
    "collect": "d2f27d87a1ec9200bd76a4a402af267f9c4d87a44da7c3886e43b86e3348861b",
    "antiphons": "894e77cfa6fb90b9e4cfebfa2c34b3361296cd334de7d860e84993d69be698a7",
    "responsory": "386712dc224309a8a198075444dc7f06cfc4c0af5c08071fe75b77338df67e4e",
    "gospelAntiphon": "38fa82d76c6cfb4478c6b2e20b513aa5cb3ede1cc99a94f4f79539b5a7d69b3c",
    "intercessions": "4c15e5c58625300fa17257549b2b87d1f42f85af78b7b49e551a7dd0234877c7"
  },
  "23-L": {
    "collect": "a3c49801beb614401c0c238491afe053e943252a8969221e916f026eceecd291",
    "antiphons": "bd2d924ec336a38c61405763bbaa1d76f29d592b916e393c27355007037aef5c",
    "responsory": "a4407123c664da2f0cd5eca65f00c6a5a9596b12a0581a6896266d10d8404084",
    "gospelAntiphon": "7fa5b32ce9b44434efc9ed46ce33f8927bf5d3daa15dd1fda0a73994777a2bb6",
    "intercessions": "3768006ba3d6fd417413744f2c331dd14c4727a5fb21de857d371ce24307ab7f"
  },
  "23-V": {
    "collect": "a3c49801beb614401c0c238491afe053e943252a8969221e916f026eceecd291",
    "antiphons": "bd2d924ec336a38c61405763bbaa1d76f29d592b916e393c27355007037aef5c",
    "responsory": "2ad50a08be6ac41efb8dc37f0d6a39125ba0da624b3a3fd47a4bcf51c2874baa",
    "gospelAntiphon": "d44107a1a9d7966bd7ff634a8c4bea9ce7cc55ebef35aa4ff0b979f0ba315702",
    "intercessions": "70488795c15a2197c61106c0e9cf55309e52cca09d4bf3cb7ce6065da47e2c78"
  },
  "24-L": {
    "collect": "b3c266e9e24bbf2a31cd2e88611ffcfb503eddbbc7a19ce8e6d4c7dc2eb49403",
    "antiphons": "c9de8b87c9d602336ac58ed3ccf720ba8e6e49247942ce9521acdb48f77f23f3",
    "responsory": "0d7f2264795d588bc12da04cb738c18a81d0122a9f4860804a566bf335d39208",
    "gospelAntiphon": "bc9c47b63f87b07e8f59c23fa54e2b04980653701a24437395bad098409b72a9",
    "intercessions": "77beb649ca6b0fb58bf0043dfa6ce3a5bdf901b17dff2d1e14d51a8a344934a2"
  }
}
;
test('verified late Advent weekday fallback contains all witnessed fields, with only December 20 Vespers intercessions still missing',()=>{
 for(const [key,fields] of Object.entries(exact)){
  const [dd,w]=key.split('-'),d=D('2027-12-'+dd),p=H.modernPsalmody(L,d,w,S),r=R.select(L,p.d,w,S,p);
  for(const [f,v] of Object.entries(fields))assert.equal(hash(r[f]),v,key+' '+f);
  assert.match(r.collectSource,/Notitiae-240-241-242-1986\.pdf#page=/);
  const h=H.modern(L,d,w,S);
  const gaps=[...(h.match(/<details class="roman-office-coverage">([\s\S]*?)<\/details>/)?.[1]||'').matchAll(/<li>(.*?)<\/li>/g)].map(x=>x[1]);
  assert.deepEqual(gaps,key==='20-V'?['Intercessions']:[]);
  assert.doesNotMatch(h,/data-ref=/);
 }
});
test('Thursday psalmody uses Week IV references and verified seasonal antiphons, not Week III or next-day Christmas',()=>{
 for(const w of ['L','V']){
  const d=D('2027-12-23'),p=H.modernPsalmody(L,d,w,S),r=R.select(L,p.d,w,S,p),weekday=R.record('ord-w04-thu-'+(w==='L'?'mp':'ep'));
  assert.deepEqual(r.psalmodyRefs,weekday.psalmodyRefs);
  assert.match(r.psalmodySource,/week4thursday/);
  assert.match(r.antiphons[1],/be proved true/);
 }
 for(const [date,w,expected] of [['2027-12-18','V','1219-adv-w04-sun-ep1'],['2027-12-19','L','1219-adv-w04-sun-mp'],['2027-12-19','V','1219-adv-w04-sun-ep2'],['2027-12-24','V','1225-ep1']]){
  const p=H.modernPsalmody(L,D(date),w,S),r=R.select(L,p.d,w,S,p);
  assert.equal(r.id,expected);
  assert.doesNotMatch(r.collectSource||'',/page=(104|118|125|131|138|145|151)$/);
 }
});
