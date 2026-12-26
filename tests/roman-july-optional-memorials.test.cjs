'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict');
const fs=require('node:fs'),vm=require('node:vm');
const sandbox={};
vm.runInNewContext(fs.readFileSync(require.resolve('../calendar.js'),'utf8'),sandbox);
const data=vm.runInNewContext(fs.readFileSync(require.resolve('../data.js'),'utf8')+'\nLITDATA',sandbox);
const L=sandbox.LitCal;L.setData(data);
const usa={epiphany:'sunday',corpus:'sunday',ascension:'thursday'};
const get=(y,d,opts=usa)=>L.roman(L.D(y,7,d),opts);
const options=day=>Array.from(day.also.filter(x=>x.note==='Optional commemoration'),x=>x.title);
const names={
 1:[['Saint Junípero Serra, Priest','US']],
 5:[['Saint Anthony Zaccaria, Priest'],['Saint Elizabeth of Portugal','US']],
 6:[['Saint Maria Goretti, Virgin and Martyr']],
 9:[['Saint Augustine Zhao Rong, Priest, and Companions, Martyrs']],
 13:[['Saint Henry']],
 16:[['Our Lady of Mount Carmel']],
 18:[['Saint Camillus de Lellis, Priest','US']],
 20:[['Saint Apollinaris, Bishop and Martyr']],
 21:[['Saint Lawrence of Brindisi, Priest and Doctor of the Church']],
 24:[['Saint Sharbel Makhlūf, Priest']],
 30:[['Saint Peter Chrysologus, Bishop and Doctor of the Church']]
};
const bvm='Saturday Memorial of the Blessed Virgin Mary';
test('July optional memorials respect the U.S. proper and precedence across eight transfer profiles',()=>{
 for(let y=2026;y<=2028;y++)for(const epiphany of ['sunday','jan6'])for(const corpus of ['sunday','thursday'])for(const ascension of ['sunday','thursday']){
  for(const [ds,expected] of Object.entries(names)){
   const d=+ds,date=L.D(y,7,d),day=get(y,d,{epiphany,corpus,ascension});
   for(const [name,region] of expected){
    const matches=Array.from(day.also).filter(x=>x.title===name);
    if(region==='US'&&(epiphany!=='sunday'||corpus!=='sunday')){
     assert.equal(matches.length,0,y+' July '+d+' '+name);continue;
    }
    assert.equal(matches.length,1,y+' July '+d+' '+name);
    assert.equal(matches[0].note,day.rank==='Weekday'?'Optional commemoration':'Outranked — not observed this year');
    assert.notEqual(day.title,name);
   }
   if(day.rank==='Weekday'&&date.getUTCDay()===6)assert.ok(options(day).includes(bvm));
  }
 }
});
test('Boston July 2027 Sunday, weekday and feast priorities remain unchanged',()=>{
 for(const [ds,expected] of Object.entries(names)){
  const d=+ds,day=get(2027,d);
  if(d===18){assert.equal(day.rank,'Sunday');assert.equal(options(day).length,0);continue;}
  assert.equal(day.rank,'Weekday');
  assert.deepEqual(options(day),d===24?[...expected.map(x=>x[0]),bvm]:expected.map(x=>x[0]));
 }
 for(const d of [4,11,18,25])assert.equal(get(2027,d).rank,'Sunday');
 assert.equal(get(2027,3).title,'Saint Thomas, Apostle');
 assert.equal(get(2027,14).title,'Saint Kateri Tekakwitha, Virgin');
 assert.equal(get(2027,22).title,'Saint Mary Magdalene');
 assert.deepEqual(options(get(2027,23)),['Saint Bridget, Religious']);
 assert.equal(get(2027,31).title,'Saint Ignatius of Loyola, Priest');
});
test('newer entries respect conservative documented evidence floors',()=>{
 for(const d of [1,5,18])for(const [name,region] of names[d])if(region==='US'){
  const floor=d===1?2016:2015;
  assert.ok(!Array.from(get(floor-1,d).also).some(x=>x.title===name));
  assert.ok(Array.from(get(floor,d).also).some(x=>x.title===name));
 }
 for(const d of [9,20,24]){
  const name=names[d][0][0];
  assert.ok(!Array.from(get(2015,d).also).some(x=>x.title===name));
  assert.ok(Array.from(get(2016,d).also).some(x=>x.title===name));
 }
});
