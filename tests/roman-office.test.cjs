const {test}=require('node:test');
const assert=require('node:assert/strict');
const LitCal=require('../calendar.js');
const Hours=require('../hours.js');
test('12 November 2026: Roman Week IV Lauds matches appointed psalm references',()=>{
 const d=LitCal.D(2026,11,12),sel=Hours.modernPsalmody(LitCal,d,'L');
 assert.equal(sel.pw,4);
 assert.equal(sel.dow,4);
 assert.equal(sel.items[0],'p142(1-11)'); // Vulgate 142 = modern Psalm 143
 assert.match(sel.items[1],/Isaiah 66:10-14/);
 assert.equal(sel.items[2],'p146'); // Vulgate 146 = modern Psalm 147
});
test('12 November 2026: Roman Week IV Vespers divides Psalm 144 into two parts',()=>{
 const d=LitCal.D(2026,11,12),sel=Hours.modernPsalmody(LitCal,d,'V');
 assert.equal(sel.pw,4);
 assert.deepEqual(sel.items.slice(0,2),['p143(1-8)','p143(9-15)']);
 assert.match(sel.items[2],/Revelation 11:17-18/);
 assert.match(sel.items[2],/Revelation 12:10-12/);
});

test('solemnities and feasts use Sunday Week I psalmody at Roman Lauds',()=>{
 const sundayOne=Hours.modernPsalmody(LitCal,LitCal.D(2026,11,29),'L').items;
 for(const date of [[2026,12,8],[2027,2,2],[2027,3,29],[2027,4,5],[2027,6,4]]){
   const selection=Hours.modernPsalmody(LitCal,LitCal.D(...date),'L');
   assert.equal(selection.festiveMorning,true,date.join('-'));
   assert.deepEqual(selection.items,sundayOne,date.join('-'));
 }
 const memorial=Hours.modernPsalmody(LitCal,LitCal.D(2026,11,12),'L');
 assert.equal(memorial.festiveMorning,false);
 assert.equal(memorial.items[0],'p142(1-11)');
});

test('ordinary Roman Vespers has two psalm portions plus a New Testament canticle',()=>{
 // These 20 weekday assignments are from the published four-week Psalter
 // reference table (Fr Felix Just SJ); inspect in a standard Ordinary Time cycle.
 const matrix=[
  [1,1,'p10','p14'],[1,2,'p19','p20(2-8,14)'],[1,3,'p26(1-6)','p26(7-14)'],[1,4,'p29','p31'],[1,5,'p40','p45'],
  [2,1,'p44(2-10)','p44(11-18)'],[2,2,'p48(2-13)','p48(14-21)'],[2,3,'p61','p66'],[2,4,'p71(2-11)','p71(12-19)'],[2,5,'p114','p120'],
  [3,1,'p122','p123'],[3,2,'p124','p130'],[3,3,'p125','p126'],[3,4,'p131(1-10)','p131(11-18)'],[3,5,'p134(1-12)','p134(13-21)'],
  [4,1,'p135(1-9)','p135(10-26)'],[4,2,'p136(1-6)','p137'],[4,3,'p138(1-12)','p138(13-18,23-24)'],[4,4,'p143(1-8)','p143(9-15)'],[4,5,'p144(1-13a)','p144(13b-21)']
 ];
 // Feasts replace the ordinary Psalter. Choose an actual ordinary weekday
 // for each recorded week/day pair, rather than treating February 2 as a feria.
 const ordinary=[];
 for(let d=LitCal.D(2027,1,11);d<=LitCal.D(2027,6,30);d=LitCal.add(d,1)){
  const observance=LitCal.roman(d);
  if(observance.season==='Ordinary Time'&&['Weekday','Memorial'].includes(observance.rank))ordinary.push(d);
 }
 for(const [week,dow,first,second] of matrix){
  const day=ordinary.find(d=>d.getUTCDay()===dow&&Hours.psalterWeek(LitCal,d)===week);
  assert.ok(day,`ordinary weekday for Week ${week}, day ${dow}`);
  const selected=Hours.modernPsalmody(LitCal,day,'V');
  assert.equal(selected.pw,week,day.toISOString());
  assert.equal(selected.items.length,3,day.toISOString());
  assert.equal(selected.items[0],first,day.toISOString());
  assert.equal(selected.items[1],second,day.toISOString());
  assert.match(selected.items[2],/^b:/,day.toISOString());
 }
});

