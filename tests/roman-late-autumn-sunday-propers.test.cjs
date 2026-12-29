const {test}=require('node:test'),assert=require('node:assert/strict');
const L=require('../calendar.js'),H=require('../hours.js'),T=require('../roman-office-texts.js');
L.setData(require('../data.js'));
const hash=v=>require('node:crypto').createHash('sha256').update(v).digest('hex');
const expected={
  "28": {
    "collect": "288a4ca40867ec8dad0fe6e2f973c8d787d10d3db6349181195e9b8583d4187a",
    "antiphons": {
      "ep1": "4f44fc19c3f8ea161f62977a1758a2c37389f8c32acfdebeb7195d8f4367c43e",
      "ep2": "bf4b05458f25bcc1a63ceee5984012c9fdb5d5290bb27674988688dd2d910fa3"
    }
  },
  "29": {
    "collect": "af30602da2d69799e3c9eae07861d651eeb0960b4db0e724828d4866dc014bb9",
    "antiphons": {
      "ep1": "0b8c4ef0b3da6740ecd5323d36156e119069e35a642e3ce7051ac1f1c42496bb",
      "ep2": "523ef0a04ba6422d0b7a5934351722ef70067e82c25fb143b114aa8ac541be68"
    }
  },
  "30": {
    "collect": "fa85d5d1e33749a62c80869b493e11aa634a1b3362883fc6e156d14c22b44be7",
    "antiphons": {
      "mp": "9ae35b38eb24708c8b087d54e58203e1d2aa41e68009e66a9f4f0a9799922d7b",
      "ep2": "ba166a24b495aba38a5f61ea46b1ac87222b5a4c66f06ef6c7304ef417c4d710"
    }
  }
};
test('Sunday 28–30 use fixed First Edition Gospel antiphons and historical concluding prayers',()=>{
 let seen=0;
 for(const year of [2026,2027,2028,2029,2030])for(const n of [28,29,30]){
  for(let d=L.D(year,10,1);d.getUTCMonth()<11;d=L.add(d,1)){
   if(d.getUTCDay()!==0||L.romanOffice(d,{}).title!==n+'th Sunday in Ordinary Time')continue;
   for(const [hour,civil,which] of [['ep1',L.add(d,-1),'V'],['mp',d,'L'],['ep2',d,'V']]){
    const p=H.modernPsalmody(L,civil,which,{}),r=T.select(L,p.d,which,{},p);
    if(T.properId(L,p.d,which,{},p.first)!=='ord-w'+n+'-sun-'+hour)continue;
    seen++;
    assert.equal(hash(r.collect),expected[n].collect);
    if(expected[n].antiphons[hour])assert.equal(hash(r.gospelAntiphon),expected[n].antiphons[hour]);
    else if(n===28||n===29)assert.equal(r.gospelAntiphon,T.record(n===28?'0621-ep2':'lent-w02-wed-mp').gospelAntiphon);
    else assert.equal(r.gospelAntiphon,T.record('lent-w03-fri-mp').gospelAntiphon.replace('the Law?','the law?').replace('him: you','him: You').replace(/\.$/,', alleluia.'));
    assert.doesNotMatch(H.modern(L,civil,which,{}),/roman-office-coverage/);
   }
  }
 }
 assert.ok(seen>=40,'test must exercise the appointed offices');
});
