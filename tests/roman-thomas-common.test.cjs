const {test}=require('node:test'),assert=require('node:assert/strict');
const H=require('../hours'),L=require('../calendar'),R=require('../roman-office-texts');
const S={epiphany:'sunday',ascension:'sunday',corpus:'sunday'},D=iso=>new Date(iso+'T00:00:00Z');
test('Thomas Lauds uses the verified non-Easter Common and proper Benedictus antiphon',()=>{
 for(const iso of ['2026-07-03','2027-07-03','2028-07-03','2029-07-03']){
  const d=D(iso),p=H.modernPsalmody(L,d,'L',S),r=R.select(L,p.d,'L',S,p),common=R.record('0222-mp');
  assert.equal(r?.id,'0703-mp',iso);assert.equal(r.responsory,common.responsory);assert.equal(r.intercessions,common.intercessions);
  assert.ok(!r.antiphons&&!r.collect,iso);
  const donor=R.record('easter-w02-sun-ep2').gospelAntiphon;
  const appointed=donor.replace(/, alleluia\.$/,'.');
  assert.equal(r.gospelAntiphon,appointed,iso);
  assert.equal(r.gospelAntiphonSource,'https://divineoffice.org/0703-mp-thomas/');
  const html=H.modern(L,d,'L',S);
  assert.ok(html.includes('Short reading · Ephesians 2:19-22'),iso);
  assert.equal(html.split(appointed).length-1,2,iso);
  assert.ok(!/Intercessions \(devotional\)|Short responsory \(traditional\)|data-ref=/.test(html),iso);
  const warning=html.match(/<details class="roman-office-coverage">([\s\S]*?)<\/details>/)?.[1]||'';
  assert.deepEqual([...warning.matchAll(/<li>(.*?)<\/li>/g)].map(x=>x[1]),['Psalm and canticle antiphons','Concluding prayer']);
 }
});
test('Thomas common fallback never attaches to another day or First Vespers',()=>{
 for(const [iso,w] of [['2027-07-02','L'],['2027-07-04','L'],['2027-07-03','V'],['2027-07-05','L'],['2033-07-03','L'],['2033-07-03','V']]){
  const d=D(iso),p=H.modernPsalmody(L,d,w,S);assert.notEqual(R.select(L,p.d,w,S,p)?.id,'0703-mp',iso+' '+w);
 }
});

test('Easter II donor retains its own seasonal ending and neighboring offices are unchanged',()=>{
 const p=H.modernPsalmody(L,D('2027-04-04'),'V',S),r=R.select(L,p.d,'V',S,p);
 assert.equal(r.id,'easter-w02-sun-ep2');
 assert.match(r.gospelAntiphon,/, alleluia\.$/);
 const thomasEvening=H.modernPsalmody(L,D('2027-07-03'),'V',S);
 assert.notEqual(R.select(L,thomasEvening.d,'V',S,thomasEvening)?.id,'0703-mp');
});

test('Thomas feast Evening Prayer uses verified apostolic common and proper Magnificat antiphon',()=>{
 for(const iso of ['2026-07-03','2028-07-03','2029-07-03','2030-07-03']){
  const d=D(iso),p=H.modernPsalmody(L,d,'V',S),r=R.select(L,p.d,'V',S,p);
  const common=R.record('1130-ep2'),donor=R.record('easter-w02-sun-mp');
  assert.equal(r?.id,'0703-ep2',iso);
  assert.equal(r.responsory,common.responsory);assert.equal(r.intercessions,common.intercessions);
  assert.equal(r.gospelAntiphon,donor.gospelAntiphon);
  const html=H.modern(L,d,'V',S);
  assert.equal(html.split(donor.gospelAntiphon).length-1,2,iso);
  const warning=html.match(/<details class="roman-office-coverage">([\s\S]*?)<\/details>/)?.[1]||'';
  assert.deepEqual([...warning.matchAll(/<li>(.*?)<\/li>/g)].map(x=>x[1]),['Psalm and canticle antiphons','Concluding prayer']);
 }
 for(const iso of ['2027-07-03','2032-07-03','2033-07-03','2028-07-02','2028-07-04']){
  const p=H.modernPsalmody(L,D(iso),'V',S);
  assert.notEqual(R.select(L,p.d,'V',S,p)?.id,'0703-ep2',iso);
 }
});
