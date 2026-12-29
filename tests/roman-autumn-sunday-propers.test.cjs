const {test}=require('node:test'),assert=require('node:assert/strict');
const L=require('../calendar.js'),H=require('../hours.js'),T=require('../roman-office-texts.js');
L.setData(require('../data.js'));
const hash=v=>require('node:crypto').createHash('sha256').update(v).digest('hex');
const expected={
  "25": {
    "collect": "d9ff46e37c659293c8498699bad3460192077148f3287f34cffc66003547bb72",
    "antiphons": {
      "ep1": "6dc19000a44e29abbb6c38f4e6ebb6381a5df320360e1d634e5c22bcc76623ad",
      "mp": "eecd4bdca1a102d48b39af308e8865e294720d16e0fb6d39afc0220569f3b182",
      "ep2": "a5bfab9311db38444fee435f40fd7f0a6f7bc7f6df40e8dc8ed6bda2223b5a4b"
    }
  },
  "26": {
    "collect": "c0db991afa7b18e313cb1638a77acf51f9b8459cce2da23ba66cf137a3bbcb27",
    "antiphons": {
      "ep1": "4afe44cf9e795b839d6d831c4030f391172a49efa0482acdbe0e5573e4c3b020",
      "mp": "80c8dd4e89d3a2643567767a59a54a7d1c94706ae4d4a1a6f2ca167deae5a917"
    }
  },
  "27": {
    "collect": "e0eb0412d47b070eb403aaa46c85871e052660e30c94da0a6d6ed2ed806dc89a",
    "antiphons": {
      "mp": "9c9a67c12e00831c914096953a2bbb550329fd8fb037773df20789547d7a80ac",
      "ep2": "abe935d141f92f085f94128de6d16e07008973993847b9165a2878239eea86e4"
    }
  }
};
test('Sunday 25–27 use fixed First Edition Gospel antiphons and historical concluding prayers',()=>{
 let seen=0;
 for(const year of [2026,2027,2028,2029,2030])for(const n of [25,26,27]){
  for(let d=L.D(year,9,10);d.getUTCMonth()<10;d=L.add(d,1)){
   if(d.getUTCDay()!==0||L.romanOffice(d,{}).title!==n+'th Sunday in Ordinary Time')continue;
   for(const [hour,civil,which] of [['ep1',L.add(d,-1),'V'],['mp',d,'L'],['ep2',d,'V']]){
    const p=H.modernPsalmody(L,civil,which,{}),r=T.select(L,p.d,which,{},p);
    if(T.properId(L,p.d,which,{},p.first)!=='ord-w'+n+'-sun-'+hour)continue;
    seen++;
    assert.equal(hash(r.collect),expected[n].collect);
    if(expected[n].antiphons[hour])assert.equal(hash(r.gospelAntiphon),expected[n].antiphons[hour]);
    else assert.equal(r.gospelAntiphon,n===26?T.record('lent-w02-thu-mp').gospelAntiphon.trim():T.record('lent-w02-fri-mp').gospelAntiphon);
    assert.doesNotMatch(H.modern(L,civil,which,{}),/roman-office-coverage/);
   }
  }
 }
 assert.ok(seen>=40,'test must exercise the appointed offices');
});
