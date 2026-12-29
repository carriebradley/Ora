const {test}=require('node:test'),assert=require('node:assert/strict');
const L=require('../calendar'),H=require('../hours'),RT=require('../roman-office-texts'),RO=require('../roman-office');
L.setData(require('../data'));
const hash=v=>require('node:crypto').createHash('sha256').update(JSON.stringify(v)).digest('hex');
const exact={
  "0806-ep2": {
    "antiphons": "6ea3349ca961c07e9fc2f25ae84301c776438bd9f72b91d969b8626e0344b685",
    "responsory": "ea7c436853dac2e2539e5a08a245e921f3652aea7e3096368b5e87a3b86f28d3",
    "gospelAntiphon": "decc2568d15b9a103f17d676690c36cf136f41fc3e95c49bbb308f6496d668ee",
    "intercessions": "6fac74ebd4f9104e395048c2d6564c575fb7052d662e0635501fca90093cec66",
    "collect": "e5c68d4fc14119a3bf78125a49b64bbeb4e788f0654798b942a6f46fbf877a9e"
  },
  "0806-mp": {
    "antiphons": "3ae2aa9a6014f29340ba8808f235e6cfa91a44df2b665568251d33acb085d605",
    "responsory": "f7774a3a2d59e25bfe759f4291656558c5c2a5358eaef829f47b055177a7a5bf",
    "gospelAntiphon": "3dee554d4cbea56c3ed2c2750ee5cb3e698826d23aa108e766457dd29d118ffe",
    "intercessions": "d5429d092a26e61d846be288e3078e05d3dbe6adab5c3dfd8f99f8c8e43d7a6a",
    "collect": "e5c68d4fc14119a3bf78125a49b64bbeb4e788f0654798b942a6f46fbf877a9e"
  },
  "0914-mp": {
    "antiphons": "d8710a3378f5babcc28f5149a9e4727f6ff601cc478746daae1542f95742b6ea",
    "responsory": "b514161ff80ae5e1b2ec976a1ba99d9173f769dca3d315597396902bad1c540e",
    "gospelAntiphon": "d45acfcc1fb85ed9aaa42779670eda604043594ee344c754ff8bac664b2e5b06",
    "intercessions": "bd967cfe5fbd2913c9d518e756b1fcdb42e6d44d5cd80a040a3d66ef2e72654c",
    "collect": "c3f292aa3ccdd51db9471543417ce2a197805006e19ce4b427af9b2bb0435ab4"
  },
  "0914-ep2": {
    "antiphons": "50cbae4b1ba9c1c91e14b037a4af9f2d8c300f56215889f1676aa7a646a1d880",
    "responsory": "e3eb7d628f407c6dd41630c7a3a828c499813fac6cfb1a86d55f6c93b2fbc4ac",
    "gospelAntiphon": "e8129ee218d4388dcba9e3e8cb186a5a95eba815d783cb3a73556bed09df3792",
    "intercessions": "32e8ab81f01e240f28a51ae16f68f86bb6aca2929a3106de4138ba4c9d543ed3",
    "collect": "c3f292aa3ccdd51db9471543417ce2a197805006e19ce4b427af9b2bb0435ab4"
  }
};
test('Transfiguration and Holy Cross use exact older collects and four distinct verified prayer forms',()=>{
 let n=0;
 for(const year of [2025,2026,2027,2028,2029])for(const [m,d,md] of [[8,6,'0806'],[9,14,'0914']])for(const hour of ['L','V']){
  const opt={epiphany:'sunday',ascension:'thursday',corpus:'sunday'},date=L.D(year,m,d),plan=H.modernPsalmody(L,date,hour,opt),id=RT.properId(L,plan.d,hour,opt,plan.first),r=RT.select(L,plan.d,hour,opt,plan);
  if(id!==md+(hour==='L'?'-mp':'-ep2')||plan.first)continue;
  n++;assert.equal(r.id,id);assert.equal(r.antiphons.length,3);
  for(const [k,v] of Object.entries(exact[id]))assert.equal(hash(r[k]),v,id+'/'+k);
  assert.doesNotMatch(H.modern(L,date,hour,opt),/roman-office-coverage/);
  assert.ok(RO.properReading(L,plan.d,hour,opt,plan.first));
 }
 assert.ok(n>=15);
 for(const [y,m,d,md] of [[2028,8,5,'0806'],[2025,9,13,'0914']]){
  const date=L.D(y,m,d),plan=H.modernPsalmody(L,date,'V',{}),id=RT.properId(L,plan.d,'V',{},plan.first),r=RT.select(L,plan.d,'V',{},plan);
  assert.equal(id,md+'-ep1');assert.notEqual(hash(r?.antiphons||[]),exact[md+'-ep2'].antiphons);
 }
});
