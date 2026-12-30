const {test}=require('node:test'),assert=require('node:assert/strict');
const L=require('../calendar'),H=require('../hours'),RT=require('../roman-office-texts');
L.setData(require('../data'));
const hash=v=>require('node:crypto').createHash('sha256').update(JSON.stringify(v)).digest('hex');
const exact={
  "1001": {
    "collect": "02828fc252added7e81b9efcf0ea7429edde336404d10deb72644b804f8520f7",
    "mp": {
      "gospelAntiphon": "67119580f8412ffbe3c55a82901e3dfaa738f51bfc0694ed7c2445fd665fe6d9"
    },
    "ep2": {
      "gospelAntiphon": "aa4cc0bb8beb5c2eaa2100a68887272e9e82c6ec3034c4140c73353ba4ba2856"
    }
  },
  "1004": {
    "collect": "42e16f91faf1817a73d2182875c9ad1742f040ecfba51945f247190b43cef5a4",
    "mp": {
      "gospelAntiphon": "a58bfadc10d88fed8ed350d52fbbf6966f15a8f13266b1b962979496862522bb"
    }
  },
  "1015": {
    "collect": "836c22f25b9dcf5d4eafccfed1b144f8bd8e985ac8e9e93e6f51ab4cd0b6a2ed"
  },
  "1019": {
    "collect": "0199de9ac112a1d58948183882e8267d0118a131f15309eb7033c5ddd624f804"
  }
};
test('October saints use verified First Edition collects and proper Gospel antiphons without altering neighboring offices',()=>{
 let seen=0;
 for(const year of [2025,2026,2027,2028,2029,2030])for(const md of Object.keys(exact))for(const hour of ['L','V']){
  const opt={epiphany:'sunday',ascension:'thursday',corpus:'sunday'},d=L.D(year,10,Number(md.slice(2))),p=H.modernPsalmody(L,d,hour,opt),id=RT.properId(L,p.d,hour,opt,p.first),r=RT.select(L,p.d,hour,opt,p),b=RT.psalter(p.pw,p.dow,hour,p.first);
  const form=hour==='L'?'mp':'ep2';
  if(id!==md+'-'+form||p.first){assert.notEqual(hash(r?.collect||''),exact[md].collect);continue;}
  seen++;assert.equal(hash(r.collect),exact[md].collect,id);
  for(const [k,v]of Object.entries(exact[md][form]||{}))assert.equal(hash(r[k]),v,id+'/'+k);
  for(const k of ['antiphons','responsory','intercessions','psalmodyRefs','readingRef'])assert.deepEqual(r[k],b[k],k);
  if(md==='1004'&&hour==='V')assert.match(H.modern(L,d,hour,opt),/Magnificat antiphon/);else assert.doesNotMatch(H.modern(L,d,hour,opt),/roman-office-coverage/);
 }
 assert.ok(seen>=12);
});
