const {test}=require('node:test'),assert=require('node:assert/strict');
const H=require('../hours'),L=require('../calendar'),R=require('../roman-office-texts');
const S={epiphany:'sunday',ascension:'sunday',corpus:'sunday'},D=iso=>new Date(iso+'T00:00:00Z');
test('Thomas Lauds uses the verified non-Easter Common responsory and intercessions',()=>{
 for(const iso of ['2026-07-03','2027-07-03','2028-07-03','2029-07-03']){
  const d=D(iso),p=H.modernPsalmody(L,d,'L',S),r=R.select(L,p.d,'L',S,p),common=R.record('0222-mp');
  assert.equal(r?.id,'0703-mp',iso);assert.equal(r.responsory,common.responsory);assert.equal(r.intercessions,common.intercessions);
  assert.ok(!r.antiphons&&!r.gospelAntiphon&&!r.collect,iso);
  const html=H.modern(L,d,'L',S);
  assert.ok(html.includes('Short reading · Ephesians 2:19-22'),iso);
  assert.ok(!/Intercessions \(devotional\)|Short responsory \(traditional\)|data-ref=/.test(html),iso);
  const warning=html.match(/<details class="roman-office-coverage">([\s\S]*?)<\/details>/)?.[1]||'';
  assert.deepEqual([...warning.matchAll(/<li>(.*?)<\/li>/g)].map(x=>x[1]),['Psalm and canticle antiphons','Benedictus antiphon','Concluding prayer']);
 }
});
test('Thomas common fallback never attaches to another day or First Vespers',()=>{
 for(const [iso,w] of [['2027-07-02','L'],['2027-07-04','L'],['2027-07-03','V'],['2027-07-05','L'],['2033-07-03','L'],['2033-07-03','V']]){
  const d=D(iso),p=H.modernPsalmody(L,d,w,S);assert.notEqual(R.select(L,p.d,w,S,p)?.id,'0703-mp',iso+' '+w);
 }
});
