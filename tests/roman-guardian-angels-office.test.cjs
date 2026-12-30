const {test}=require('node:test'),assert=require('node:assert/strict');
const L=require('../calendar.js'),H=require('../hours.js'),RO=require('../roman-office.js'),RT=require('../roman-office-texts.js');
L.setData(require('../data.js'));
const opts={epiphany:'sunday',ascension:'thursday',corpus:'sunday'},date=iso=>new Date(iso+'T00:00:00Z');
test('Guardian Angels memorial has its own psalmody and bounded Scripture, not weekday readings',()=>{
 for(const iso of ['2026-10-02','2027-10-02','2028-10-02']){
  const d=date(iso),p=H.modernPsalmody(L,d,'L',opts),r=RO.properReading(L,p.d,'L',opts,p.first);
  assert.deepEqual(p.items,['p62(2-9)','c210','p149'],iso);
  assert.equal(r.ref,'Exodus 23:20-21a');
  assert.match(r.text,/Take notice of him, and hear his voice\.$/);
  assert.doesNotMatch(r.text,/contemned|will not forgive/);
  const html=H.modern(L,d,'L',opts);
  assert.match(html,/Short reading · Exodus 23:20-21a/);
  assert.match(html,/Sunday Psalter · Week I/);
  assert.doesNotMatch(html,/roman-office-coverage|data-ref=/);
  assert.equal(RT.select(L,p.d,'L',opts,p).id,'1002-mp');
 }
 for(const iso of ['2026-10-02','2028-10-02']){
  const d=date(iso),p=H.modernPsalmody(L,d,'V',opts),r=RO.properReading(L,p.d,'V',opts,p.first);
  assert.deepEqual(p.items,['p33(2-11)','p33(12-23)','b:Canticle · Revelation 11–12|Revelation 11:17-18|Revelation 12:10-12']);
  assert.equal(r.ref,'Revelation 8:3-4');
  const html=H.modern(L,d,'V',opts);
  assert.match(html,/Short reading · Revelation 8:3-4/);
  assert.match(html,/The Angel of the Lord shall encamp/);
  assert.match(html,/Come, children, hearken to me/);
  assert.match(html,/Therefore rejoice, O heavens, and you that dwell therein/);
  assert.doesNotMatch(html,/Woe to the earth/);
  assert.doesNotMatch(html,/roman-office-coverage|data-ref=/);
  assert.equal(RT.select(L,p.d,'V',opts,p).id,'1002-ep2');
 }
});
test('Guardian Angels does not displace Sunday First Vespers or change Compline and Mass rank',()=>{
 const d=date('2027-10-02'),p=H.modernPsalmody(L,d,'V',opts);
 assert.equal(L.iso(p.d),'2027-10-03');assert.equal(p.first,true);
 assert.notEqual(RO.properReading(L,p.d,'V',opts,p.first)?.ref,'Revelation 8:3-4');
 assert.equal(L.roman(d,opts).rank,'Memorial');
 assert.equal(RO.night(L,d,opts).kind,'sunday-i');
 assert.notEqual(RO.properReading(L,date('2027-10-01'),'L',opts)?.ref,'Exodus 23:20-21a');
});

const hash=v=>require('node:crypto').createHash('sha256').update(JSON.stringify(v)).digest('hex');
const exact={
  "L": {
    "antiphons": "9568648de00bd19ea2b435ec692adccd6eb822c0382cbac8775ce5402f6cbb94",
    "gospelAntiphon": "6c29ba1f1423e757470ec5d63d3f583ebcf6e5769dd06c96e848b951ed1b30a1",
    "responsory": "63f6eabd50028d7cbaa3e8102be9c1e7047579856fba4c9bf0f95e19fa39fcc9",
    "intercessions": "319841f62022dfa71f91f4592fd04fb890d66053e5f2dc8c4184b422f0bb004c",
    "collect": "4f9098ea460887ca2f81ddf5fb5841b9e798f0c7bdc361e78a79dda39c9be6af",
    "psalmodyRefs": "3933090889143577501088e3a692457da83558c29f818ca8f68399b5cc0ae26d"
  },
  "V": {
    "antiphons": "2717fa3986ee7f5d7ad66139676a71f45e4ea21f966bd8c0183b2accc08bc86e",
    "gospelAntiphon": "7091064a8231e1b2668326dc1b32f1b3f5b1171d72c9a80de97d5f1ff85fdcea",
    "responsory": "88b6ba2d2416ef1e208f11a2fd97e3d2315b80bb119e79082517ef8081dcd103",
    "intercessions": "6beff74d5a5967db9c224a194519e9014f85d28924b1d1919d94740421e65825",
    "collect": "4f9098ea460887ca2f81ddf5fb5841b9e798f0c7bdc361e78a79dda39c9be6af",
    "psalmodyRefs": "7a5dea9047743c36f0f79e71cbe0acf2ee2399a2376403b226aeb5b904d5c569"
  }
};
test('Guardian Angels preserve exact appointed propers in all transfer profiles',()=>{
 for(const epiphany of ['sunday','jan6'])for(const ascension of ['sunday','thursday'])for(const corpus of ['sunday','thursday'])for(const year of [2025,2026,2027,2028,2029,2030,2033])for(const h of ['L','V']){
  const o={epiphany,ascension,corpus},d=L.D(year,10,2),p=H.modernPsalmody(L,d,h,o),r=RT.select(L,p.d,h,o,p),id=RT.properId(L,p.d,h,o,p.first);
  if(id!=='1002-'+(h==='L'?'mp':'ep2')||p.first){assert.notEqual(hash(r?.collect||''),exact[h].collect);continue;}
  assert.ok(r,id);
  for(const [k,v] of Object.entries(exact[h]))assert.equal(hash(r[k]),v,id+'/'+k);
  assert.doesNotMatch(H.modern(L,d,h,o),/roman-office-coverage|data-ref=/);
 }
});
