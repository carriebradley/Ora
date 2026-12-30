const {test}=require('node:test'),assert=require('node:assert/strict');
const H=require('../hours.js'),L=require('../calendar.js'),R=require('../roman-office-texts.js');
const S={epiphany:'sunday',ascension:'sunday',corpus:'sunday'};
const date=s=>new Date(s+'T00:00:00Z');
function selected(s,w){const p=H.modernPsalmody(L,date(s),w,S);return R.select(L,p.d,w,S,p);}
test('Matthew and Simon and Jude use verified apostolic common parts but never another saint’s proper',()=>{
 for(const [md,id] of [['09-21','0921'],['10-28','1028']])for(const year of [2026,2027,2028]){
  const s=year+'-'+md,mp=selected(s,'L'),ep=selected(s,'V');
  assert.equal(mp.id,id+'-mp');
  const anticipatesSunday=date(s).getUTCDay()===6;
  if(anticipatesSunday)assert.ok(ep.id!==id+'-ep2');else assert.equal(ep.id,id+'-ep2');
  assert.deepEqual(mp.antiphons,R.record('easter-0514-mp').antiphons.map(a=>a.replace(/, alleluia\.$/,'.')));
  assert.equal(mp.responsory,R.record('0222-mp').responsory);
  assert.equal(mp.intercessions,R.record('easter-0514-mp').intercessions);
  if(!anticipatesSunday){
   assert.deepEqual(ep.antiphons,R.record('0611-ep2').antiphons);
   assert.equal(ep.responsory,R.record('1130-ep2').responsory);
   assert.equal(ep.intercessions,R.record('1130-ep2').intercessions);
  }
  for(const [w,p,expected,ref] of [['L',mp,'Benedictus antiphon','Ephesians 2:19-22'],['V',ep,'Magnificat antiphon','Ephesians 4:11-13']]){
    if(w==='V'&&anticipatesSunday)continue;
    if(id==='1028'){
      const hash=v=>require('node:crypto').createHash('sha256').update(JSON.stringify(v)).digest('hex');
      assert.equal(hash(p.collect),'ecde2bf8d98ddae602d262a311b7d6a5e8024aded4b985268d6d87f19492642f');
      assert.equal(hash(p.gospelAntiphon),w==='L'?'8ef4a840ac66e8f833005236ab7b13555b5466f3938679b0a69a320018daa13f':'51e13eee2a69a70d17417e0c47399d404062c1dc9fe2d855f2104164e27af5b7');
      const html=H.modern(L,date(s),w,S);
      assert.doesNotMatch(html,/roman-office-coverage|data-ref=/);
      assert.ok(html.includes('Short reading · '+ref));
      continue;
    }
    assert.equal(p.collect,undefined);
    const matthewEvening=id==='0921'&&w==='V';
    assert.equal(p.gospelAntiphon,matthewEvening?R.record('ord-w10-sun-ep1').gospelAntiphon:undefined);
    if(matthewEvening)assert.equal(p.gospelAntiphonSource,'https://divineoffice.org/0921-ep2/');
    const html=H.modern(L,date(s),w,S);
    const warning=html.match(/<details class="roman-office-coverage">([\s\S]*?)<\/details>/)[1];
    assert.deepEqual([...warning.matchAll(/<li>(.*?)<\/li>/g)].map(x=>x[1]),matthewEvening?['Concluding prayer']:[expected,'Concluding prayer']);
    assert.ok(html.includes('Short reading · '+ref));
    assert.doesNotMatch(html,/Intercessions \(devotional\)|Short responsory \(traditional\)|data-ref=/);
  }
 }
});
test('The fall apostles cannot displace Sunday, first Vespers, or neighboring dates',()=>{
 for(const s of ['2025-09-21','2025-09-20','2027-09-20','2027-09-22','2027-10-27','2027-10-29','2029-10-28','2029-10-27'])
  for(const w of ['L','V'])assert.ok(!/^(0921|1028)-/.test(selected(s,w)?.id||''),s+' '+w);
});
