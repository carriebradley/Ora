const {test}=require('node:test'),assert=require('node:assert/strict');
const H=require('../hours'),L=require('../calendar'),R=require('../roman-office-texts');
const hash=s=>require('node:crypto').createHash('sha256').update(s).digest('hex');
// Two independently printed 2012 hours, same three antiphons and proper prayer.
const antHashes=['1e837aa52c857e232469a520f676c404398e271afc22c280160e11fc303f03dd','58a452c8ae424bbd957f506160e88e92897f07013b8bde7541252eb3a2fce2f1','d03131c6f7362ef1986c6a6ed44dd784d074bb4a75705a636204272528600f3a'];
const collectHash='76fccca3a31fe80c2cf81e7bc1867bdd24854be0a6ff67ade44a05663637cfd7';
const S={epiphany:'sunday',ascension:'sunday',corpus:'sunday'},D=iso=>new Date(iso+'T00:00:00Z');
test('Thomas Lauds uses the verified non-Easter Common and proper Benedictus antiphon',()=>{
 for(const iso of ['2026-07-03','2027-07-03','2028-07-03','2029-07-03']){
  const d=D(iso),p=H.modernPsalmody(L,d,'L',S),r=R.select(L,p.d,'L',S,p),common=R.record('0222-mp');
  assert.equal(r?.id,'0703-mp',iso);assert.equal(r.responsory,common.responsory);assert.equal(r.intercessions,common.intercessions);
  assert.deepEqual(r.antiphons?.map(hash),antHashes,iso);assert.equal(hash(r.collect),collectHash);
  const donor=R.record('easter-w02-sun-ep2').gospelAntiphon;
  const appointed=donor.replace(/, alleluia\.$/,'.');
  assert.equal(r.gospelAntiphon,appointed,iso);
  assert.equal(r.gospelAntiphonSource,'https://divineoffice.org/0703-mp-thomas/');
  const html=H.modern(L,d,'L',S);
  assert.ok(html.includes('Short reading · Ephesians 2:19-22'),iso);
  assert.equal(html.split(appointed).length-1,2,iso);
  assert.ok(!/Intercessions \(devotional\)|Short responsory \(traditional\)|data-ref=/.test(html),iso);
  const warning=html.match(/<details class="roman-office-coverage">([\s\S]*?)<\/details>/)?.[1]||'';
  assert.equal(warning,'',iso);
  for(const a of r.antiphons)assert.equal(html.split(a).length-1,a===r.gospelAntiphon?4:2,iso);
  assert.equal(hash(r.collect),collectHash);
  assert.match(html,/The Roman Missal © 1973/);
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
  assert.deepEqual(r.antiphons?.map(hash),antHashes,iso);
  const html=H.modern(L,d,'V',S);
  // Thomas's third psalm antiphon is also the proper Magnificat antiphon.
  assert.equal(html.split(donor.gospelAntiphon).length-1,4,iso);
  const warning=html.match(/<details class="roman-office-coverage">([\s\S]*?)<\/details>/)?.[1]||'';
  assert.equal(warning,'',iso);
  for(const a of r.antiphons)assert.equal(html.split(a).length-1,a===r.gospelAntiphon?4:2,iso);
  assert.equal(hash(r.collect),collectHash);
  assert.match(html,/The Roman Missal © 1973/);
 }
 for(const iso of ['2027-07-03','2032-07-03','2033-07-03','2028-07-02','2028-07-04']){
  const p=H.modernPsalmody(L,D(iso),'V',S);
  assert.notEqual(R.select(L,p.d,'V',S,p)?.id,'0703-ep2',iso);
 }
});
