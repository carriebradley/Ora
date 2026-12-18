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
  assert.match(heading('2026-12-25'),/^Evening Prayer \(Vespers\)/);
});
