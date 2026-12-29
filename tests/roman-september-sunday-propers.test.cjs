const {test}=require('node:test'),assert=require('node:assert/strict');
const L=require('../calendar.js'),H=require('../hours.js'),T=require('../roman-office-texts.js');
L.setData(require('../data.js'));
const hash=v=>require('node:crypto').createHash('sha256').update(v).digest('hex');
const expected={
  "22": {
    "collect": "4ca31671d6ddced80e3c2598e9a34223b1429c97bfd525ddaf6bc5bb6dc46627",
    "antiphons": {
      "ep1": "205497da70664f81e9ae96df409de6c586cfbe33522256f94be0dbf0e45d030b",
      "mp": "e8f1cfc03158d2ca69751805d4372842f487323f13d75c9ca5657accefd48f25",
      "ep2": "8ef6c5f8034c8b3fad671cd9af02f6493802a983688b8cccc5e4f1fdc649097d"
    }
  },
  "23": {
    "collect": "3e179204ab5c4eb45b03c62a7997bafb5f01ce9062d5174f13228dac8b8cba8a",
    "antiphons": {
      "ep1": "ba2a4afefc30e658819885f33f0030c3ecfc17d3f1723106106b68db4c43db8a",
      "mp": "27025c20bcaabf7572236ee35b04a39fb57d44e2adb5fe3a79fe4431a0d2056c",
      "ep2": "84c75ba61afd40489e7f69a204516a7c94509e3580637c9aeb2a4978dbe1a20c"
    }
  },
  "24": {
    "collect": "7625e3903fc011e06e57fc48e83bd27e99a0bd01853ebdc862c0db7d4350c82c",
    "antiphons": {
      "mp": "087a9bfb48a1fe5843c71ae78be89c2341ccc213accdc614b469ca6f3fdeb770",
      "ep2": "9044a974aca3d377a2cbb808177a2b736ac4dbddb112897804f3660f84aa418e"
    }
  }
};
test('Sunday 22–24 use fixed First Edition Gospel antiphons and historical concluding prayers',()=>{
 let seen=0;
 for(const year of [2026,2027,2028,2029,2030])for(const n of [22,23,24]){
  const suffix=n===22?'nd':n===23?'rd':'th';
  for(let d=L.D(year,8,20);d.getUTCMonth()<9;d=L.add(d,1)){
   if(d.getUTCDay()!==0||L.romanOffice(d,{}).title!==n+suffix+' Sunday in Ordinary Time')continue;
   for(const [hour,civil,which] of [['ep1',L.add(d,-1),'V'],['mp',d,'L'],['ep2',d,'V']]){
    const p=H.modernPsalmody(L,civil,which,{}),r=T.select(L,p.d,which,{},p);
    if(T.properId(L,p.d,which,{},p.first)!=='ord-w'+n+'-sun-'+hour)continue;
    seen++;
    assert.equal(hash(r.collect),expected[n].collect);
    if(expected[n].antiphons[hour])assert.equal(hash(r.gospelAntiphon),expected[n].antiphons[hour]);
    else assert.equal(r.gospelAntiphon,T.record('lent-w03-tue-mp').gospelAntiphon.replace('The Lord said: Peter,','Jesus said to Peter:'));
    assert.doesNotMatch(H.modern(L,civil,which,{}),/roman-office-coverage/);
   }
  }
 }
 assert.ok(seen>=40,'test must exercise the appointed offices');
});
