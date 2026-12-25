const test=require('node:test');
const assert=require('node:assert/strict');
const L=require('../calendar.js');
const date=iso=>new Date(iso+'T00:00:00Z');
test('Boston published holy-day dates are distinct from solemnities and holy days in other jurisdictions',()=>{
 const expected={
  '2026-01-01':'Mary, the Holy Mother of God','2026-05-14':'Ascension of the Lord','2026-12-08':'Immaculate Conception','2026-12-25':'Nativity of the Lord',
  '2027-01-01':'Mary, the Holy Mother of God','2027-05-06':'Ascension of the Lord','2027-12-08':'Immaculate Conception','2027-12-25':'Nativity of the Lord',
  '2028-05-25':'Ascension of the Lord','2028-08-15':'Assumption of the Blessed Virgin Mary','2028-11-01':'All Saints','2028-12-08':'Immaculate Conception','2028-12-25':'Nativity of the Lord'
 };
 for(let d=date('2026-01-01');d<date('2029-01-01');d=L.add(d,1)){
  const iso=L.iso(d);assert.equal(L.bostonHolyDay(iso),expected[iso]||null,iso);
 }
 assert.equal(L.bostonHolyDay('2029-01-01'),null,'unverified year not marked');
 for(const iso of ['2026-12-24','2026-12-26','2026-12-31','2027-01-02','2027-05-09','2027-08-15','2027-11-01','2028-01-01','2027-02-10'])assert.equal(L.bostonHolyDay(iso),null,iso);
 const asc=date('2027-05-06');
 assert.notEqual(L.roman(asc,{ascension:'sunday'}).title,L.roman(asc,{ascension:'thursday'}).title,'calendar setting stays independent');
});
