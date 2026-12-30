const {test}=require('node:test'),assert=require('node:assert/strict');
const H=require('../hours'),L=require('../calendar'),R=require('../roman-office-texts');
const S={epiphany:'sunday',ascension:'sunday',corpus:'sunday'},D=s=>new Date(s+'T00:00:00Z');
const hash=v=>require('node:crypto').createHash('sha256').update(JSON.stringify(v)).digest('hex');
const exact={
  "2027-11-22-L": {
    "antiphons": "21b70d1a18aca23bddd01cdfde61b053b8e7cf4e42b9208e702ea9d97ccf3628",
    "gospelAntiphon": "c156fc57d44b284a338c80d3f61d78943fb97e7c679527ffea05243a0ce49813",
    "responsory": "659a7f6d8ab0c56eb3c58997ef771fd4e9e1da6b261e2aa5d34706dab354c652",
    "intercessions": "ca6acfde5e92dfe081e8d4969405789aa9c1609bde781f4203eaacfa55550bbb"
  },
  "2027-11-22-V": {
    "antiphons": "81da5119590e2a43119b4d19b64fa8cf5c7f41f57e6a7308f9c7b2224a4f9f58",
    "gospelAntiphon": "1c3b596ce7400e7e06861c022befb988cc4aedf8f9a4495292acde204ebce63e",
    "responsory": "c26feafc988abb4fd51cc7c2b775478fecf90ea1631e67eed3e393003d4519d1",
    "intercessions": "ebc927e927120c4565a1953af6a3142583235c63c5d28f314cc8457bc701011a"
  },
  "2027-11-29-L": {
    "collect": "c8f6b69a9dd5ca1a4774248650811e2da308e43572852b317e9edaf5e4c54a6f",
    "antiphons": "0e9994c18fddbafdd5a8aeaf1e7b7228c0250801bc8c5ab392b05ae7fadb72d2",
    "gospelAntiphon": "02a9395f954feea3d21ad52d81524bdcf0b93ab441cbea93823b8711cd214c91",
    "responsory": "c8e5a974066cb3548c592ba1be053c76fe4f390b8b7bc304330d1da662784ddd",
    "intercessions": "3f97c032ce2c140f80625807cff157ca3e0f27e50fc19a8f50b7e196afa68036"
  },
  "2027-11-29-V": {
    "collect": "c8f6b69a9dd5ca1a4774248650811e2da308e43572852b317e9edaf5e4c54a6f",
    "antiphons": "6561cb248f663871ca7134e6c09bd47a61e2528806301b41609b204c7891c6be",
    "gospelAntiphon": "c8f68d9dd3e181cf0440a5e08e7363d76855513435f343a84415b5dce28f9ea2",
    "responsory": "386712dc224309a8a198075444dc7f06cfc4c0af5c08071fe75b77338df67e4e",
    "intercessions": "79b4cc584b18d96a3eb6dcd9f0dfb674a36729fcd2d660ad0766b5f5f45222b1"
  },
  "2027-12-02-L": {
    "collect": "ef12f3338119ad33a88b1510f2c8e3f6ca75aa2cc9117c124484e1c1a347729a",
    "antiphons": "8e4599f5ce2726d15b5eab75d8a0c2aff1f26dbde8014c51ad8fb2faf9bf41ac",
    "gospelAntiphon": "fa7a7acbdeb25292233cd6bcccdb3416419b02b97acdb971df71a7ae1115d58d",
    "responsory": "afa15d20c50e1ad523cebccc7174c07f19fe006c912276e22458436fe7812c8a",
    "intercessions": "0fa409e0a4ceef5333e61cd3d4a55455e1c68ec9019fe5adc261ef3a05eb0b3d"
  },
  "2027-12-02-V": {
    "collect": "ef12f3338119ad33a88b1510f2c8e3f6ca75aa2cc9117c124484e1c1a347729a",
    "antiphons": "9d9b1da7c93b041ef720ee95aaa034e02dedc1262a7283742988b559c5db4c2b",
    "gospelAntiphon": "38c1852b9db13b59f307dc41d747972aa1047d6f34b7522050be9113fbc9239e",
    "responsory": "386712dc224309a8a198075444dc7f06cfc4c0af5c08071fe75b77338df67e4e",
    "intercessions": "5b8458e9881b15edd88f411cee3fe0314dc3b211dae4fd02d5152c5e235eb66a"
  },
  "2027-12-06-L": {
    "collect": "72aec2bf65f97f44dbc9f07fd92e9e8ffdde2c978cfb8bc527bf2b6130fb82ab",
    "antiphons": "21b70d1a18aca23bddd01cdfde61b053b8e7cf4e42b9208e702ea9d97ccf3628",
    "gospelAntiphon": "e7bd32a9be8f996304038942716df781b35582612a56881ee30f0090ea0436c5",
    "responsory": "afa15d20c50e1ad523cebccc7174c07f19fe006c912276e22458436fe7812c8a",
    "intercessions": "a4958583669a1f88334ac7e6d906d1a38a6c8b176775e6d8f1510bd5f832f014"
  },
  "2027-12-06-V": {
    "collect": "72aec2bf65f97f44dbc9f07fd92e9e8ffdde2c978cfb8bc527bf2b6130fb82ab",
    "antiphons": "81da5119590e2a43119b4d19b64fa8cf5c7f41f57e6a7308f9c7b2224a4f9f58",
    "gospelAntiphon": "0da64ceabf99f9426f109fe4fd908920a68f1f3dc5ce4667d9d7c51e7e9c024c",
    "responsory": "386712dc224309a8a198075444dc7f06cfc4c0af5c08071fe75b77338df67e4e",
    "intercessions": "40603a27bee9cee6a5fc7fbd5de1b47b0ddba7c61dbaf0456bcf1396bb2151d6"
  },
  "2027-12-11-L": {
    "collect": "69d467fd198a04794ce62242d1de80676bc17ba4f2e1fef45bf399be2f38540e",
    "antiphons": "bc3da5a67c0c7a0392c75ad2bb9de48c7897976333871c3135c6c75df3796ff5",
    "gospelAntiphon": "8ca2d8f33aa005124c1dbd857b09982e1d27dff20e864582884a2087a03cf6f8",
    "responsory": "afa15d20c50e1ad523cebccc7174c07f19fe006c912276e22458436fe7812c8a",
    "intercessions": "b945515ac3256746a43ed416bc732cc99fe934a213a7aae1a68c93fd371f5930"
  },
  "2027-12-16-L": {
    "collect": "1bfe75c7757693b55069971218a9ec38948b3f3c66d35026d369f3820478fa52",
    "antiphons": "2e3bf8a98b24d2e33a13465849b325fe9fd975020eb916a13f46e8e06fc725e2",
    "gospelAntiphon": "040340e761406a1ec76cc2125961de1d6254d09cdbf06fda685068d674ffcedd",
    "responsory": "afa15d20c50e1ad523cebccc7174c07f19fe006c912276e22458436fe7812c8a",
    "intercessions": "53f104e259a4567237a901887f84b6924717eb4b136b158eaa00187bb626c729"
  },
  "2027-12-16-V": {
    "collect": "1bfe75c7757693b55069971218a9ec38948b3f3c66d35026d369f3820478fa52",
    "antiphons": "5be1355ee0db08500a50ff6686ed53f30c95a68a0deff15961ff2aa4e4b622a4",
    "gospelAntiphon": "76bf8fd2005eb6ff8c34d1bdacecec23dd336002d79120d2617ab3aa17b44489",
    "responsory": "386712dc224309a8a198075444dc7f06cfc4c0af5c08071fe75b77338df67e4e",
    "intercessions": "5b8458e9881b15edd88f411cee3fe0314dc3b211dae4fd02d5152c5e235eb66a"
  },
  "2027-12-18-V": {
    "collect": "ce7f0fc5ca5ddde8eadea0e86b8bbe7b8617998a9850448881291fe2855fe195",
    "antiphons": "5109a8322706412d88039e993bb9665163097158545fff02accf75f487913ca2",
    "responsory": "d7ae56d26cdc1ca36f61077d05c29f282fcdf1641e6a343620ab01e29549258f",
    "intercessions": "9612ff91f45c9ccfa6ccb083ae6cc18a894df05d51933ed20f8720fd89e96ffb"
  },
  "2027-12-19-L": {
    "collect": "ce7f0fc5ca5ddde8eadea0e86b8bbe7b8617998a9850448881291fe2855fe195",
    "antiphons": "8d058e44e885c20c2322ad9cdd26110a3b744a18ee22c1f3e0e1edc860937892",
    "gospelAntiphon": "762d6457670808038136b91cd7d36ccc2e69e034d4b3247d9ccf726a2ea9988c",
    "responsory": "ebc751c6ef44c3814b58fb883958d4fcf28121390baed78a3e789bd980418700",
    "intercessions": "ea564f17edce836775e0504b51914a2c0b9ceff5aaae25867f5004619d861924"
  },
  "2027-12-19-V": {
    "collect": "ce7f0fc5ca5ddde8eadea0e86b8bbe7b8617998a9850448881291fe2855fe195",
    "antiphons": "84d67b89ee3239ba7bceddccfc12d72818d9c9c755d709c37d9c0938aef512bb",
    "responsory": "f536521c0593a392349e976b6f0e1356aef71758544d9003a4bfbd3d6f57b049",
    "intercessions": "7ca7d55c751bfc979ef8422dc1482d483854b2db07c9ee564b36bdb7050f0ffa"
  }
};
test('Early Advent, Advent IV and Cecilia use the verified First Edition fields without changing the psalter',()=>{
 for(const [key,hashes] of Object.entries(exact)){
  const w=key.slice(-1),d=D(key.slice(0,10)),p=H.modernPsalmody(L,d,w,S),r=R.select(L,p.d,w,S,p),h=H.modern(L,d,w,S);
  assert.ok(r,key);
  for(const [f,value] of Object.entries(hashes))assert.equal(hash(r[f]),value,key+' '+f);
  if(key.startsWith('2027-11-22')){
   assert.equal(r.collect,undefined);
   assert.deepEqual([...h.match(/<details class="roman-office-coverage">([\s\S]*?)<\/details>/)[1].matchAll(/<li>(.*?)<\/li>/g)].map(x=>x[1]),['Concluding prayer']);
  }else assert.doesNotMatch(h,/roman-office-coverage/);
  assert.doesNotMatch(h,/data-ref=/);
 }
});
test('Early Advent propers remain distinct from late Advent and Cecilia is not transferred onto Sunday',()=>{
 for(const [s,w] of [['2027-12-17','L'],['2027-12-17','V'],['2027-12-24','L'],['2026-11-22','L'],['2026-11-22','V']]){
  const p=H.modernPsalmody(L,D(s),w,S),r=R.select(L,p.d,w,S,p);
  assert.doesNotMatch(r?.gospelAntiphonSource||'',/org\/adv-w0[123]-|1122-/);
 }
});
