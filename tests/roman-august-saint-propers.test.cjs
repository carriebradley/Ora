const {test}=require('node:test'),assert=require('node:assert/strict');
const L=require('../calendar'),H=require('../hours'),RT=require('../roman-office-texts');
L.setData(require('../data'));
const hash=v=>require('node:crypto').createHash('sha256').update(JSON.stringify(v)).digest('hex');
const exact={
  "0827": {
    "collect": "683db8bda79b44fcf85ebe2008449d3e0f22a48ba4463542a3b662b24b4c36f8",
    "mp": {"gospelAntiphon": "6df377c952f66f6b2ebb54d37fca999c2176d4296cc301da418f2307398ae72c"},
    "ep2": {"gospelAntiphon": "18b80635f5b6537b69eaf0408c74846fab6871f7e044ed3dd290c15a0dd1d53a"}
  },
  "0828": {
    "collect": "c972e30e0c4811460a38329d12387c1f7641ff4f774fd4467660a1e0bf6e7416",
    "mp": {"gospelAntiphon": "2ff4143a1ea9cf53e2f33e50e36834616e7e361b6f121bdd4a2f44b5d7246d18"},
    "ep2": {"gospelAntiphon": "647fbe471c70b6a319edc490128531d6f1e485afeaf8258f23d724f96d72e3c3"}
  },
  "0810": {
    "collect": "261780d317f11eb8af22551db84a3af34aabfa8349901a44765d947eeb674f97",
    "mp": {
      "antiphons": "3557de47ad63ce464d01074e601d4d0e3a2e722c4665ef0f45727a42ce984f07",
      "gospelAntiphon": "0ee569c6d06bde26c93856fe8ce8af23ee629a29a3036ea43f72bd6f56a3c12c"
    },
    "ep2": {
      "antiphons": "ea22a01395b1ca1ce84a13dca50f992f83c88ac1ac5f8e060880f6697ed6d053",
      "gospelAntiphon": "124b71dea7543d4572373bbd358cbefc5527d472174414dd26f214843e0b3fe2"
    }
  },
  "0811": {
    "collect": "786c14b934c0ca772464debdd793d7b21e21a9c32017e039a3655dd7920a9e90"
  },
  "0821": {
    "collect": "6441cb8de5f72ba2442837569395729fdad3781c8c0b7d20820c757ed2b214cc"
  },
  "0820": {
    "collect": "4e74e788f1742e0d761ea2c5e2accaae493fdb39b84f7d225ff46dce6d787bc7",
    "mp": {
      "gospelAntiphon": "4313b944f3211f40b0f7505046704b20b3fa08492d28a7e651cb59c41ad99b4c"
    },
    "ep2": {
      "gospelAntiphon": "28b52ded34bf5681a6e23d3a1835b2d9530de9eb5e33f859ac8778b826dde01d"
    }
  }
};
test('August saints use verified First Edition collects and proper Gospel antiphons without altering neighboring offices',()=>{
 let seen=0;
 for(const year of [2025,2026,2027,2028,2029,2030])for(const md of Object.keys(exact))for(const hour of ['L','V']){
  const opt={epiphany:'sunday',ascension:'thursday',corpus:'sunday'},d=L.D(year,8,Number(md.slice(2))),p=H.modernPsalmody(L,d,hour,opt),id=RT.properId(L,p.d,hour,opt,p.first),r=RT.select(L,p.d,hour,opt,p),b=RT.psalter(p.pw,p.dow,hour,p.first);
  const form=hour==='L'?'mp':'ep2';
  if(id!==md+'-'+form||p.first){assert.notEqual(hash(r?.collect||''),exact[md].collect);continue;}
  seen++;assert.equal(hash(r.collect),exact[md].collect,id);
  for(const [k,v]of Object.entries(exact[md][form]||{}))assert.equal(hash(r[k]),v,id+'/'+k);
  if(md!=='0810')for(const k of ['antiphons','responsory','intercessions','psalmodyRefs','readingRef'])assert.deepEqual(r[k],b[k],k);
  assert.doesNotMatch(H.modern(L,d,hour,opt),/roman-office-coverage/);
 }
 assert.ok(seen>=25);
});
