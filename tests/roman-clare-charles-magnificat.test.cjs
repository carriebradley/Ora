const {test}=require('node:test'),assert=require('node:assert/strict');
const H=require('../hours'),L=require('../calendar'),R=require('../roman-office-texts');
const S={epiphany:'sunday',ascension:'thursday',corpus:'sunday'},D=s=>new Date(s+'T00:00:00Z');
const cases=[
 ['08-11','Saint Clare, Virgin','1113-ep2','0811-ep2'],
 ['11-04','Saint Charles Borromeo, Bishop','1203-ep2','1104-ep2']
];
test('Clare and Charles Vespers use the witnessed Common Magnificat antiphons',()=>{
 for(const [md,title,record,source] of cases)for(let y=2025;y<=2035;y++){
  const d=D(y+'-'+md),p=H.modernPsalmody(L,d,'V',S); if(p.first||L.roman(d,S).title!==title)continue;
  const o=R.select(L,p.d,'V',S,p),base=R.psalter(p.pw,p.dow,'V',p.first);
  assert.equal(o.gospelAntiphon,R.record(record).gospelAntiphon);
  assert.equal(o.gospelAntiphonSource,'https://divineoffice.org/'+source+'/');
  assert.deepEqual(o.antiphons,base.antiphons);assert.equal(o.responsory,base.responsory);
  assert.equal(o.intercessions,base.intercessions);if(md==='08-11')assert.ok(o.collect);else assert.ok(!o.collect);
  const html=H.modern(L,d,'V',S),warn=html.match(/<details class="roman-office-coverage">([\s\S]*?)<\/details>/)?.[1];
  if(y===2027)assert.doesNotMatch(html,/data-ref=/);if(md==='08-11')assert.doesNotMatch(html,/roman-office-coverage/);else assert.deepEqual([...warn.matchAll(/<li>(.*?)<\/li>/g)].map(x=>x[1]),['Concluding prayer']);
 }
});
test('Named memorial Vespers never replaces Sunday First Vespers or neighboring offices',()=>{
 for(const [md,title,,source] of cases)for(let y=2025;y<=2035;y++)for(const offset of [-1,0,1])for(const h of ['L','V']){
  const d=L.add(D(y+'-'+md),offset),p=H.modernPsalmody(L,d,h,S);
  if(offset===0&&h==='V'&&!p.first&&L.roman(d,S).title===title)continue;
  assert.notEqual(R.select(L,p.d,h,S,p)?.gospelAntiphonSource,'https://divineoffice.org/'+source+'/');
 }
});
