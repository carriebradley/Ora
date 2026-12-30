const {test}=require('node:test'),assert=require('node:assert/strict');
const H=require('../hours'),L=require('../calendar'),R=require('../roman-office-texts'),O=require('../roman-office');
const S={epiphany:'sunday',ascension:'sunday',corpus:'sunday'},D=s=>new Date(s+'T00:00:00Z');
const hash=v=>require('node:crypto').createHash('sha256').update(JSON.stringify(v)).digest('hex');
const exact={
  "2027-12-13-L": {
    "antiphons": "99ef3a1ed1cf45f6b70e6dc9d0b01d5190084fe8c5c1db88953f82a40f25c003",
    "psalmodyRefs": "539e66da93faffbccaa20426900cd2276c862575f3977a435e1b733c7eb8182b",
    "collect": "496629eb8799b8632ba54486eb8a7b95554efaca07a5275219785b608ae4edaa",
    "gospelAntiphon": "8194ef880536a3792f21d1d9dee7b35ceeb2730d7e87289f9b3f9e7088c96baa",
    "responsory": "9863ea1a3c50eb83e547d8bac9ffdff47146b52d0b11c0ea1dcbeec183344977",
    "intercessions": "2221fb062ac8cf384ebc8ac56500a1a7e21584b867306fe22a10a0d95f1c1501"
  },
  "2027-12-13-V": {
    "antiphons": "e398e9396ed5925cd47b94dacdf2028502353286dcddad9b67fd4eec2b2fc441",
    "psalmodyRefs": "5683fd6c6526d82627addb3f521ce02cf9c101d51d13bc701d128b25e9fe60d2",
    "collect": "496629eb8799b8632ba54486eb8a7b95554efaca07a5275219785b608ae4edaa",
    "gospelAntiphon": "be734638219d46af0bd2b64887fe24c9edfd1a66ca886d8c3ae3a5faa25867f8",
    "responsory": "386712dc224309a8a198075444dc7f06cfc4c0af5c08071fe75b77338df67e4e",
    "intercessions": "79b4cc584b18d96a3eb6dcd9f0dfb674a36729fcd2d660ad0766b5f5f45222b1"
  },
  "2027-12-27-L": {
    "antiphons": "0a64e6eebc83f89d076b33270457f719dafedaddecb6dbd14a478c89734d1429",
    "psalmodyRefs": "3933090889143577501088e3a692457da83558c29f818ca8f68399b5cc0ae26d",
    "collect": "4bc48b6e2a5e648d719eb78bca3d213ad5092af97b396edf8d632afe28374eca",
    "gospelAntiphon": "251b94a62e86a64de4306aa9735e44c66bc3302e4274564d51982342cf7773b9",
    "responsory": "ab68b0629107b710e12a096b87e9ce7eb003503d55ab6f0c6ef3f2fe0cf859ec",
    "intercessions": "feed0da5d45e9a4d203f7e9f52159a047b18245b61f7cd96eab3e02d2d9d005f"
  },
  "2027-12-27-V": {
    "antiphons": "5b78c938b3301e79ee31ed4c11c0fe760cf55c8179aef038b3976e1eb7953b1f",
    "psalmodyRefs": "dae64782880a22af5e03661337ac75cb3e328e9b8cc49ca6858069fc9d745e25",
    "collect": "4bc48b6e2a5e648d719eb78bca3d213ad5092af97b396edf8d632afe28374eca",
    "gospelAntiphon": "ffd68a4aea305ed0a2cf08726fac2a427df2a809f97c49dddc7262da3462d765",
    "responsory": "6e0e0c203a4c10ac1912d6b2b3a69327206cf8caabc55479732f333b47f88db5"
  }
}
;
test('verified Lucy and John forms retain exact fields and explicit uncertainty',()=>{
 for(const [key,fields] of Object.entries(exact)){
  const date=key.slice(0,10),w=key.slice(-1),d=D(date),p=H.modernPsalmody(L,d,w,S),r=R.select(L,p.d,w,S,p);
  for(const [f,v] of Object.entries(fields))assert.equal(hash(r[f]),v,key+' '+f);
  const h=H.modern(L,d,w,S);
  assert.equal(h.includes('data-ref='),false);
  const gaps=[...(h.match(/<details class="roman-office-coverage">([\s\S]*?)<\/details>/)?.[1]||'').matchAll(/<li>(.*?)<\/li>/g)].map(x=>x[1]);
  assert.deepEqual(gaps,key==='2027-12-27-V'?['Intercessions']:[]);
 }
});
test('Lucy uses witnessed Week III Monday seasonal fields; John Lauds omits fifth Vespers petition',()=>{
 const d=D('2027-12-13'),p=H.modernPsalmody(L,d,'V',S),r=R.select(L,p.d,'V',S,p);
 assert.equal(O.properReading(L,p.d,'V',S,p.first).ref,'Philippians 3:20b-21');
 assert.deepEqual(r.antiphons,R.record('ord-w03-mon-ep').antiphons);
 assert.equal(r.responsory,R.record('adv-w01-tue-ep').responsory);
 assert.match(r.intercessions,/We cry to the Lord/);
 const j=D('2027-12-27'),mp=H.modernPsalmody(L,j,'L',S),m=R.select(L,mp.d,'L',S,mp);
 assert.match(m.intercessions,/reconciliation/);
 assert.doesNotMatch(m.intercessions,/let the dead enter/);
 const ep=H.modernPsalmody(L,j,'V',S),v=R.select(L,ep.d,'V',S,ep);
 assert.deepEqual(v.antiphons,R.record('1225-ep2').antiphons);
 assert.equal(v.intercessions,undefined);
});
