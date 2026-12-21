const {test}=require('node:test'),assert=require('node:assert/strict');
const L=require('../calendar.js'), H=require('../hours.js');
L.setData(require('../data.js'));
const us={epiphany:'sunday',ascension:'sunday',corpus:'sunday'};
const render=(iso,hour='L')=>H.modern(L,new Date(iso+'T00:00:00Z'),hour,us);
const header=html=>html.match(/class="roman-office-heading muted"[^>]*>([^<]*)</)?.[1];
test('festal Lauds labels the Sunday Week I psalmody, not the running week',()=>{
 for(const iso of ['2026-12-25','2026-12-27','2027-01-10','2027-02-02','2027-07-03']){
  const html=render(iso);
  assert.match(header(html),/Sunday Psalter · Week I$/,iso);
  assert.match(html,/Psalm 63/);
  assert.match(html,/Psalm 149/);
 }
});
test('weekday Lauds and Holy Family Evening Prayer keep their regular headings',()=>{
 assert.match(header(render('2027-01-11')),/Psalter Week I$/);
 assert.match(header(render('2026-12-24')),/Psalter Week IV$/);
 assert.match(header(render('2026-12-26','V')),/Holy Family · Evening Prayer I$/);
 assert.match(header(render('2026-12-27','V')),/Holy Family · Evening Prayer II$/);
});
