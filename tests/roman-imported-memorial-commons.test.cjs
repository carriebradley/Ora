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
  if(['0715-mp','0804-mp','0804-ep2','0821-mp','0913-mp','1019-mp','1019-ep2'].includes(id))assert.ok(selected.collect);
  else assert.equal(selected.collect,undefined,'Do not substitute a different memorial collect');
  const html=H.modern(L,date,h,options);
  assert.doesNotMatch(html,/<li>(?:Benedictus|Magnificat) antiphon<\/li>/);
  if(selected.collect)assert.doesNotMatch(html,/<li>Concluding prayer<\/li>/);
  else assert.match(html,/<li>Concluding prayer<\/li>/);
 }
 for(const [m,d,h] of [[8,20,'L'],[8,20,'V']]){
  const date=L.D(2027,m,d),p=H.modernPsalmody(L,date,h,options),r=RT.select(L,p.d,h,options,p);
  assert.match(r?.gospelAntiphon,/Bernard/);
  assert.notEqual(r?.gospelAntiphon,RT.record(h==='L'?'1207-mp':'1207-ep2')?.gospelAntiphon);
  assert.doesNotMatch(H.modern(L,date,h,options),/roman-office-coverage/);
 }
 // Saturday evening is the newly verified 21st Sunday, not Pius X.
 const saturday=L.D(2027,8,21),plan=H.modernPsalmody(L,saturday,'V',options);
 assert.equal(RT.properId(L,plan.d,'V',options,plan.first),'ord-w21-sun-ep1');
 assert.notEqual(RT.select(L,plan.d,'V',options,plan).gospelAntiphon,RT.record('1203-mp').gospelAntiphon);
 assert.doesNotMatch(H.modern(L,saturday,'V',options),/roman-office-coverage/);
});

test('July 29 uses the confirmed 2024 Martha, Mary and Lazarus proper at the two retained Hours',()=>{
 const hash=value=>require('node:crypto').createHash('sha256').update(value).digest('hex');
 const source='https://www.usccb.org/prayer-worship/liturgical-year/saints-martha-mary-and-lazarus';
 // Fingerprints of the three exact source blocks, with only layout whitespace
 // normalized. The concluding Amen response is supplied by Ora's ordinary.
 const antiphons={L:'032b7a58c173186b99477b702406666712e56cc19ef98dbe10ba82588c69d16d',V:'267cd7259e29e8eaf45084c20e4121fc191d7934bc43f9cfe2c97f965ea38fee'};
 const collect='5df0d3c9bcfe48fc050b4cefe1189221e6685596ddfe228df369c944d7523a19';
 for(const epiphany of ['sunday','jan6'])for(const ascension of ['sunday','thursday'])for(const corpus of ['sunday','thursday']){
  const opt={epiphany,ascension,corpus};
  for(const year of [2026,2027,2028,2029,2030])for(const hour of ['L','V']){
   const date=L.D(year,7,29),plan=H.modernPsalmody(L,date,hour,opt),day=L.roman(plan.d,opt),r=RT.select(L,plan.d,hour,opt,plan);
   const html=H.modern(L,date,hour,opt);
   if(day.title!=='Saints Martha, Mary and Lazarus'){
    assert.equal(r?.properSource,undefined,'Sunday precedence must win');
    assert.notEqual(hash(r?.gospelAntiphon||''),antiphons[hour]);
    assert.notEqual(hash((r?.collect||'').replace(/\n— Amen\.$/,'')),collect);
    continue;
   }
   assert.equal(day.rank,'Memorial');
   assert.equal(r.gospelAntiphonSource,source);
   assert.equal(r.collectSource,source);
   assert.equal(hash(r.gospelAntiphon),antiphons[hour]);
   assert.equal(hash(r.collect.replace(/\n— Amen\.$/,'')),collect);
   assert.match(r.collect,/\n— Amen\.$/);
   const base=RT.psalter(plan.pw,plan.dow,hour,plan.first);
   for(const k of ['antiphons','psalmodyRefs','psalmPrayers','readingRef','responsory','intercessions'])assert.deepEqual(r[k],base[k],k);
   assert.doesNotMatch(html,/roman-office-coverage/);
   assert.equal(html.split(r.gospelAntiphon).length-1,2,'both Gospel canticle boundaries');
   assert.match(html,/Liturgical Texts for Saints Martha, Mary, and Lazarus © 2023/);
   assert.doesNotMatch(html,/With grateful hymns|Martha, we bring you earnest prayers/);
  }
  for(const date of [L.D(2027,7,28),L.D(2027,7,30)])for(const hour of ['L','V']){
   const p=H.modernPsalmody(L,date,hour,opt),r=RT.select(L,p.d,hour,opt,p);
   assert.notEqual(r?.properSource,source);
   assert.notEqual(hash(r?.gospelAntiphon||''),antiphons[hour]);
  }
 }
});