test('Lent Sunday Vespers II selects 1 Peter instead of Revelation 19',()=>{
 for(const day of [[2027,2,14],[2027,3,7],[2027,3,14],[2027,3,21]]){
  const selection=Hours.modernPsalmody(LitCal,LitCal.D(...day),'V');
  assert.match(selection.items[2],/1 Peter 2:21-24/,day.join('-'));
 }
 const easter=Hours.modernPsalmody(LitCal,LitCal.D(2027,4,11),'V');
 assert.match(easter.items[2],/Revelation 19:1-7/);
});

test('Solemnities use the Sunday Night Prayer pattern, ordinary days retain weekdays',()=>{
 const ordinary=Hours.romanNightPlan(LitCal,LitCal.D(2026,11,12));
 assert.equal(ordinary.index,4);
 assert.equal(ordinary.kind,'weekday');
 const eve=Hours.romanNightPlan(LitCal,LitCal.D(2026,12,7));
 assert.equal(eve.kind,'solemnity-i');
 assert.equal(eve.index,6);
 const day=Hours.romanNightPlan(LitCal,LitCal.D(2026,12,8));
 assert.equal(day.kind,'solemnity-ii');
 assert.equal(day.index,0);
 const feb=Hours.romanNightPlan(LitCal,LitCal.D(2027,2,1));
 assert.equal(feb.kind,'weekday','feasts do not receive solemnity Compline');
});

// GILH 84–92 and the Monday First Edition Night Prayer witness assign
// Psalm 86 (Vulgate 85) and 1 Thessalonians 5:9–10 on this ordinary Monday.
test('2027-01-11 Monday Compline keeps the appointed weekday source and sequence',()=>{
 const d=LitCal.D(2027,1,11),plan=Hours.romanNightPlan(LitCal,d,{epiphany:'sunday',ascension:'sunday',corpus:'sunday'});
 assert.equal(plan.index,1);
 assert.equal(plan.kind,'weekday');
 assert.equal(plan.sunday,false);
 assert.equal(plan.easter,false);
 assert.equal(plan.alleluia,true);
 const text=require('../roman-office-texts.js').night(plan);
 assert.equal(text.antiphons.length,1);
 assert.ok(text.antiphons[0]);
 assert.ok(text.responsory);
 assert.ok(text.gospelAntiphon);
 assert.ok(text.collect);
});

test('December 7 and 8 2026 Compline uses first and second solemnity Vespers, not weekdays',()=>{
 const RT=require('../roman-office-texts.js');
 const options={epiphany:'sunday',ascension:'sunday',corpus:'sunday'};
 const vigil=LitCal.D(2026,12,7),feast=LitCal.D(2026,12,8),sunday=LitCal.D(2026,12,6);
 const first=Hours.romanNightPlan(LitCal,vigil,options);
 const second=Hours.romanNightPlan(LitCal,feast,options);
 const sundaySecond=Hours.romanNightPlan(LitCal,sunday,options);
 assert.equal(first.kind,'solemnity-i');
 assert.equal(first.index,6,'Monday night uses Sunday First Vespers psalmody');
 assert.match(first.observance,/Immaculate Conception/i);
 assert.equal(second.kind,'solemnity-ii');
 assert.equal(second.index,0,'Tuesday night uses Sunday Second Vespers psalmody');
 assert.match(second.observance,/Immaculate Conception/i);
 assert.equal(sundaySecond.kind,'sunday-ii');
 const eveningPlan=Hours.modernPsalmody(LitCal,vigil,'V',options);
 assert.equal(eveningPlan.first,true,'Monday Evening Prayer is First Vespers of solemnity');
 assert.equal(LitCal.iso(eveningPlan.d),'2026-12-08');
 const firstOffice=RT.night(first),secondOffice=RT.night(second);
 assert.deepEqual(RT.record('ord-solemnities-not-on-sunday-np1').psalmodyRefs,['Psalm 4','Psalm 134']);
 assert.deepEqual(RT.record('ord-sol-np2').psalmodyRefs,['Psalm 91']);
 assert.equal(firstOffice.antiphons.length,2);
 assert.equal(secondOffice.antiphons.length,1);
 assert.equal(firstOffice.collect,RT.record('ord-solemnities-not-on-sunday-np1').collect);
 assert.equal(secondOffice.collect,RT.record('ord-sol-np2').collect);
 assert.notEqual(firstOffice.collect,RT.night(sundaySecond).collect,'solemnity II uses its own concluding prayer');
 assert.notEqual(firstOffice.collect,RT.record('sun-np1').collect,'solemnity I is not ordinary Saturday prayer');
 assert.equal(firstOffice.source,'https://divineoffice.org/ord-solemnities-not-on-sunday-np1/');
 assert.equal(secondOffice.source,'https://divineoffice.org/ord-sol-np2/');
});

