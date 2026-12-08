'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs'),vm=require('node:vm');
const sandbox={};
vm.runInNewContext(fs.readFileSync(require.resolve('../calendar.js'),'utf8'),sandbox);
const data=vm.runInNewContext(fs.readFileSync(require.resolve('../data.js'),'utf8')+'\nLITDATA',sandbox);
const L=sandbox.LitCal, opts={epiphany:'sunday',ascension:'thursday',corpus:'sunday'};
const H=require('../hours.js');
L.setData(data);
test('European patronal feasts remain optional memorials in the U.S. Roman calendar',()=>{
 for(const [m,d,name,weekday] of [
  [7,23,'Saint Bridget, Religious','Friday of the 16th Week in Ordinary Time'],
  [8,9,'Saint Teresa Benedicta of the Cross, Virgin and Martyr','Monday of the 19th Week in Ordinary Time']
 ]){
  const date=L.D(2027,m,d), day=L.roman(date,opts);
  assert.equal(day.title,weekday);
  assert.equal(day.rank,'Weekday'); assert.equal(day.color,'g'); assert.equal(day.weekdayCycle,'I');
  assert.ok(day.also.some(a=>a.title===name&&a.note==='Optional commemoration'));
  assert.equal(H.modernPsalmody(L,date,'L',opts).festiveMorning,false);
 }
});
test('adjacent feasts and a Sunday keep precedence',()=>{
 assert.match(L.roman(L.D(2027,7,22),opts).title,/Saint Mary Magdalene/);
 assert.match(L.roman(L.D(2027,8,10),opts).title,/Saint Lawrence/);
 const sun=L.roman(L.D(2028,7,23),opts);
 assert.match(sun.title,/Sunday/);
 assert.ok(!sun.also.some(a=>a.title.includes('Saint Bridget')&&a.note==='Optional commemoration'));
});
