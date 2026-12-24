const {test}=require('node:test'),assert=require('node:assert/strict');
const H=require('../hours'),L=require('../calendar'),R=require('../roman-office-texts'),O=require('../roman-office');
const S={epiphany:'sunday',ascension:'sunday',corpus:'sunday'},D=s=>new Date(s+'T00:00:00Z');
test('September 8 uses only complete witnessed common prayer fields',()=>{
 for(const iso of ['2026-09-08','2027-09-08','2029-09-08']) for(const w of ['L','V']){
  if(iso==='2029-09-08'&&w==='V')continue; // Saturday anticipates Sunday.
  const d=D(iso),p=H.modernPsalmody(L,d,w,S),r=R.select(L,p.d,w,S,p),m=w==='L';
  assert.equal(r.id,m?'0908-mp':'0908-ep2');
  assert.equal(r.responsory,R.record(m?'1121-mp':'0531-ep2').responsory);
  assert.equal(r.intercessions,m?undefined:R.record('1208-ep2').intercessions);
  assert.equal(O.properReading(L,p.d,w,S,p.first).ref,m?'Isaiah 11:1-3a':'Romans 9:4-5');
  assert.ok(!r.antiphons&&!r.gospelAntiphon&&!r.collect);
  const html=H.modern(L,d,w,S);
  assert.doesNotMatch(html,/Short responsory \(traditional\)|data-ref=/);
  const warn=html.match(/<details class="roman-office-coverage">([\s\S]*?)<\/details>/)[1];
  assert.deepEqual([...warn.matchAll(/<li>(.*?)<\/li>/g)].map(x=>x[1]),['Psalm and canticle antiphons',m?'Benedictus antiphon':'Magnificat antiphon',...(m?['Intercessions']:[]),'Concluding prayer']);
 }
});
test('Sunday and neighboring days cannot inherit September 8 common fields',()=>{
 for(const [iso,w] of [['2030-09-08','L'],['2030-09-08','V'],['2029-09-08','V'],['2027-09-07','L'],['2027-09-07','V'],['2027-09-09','L'],['2027-09-09','V']]){
  const p=H.modernPsalmody(L,D(iso),w,S);assert.ok(!/^0908-/.test(R.select(L,p.d,w,S,p)?.id||''),iso+w);
 }
});
