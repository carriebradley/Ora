'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict');
const L=require('../calendar.js'),H=require('../hours.js'),T=require('../roman-office-texts.js');
L.setData(require('../data.js'));
const hash=v=>require('node:crypto').createHash('sha256').update(v).digest('hex');
const expected={
  "15": {
    "antiphons": {
      "ep1": "70b2cd4062060d55c222fa83e05053eb1166f8cd3fc1298034bc144f82733ab4",
      "mp": "837228770dee9312e541b8b5e0fc59fbb4b099559b8a304c54630eeef9bb3c1a",
      "ep2": "8c3a02c009e2ff66564677733703003ba5db7151dbdb103c4be8964469d8ce31"
    },
    "collect": "f2bf1e5fb6962705d204a4f3dc8ece60227ff8ac18a6504fe2f2620da8e2ec3b"
  },
  "16": {
    "antiphons": {
      "ep1": "11ff8ed10e63cdba4665ac2237624f1e02fc2b5638b57d89aafbe3ac96c440ce",
      "mp": "eca2fbd560dbe0abe0668abc7f438f95611cb7826eea74fdca5c69d84348e40f",
      "ep2": "51e763bbf38629a596a3b876a73fdfa82103f1591b929b18731c285f8cef63b1"
    },
    "collect": "f8752e61b635163ef7be358d7a502b2aa51b2a1941f56baa4557f3415ee7c87a"
  },
  "17": {
    "antiphons": {
      "ep1": "975e90ebc30197bd6b4bbe5ab915db6155114ee7316ac8d7377f0b24cf69582c",
      "mp": "9d13e238a701d3ca4dcf9b3ed8694faaf6cce0bdc336507d0a5dadc1fe6b1e14",
      "ep2": "1ccd88c6be00f32602422f3b804a531e0d71ced3fdfca52f0df0b3997b6dfd44"
    },
    "collect": "bb06fe0fe872385fd8e16da433e3361bd076705eb97b44e7581cca195ae602e2"
  }
};
test('Ordinary Sundays 15–17 have distinct fixed antiphons and original collects',()=>{
 for(const year of [2026,2027,2028,2029,2030])for(const n of [15,16,17]){
  const sundays=[];
  for(let d=L.D(year,6,25);d.getUTCMonth()<8;d=L.add(d,1)){
   if(d.getUTCDay()===0&&L.romanOffice(d,{}).title===n+'th Sunday in Ordinary Time')sundays.push(d);
  }
  assert.equal(sundays.length,1);
  const sunday=sundays[0];
  for(const [hour,civil,which] of [['ep1',L.add(sunday,-1),'V'],['mp',sunday,'L'],['ep2',sunday,'V']]){
   const plan=H.modernPsalmody(L,civil,which,{}),r=T.select(L,plan.d,which,{},plan);
   assert.equal(plan.pw,(n-1)%4+1);assert.equal(plan.first,hour==='ep1');
   assert.equal(T.properId(L,plan.d,which,{},plan.first),'ord-w'+n+'-sun-'+hour);
   assert.equal(hash(r.gospelAntiphon),expected[n].antiphons[hour]);
   assert.equal(hash(r.collect),expected[n].collect);
   assert.doesNotMatch(H.modern(L,civil,which,{}),/roman-office-coverage/);
  }
 }
});
