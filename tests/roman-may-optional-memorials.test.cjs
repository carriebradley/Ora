'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs'),vm=require('node:vm');
const sandbox={};
vm.runInNewContext(fs.readFileSync(require.resolve('../calendar.js'),'utf8'),sandbox);
const data=vm.runInNewContext(fs.readFileSync(require.resolve('../data.js'),'utf8')+'\nLITDATA',sandbox);
const L=sandbox.LitCal;
L.setData(data);
const usa={epiphany:'sunday',corpus:'sunday',ascension:'thursday'};
const get=(y,d,opts=usa)=>L.roman(L.D(y,5,d),opts);
const options=day=>Array.from(day.also.filter(x=>x.note==='Optional commemoration'),x=>x.title);
const cases=[
 [10,['Saint John De Avila, Priest and Doctor of the Church','Saint Damien de Veuster, Priest']],
 [12,['Saints Nereus and Achilleus, Martyrs','Saint Pancras, Martyr']],
 [13,['Our Lady of Fatima']],
 [15,['Saint Isidore']],
 [18,['Saint John I, Pope and Martyr']],
 [20,['Saint Bernardine of Siena, Priest']],
 [22,['Saint Rita of Cascia, Religious','Saturday Memorial of the Blessed Virgin Mary']],
 [25,['Saint Bede the Venerable, Priest and Doctor of the Church','Saint Gregory VII, Pope','Saint Mary Magdalene de’ Pazzi, Virgin']],
 [27,['Saint Augustine of Canterbury, Bishop']],
 [29,['Saint Paul VI, Pope','Saturday Memorial of the Blessed Virgin Mary']]
];
test('official 2027 May optional memorials appear without replacing the weekday',()=>{
 for(const [d,names] of cases){
  const day=get(2027,d);
  assert.equal(day.rank,'Weekday',String(d));
  assert.equal(day.temporal,true,String(d));
  assert.equal(day.weekdayCycle,'I',String(d));
  assert.deepEqual(options(day),names,String(d));
 }
 assert.equal(get(2027,26).title,'Saint Philip Neri, Priest');
 assert.equal(get(2027,26).rank,'Memorial');
 assert.match(get(2027,23).title,/Trinity/);
 assert.match(get(2027,30).title,/Corpus Christi/);
 assert.match(get(2027,31).title,/Visitation/);
});
test('May 25 2028 honors Ascension in Boston and leaves the three observances optional in Sunday-transfer provinces',()=>{
 const thursday=get(2028,25);
 assert.match(thursday.title,/Ascension/);
 assert.equal(thursday.rank,'Solemnity');
 assert.equal(options(thursday).length,0);
 const elsewhere=get(2028,25,{...usa,ascension:'sunday'});
 assert.equal(elsewhere.rank,'Weekday');
 assert.deepEqual(options(elsewhere),cases.find(x=>x[0]===25)[1]);
});
test('U.S. proper calendar options stay in the U.S. profile, with no duplicates',()=>{
 for(const ascension of ['thursday','sunday']){
  assert.ok(options(get(2027,10,{...usa,ascension})).includes('Saint Damien de Veuster, Priest'));
  assert.ok(options(get(2027,15,{...usa,ascension})).includes('Saint Isidore'));
 }
 for(const opts of [{},{...usa,epiphany:'jan6'},{...usa,corpus:'thursday'}]){
  assert.ok(!options(get(2027,10,opts)).includes('Saint Damien de Veuster, Priest'));
  assert.ok(!options(get(2027,15,opts)).includes('Saint Isidore'));
  // John of Avila is universal, not U.S. proper.
  assert.ok(options(get(2027,10,opts)).includes('Saint John De Avila, Priest and Doctor of the Church'));
 }
});
test('newly inscribed universal memorials respect decree years',()=>{
 const contains=(y,d,title)=>Array.from(get(y,d).also).some(x=>x.title===title);
 assert.equal(contains(2020,10,'Saint John De Avila, Priest and Doctor of the Church'),false);
 assert.equal(contains(2021,10,'Saint John De Avila, Priest and Doctor of the Church'),true);
 assert.equal(contains(2018,29,'Saint Paul VI, Pope'),false);
 assert.equal(contains(2019,29,'Saint Paul VI, Pope'),true);
});
