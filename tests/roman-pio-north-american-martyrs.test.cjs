'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict');
const L=require('../calendar'),H=require('../hours');L.setData(require('../data'));
const opts={epiphany:'sunday',ascension:'thursday',corpus:'sunday'};
const cases=[['2027-09-23','Saint Pius of Pietrelcina, Priest','w'],['2027-10-19','Saints John de Brébeuf and Isaac Jogues, Priests, and Companions, Martyrs','r']];
test('USCCB 2027 calendar mandatory September 23 and October 19 memorials',()=>{
 for(const [iso,title,color] of cases){const d=new Date(iso),a=L.roman(d,opts);assert.equal(a.title,title);assert.equal(a.rank,'Memorial');assert.equal(a.color,color);assert.equal(a.weekdayCycle,'I');
  for(const hour of ['L','V']){const p=H.modernPsalmody(L,d,hour,opts);assert.equal(p.first,false);assert.equal(p.items.length,3);const html=H.modern(L,d,hour,opts);const warn=html.match(/<details class="roman-office-coverage">([\s\S]*?)<\/details>/)?.[1];if(iso==='2027-09-23'){assert.ok(warn,iso+' missing honest warning');assert.ok(!warn.includes(hour==='L'?'Benedictus antiphon':'Magnificat antiphon'));assert.ok(warn.includes('Concluding prayer'));}else assert.equal(warn,undefined);assert.equal(html.includes('data-ref='),false);}
 }
});
test('Pius memorial begins in 2002 and both memorials yield to Sundays',()=>{
 assert.doesNotMatch(L.roman(new Date('2001-09-23'),opts).title,/Pietrelcina/);
 assert.match(L.roman(new Date('2002-09-23'),opts).title,/Pietrelcina/);
 for(const [iso,title] of [['2029-09-23',cases[0][1]],['2031-10-19',cases[1][1]]]){const r=L.roman(new Date(iso),opts);assert.equal(r.rank,'Sunday');assert.ok(r.also.some(x=>x.title===title&&x.note.includes('Outranked')));}
});
