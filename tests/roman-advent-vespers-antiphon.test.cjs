const {test}=require('node:test');
const assert=require('node:assert/strict');
const H=require('../hours.js'), L=require('../calendar.js'), R=require('../roman-office-texts.js');
const date=iso=>new Date(iso+'T00:00:00Z');
const opt={epiphany:'sunday',ascension:'sunday',corpus:'sunday'};
const render=iso=>H.modern(L,date(iso),'V',opt);
const magnificat=html=>html.split('<b>Magnificat</b>')[1]?.split('<div class="sec">')[0];

test('Dec 19 First Vespers keeps Advent IV but sings O Root of Jesse at the Magnificat',()=>{
 const saturday=date('2026-12-19');
 const plan=H.modernPsalmody(L,saturday,'V',opt);
 assert.equal(plan.first,true);
 assert.equal(L.iso(plan.d),'2026-12-20');
 assert.equal(L.iso(saturday),'2026-12-19');
 const html=render('2026-12-19'), section=magnificat(html);
 assert.match(html,/Evening Prayer I/);
 assert.match(html,/Short reading · 1 Thessalonians 5:23/);
 assert.equal((section.match(/O Root of Jesse/g)||[]).length,2);
 assert.match(section,/historical English/);
 assert.doesNotMatch(section,/O Key of David/);
 assert.doesNotMatch(H.modern(L,saturday,'L',opt),/O Root of Jesse/);
});

test('Dec 20 and 21 retain their own Magnificat antiphons',()=>{
 assert.match(magnificat(render('2026-12-20')),/O Key of David/);
 assert.match(magnificat(render('2026-12-21')),/O Radiant Dawn/);
});

test('Dec 18 First Vespers keeps Advent IV but sings O Adonai at the Magnificat',()=>{
 const saturday=date('2027-12-18');
 const plan=H.modernPsalmody(L,saturday,'V',opt);
 assert.equal(plan.first,true);
 assert.equal(L.iso(plan.d),'2027-12-19');
 const html=render('2027-12-18'), section=magnificat(html);
 assert.match(html,/Evening Prayer I/);
 assert.match(html,/Short reading · 1 Thessalonians 5:23/);
 assert.equal((section.match(/O Lord and Ruler of the house of Israel/g)||[]).length,2);
 assert.match(section,/historical English/);
 assert.doesNotMatch(section,/O Flower of Jesse|O Root of Jesse/);
 assert.doesNotMatch(H.modern(L,saturday,'L',opt),/O Lord and Ruler of the house of Israel/);
 assert.match(magnificat(render('2027-12-19')),/O (?:Flower|Root) of Jesse/);
 assert.doesNotMatch(magnificat(render('2026-12-18')),/historical English/);
});

test('late Advent dates keep the verified proper or historical fallback Magnificat antiphon without fetching',()=>{
 const names=['O Wisdom','O Lord and Ruler','O Root of Jesse','O Key of David',
              'O Orient','O King of the Gentiles','O Emmanuel'];
 for(const y of [2027,2028]){
  for(const [i,name] of names.entries()){
   const iso=y+'-12-'+(17+i);
   const result=magnificat(render(iso));
   const p=H.modernPsalmody(L,date(iso),'V',opt);
   const chosen=R.select(L,p.d,'V',opt,p);
   const verified=chosen?.source?.includes('liturgies.net')&&chosen.gospelAntiphon;
   if(verified){
    assert.equal(result.split(chosen.gospelAntiphon).length-1,2,iso);
    assert.doesNotMatch(result,/Antiphon · historical English/,iso);
   }else{
    assert.equal(result.split(name).length-1,2,iso);
    assert.match(result,/Antiphon · historical English/,iso);
   }
  }
 }
 assert.doesNotMatch(magnificat(render('2027-12-24')),/Antiphon · historical English/);
 assert.match(magnificat(render('2028-12-23')),/Antiphon · historical English/);
 assert.doesNotMatch(H.modern(L,date('2027-12-21'),'L',opt),/O Orient/);
 assert.match(magnificat(render('2026-12-21')),/O Radiant Dawn/);
 assert.doesNotMatch(magnificat(render('2026-12-21')),/Antiphon · historical English/);
});
