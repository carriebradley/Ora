const {test}=require('node:test'),assert=require('node:assert/strict');
const H=require('../hours'),L=require('../calendar'),R=require('../roman-office');
const S={epiphany:'sunday',ascension:'thursday',corpus:'sunday'};
const ref='Revelation 4:11|Revelation 5:9-10|Revelation 5:12';
test('Tuesday memorials inheriting the weekday psalter use the verified six-stanza hymn',()=>{
 let cases=0;
 for(let y=2025;y<=2035;y++)for(let d=new Date(y+'-01-01T00:00:00Z');d.getUTCFullYear()===y;d=L.add(d,1)){
  const p=H.modernPsalmody(L,d,'V',S),day=L.roman(p.d,S);
  if(p.first||p.dow!==2||p.properEvening||day.rank!=='Memorial'||!['Ordinary Time','Easter Time','Advent'].includes(day.season)||!p.items[2].endsWith(ref))continue;
  cases++;const html=H.modern(L,d,'V',S);
  assert.ok(!html.includes('data-ref="'+ref+'"'),L.iso(d));
  assert.match(html,/Canticle · Revelation 4:11; 5:9–10, 12/,L.iso(d));
  assert.match(html,/Douay–Rheims \(1899 American Edition\)/,L.iso(d));
 }
 assert.ok(cases>=70,'must exercise multiple years, not one date');
});
test('proper offices remain separately selected',()=>{
 for(const iso of ['2027-02-02','2027-03-30','2030-12-24','2027-08-24']){
  const d=new Date(iso+'T00:00:00Z'),p=H.modernPsalmody(L,d,'V',S);
  assert.ok(!p.items[2].endsWith(ref),iso);
  assert.doesNotMatch(H.modern(L,d,'V',S),/Canticle · Revelation 4:11/,iso);
 }
});
