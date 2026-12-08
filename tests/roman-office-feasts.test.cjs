const {test}=require('node:test'),assert=require('node:assert/strict');
const L=require('../calendar.js'),H=require('../hours.js');
const date=iso=>new Date(iso+'T00:00:00Z');
const us={epiphany:'sunday',ascension:'sunday',corpus:'sunday'};
const evening=(iso,options=us)=>H.modernPsalmody(L,date(iso),'V',options);
// Primary prayer-body source links and limits are in the Office audit.
const cases=[
 ['2027-02-02',false,['p109(1-5,7)','p129'],/Colossians 1:12-20/],
 ['2027-03-18',true,['p112','p145'],/Ephesians 1:3-10/],
 ['2027-03-19',false,['p14','p111'],/Revelation 15:3-4/],
 ['2027-04-05',false,['p109(1-5,7)','p129'],/Colossians 1:12-20/],
 ['2027-05-08',true,['p112','p116'],/Revelation 11:17-18/],
 ['2027-05-09',false,['p109(1-5,7)','p46'],/Revelation 12:10-12/],
 ['2027-05-15',true,['p112','p146'],/Revelation 15:3-4/],
 ['2027-05-16',false,['p109(1-5,7)','p113(1-8)'],/Revelation 19:1-7/]
];
test('Presentation, Joseph, Annunciation, Ascension and Pentecost select sourced Vespers psalmody',()=>{
 for(const [iso,first,psalms,canticle]of cases){
  const p=evening(iso);assert.equal(p.first,first,iso);
  assert.deepEqual(p.items.slice(0,2),psalms,iso);assert.match(p.items[2],canticle,iso);
 }
});
test('Transferred Annunciation and weekday Presentation cannot steal the preceding evening',()=>{
 assert.equal(evening('2027-02-01').first,false);
 assert.notDeepEqual(evening('2027-02-01').items.slice(0,2),['p109(1-5,7)','p129']);
 assert.equal(evening('2027-04-04').first,false);
 assert.deepEqual(evening('2027-04-04').items.slice(0,2),['p109(1-5,7)','p113(1-8)']);
 // The same verified Annunciation I set is available when precedence permits it.
 const first=evening('2026-03-24');assert.equal(first.first,true);
 assert.deepEqual(first.items.slice(0,2),['p112','p147']);assert.match(first.items[2],/Philippians 2:6-11/);
});
test('Ascension proper follows both Thursday and Sunday settings',()=>{
 const thursday={...us,ascension:'thursday'};
 assert.deepEqual(evening('2027-05-05',thursday).items,evening('2027-05-08',us).items);
 assert.deepEqual(evening('2027-05-06',thursday).items,evening('2027-05-09',us).items);
 assert.notDeepEqual(evening('2027-05-06',us).items.slice(0,2),['p109(1-5,7)','p46']);
});

test('All Saints selects the appointed First Edition psalmody and readings',()=>{
 const RO=require('../roman-office.js');
 const expected=[
  ['2027-10-31','V',true,['p112','p147'],/Revelation 19:1-7/,'Hebrews 12:22-24',/mount Sion/],
  ['2027-11-01','L',false,['p62(2-9)','c210'],/^p149$/,'Ephesians 1:17-18',/hope is of his calling/],
  ['2027-11-01','V',false,['p109(1-5,7)','p115'],/Revelation 4:11\|Revelation 5:9-10\|Revelation 5:12/,'2 Corinthians 6:16b; 7:1',/^For you are the temple.*perfecting sanctification/]
 ];
 for(const [ds,hour,first,psalms,third,ref,body] of expected){
  const p=H.modernPsalmody(L,date(ds),hour,us);
  assert.equal(L.iso(p.d),'2027-11-01');
  assert.equal(p.first,first);
  assert.deepEqual(p.items.slice(0,2),psalms);
  assert.match(p.items[2],third);
  const reading=RO.properReading(L,p.d,hour,us,p.first);
  assert.equal(reading.ref,ref);
  assert.equal(reading.rights,'public-domain');
  assert.match(reading.text,body);
  const html=H.modern(L,date(ds),hour,us);
  assert.ok(html.includes(ref));
  assert.doesNotMatch(reading.text,/with idols|sactification/);
 }
 for(const [ds,hour] of [['2027-10-30','V'],['2027-11-02','V'],['2027-11-02','L']]){
  const p=H.modernPsalmody(L,date(ds),hour,us);
  assert.notEqual(L.iso(p.d),'2027-11-01');
  assert.equal(RO.properReading(L,p.d,hour,us,p.first),null);
 }
});
