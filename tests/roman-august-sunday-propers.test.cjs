const {test}=require('node:test'),assert=require('node:assert/strict');
const L=require('../calendar.js'),H=require('../hours.js'),T=require('../roman-office-texts.js');
L.setData(require('../data.js'));
const hash=v=>require('node:crypto').createHash('sha256').update(v).digest('hex');
const expected={
  "18": {
    "collect": "709f51f60796aa08aad7b643b8f8c79a725a0fa09d80089939b770a0ab6f5d00",
    "antiphons": {
      "ep1": "171ca75e7f94bba8712958f1815d0a5dbfdde7370f09b3555672752b273ebc7b",
      "ep2": "e24f0eee818fd00264156f86334223943471de719f19aa6effaf184b429f4b79"
    }
  },
  "19": {
    "collect": "eb8a6767d74ed6e3ad015be3458b3b094f165fc66a022741447bd51ed26e49dd",
    "antiphons": {
      "ep1": "6ce1dd2a104de04140fe4b86b790a785b62eb9974fc766d1579d61e2b31374c9",
      "ep2": "fd93ee247888db2fe499a21aefc0bf3b4e6c07658cafa3f023aae0372bbbedf7"
    }
  },
  "21": {
    "collect": "5b86f0586c845cdbbf6b29df03baff3029f7d9d517cb1e74cf8ed8eee831f9dd",
    "antiphons": {
      "ep1": "82b059ef0f3b93ab59641923c8aa24ac86d9162675d6a223067e660dd4a2d06e",
      "ep2": "bd13a16ab7e922b6f02efc1a6b930cd094c16669f7758937e43e0d9e29f968b5"
    }
  }
};
test('Sundays 18, 19, and 21 retain their Lauds antiphon and use the appointed older collect and Vespers antiphons',()=>{
 for(const year of [2026,2027,2028,2029,2030])for(const n of [18,19,21]){
  for(let d=L.D(year,7,25);d.getUTCMonth()<9;d=L.add(d,1)){
   if(d.getUTCDay()!==0||L.romanOffice(d,{}).title!==n+(n===21?'st':'th')+' Sunday in Ordinary Time')continue;
   for(const [hour,civil,which] of [['ep1',L.add(d,-1),'V'],['mp',d,'L'],['ep2',d,'V']]){
    const p=H.modernPsalmody(L,civil,which,{}),r=T.select(L,p.d,which,{},p);
    if(T.properId(L,p.d,which,{},p.first)!=='ord-w'+n+'-sun-'+hour)continue; // preceding higher-rank solemnity
    assert.equal(hash(r.collect),expected[n].collect);
    if(hour!=='mp')assert.equal(hash(r.gospelAntiphon),expected[n].antiphons[hour]);
    assert.doesNotMatch(H.modern(L,civil,which,{}),/roman-office-coverage/);
   }
  }
 }
});
