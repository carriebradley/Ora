const {test}=require('node:test'),assert=require('node:assert/strict');
const L=require('../calendar.js'),H=require('../hours.js'),T=require('../roman-office-texts.js');
L.setData(require('../data.js'));
const hash=v=>require('node:crypto').createHash('sha256').update(v).digest('hex');
const expected={
  "31": {
    "collect": "abedf0e983444cee6c3e79ba872dfd3fac61d828a7b830502e73c5fd640f4fe7",
    "antiphons": {
      "ep1": "0594731eb17371850b4f9fb30e39d8915753f74c8c3f3e4af2ffbb3d8704ee80",
      "mp": "64ba0c0e22f1aeda687c969860a6fc820385dd3d6e14b642c912f38edbaf0f95",
      "ep2": "13c48ec86a901aab9905b4e6c73950593761ecdc761339a11ce0979b096be8e0"
    }
  },
  "32": {
    "collect": "94c5e0aaf11be58dfa68a5543081ea75ee84c4573d4cf7f5f509a3b64cfe7490",
    "antiphons": {
      "ep1": "147d9d26c2558cac2d6ab2a19253e6779be950305d1f1b2e23bb8f9d75bc91be",
      "mp": "cbcd106f0e36e5622640b39af3e4387d4724c5e6792da2c925d45ff4539bb83d",
      "ep2": "e0866a9fead77a138c9b554b7983d2837c471abff15221da94dc9cca152c2e2c"
    }
  }
};
test('Sunday 31–32 use fixed First Edition Gospel antiphons and historical concluding prayers',()=>{
 let seen=0;
 for(const year of [2026,2027,2028,2029,2030])for(const n of [31,32]){
  for(let d=L.D(year,10,1);d.getUTCMonth()<11;d=L.add(d,1)){
   if(d.getUTCDay()!==0||L.romanOffice(d,{}).title!==n+(n===31?'st':'nd')+' Sunday in Ordinary Time')continue;
   for(const [hour,civil,which] of [['ep1',L.add(d,-1),'V'],['mp',d,'L'],['ep2',d,'V']]){
    const p=H.modernPsalmody(L,civil,which,{}),r=T.select(L,p.d,which,{},p);
    if(T.properId(L,p.d,which,{},p.first)!=='ord-w'+n+'-sun-'+hour)continue;
    seen++;
    assert.equal(hash(r.collect),expected[n].collect);
    assert.equal(hash(r.gospelAntiphon),expected[n].antiphons[hour]);
    assert.doesNotMatch(H.modern(L,civil,which,{}),/roman-office-coverage/);
   }
  }
 }
 assert.ok(seen>=20,'test must exercise the appointed offices');
});
