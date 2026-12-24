const {test}=require('node:test'),assert=require('node:assert/strict');
const H=require('../hours'),L=require('../calendar'),R=require('../roman-office-texts'),O=require('../roman-office');
const S={epiphany:'sunday',ascension:'sunday',corpus:'sunday'},D=s=>new Date(s+'T00:00:00Z');
test('Saint John uses his verified Christmas responsories without borrowing unrelated proper texts',()=>{
 for(const iso of ['2027-12-27','2028-12-27','2029-12-27']) for(const w of ['L','V']){
  const d=D(iso),p=H.modernPsalmody(L,d,w,S),r=R.select(L,p.d,w,S,p),m=w==='L';
  assert.equal(r.id,m?'1227-mp':'1227-ep2');
  assert.equal(r.responsory,R.record(m?'0222-mp':'xmas-second-sunday-ep2').responsory);
  assert.equal(O.properReading(L,p.d,w,S,p.first).ref,m?'Acts 4:19-20':'Romans 8:3-4');
  assert.ok(!r.antiphons&&!r.gospelAntiphon&&!r.collect&&!r.intercessions);
  const html=H.modern(L,d,w,S);
  assert.doesNotMatch(html,/Short responsory \(traditional\)|data-ref=/);
  const warn=html.match(/<details class="roman-office-coverage">([\s\S]*?)<\/details>/)[1];
  assert.deepEqual([...warn.matchAll(/<li>(.*?)<\/li>/g)].map(x=>x[1]),['Psalm and canticle antiphons',m?'Benedictus antiphon':'Magnificat antiphon','Intercessions','Concluding prayer']);
 }
});
test('Holy Family and neighboring Christmas days cannot inherit John responsories',()=>{
 for(const [iso,w] of [['2026-12-27','L'],['2026-12-27','V'],['2026-12-26','V'],['2027-12-26','L'],['2027-12-28','V'],['2031-12-27','V']]){
  const p=H.modernPsalmody(L,D(iso),w,S);assert.ok(!/^1227-/.test(R.select(L,p.d,w,S,p)?.id||''),iso+w);
 }
});
