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
  assert.match(html,/Psalm and canticle antiphons/);
  assert.match(html,/<li>Responsory<\/li>/);
  assert.match(html,/<li>Intercessions<\/li>/);
  assert.equal(RT.select(L,p.d,'L',opts,p),null,'do not borrow weekday proper text');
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
  assert.match(html,/Psalm and canticle antiphons/);
  assert.equal(RT.select(L,p.d,'V',opts,p),null);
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
