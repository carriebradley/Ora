const {test}=require('node:test');
const assert=require('node:assert/strict');
const L=require('../calendar.js');

// Regression anchors from the USCCB calendar for the 2027 liturgical year.
// Assert labels and their precedence without copying protected Office texts.
const title=(date,opts)=>L.roman(L.D(...date),opts).title;
test('2027 Roman temporal anchors and transferred Annunciation',()=>{
 assert.match(title([2026,11,29]),/(?:First|1st) Sunday of Advent/i);
 assert.match(title([2027,2,10]),/Ash Wednesday/i);
 assert.match(title([2027,3,25]),/Holy Thursday/i);
 assert.match(title([2027,3,28]),/Easter Sunday/i);
 assert.match(title([2027,4,5]),/Annunciation/i);
 assert.equal(title([2027,5,15]),'Saturday of the 7th Week of Easter');
 assert.match(title([2027,5,16]),/Pentecost/i);
});
test('2027 Ascension follows configured US province',()=>{
 assert.match(title([2027,5,6],{ascension:'thursday'}),/Ascension/i);
 assert.doesNotMatch(title([2027,5,6],{ascension:'sunday'}),/Ascension/i);
 assert.match(title([2027,5,9],{ascension:'sunday'}),/Ascension/i);
});

test('Irenaeus keeps the memorial and names the Doctor from 2022 without displacing Sundays',()=>{
 const date=(y,m,d)=>L.roman(L.D(y,m,d));
 const pre=date(2021,6,28);
 assert.equal(pre.rank,'Memorial');
 assert.equal(pre.title,'Saint Irenaeus, Bishop and Martyr');
 for(const y of [2022,2027]){
  const day=date(y,6,28);
  assert.equal(day.title,'Saint Irenaeus, Bishop, Martyr, and Doctor of the Church');
  assert.equal(day.rank,'Memorial');
  assert.equal(day.color,'r');
 }
 assert.match(date(2026,6,28).title,/Sunday/);
 assert.match(date(2027,6,29).title,/Peter and Paul/);
});

test('the Dedication of the Basilicas is offered without replacing the ordinary weekday',()=>{
 const day=L.roman(L.D(2027,11,18));
 assert.equal(day.rank,'Weekday');
 assert.equal(day.color,'g');
 assert.equal(day.weekdayCycle,'I');
 assert.ok(day.also.some(x=>x.title==='The Dedication of the Basilicas of Saints Peter and Paul, Apostles'&&x.note==='Optional commemoration'));
});

test('the optional Marian memorial is listed only on eligible Ordinary Time Saturdays',()=>{
 const also=(...date)=>L.roman(L.D(...date)).also.some(x=>x.title==='Saturday Memorial of the Blessed Virgin Mary'&&x.note==='Optional commemoration');
 assert.equal(also(2027,7,10),true,'unimpeded Ordinary Time Saturday');
 for(const date of [[2027,7,3],[2027,8,14],[2027,2,13],[2027,5,15],[2027,7,11]])
  assert.equal(also(...date),false,date.join('-'));
 assert.match(title([2027,7,3]),/Saint Thomas/);
});


test('real calendar imports preserve the Irenaeus title and Saturday precedence',()=>{
 const fs=require('node:fs'), vm=require('node:vm');
 const sandbox={};
 vm.runInNewContext(fs.readFileSync(require.resolve('../calendar.js'),'utf8'),sandbox);
 const data=vm.runInNewContext(fs.readFileSync(require.resolve('../data.js'),'utf8')+'\nLITDATA',sandbox);
 const lit=sandbox.LitCal;
 lit.setData(data);
 const opts={ascension:'thursday',epiphany:'sunday',corpus:'sunday'};
 const get=(m,d)=>lit.roman(lit.D(2027,m,d),opts);
 assert.match(get(6,28).title,/Irenaeus.*Doctor of the Church/);
 assert.match(get(7,3).title,/Saint Thomas/);
 assert.ok(get(7,10).also.some(x=>x.title==='Saturday Memorial of the Blessed Virgin Mary'));
 assert.ok(get(11,18).also.some(x=>x.title.includes('Dedication of the Basilicas')));
});

test('the U.S. January prayer day leaves the weekday and its precedence intact',()=>{
 const usa={epiphany:'sunday',corpus:'sunday'};
 const d=L.D(2027,1,22);
 for(const ascension of ['thursday','sunday']){
  const {prayerDay,...day}=L.roman(d,{...usa,ascension});
  assert.equal(prayerDay.name,'Day of Prayer for the Legal Protection of Unborn Children');
  assert.equal(prayerDay.source,'https://www.usccb.org/january-22');
  assert.deepEqual(day,L.roman(d,{...usa,epiphany:'jan6',ascension}));
 }
 assert.equal(L.roman(d).prayerDay,undefined);
 assert.equal(L.roman(d,{...usa,corpus:'thursday'}).prayerDay,undefined);
 assert.equal(L.roman(L.D(2027,1,23),usa).prayerDay,undefined);
});

test('the U.S. January prayer day moves to Monday without replacing the Sunday',()=>{
 const usa={epiphany:'sunday',corpus:'sunday'};
 const sun=L.roman(L.D(2034,1,22),usa);
 const mon=L.roman(L.D(2034,1,23),usa);
 assert.equal(sun.rank,'Sunday');
 assert.equal(sun.prayerDay,undefined);
 assert.equal(mon.rank,'Weekday');
 assert.match(mon.prayerDay.name,/^Day of Prayer/);
});
