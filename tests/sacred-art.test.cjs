const {test}=require('node:test');
const assert=require('node:assert/strict');
const {ART}=require('../content.js'),S=require('../sacred-art.js');

test('every artwork has a dated, sourced caption with origin uncertainty preserved',()=>{
  for(const a of ART){
    assert.doesNotMatch(a.created,/^c\. |^Probably /,a.t);assert.ok(a.created,a.t);assert.ok(a.origin,a.t);assert.match(a.source,/^https:\/\//,a.t);
    if(a.image){assert.match(a.image,/^https:\/\/(?:collectionapi\.metmuseum\.org|images\.metmuseum\.org|openaccess-cdn\.clevelandart\.org)\//);assert.ok(a.credit);assert.match(a.license,/Public domain|CC0/);}
  }
  assert.match(ART.find(a=>a.t==='Our Lady of Częstochowa').origin,/uncertain/);
  assert.match(ART.find(a=>a.t==='The Baptism of Christ').created,/1437.*1445/);
});

test('Byzantine Another deck contains all 18 distinct Eastern works in every season',()=>{
  for(const tag of ['general','advent','christmas','lent','easter','marian','pentecost']){
    const deck=S.order(ART,'byz','2026-11-13',new Set([tag,'general']));
    assert.equal(deck.length,18);assert.equal(new Set(deck.map(a=>a.q)).size,18);
    assert.ok(deck.every(a=>a.tr==='East'));
  }
});

test('ordinary-day rotation reaches every Eastern work before repeating',()=>{
  const seen=[];
  for(let n=0;n<18;n++){
    const date=new Date(Date.UTC(2026,10,13+n)).toISOString().slice(0,10);
    seen.push(S.order(ART,'byz',date,new Set(['general']))[0].q);
  }
  assert.equal(new Set(seen).size,18);
});

test('seasonal art is preferred without removing the rest of the repertoire',()=>{
  const tags=new Set(['advent','general']);
  const deck=S.order(ART,'byz','2026-12-01',tags);
  assert.ok(deck[0].tags.includes('advent'));
  assert.equal(deck.length,ART.filter(a=>a.tr==='East').length);
  assert.deepEqual(deck,S.order(ART,'byz','2026-12-01',tags));
});

test('Roman and Traditional art retain their existing tradition and period boundaries',()=>{
  const roman=S.order(ART,'roman','2026-11-13'),traditional=S.order(ART,'sarum','2026-11-13');
  assert.ok(roman.length>=49);assert.ok(traditional.length>=36);
  assert.ok([...roman,...traditional].every(a=>a.tr==='West'));
  assert.ok(traditional.some(a=>a.t==='Ghent Altarpiece'));
  assert.ok(!traditional.some(a=>a.a==='Caravaggio'));
});

test('full Western Advent is seasonal, varied, chronological and does not repeat',()=>{
  const days=['promise','prepare','visit','incarnation'];
  for (const rite of ['roman','sarum']) for (let year=2022;year<=2035;year++){
    const dec3=new Date(Date.UTC(year,11,3));
    const base=dec3.getTime()-dec3.getUTCDay()*864e5;
    const end=Date.UTC(year,11,24);
    const seen=new Set(), themes=new Set();
    const tags=new Set(['advent','general']);
    const fullLength=ART.filter(a=>S.eligible(a,rite)).length;
    let last=-1;
    for (let date=base;date<=end;date+=864e5) {
      const iso=new Date(date).toISOString().slice(0,10);
      const deck=S.order(ART,rite,iso,date%3?new Set([...tags,'marian']):tags);
      assert.equal(deck.length,fullLength);
      assert.equal(new Set(deck.map(a=>a.q)).size,fullLength,'Another retains the complete rite repertoire');
      const art=deck[0];
      assert.ok(art.tags.includes('advent'),rite+' uses seasonal art on '+iso);
      assert.ok(!seen.has(art.q),rite+' repeats on '+iso);
      seen.add(art.q);
      const placement=days.indexOf(art.adventTheme);
      assert.ok(placement>=last,rite+' phase goes backwards on '+iso);
      last=placement;
      themes.add(art.adventTheme);
      assert.deepEqual(deck,S.order(ART,rite,iso,tags));
    }
    assert.deepEqual([...themes],days);
  }
});

test('the expanded Western collection pins unique museum images and reuse terms',()=>{
  const pinned=ART.filter(a=>a.tr==='West' && a.tags.includes('advent')&&a.image);
  assert.equal(pinned.length,30);
  assert.equal(new Set(pinned.map(a=>a.image)).size,pinned.length);
  assert.equal(new Set(pinned.map(a=>a.source)).size,pinned.length);
});
