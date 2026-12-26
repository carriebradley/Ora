'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict');
const fs=require('node:fs'),vm=require('node:vm');
const sandbox={};
vm.runInNewContext(fs.readFileSync(require.resolve('../calendar.js'),'utf8'),sandbox);
const data=vm.runInNewContext(fs.readFileSync(require.resolve('../data.js'),'utf8')+'\nLITDATA',sandbox);
const L=sandbox.LitCal;L.setData(data);
const usa={epiphany:'sunday',corpus:'sunday',ascension:'thursday'};
const get=(y,d,opts=usa)=>L.roman(L.D(y,6,d),opts);
const options=day=>Array.from(day.also.filter(x=>x.note==='Optional commemoration'),x=>x.title);
const names={
 2:['Saints Marcellinus and Peter, Martyrs'],
 19:['Saint Romuald, Abbot'],
 22:['Saint Paulinus of Nola, Bishop','Saints John Fisher, Bishop, and Thomas More, Martyrs'],
 30:['The First Martyrs of the Holy Roman Church']
};
const bvm='Saturday Memorial of the Blessed Virgin Mary';
test('official June optional memorials remain optional across 2026–28 and all transfer profiles',()=>{
 for(let y=2026;y<=2028;y++)for(const epiphany of ['sunday','jan6'])for(const corpus of ['sunday','thursday'])for(const ascension of ['sunday','thursday']){
  for(const [ds,expected] of Object.entries(names)){
   const d=Number(ds),date=L.D(y,6,d),day=get(y,d,{epiphany,corpus,ascension});
   for(const name of expected){
    const matches=Array.from(day.also).filter(x=>x.title===name);
    assert.equal(matches.length,1,y+' June '+d+' '+name);
    assert.equal(matches[0].note,day.rank==='Weekday'?'Optional commemoration':'Outranked — not observed this year');
    assert.notEqual(day.title,name);
   }
   if(day.rank==='Weekday'&&date.getUTCDay()===6)assert.ok(options(day).includes(bvm));
  }
 }
});
test('Boston June 2027 collision and Sunday priority remain unchanged',()=>{
 assert.deepEqual(options(get(2027,5)),['Immaculate Heart of the Blessed Virgin Mary','Saint Boniface, Bishop and Martyr',bvm]);
 assert.equal(get(2027,5).rank,'Weekday');
 assert.match(get(2027,4).title,/Sacred Heart/);
 assert.deepEqual(options(get(2027,9)),['Saint Ephrem, Deacon and Doctor']);
 assert.equal(get(2027,11).title,'Saint Barnabas, Apostle');
 assert.equal(get(2027,13).rank,'Sunday');
 assert.match(get(2027,13).also[0].title,/Anthony of Padua/);
 assert.equal(get(2027,24).rank,'Solemnity');
 assert.equal(get(2027,28).title,'Saint Irenaeus, Bishop, Martyr, and Doctor of the Church');
 assert.equal(get(2027,29).rank,'Solemnity');
 for(const [d,expected] of Object.entries(names)){
  const day=get(2027,+d);assert.equal(day.rank,'Weekday');
  assert.deepEqual(options(day),+d===19?[...expected,bvm]:expected);
 }
});
