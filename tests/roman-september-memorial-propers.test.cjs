const {test}=require('node:test'),assert=require('node:assert/strict');
const L=require('../calendar'),H=require('../hours'),RT=require('../roman-office-texts');
L.setData(require('../data'));
const hash=v=>require('node:crypto').createHash('sha256').update(JSON.stringify(v)).digest('hex');
const exact={
  "0903": {
    "collect": "5124b985429012ad7ab55fcc177ab79ceb84e94830c2c93a6931ab9b4946326b",
    "mp": {
      "gospelAntiphon": "be5bab2ef3ed1cdd8164bdea542c3b7c8ad3776f66c788b520cc5cf1b74c070d"
    },
    "ep2": {
      "gospelAntiphon": "041eac11025ef47def154df8b52927aedba9c2b040271b884a06acf76c3da625"
    }
  },
  "0909": {
    "collect": "48f91e7bcab1a7a00a8da62a3dec794dccabf4e37c8283357967a34462d82907"
  },
  "0913": {
    "collect": "55a0c925da0a6c314bd5c7912a4501002ac3a94a66090b1a9aa433d8331da3f4"
  },
  "0930": {
    "collect": "ed3449ac0882eeb95463a1ef9e64c6db32f941af97703b4d823dee8f917a74d4"
  }
};
test('September saints use verified First Edition collects and proper Gospel antiphons without altering neighboring offices',()=>{
 let seen=0;
 for(const year of [2025,2026,2027,2028,2029,2030])for(const md of Object.keys(exact))for(const hour of ['L','V']){
  const opt={epiphany:'sunday',ascension:'thursday',corpus:'sunday'},d=L.D(year,9,Number(md.slice(2))),p=H.modernPsalmody(L,d,hour,opt),id=RT.properId(L,p.d,hour,opt,p.first),r=RT.select(L,p.d,hour,opt,p),b=RT.psalter(p.pw,p.dow,hour,p.first);
  const form=hour==='L'?'mp':'ep2';
  if(id!==md+'-'+form||p.first){assert.notEqual(hash(r?.collect||''),exact[md].collect);continue;}
  seen++;assert.equal(hash(r.collect),exact[md].collect,id);
  for(const [k,v]of Object.entries(exact[md][form]||{}))assert.equal(hash(r[k]),v,id+'/'+k);
  for(const k of ['antiphons','responsory','intercessions','psalmodyRefs','readingRef'])assert.deepEqual(r[k],b[k],k);
  assert.doesNotMatch(H.modern(L,d,hour,opt),/roman-office-coverage/);
 }
 assert.ok(seen>=32);
});
