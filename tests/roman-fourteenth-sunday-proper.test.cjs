'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict');
const L=require('../calendar.js'),H=require('../hours.js'),T=require('../roman-office-texts.js');
L.setData(require('../data.js'));
const hash=v=>require('node:crypto').createHash('sha256').update(v).digest('hex');
const expected={
  "antiphons": {
    "ep1": "abbb591a3dbe3942971ff2f1e479f57880a0423c91504f675c209d5d18f04270",
    "mp": "21e323813f087271b39941c75dd2a886085eba5f4b9c416c01b12b4e9ca9aa18",
    "ep2": "a5a5127d2c2ea4942efc9190a9d4e670de50bf70874c8b304baaab21d79d7d63"
  },
  "collect": "97172c331b56a42f682f70a86066ecce48a79a8381d377dd9d7eb056952d3cee"
};
test('14th Ordinary Sunday has distinct fixed Gospel antiphons and the witnessed older collect',()=>{
 for(const year of [2026,2027,2028,2029,2030]){
  const sundays=[];
  for(let d=L.D(year,6,25);d.getUTCMonth()<7;d=L.add(d,1)){
   if(d.getUTCDay()===0&&L.romanOffice(d,{}).title==='14th Sunday in Ordinary Time')sundays.push(d);
  }
  assert.equal(sundays.length,1);
  const sunday=sundays[0];
  for(const [hour,civil,which] of [['ep1',L.add(sunday,-1),'V'],['mp',sunday,'L'],['ep2',sunday,'V']]){
   const plan=H.modernPsalmody(L,civil,which,{}),r=T.select(L,plan.d,which,{},plan);
   assert.equal(plan.pw,2);assert.equal(plan.first,hour==='ep1');
   assert.equal(T.properId(L,plan.d,which,{},plan.first),'ord-w14-sun-'+hour);
   assert.equal(hash(r.gospelAntiphon),expected.antiphons[hour]);
   assert.equal(hash(r.collect),expected.collect);
   assert.doesNotMatch(H.modern(L,civil,which,{}),/roman-office-coverage/);
  }
 }
});