// USCCB 2027 Liturgical Calendar, printed p. 7 n. 6b: Ascension on
// May 6 in five U.S. provinces, or May 9 in other U.S. provinces.
// GILH 230 applies the corresponding Sunday I / II Night Prayer.
test('Ascension local setting changes Vespers and Compline on May 5–9 2027',()=>{
 const RT=require('../roman-office-texts.js');
 const thursday={epiphany:'sunday',ascension:'thursday',corpus:'sunday'};
 const sunday={...thursday,ascension:'sunday'};
 const d=s=>LitCal.D(2027,5,s);
 assert.match(LitCal.roman(d(6),thursday).title,/Ascension of the Lord/);
 assert.equal(LitCal.roman(d(6),thursday).rank,'Solemnity');
 assert.equal(LitCal.roman(d(6),sunday).rank,'Weekday');
 assert.match(LitCal.roman(d(9),thursday).title,/7th Sunday of Easter/);
 assert.match(LitCal.roman(d(9),sunday).title,/Ascension of the Lord/);
 assert.equal(Hours.modernPsalmody(LitCal,d(5),'V',thursday).first,true,
   'Thursday observance begins with First Vespers Wednesday evening');
 assert.equal(Hours.modernPsalmody(LitCal,d(5),'V',sunday).first,false,
   'Sunday transfer must not acquire an invented Thursday vigil');
 const cases=[
  [5,thursday,'solemnity-i',6,/Ascension/],
  [5,sunday,'weekday',3,/Wednesday/,2],
  [6,thursday,'solemnity-ii',0,/Ascension/],
  [6,sunday,'weekday',4,/Thursday/],
  [8,thursday,'sunday-i',6,/7th Sunday of Easter/],
  [8,sunday,'solemnity-i',6,/Ascension/],
  [9,thursday,'sunday-ii',0,/7th Sunday of Easter/],
  [9,sunday,'solemnity-ii',0,/Ascension/]
 ];
 for(const [day,option,kind,index,name,expectedAntiphons] of cases){
  const p=Hours.romanNightPlan(LitCal,d(day),option);
  assert.equal(p.kind,kind,'2027-05-'+day+' '+option.ascension);
  assert.equal(p.index,index,'psalmody '+day+' '+option.ascension);
  assert.match(p.observance,name,'liturgical context '+day+' '+option.ascension);
  assert.equal(p.easter,true,'Easter season preserved through this boundary');
  const office=RT.night(p);
  assert.equal(office.antiphons.length,expectedAntiphons??(index===6?2:1));
  assert.ok(office.collect);
  assert.ok(office.gospelAntiphon);
 }
 assert.deepEqual(RT.record('sun-np1').psalmodyRefs,['Psalm 4','Psalm 134']);
 assert.deepEqual(RT.record('ord-sun-np2-w1-w3').psalmodyRefs,['Psalm 91']);
 assert.equal(thursday.ascension,'thursday','never mutate selected regional setting');
 assert.equal(sunday.ascension,'sunday');
});

test('Holy Saturday uses Psalm 91 and the appointed Night Prayer in place of Saturday I',()=>{
 const RT=require('../roman-office-texts.js');
 for(const year of [2026,2027,2028]){
  const easter=LitCal.westernEaster(year),d=LitCal.add(easter,-1);
  const p=Hours.romanNightPlan(LitCal,d,{}),night=RT.night(p);
  assert.equal(p.kind,'holy-saturday');
  assert.equal(p.index,0);
  assert.equal(p.alleluia,false);
  assert.equal(p.easter,false);
  assert.deepEqual(night.psalmodyRefs,['Psalm 91']);
  assert.equal(night.readingRef,'Revelation 22:4-5');
  assert.equal(night.collect,RT.record('ord-sol-np2').collect);
  assert.match(night.responseAntiphon,/obedient.*on a cross[\s\S]+raised him on high/i);
  assert.equal(night.source,'https://divineoffice.org/lent-hw-sat-np2/');
  assert.equal(Hours.romanNightPlan(LitCal,LitCal.add(d,-1),{}).kind,'good-friday');
  assert.equal(Hours.romanNightPlan(LitCal,LitCal.add(d,7),{}).index,6);
 }
});

