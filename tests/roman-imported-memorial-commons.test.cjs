const {test}=require('node:test'),assert=require('node:assert/strict');
const L=require('../calendar'),H=require('../hours'),RT=require('../roman-office-texts');
L.setData(require('../data'));
const options={epiphany:'sunday',ascension:'thursday',corpus:'sunday'};
test('imported calendar memorials use the verified Common Gospel antiphon, not a neighboring proper',()=>{
 const rows=[
  [2027,7,14,'L','0714-mp','1113-mp','Saint Kateri Tekakwitha'],
  [2027,7,14,'V','0714-ep2','1113-ep2','Saint Kateri Tekakwitha'],
  [2027,7,15,'L','0715-mp','1207-mp','Saint Bonaventure'],
  [2027,8,4,'L','0804-mp','1203-mp','Saint John Vianney'],
  [2027,8,4,'V','0804-ep2','1203-ep2','Saint John Vianney'],
  [2027,8,21,'L','0821-mp','1203-mp','Saint Pius X'],
  [2027,9,13,'L','0913-mp','1207-mp','Saint John Chrysostom'],
  [2027,9,20,'L','0920-mp','0206-mp','Saints Andrew Kim'],
  [2027,9,23,'L','0923-mp','1203-mp','Saint Pius of Pietrelcina'],
  [2027,9,23,'V','0923-ep2','1203-ep2','Saint Pius of Pietrelcina'],
  [2027,10,19,'L','1019-mp','1124-mp','Saints John de Brébeuf'],
  [2027,10,19,'V','1019-ep2','1124-ep2','Saints John de Brébeuf']
 ];
 for(const [y,m,d,h,id,common,title] of rows){
  const date=L.D(y,m,d),p=H.modernPsalmody(L,date,h,options),day=L.roman(p.d,options),selected=RT.select(L,p.d,h,options,p);
  assert.equal(day.rank,'Memorial');
  assert.ok(day.title.startsWith(title));
  assert.equal(RT.properId(L,p.d,h,options,p.first),id);
  assert.equal(selected.gospelAntiphon,RT.record(common).gospelAntiphon,id);
  assert.equal(selected.gospelAntiphonSource,'https://divineoffice.org/'+id+'/');
  const base=RT.psalter(p.pw,p.dow,h,p.first);
  assert.deepEqual(selected.antiphons,base.antiphons);
  assert.deepEqual(selected.responsory,base.responsory);
  assert.deepEqual(selected.intercessions,base.intercessions);
  assert.equal(selected.collect,undefined,'Do not substitute a different memorial collect');
  const html=H.modern(L,date,h,options);
  assert.doesNotMatch(html,/<li>(?:Benedictus|Magnificat) antiphon<\/li>/);
  assert.match(html,/<li>Concluding prayer<\/li>/);
 }
 for(const [m,d,h] of [[7,29,'L'],[7,29,'V'],[8,20,'L'],[8,20,'V'],[8,21,'V']]){
  const date=L.D(2027,m,d),p=H.modernPsalmody(L,date,h,options),r=RT.select(L,p.d,h,options,p);
  assert.equal(r?.gospelAntiphon,undefined);
  assert.match(H.modern(L,date,h,options),/<li>(?:Benedictus|Magnificat) antiphon<\/li>/);
 }
});
