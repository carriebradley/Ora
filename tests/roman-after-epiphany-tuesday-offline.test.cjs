const {test}=require('node:test'),assert=require('node:assert/strict');
const H=require('../hours'),L=require('../calendar');
const S={epiphany:'sunday',ascension:'thursday',corpus:'sunday'},D=s=>new Date(s+'T00:00:00Z');
const ref='Revelation 4:11|Revelation 5:9-10|Revelation 5:12';
test('Tuesday after transferred Epiphany inherits the verified Week II redemption hymn',()=>{
 for(const iso of ['2025-01-07','2026-01-06','2027-01-05','2028-01-04','2030-01-08','2031-01-07','2032-01-06','2033-01-04']){
  const d=D(iso),p=H.modernPsalmody(L,d,'V',S);assert.equal(p.pw,2,iso); assert.equal(p.dow,2);assert.equal(p.properEvening,false);
  assert.deepEqual(p.items.slice(0,2),['p48(2-13)','p48(14-21)'],iso);
  const html=H.modern(L,d,'V',S);
  assert.ok(!html.includes('data-ref="'+ref+'"'),iso);
  assert.match(html,/Canticle · Revelation 4:11; 5:9–10, 12/,iso);
 }
});
test('Epiphany itself does not use the weekday after-Epiphany condition',()=>{
 const exact={...S,epiphany:'jan6'};
 assert.doesNotMatch(H.modern(L,D('2026-01-06'),'V',exact),/Canticle · Revelation 4:11/);
});

test('Basil and Gregory on Tuesday before Epiphany retain the verified Week I Redemption hymn',()=>{
 for(const iso of ['2029-01-02','2035-01-02'])for(const epiphany of ['sunday','jan6']){
  const opts={...S,epiphany},d=D(iso),p=H.modernPsalmody(L,d,'V',opts);
  assert.equal(L.roman(d,opts).title,'Saints Basil the Great and Gregory Nazianzen');
  assert.equal(p.pw,1);assert.equal(p.dow,2);assert.equal(p.properEvening,false);
  assert.deepEqual(p.items.slice(0,2),['p19','p20(2-8,14)'],iso);
  const html=H.modern(L,d,'V',opts);
  assert.match(html,/Canticle · Revelation 4:11; 5:9–10, 12/,iso);
  assert.ok(!html.includes('data-ref="'+ref+'"'),iso);
 }
});
