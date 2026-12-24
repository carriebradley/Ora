const {test}=require('node:test'), assert=require('node:assert/strict');
const L=require('../calendar.js'), H=require('../hours.js');
const us={epiphany:'sunday',ascension:'thursday',corpus:'sunday'};
function heading(iso,which='V'){
  const html=H.modern(L,new Date(iso+'T00:00:00Z'),which,us);
  return html.match(/<p class="roman-office-heading[^>]*>(.*?)<\/p>/)?.[1];
}
test('Sunday’s Vespers heading names Evening Prayer II, without relabeling neighboring offices',()=>{
  assert.match(heading('2026-12-19'),/^Evening Prayer I ·/);
  assert.match(heading('2026-12-20'),/^Evening Prayer II \(Vespers\) · Psalter Week IV$/);
  assert.match(heading('2026-12-21'),/^Evening Prayer \(Vespers\) · Psalter Week IV$/);
  assert.match(heading('2026-12-20','L'),/^Morning Prayer \(Lauds\)/);
  assert.equal(heading('2026-12-27'),'Holy Family · Evening Prayer II');
  assert.match(heading('2027-03-26'),/^Evening Prayer \(Vespers\)/);
});
test('Mary, Mother of God names both evening forms even when January 1 is a weekday',()=>{
  assert.match(heading('2026-12-31'),/^Evening Prayer I ·/);
  assert.match(heading('2027-01-01'),/^Evening Prayer II \(Vespers\)/);
  assert.match(heading('2027-01-01','L'),/^Morning Prayer \(Lauds\)/);
  assert.match(heading('2027-01-02'),/^Evening Prayer I ·/);
  assert.match(heading('2027-01-03'),/^Evening Prayer II \(Vespers\)/);
  assert.match(heading('2026-12-30'),/^Evening Prayer \(Vespers\)/);
  assert.match(heading('2026-12-25'),/^Evening Prayer II \(Vespers\)/);
});

test('proper Vespers psalmody is not mislabeled as a running psalter week',()=>{
 L.setData(require('../data.js'));
 for(const iso of ['2027-01-25','2027-02-02','2027-03-26','2027-03-27','2027-04-01','2027-06-24','2027-08-06','2027-09-14','2027-10-18','2027-11-01','2028-08-05','2028-08-06']){
  assert.match(heading(iso),/Proper psalmody$/,iso);
 }
 assert.match(heading('2028-08-05'),/^Evening Prayer I ·/);
 assert.match(heading('2028-08-06'),/^Evening Prayer II \(Vespers\)/);
 for(const iso of ['2027-01-12','2027-08-05','2027-08-07','2027-09-13','2027-10-19'])assert.match(heading(iso),/Psalter Week [IV]+$/,iso);
 assert.equal(heading('2026-12-27'),'Holy Family · Evening Prayer II');
 assert.match(heading('2027-08-06','L'),/Sunday Psalter · Week I$/);
});

test('weekday solemnities identify their second Vespers, not ordinary feasts or octave weekdays',()=>{
 L.setData(require('../data.js'));
 for(const iso of ['2026-12-25','2027-01-01','2027-03-19','2027-04-05','2027-05-06','2027-06-04','2027-06-24','2027-06-29','2027-11-01','2027-12-08','2027-12-25']){
   assert.match(heading(iso),/^Evening Prayer II \(Vespers\)/,iso);
 }
 for(const iso of ['2026-12-24','2026-12-31','2027-06-03','2027-06-23','2027-12-07']){
   assert.match(heading(iso),/^Evening Prayer I ·/,iso);
 }
 for(const iso of ['2027-01-25','2027-03-26','2027-03-27','2027-03-29','2027-03-30','2027-04-01','2027-04-02','2027-08-06','2027-11-02']){
   assert.match(heading(iso),/^Evening Prayer \(Vespers\)/,iso);
 }
 for(const iso of ['2026-12-25','2027-06-29','2027-11-01'])assert.match(heading(iso,'L'),/^Morning Prayer \(Lauds\)/);
});
