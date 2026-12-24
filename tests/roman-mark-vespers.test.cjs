const {test}=require('node:test'),assert=require('node:assert/strict');
const H=require('../hours'),L=require('../calendar'),R=require('../roman-office-texts');
const S={epiphany:'sunday',ascension:'sunday',corpus:'sunday'},D=s=>new Date(s+'T00:00:00Z');
test('Saint Mark Vespers uses the verified apostolic psalmody and Easter responsory',()=>{
 for(const iso of ['2025-04-25','2028-04-25','2029-04-25','2030-04-25']){
  const d=D(iso),p=H.modernPsalmody(L,d,'V',S),o=L.roman(p.d,S);
  if(o.title!=='Saint Mark, Evangelist')continue;
  assert.equal(o.season,'Easter Time',iso);
  assert.deepEqual(p.items,['p115','p125','b:Canticle · Ephesians 1|Ephesians 1:3-10'],iso);
  const r=R.select(L,p.d,'V',S,p);assert.equal(r.id,'0425-ep2');
  assert.equal(r.responsory,R.record('easter-0514-ep2').responsory);
  assert.ok(!r.antiphons&&!r.gospelAntiphon&&!r.collect&&!r.intercessions&&!r.readingRef);
  const h=H.modern(L,d,'V',S);
  assert.ok(!/data-ref=|Short responsory \(traditional\)/.test(h),iso);
  const warning=h.match(/<details class="roman-office-coverage">([\s\S]*?)<\/details>/)?.[1]||'';
  assert.deepEqual([...warning.matchAll(/<li>(.*?)<\/li>/g)].map(x=>x[1]),['Psalm and canticle antiphons','Short reading','Magnificat antiphon','Intercessions','Concluding prayer']);
 }
});
test('Mark does not replace Sunday, Easter octave, or anticipated Sunday Vespers',()=>{
 for(const iso of ['2025-04-25','2026-04-25','2027-04-25','2028-04-24','2028-04-26']){
  const d=D(iso),p=H.modernPsalmody(L,d,'V',S);
  assert.ok(!/^0425-/.test(R.select(L,p.d,'V',S,p)?.id||''),iso);
 }
 assert.equal(R.select(L,D('2028-04-25'),'L',S,H.modernPsalmody(L,D('2028-04-25'),'L',S)),null);
});
