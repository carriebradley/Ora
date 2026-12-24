'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict');
const L=require('../calendar'),H=require('../hours'),RT=require('../roman-office-texts');
L.setData(require('../data'));
const opts={epiphany:'sunday',ascension:'thursday',corpus:'sunday'};
const allowed=[[7,15,'0715-ep2','Saint Bonaventure'],[9,13,'0913-ep2','Saint John Chrysostom'],[9,20,'0920-ep2','Saints Andrew Kim'],[9,30,'0930-ep2','Saint Jerome'],[10,15,'1015-ep2','Saint Teresa of Jesus']];
test('ordinary-day memorials with verified absence of a proper antiphon may use the current weekday',()=>{
 for (const [m,d,id,title] of allowed){
  const date=L.D(2027,m,d),p=H.modernPsalmody(L,date,'V',opts),day=L.roman(p.d,opts),base=RT.psalter(p.pw,p.dow,'V',p.first),selected=RT.select(L,p.d,'V',opts,p);
  assert.equal(day.rank,'Memorial');assert.ok(day.title.startsWith(title));assert.equal(RT.properId(L,p.d,'V',opts,p.first),id);
  assert.equal(selected.gospelAntiphon,base.gospelAntiphon,id);assert.equal(selected.gospelAntiphonOption,'weekday');assert.ok(selected.gospelAntiphonSource.startsWith('https://'));
  assert.equal(selected.collect,undefined);assert.deepEqual(selected.antiphons,base.antiphons);assert.equal(selected.responsory,base.responsory);assert.equal(selected.intercessions,base.intercessions);
  const html=H.modern(L,date,'V',opts);assert.match(html,/Antiphon · permitted weekday option/);assert.doesNotMatch(html,/<li>Magnificat antiphon<\/li>/);assert.match(html,/<li>Concluding prayer<\/li>/);
 }
});
test('proper antiphons, saint feasts, first Vespers and already-verified morning choices retain precedence',()=>{
 for (const [m,d,h] of [[8,14,'L'],[8,20,'V'],[7,29,'V'],[9,14,'V'],[9,3,'V'],[7,15,'L'],[8,21,'V'],[9,13,'L'],[9,20,'L'],[9,30,'L'],[10,15,'L']]){
  const date=L.D(2027,m,d),p=H.modernPsalmody(L,date,h,opts),r=RT.select(L,p.d,h,opts,p);assert.notEqual(r?.gospelAntiphonOption,'weekday');assert.doesNotMatch(H.modern(L,date,h,opts),/Antiphon · permitted weekday option/);
 }
});