test('Holy Thursday and Good Friday use the proper Triduum Night Prayer, not the weekday office',()=>{
 const RT=require('../roman-office-texts.js');
 for(const year of [2026,2027,2028]){
  const easter=LitCal.westernEaster(year);
  for(const [offset,kind,ending] of [[-3,'holy-thursday',/accepting even death\.$/],[-2,'good-friday',/death on a cross\.$/]]){
   const plan=Hours.romanNightPlan(LitCal,LitCal.add(easter,offset),{});
   const night=RT.night(plan);
   assert.equal(plan.kind,kind);
   assert.equal(plan.index,0);
   assert.equal(plan.alleluia,false);
   assert.equal(plan.easter,false);
   assert.deepEqual(night.psalmodyRefs,['Psalm 91']);
   assert.equal(night.readingRef,'Revelation 22:4-5');
   assert.equal(night.collect,RT.record('ord-sol-np2').collect);
   assert.match(night.responseAntiphon,ending);
   assert.equal(night.responsory,'');
  }
  assert.equal(Hours.romanNightPlan(LitCal,LitCal.add(easter,-4),{}).index,3);
  const after=Hours.romanNightPlan(LitCal,LitCal.add(easter,7),{});
  assert.equal(after.kind,'sunday-ii');
  assert.equal(after.alleluia,true);
 }
});

test('Easter octave weekdays use the Easter Sunday II concluding prayer',()=>{
 const RT=require('../roman-office-texts.js');
 const easter=LitCal.westernEaster(2027);
 const sunday=RT.night(Hours.romanNightPlan(LitCal,easter,{}));
 for(let day=1;day<=5;day++){
  const p=Hours.romanNightPlan(LitCal,LitCal.add(easter,day),{});
  const night=RT.night(p);
  assert.equal(p.index,0);
  assert.equal(night.collect,sunday.collect);
  assert.match(night.responsory,/This is the day/);
 }
});

test('Triduum Evening Prayer explains when the evening liturgy replaces it',()=>{
 const R=require('../roman-office.js');
 for(const year of [2026,2027,2028]){
  const easter=LitCal.westernEaster(year);
  for(const [offset,service] of [[-3,/evening Mass of the Lord’s Supper/],[-2,/Celebration of the Lord’s Passion/]]){
   const date=LitCal.add(easter,offset),rubric=R.eveningPrayerRubric(LitCal,date);
   assert.match(rubric,/^Pray this Hour only if/);
   assert.match(rubric,service);
  }
  for(const offset of [-4,-1,0])assert.equal(R.eveningPrayerRubric(LitCal,LitCal.add(easter,offset)),'');
 }
});

test('Christmas octave weekdays use Sunday II Night Prayer without changing feast-night forms',()=>{
 const RT=require('../roman-office-texts.js');
 const cases=[
  ['2026-12-23','weekday',3],
  ['2026-12-24','solemnity-i',6],
  ['2026-12-25','solemnity-ii',0],
  ['2026-12-26','sunday-i',6],
  ['2026-12-27','sunday-ii',0],
  ['2026-12-28','christmas-octave',0],
  ['2026-12-29','christmas-octave',0],
  ['2026-12-30','christmas-octave',0],
  ['2026-12-31','solemnity-i',6],
  ['2027-01-01','solemnity-ii',0],
  ['2027-01-04','weekday',1],
  ['2027-12-27','christmas-octave',0]
 ];
 const us={epiphany:'sunday',ascension:'sunday',corpus:'sunday'};
 for(const [iso,kind,index] of cases){
  const plan=Hours.romanNightPlan(LitCal,new Date(iso+'T00:00:00Z'),us);
  assert.equal(plan.kind,kind,iso);
  assert.equal(plan.index,index,iso);
  if(kind==='christmas-octave'){
   const selected=RT.night(plan),sunday=RT.record('ord-sun-np2-w1-w3');
   assert.deepEqual(selected.psalmodyRefs,['Psalm 91'],iso);
   assert.equal(selected.collect,sunday.collect,iso);
   assert.equal(selected.responsory,sunday.responsory,iso);
  }
 }
});
