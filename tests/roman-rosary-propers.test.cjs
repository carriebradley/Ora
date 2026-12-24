const {test}=require('node:test'),assert=require('node:assert/strict');
const H=require('../hours'),L=require('../calendar'),R=require('../roman-office-texts'),O=require('../roman-office'),SR=require('../roman-short-readings');
const S={epiphany:'sunday',ascension:'sunday',corpus:'sunday'},D=s=>new Date(s+'T00:00:00Z');
test('Our Lady of the Rosary has its proper psalms, reading and confirmed common prayer fields',()=>{
 for(const iso of ['2026-10-07','2027-10-07','2030-10-07']){
  const d=D(iso);
  for(const w of ['L','V']){
   const p=H.modernPsalmody(L,d,w,S),m=w==='L',r=O.properReading(L,p.d,w,S,p.first),o=R.select(L,p.d,w,S,p);
   assert.deepEqual(p.items,m?['p62(2-9)','c210','p149']:['p121','p126','b:Canticle · Ephesians 1|Ephesians 1:3-10']);
   assert.equal(r.ref,m?'See Isaiah 61:10':'Galatians 4:4-5');
   if(m){assert.match(r.text,/as a bride adorned with her jewels\.$/);assert.doesNotMatch(r.text,/bridegroom|crown/);}
   else assert.deepEqual(r,SR.records['Galatians 4:4-5']);
   assert.equal(o.id,m?'1007-mp':'1007-ep2');
   assert.equal(o.responsory,R.record('0325-mp-annunciation').responsory);
   assert.equal(o.intercessions,R.record(m?'immaculate-heart-mp':'1208-ep2').intercessions);
   assert.ok(!o.antiphons&&!o.gospelAntiphon&&!o.collect);
   const html=H.modern(L,d,w,S),warn=html.match(/<details class="roman-office-coverage">([\s\S]*?)<\/details>/)[1];
   assert.doesNotMatch(html,/data-ref=/);
   assert.deepEqual([...warn.matchAll(/<li>(.*?)<\/li>/g)].map(x=>x[1]),['Psalm and canticle antiphons',m?'Benedictus antiphon':'Magnificat antiphon','Concluding prayer']);
   assert.match(html,m?/Sunday Psalter · Week I/:/Proper psalmody/);
  }
 }
});
test('Rosary propers cannot leak to Sunday or neighboring dates',()=>{
 for(const [iso,w] of [['2029-10-07','L'],['2029-10-07','V'],['2028-10-07','V'],['2027-10-06','L'],['2027-10-08','V']]){
  const p=H.modernPsalmody(L,D(iso),w,S);assert.notEqual(L.roman(p.d,S).title,'Our Lady of the Rosary',iso+w);
  assert.ok(!/^1007-/.test(R.select(L,p.d,w,S,p)?.id||''));
 }
});
