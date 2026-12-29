const {test}=require('node:test'),assert=require('node:assert/strict');
const L=require('../calendar'),H=require('../hours'),RT=require('../roman-office-texts');
L.setData(require('../data'));
const hash=v=>require('node:crypto').createHash('sha256').update(v).digest('hex');
const expected={
  "0715": {
    "collect": "d127ce7fe6b0e2992041ce8d43fdf85bf2597893b03f625fced7425afa0b5ea3"
  },
  "0804": {
    "collect": "b6fe4f7693a17ec2cfeb1baf9dbe71cd690ef3fae48f68966bc03936d067f2a1"
  },
  "0814": {
    "collect": "3e89f9e7d369b4fa900e04759a276e0235eb466389c66ef1ae601e7fe9c4a053",
    "mp": "cdee641a4cacf90bddce948ccd51367db7a953fdf306a2424b6231daa7d2dc72",
    "ep2": "e00892a493f9038c6589a1f71d17d1a781bcd4ec7607755c04db4d6a68467277"
  }
};
test('three summer memorials use independently witnessed concluding prayers and Kolbe supplement antiphons',()=>{
 let seen=0,eveningKolbe=0;
 for(const year of [2026,2027,2028,2029,2030,2031])for(const md of Object.keys(expected))for(const hour of ['L','V']){
  const opt={epiphany:'sunday',ascension:'thursday',corpus:'sunday'};
  const d=L.D(year,Number(md.slice(0,2)),Number(md.slice(2))),p=H.modernPsalmody(L,d,hour,opt),id=RT.properId(L,p.d,hour,opt,p.first),r=RT.select(L,p.d,hour,opt,p),b=RT.psalter(p.pw,p.dow,hour,p.first);
  const form=hour==='L'?'mp':'ep2';
  if(id!==md+'-'+form||p.first||L.romanOffice(p.d,opt).rank!=='Memorial'){assert.notEqual(hash(r?.collect||''),expected[md].collect);continue;}
  seen++;
  assert.equal(hash(r.collect),expected[md].collect,id);
  for(const field of ['antiphons','responsory','intercessions','psalmodyRefs','readingRef'])assert.deepEqual(r[field],b[field],field);
  if(expected[md][form]){assert.equal(hash(r.gospelAntiphon),expected[md][form]);assert.equal(r.properEdition,'1992 approved supplement');if(hour==='V')eveningKolbe++;}
  const html=H.modern(L,d,hour,opt);
  assert.doesNotMatch(html,/roman-office-coverage/);
  assert.match(html,/Liturgy of the Hours \(Supplement, 1992\)/);
 }
 assert.ok(seen>=20);assert.equal(eveningKolbe,0,"Assumption First Vespers always supersedes Kolbe Evening Prayer");
});
