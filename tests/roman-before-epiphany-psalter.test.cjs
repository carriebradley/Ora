const {test}=require('node:test'),assert=require('node:assert/strict');
const L=require('../calendar'),H=require('../hours');
const S={epiphany:'sunday',ascension:'thursday',corpus:'sunday'};
const expectedL=[null,['p5(2-10,12-13)','p28'],['p23','p32'],['p35','p46'],['p56','p47'],['p50','p99'],['p118(145-152)','p116']];
const expectedV=[null,['p10','p14'],['p19','p20(2-8,14)'],['p26(1-6)','p26(7-14)'],['p29','p31'],['p40','p45']];
test('Weekdays and ordinary memorials before observed Epiphany inherit Week I, not week counted from Christmas',()=>{
 for(const options of [S,{...S,epiphany:'jan6'}])for(let y=2025;y<=2035;y++){
  const jan2=L.D(y,1,2),ep=options.epiphany==='sunday'?L.add(jan2,(7-jan2.getUTCDay())%7):L.D(y,1,6);
  for(let d=jan2;d<ep;d=L.add(d,1))for(const h of ['L','V']){
   const p=H.modernPsalmody(L,d,h,options),day=L.roman(p.d,options);
   if(p.first||p.dow===0||day.season!=='Christmas Time'||!['Memorial','Weekday'].includes(day.rank))continue;
   assert.equal(p.pw,1,L.iso(d)+' '+h);
   assert.deepEqual(h==='L'?[p.items[0],p.items[2]]:p.items.slice(0,2),h==='L'?expectedL[p.dow]:expectedV[p.dow]);
   if(h==='V'&&p.dow===2){
    assert.match(H.modern(L,d,h,options),/Canticle · Revelation 4:11; 5:9–10, 12/);
    assert.doesNotMatch(H.modern(L,d,h,options),/data-ref=/);
   }
  }
 }
});
