const {test}=require('node:test');
const assert=require('node:assert/strict');
const H=require('../hours.js'), L=require('../calendar.js');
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
