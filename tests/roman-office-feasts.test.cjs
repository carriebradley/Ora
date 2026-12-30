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
 for(const [ds,hour] of [['2027-10-30','V'],['2027-11-03','V'],['2027-11-03','L']]){
  const p=H.modernPsalmody(L,date(ds),hour,us);
  assert.notEqual(L.iso(p.d),'2027-11-01');
  assert.equal(RO.properReading(L,p.d,hour,us,p.first),null);
 }
});

test('All Souls retains the appointed Office of the Dead on weekdays',()=>{
 const RO=require('../roman-office.js');
 for(const ds of ['2026-11-02','2027-11-02']){
  const d=date(ds);
  const m=H.modernPsalmody(L,d,'L',us),v=evening(ds);
  assert.equal(L.iso(v.d),ds);assert.equal(v.first,false);
  assert.deepEqual(m.items,['p50','b:Canticle · Isaiah 38|Isaiah 38:10-14|Isaiah 38:17-20','p145']);
  assert.deepEqual(v.items,['p120','p129','b:Canticle · Philippians 2|Philippians 2:6-11']);
  const mr=RO.properReading(L,d,'L',us),vr=RO.properReading(L,d,'V',us);
  assert.equal(mr.ref,'1 Thessalonians 4:14 (Douay–Rheims 4:13)');
  assert.match(mr.text,/^For if we believe that Jesus died and rose again/);
  assert.doesNotMatch(mr.text,/prevent them|not have you ignorant/);
  assert.equal(vr.ref,'1 Corinthians 15:55-57');
  assert.match(vr.text,/^O death, where is thy victory\?.*through our Lord Jesus Christ\.$/);
  assert.equal(mr.rights,'public-domain');assert.equal(vr.rights,'public-domain');
  assert.match(H.modern(L,d,'L',us),/Douay–Rheims 4:13/);
  assert.match(H.modern(L,d,'V',us),/1 Corinthians 15:55-57/);
 }
 assert.notEqual(RO.properReading(L,date('2027-11-01'),'V',us)?.ref,'1 Corinthians 15:55-57');
 assert.notEqual(RO.properReading(L,date('2027-11-03'),'L',us)?.ref,'1 Thessalonians 4:14 (Douay–Rheims 4:13)');
});

test('The same Isaiah 38 selection works offline for All Souls and Holy Saturday',()=>{
 const RO=require('../roman-office.js'),key='Isaiah 38:10-14|Isaiah 38:17-20';
 const canticle=RO.canticleText(key);
 assert.equal(canticle.rights,'public-domain');
 assert.equal(canticle.ref,'Isaiah 38:10–14, 17b–20');
 assert.equal(canticle.paragraphs.length,9);
 assert.match(canticle.paragraphs[0],/^I said: In the midst of my days/);
 assert.match(canticle.paragraphs[4],/Lord, I suffer violence, answer thou for me\.$/);
 assert.match(canticle.paragraphs[5],/^but thou hast delivered my soul/);
 assert.match(canticle.paragraphs[8],/in the house of the Lord\.$/);
 for(const ds of ['2027-11-02','2027-03-27']){
  const html=H.modern(L,date(ds),'L',us);
  assert.match(html,/Canticle · Isaiah 38:10–14, 17–20/);
  assert.match(html,/Douay–Rheims \(Challoner revision\)/);
  assert.doesNotMatch(html,/data-ref="Isaiah 38:|Behold in peace is my bitterness|I will recount to thee all my years|thou shalt correct me/);
 }
});

test('Exaltation of the Holy Cross selects its own Lauds and both Sunday Vespers',()=>{
 const RO=require('../roman-office.js');
 for(const [iso,hour,resolved,first,psalms,third,ref] of [
  ['2025-09-13','V','2025-09-14',true,['p146','p147'],/Philippians 2:6-11/,'1 Corinthians 1:23-24'],
  ['2025-09-14','V','2025-09-14',false,['p109(1-5,7)','p115'],/Revelation 4:11/,'1 Corinthians 1:23-24'],
  ['2027-09-14','L','2027-09-14',false,['p62(2-9)','c210'],/^p149$/,'Hebrews 2:9-10'],
  ['2027-09-14','V','2027-09-14',false,['p109(1-5,7)','p115'],/Revelation 4:11/,'1 Corinthians 1:23-24']
 ]){
  const d=date(iso),p=H.modernPsalmody(L,d,hour,us);
  assert.equal(L.iso(p.d),resolved);assert.equal(p.first,first);
  assert.deepEqual(p.items.slice(0,2),psalms);assert.match(p.items[2],third);
  const reading=RO.properReading(L,p.d,hour,us,p.first);
  assert.equal(reading.ref,ref);assert.equal(reading.rights,'public-domain');
  assert.match(reading.text,hour==='L'?/taste death for all.*by his passion\.$/:/we preach Christ crucified.*the wisdom of God\.$/);
  assert.ok(H.modern(L,d,hour,us).includes(ref));
 }
 for(const iso of ['2026-09-13','2027-09-13','2027-09-15']){
  const d=date(iso),p=evening(iso);
  assert.equal(L.iso(p.d),iso);assert.equal(p.first,false);
  assert.notEqual(RO.properReading(L,d,'V',us)?.ref,'1 Corinthians 1:23-24');
 }
});

test('Lateran dedication uses its appointed Common and retains Sunday precedence',()=>{
 const RO=require('../roman-office.js');
 for(const [iso,hour,resolved,first,psalms,third,ref,prose] of [
  ['2025-11-08','V','2025-11-09',true,['p146','p147'],/Revelation 19:1-7/,'Ephesians 2:19-22',/fellow citizens/],
  ['2025-11-09','V','2025-11-09',false,['p45','p121'],/Revelation 19:1-7/,'Revelation 21:2-3, 22, 27',/the new Jerusalem.*no temple therein.*the book of life of the Lamb/],
  ['2027-11-09','L','2027-11-09',false,['p62(2-9)','c210'],/^p149$/,'Isaiah 56:7',/house of prayer, for all nations/],
  ['2027-11-09','V','2027-11-09',false,['p45','p121'],/Revelation 19:1-7/,'Revelation 21:2-3, 22, 27',/the tabernacle of God with men/]
 ]){
  const d=date(iso),p=H.modernPsalmody(L,d,hour,us);
  assert.equal(L.iso(p.d),resolved);assert.equal(p.first,first);
  assert.deepEqual(p.items.slice(0,2),psalms);assert.match(p.items[2],third);
  const reading=RO.properReading(L,p.d,hour,us,p.first);
  assert.equal(reading.ref,ref);assert.equal(reading.rights,'public-domain');
  assert.match(reading.text,prose);assert.doesNotMatch(reading.text,/no need of the sun|shall wipe away all tears/);
  assert.ok(H.modern(L,d,hour,us).includes(ref));
 }
 for(const iso of ['2026-11-08','2027-11-08','2027-11-10']){
  const d=date(iso),p=evening(iso);
  assert.equal(L.iso(p.d),iso);assert.equal(p.first,false);
  assert.notEqual(RO.properReading(L,d,'V',us)?.ref,'Revelation 21:2-3, 22, 27');
 }
});

test('Simon and Jude uses the Common of Apostles only when its feast is selected',()=>{
 const RO=require('../roman-office.js'),d=date('2027-10-28');
 const m=H.modernPsalmody(L,d,'L',us),v=H.modernPsalmody(L,d,'V',us);
 assert.deepEqual(m.items,['p62(2-9)','c210','p149']);
 assert.deepEqual(v.items,['p115','p125','b:Canticle · Ephesians 1|Ephesians 1:3-10']);
 for(const [hour,ref,anchor] of [
  ['L','Ephesians 2:19-22',/fellow citizens/],
  ['V','Ephesians 4:11-13',/unity of faith/]
 ]){
  const reading=RO.properReading(L,d,hour,us);
  assert.equal(reading.ref,ref);assert.equal(reading.rights,'public-domain');
  assert.match(reading.text,anchor);
  assert.ok(H.modern(L,d,hour,us).includes(ref));
 }
 for(const iso of ['2027-10-27','2027-10-29','2029-10-28']){
  const day=date(iso);
  assert.notDeepEqual(H.modernPsalmody(L,day,'V',us).items,v.items);
  assert.equal(RO.properReading(L,day,'V',us),null);
 }
});

test('Saint Luke uses the appointed partial short readings and the Common of Apostles psalmody',()=>{
 const RO=require('../roman-office.js'),d=date('2027-10-18');
 const m=H.modernPsalmody(L,d,'L',us),v=H.modernPsalmody(L,d,'V',us);
 assert.deepEqual(m.items,['p62(2-9)','c210','p149']);
 assert.deepEqual(v.items,['p115','p125','b:Canticle · Ephesians 1|Ephesians 1:3-10']);
 for(const [hour,ref,required,excluded] of [
  ['L','1 Corinthians 15:1-2a, 3-4',/By which also you are saved\. For I delivered.*rose again the third day/,/hold fast|believed in vain|seen by Cephas/],
  ['V','Colossians 1:3-6a',/^We give thanks.*bringeth forth fruit and groweth\.$/,/Grace be to you|even as it doth in you|Epaphras/]
 ]){
  const reading=RO.properReading(L,d,hour,us);
  assert.equal(reading.ref,ref);assert.equal(reading.rights,'public-domain');
  assert.equal(reading.boundedOfficeExcerpt,true);
  assert.match(reading.text,required);assert.doesNotMatch(reading.text,excluded);
  const html=H.modern(L,d,hour,us);
  assert.ok(html.includes(ref));assert.match(html,/appointed excerpt/);assert.doesNotMatch(html,excluded);
 }
 for(const iso of ['2026-10-18','2027-10-17','2027-10-19']){
  const day=date(iso),p=H.modernPsalmody(L,day,'V',us);
  assert.equal(L.iso(p.d),iso);
  assert.equal(p.first,false);
  assert.notEqual(RO.properReading(L,day,'L',us)?.ref,'1 Corinthians 15:1-2a, 3-4');
  assert.notEqual(RO.properReading(L,day,'V',us)?.ref,'Colossians 1:3-6a');
 }
});

test('Transfiguration keeps its distinctive Lauds and both Vespers when August 6 is a Sunday',()=>{
 const RO=require('../roman-office.js');
 for(const [iso,hour,resolved,first,psalms,third,ref,opening,closing] of [
  ['2028-08-05','V','2028-08-06',true,['p112','p116'],/Revelation 19:1-7/,'Philippians 3:20-21',/^But our conversation is in heaven/,/subdue all things unto himself\.$/],
  ['2028-08-06','V','2028-08-06',false,['p109(1-5,7)','p120'],/1 Timothy 3:16/,'Romans 8:16-17',/^For the Spirit himself giveth testimony/,/also glorified with him\.$/],
  ['2027-08-06','L','2027-08-06',false,['p62(2-9)','c210'],/^p149$/,'Revelation 21:10, 23',/^And he took me up in spirit/,/the Lamb is the lamp thereof\.$/],
  ['2027-08-06','V','2027-08-06',false,['p109(1-5,7)','p120'],/1 Timothy 3:16/,'Romans 8:16-17',/^For the Spirit himself giveth testimony/,/also glorified with him\.$/]
 ]){
  const d=date(iso),p=H.modernPsalmody(L,d,hour,us);
  assert.equal(L.iso(p.d),resolved);assert.equal(p.first,first);
  assert.deepEqual(p.items.slice(0,2),psalms);assert.match(p.items[2],third);
  const reading=RO.properReading(L,p.d,hour,us,p.first);
  assert.equal(reading.ref,ref);assert.equal(reading.rights,'public-domain');
  assert.match(reading.text,opening);assert.match(reading.text,closing);
  assert.doesNotMatch(reading.text,/the light thereof was like|I saw no temple/);
  assert.ok(H.modern(L,d,hour,us).includes(ref));
 }
 for(const iso of ['2027-08-05','2027-08-07']){
  const p=evening(iso);assert.equal(L.iso(p.d),iso==='2027-08-07'?'2027-08-08':iso);
  assert.notEqual(RO.properReading(L,p.d,'V',us,p.first)?.ref,'Philippians 3:20-21');
 }
});

test('December 27 keeps the feast’s Lauds and Octave Vespers short readings without displacing Holy Family',()=>{
 const RO=require('../roman-office.js');
 for(const [iso,hour,psalms,third,ref,opening,closing] of [
  ['2025-12-27','L',['p62(2-9)','c210'],/^p149$/,'Acts 4:19-20',/^But Peter and John answering/,/which we have seen and heard\.$/],
  ['2027-12-27','L',['p62(2-9)','c210'],/^p149$/,'Acts 4:19-20',/^But Peter and John answering/,/which we have seen and heard\.$/],
  ['2027-12-27','V',['p109(1-5,7)','p129'],/Colossians 1:12-20$/,'Romans 8:3-4',/^For what the law could not do/,/but according to the spirit\.$/]
 ]){
  const d=date(iso),p=H.modernPsalmody(L,d,hour,us);
  assert.equal(L.iso(p.d),iso);assert.equal(p.first,false);
  assert.deepEqual(p.items.slice(0,2),psalms);assert.match(p.items[2],third);
  const reading=RO.properReading(L,p.d,hour,us,p.first);
  assert.equal(reading.ref,ref);assert.equal(reading.rights,'public-domain');
  assert.match(reading.text,opening);assert.match(reading.text,closing);
  assert.ok(H.modern(L,d,hour,us).includes(ref));
 }
 for(const [iso,hour,resolved,first,title] of [
  ['2025-12-27','V','2025-12-28',true,/Holy Family/],
  ['2026-12-27','L','2026-12-27',false,/Holy Family/],
  ['2026-12-27','V','2026-12-27',false,/Holy Family/],
  ['2027-12-26','V','2027-12-26',false,/Holy Family/],
  ['2027-12-28','V','2027-12-28',false,/Holy Innocents/]
 ]){
  const d=date(iso),p=H.modernPsalmody(L,d,hour,us);
  assert.equal(L.iso(p.d),resolved);assert.equal(p.first,first);
  assert.match(L.roman(p.d,us).title,title);
  assert.doesNotMatch(H.modern(L,d,hour,us),/Short reading · (?:Acts 4:19-20|Romans 8:3-4)/);
 }
});

test('the Nativity of Mary selects the Marian psalmody and appointed Isaiah and Romans readings',()=>{
 const RO=require('../roman-office.js');
 for(const iso of ['2026-09-08','2027-09-08']){
  const d=date(iso),m=H.modernPsalmody(L,d,'L',us),v=H.modernPsalmody(L,d,'V',us);
  assert.deepEqual(m.items,['p62(2-9)','c210','p149']);
  assert.deepEqual(v.items,['p121','p126','b:Canticle · Ephesians 1|Ephesians 1:3-10']);
  for(const [hour,ref,start,end] of [
   ['L','Isaiah 11:1-3a',/^And there shall come forth a rod/,/spirit of the fear of the Lord\.$/],
   ['V','Romans 9:4-5',/^Who are Israelites/,/God blessed for ever\. Amen\.$/]
  ]){
   const reading=RO.properReading(L,d,hour,us);
   assert.equal(reading.ref,ref);assert.equal(reading.rights,'public-domain');
   assert.match(reading.text,start);assert.match(reading.text,end);
   assert.doesNotMatch(reading.text,/he shall not judge|Paul, a servant/);
   assert.ok(H.modern(L,d,hour,us).includes(ref));
  }
 }
 for(const [iso,hour,resolved,first] of [
  ['2027-09-07','V','2027-09-07',false], ['2027-09-09','V','2027-09-09',false],
  ['2029-09-08','V','2029-09-09',true], ['2030-09-08','L','2030-09-08',false]
 ]){
  const d=date(iso),p=H.modernPsalmody(L,d,hour,us);
  assert.equal(L.iso(p.d),resolved);assert.equal(p.first,first);
  assert.doesNotMatch(H.modern(L,d,hour,us),/Short reading · (?:Isaiah 11:1-3a|Romans 9:4-5)/);
 }
});

test('Saint Lawrence uses the martyr psalmody and proper short readings without displacing Sunday',()=>{
 const RO=require('../roman-office.js');
 for(const iso of ['2026-08-10','2027-08-10']){
  const d=date(iso),m=H.modernPsalmody(L,d,'L',us),v=H.modernPsalmody(L,d,'V',us);
  assert.deepEqual(m.items,['p62(2-9)','c210','p149']);
  assert.deepEqual(v.items,['p114','p115','b:Canticle · Revelation 4–5|Revelation 4:11|Revelation 5:9-10|Revelation 5:12']);
  for(const [hour,ref,start,end] of [
   ['L','2 Corinthians 1:3-5',/^Blessed be the God and Father/,/Christ doth our comfort abound\.$/],
   ['V','1 Peter 4:13-14',/^But if you partake/,/his Spirit, resteth upon you\.$/]
  ]){
   const reading=RO.properReading(L,d,hour,us);
   assert.equal(reading.ref,ref);assert.equal(reading.rights,'public-domain');
   assert.match(reading.text,start);assert.match(reading.text,end);
   assert.doesNotMatch(reading.text,/Pa[u]l, an apostle|suffer as a murderer/);
   assert.ok(H.modern(L,d,hour,us).includes(ref));
  }
 }
 for(const [iso,hour,resolved,first] of [
  ['2027-08-09','V','2027-08-09',false], ['2027-08-11','V','2027-08-11',false],
  ['2030-08-10','V','2030-08-11',true], ['2031-08-10','L','2031-08-10',false]
 ]){
  const d=date(iso),p=H.modernPsalmody(L,d,hour,us);
  assert.equal(L.iso(p.d),resolved);assert.equal(p.first,first);
  assert.doesNotMatch(H.modern(L,d,hour,us),/Short reading · (?:2 Corinthians 1:3-5|1 Peter 4:13-14)/);
 }
});

test('Saint Bartholomew selects the Common of Apostles without stealing the preceding evening',()=>{
 const RO=require('../roman-office.js'),d=date('2027-08-24');
 const m=H.modernPsalmody(L,d,'L',us),v=H.modernPsalmody(L,d,'V',us);
 assert.deepEqual(m.items,['p62(2-9)','c210','p149']);
 assert.deepEqual(v.items,['p115','p125','b:Canticle · Ephesians 1|Ephesians 1:3-10']);
 for(const [hour,ref,anchor] of [
  ['L','Ephesians 2:19-22',/fellow citizens/],
  ['V','Ephesians 4:11-13',/unity of faith/]
 ]){
  const reading=RO.properReading(L,d,hour,us);
  assert.equal(reading?.ref,ref);assert.equal(reading.rights,'public-domain');
  assert.match(reading.text,anchor);
  assert.ok(H.modern(L,d,hour,us).includes(ref));
 }
 for(const [iso,resolved,first] of [
  ['2027-08-23','2027-08-23',false],['2027-08-25','2027-08-25',false],
  ['2030-08-24','2030-08-25',true],['2031-08-24','2031-08-24',false]
 ]){
  const before=H.modernPsalmody(L,date(iso),'V',us);
  assert.equal(L.iso(before.d),resolved);assert.equal(before.first,first);
  assert.notDeepEqual(before.items,v.items);
  assert.notEqual(RO.properReading(L,before.d,'V',us,before.first)?.ref,'Ephesians 4:11-13');
 }
});

test('Saint Matthew uses the Common of Apostles without replacing Sunday prayer',()=>{
 const RO=require('../roman-office.js'),d=date('2027-09-21');
 assert.deepEqual(H.modernPsalmody(L,d,'L',us).items,['p62(2-9)','c210','p149']);
 assert.deepEqual(H.modernPsalmody(L,d,'V',us).items,['p115','p125','b:Canticle · Ephesians 1|Ephesians 1:3-10']);
 for(const [hour,ref] of [['L','Ephesians 2:19-22'],['V','Ephesians 4:11-13']]){
  const reading=RO.properReading(L,d,hour,us);
  assert.equal(reading?.ref,ref);assert.equal(reading.rights,'public-domain');
  assert.ok(H.modern(L,d,hour,us).includes(ref));
 }
 for(const [iso,hour,resolved,first] of [
  ['2027-09-20','V','2027-09-20',false],['2027-09-22','L','2027-09-22',false],
  ['2030-09-21','V','2030-09-22',true],['2031-09-21','L','2031-09-21',false],
  ['2031-09-21','V','2031-09-21',false]
 ]){
  const other=H.modernPsalmody(L,date(iso),hour,us);
  assert.equal(L.iso(other.d),resolved);assert.equal(other.first,first);
  assert.notEqual(L.roman(other.d,us).title,'Saint Matthew, Apostle and Evangelist');
 }
});

test('Archangels select their fixed-feast psalmody and bounded Scripture excerpts',()=>{
 const RO=require('../roman-office.js'),d=date('2027-09-29');
 assert.deepEqual(H.modernPsalmody(L,d,'L',us).items,['p62(2-9)','c210','p149']);
 assert.deepEqual(H.modernPsalmody(L,d,'V',us).items,['p8','p137','b:Canticle · Colossians 1|Colossians 1:12-20']);
 for(const [hour,ref,start,end,excluded] of [
  ['L','Genesis 28:12-13a',/^And he saw in his sleep/,/God of Isaac[.]$/,/wherein thou sleepest/],
  ['V','Revelation 1:4b-5',/^Grace be unto you/,/his own blood[.]$/,/seven churches|made us a kingdom/]
 ]){
  const reading=RO.properReading(L,d,hour,us);
  assert.equal(reading?.ref,ref);assert.equal(reading.rights,'public-domain');
  assert.match(reading.text,start);assert.match(reading.text,end);assert.doesNotMatch(reading.text,excluded);
  assert.ok(H.modern(L,d,hour,us).includes(ref));
 }
 for(const [iso,resolved,first] of [
  ['2027-09-28','2027-09-28',false],['2027-09-30','2027-09-30',false],
  ['2029-09-29','2029-09-30',true],['2030-09-29','2030-09-29',false]
 ]){
  const other=H.modernPsalmody(L,date(iso),'V',us);
  assert.equal(L.iso(other.d),resolved);assert.equal(other.first,first);
  assert.notEqual(L.roman(other.d,us).title,'Saints Michael, Gabriel and Raphael, Archangels');
 }
});

test('Fourth Advent Sunday short readings follow the observed Hour rather than the December date',()=>{
 const RO=require('../roman-office.js');
 for(const [iso,hour,resolved,first,ref,phrase] of [
  ['2027-12-18','V','2027-12-19',true,'1 Thessalonians 5:23-24',/God of peace/],
  ['2027-12-19','L','2027-12-19',false,'Romans 13:11-12',/armour of light/],
  ['2027-12-19','V','2027-12-19',false,'Philippians 4:4-5',/The Lord is nigh/],
  ['2026-12-19','V','2026-12-20',true,'1 Thessalonians 5:23-24',/God of peace/],
  ['2026-12-20','L','2026-12-20',false,'Romans 13:11-12',/armour of light/],
  ['2026-12-20','V','2026-12-20',false,'Philippians 4:4-5',/The Lord is nigh/]
 ]){
  const d=date(iso),ps=H.modernPsalmody(L,d,hour,us);
  assert.equal(L.iso(ps.d),resolved);assert.equal(ps.first,first);
  const reading=RO.properReading(L,ps.d,hour,us,first);
  assert.equal(reading?.ref,ref);assert.equal(reading.rights,'public-domain');
  assert.match(reading.text,phrase);
  assert.ok(H.modern(L,d,hour,us).includes(ref));
 }
 for(const [iso,hour,expected] of [['2027-12-07','L',null],['2027-12-08','V','Romans 5:20-21']]){
  const d=date(iso),ps=H.modernPsalmody(L,d,hour,us);
  assert.notEqual(L.roman(ps.d,us).title,'4th Sunday of Advent');
  assert.equal(RO.properReading(L,ps.d,hour,us,ps.first)?.ref||null,expected);
 }
});

test('Saint Lucy uses the Common at Lauds and the verified Advent Monday short reading at Vespers where observed',()=>{
 const RO=require('../roman-office.js');
 for(const iso of ['2021-12-13','2025-12-13','2027-12-13']){
  const d=date(iso);
  assert.equal(L.roman(d,us).title,'Saint Lucy, Virgin and Martyr');
  const reading=RO.properReading(L,d,'L',us);
  assert.equal(reading?.ref,'2 Corinthians 1:3-5');
  assert.equal(reading.rights,'public-domain');
  assert.match(reading.text,/Father of mercies/);
  assert.ok(H.modern(L,d,'L',us).includes('2 Corinthians 1:3-5'));
  if(iso!=='2025-12-13'){
   const evening=RO.properReading(L,d,'V',us);
   assert.equal(evening?.ref,'Philippians 3:20b-21');
   assert.equal(evening.rights,'public-domain');
   assert.ok(H.modern(L,d,'V',us).includes('Philippians 3:20b-21'));
  }else{
   const ps=H.modernPsalmody(L,d,'V',us);
   assert.equal(L.iso(ps.d),'2025-12-14');assert.equal(ps.first,true);
   assert.notEqual(RO.properReading(L,ps.d,'V',us,ps.first)?.ref,'1 Peter 4:13-14');
  }
 }
 for(const iso of ['2026-12-13','2027-12-14']){
  assert.notEqual(L.roman(date(iso),us).title,'Saint Lucy, Virgin and Martyr');
  assert.notEqual(RO.properReading(L,date(iso),'L',us)?.ref,'2 Corinthians 1:3-5');
 }
});

test('Late Advent weekday short readings retain exact boundaries and do not override Sunday or Christmas',()=>{
 const RO=require('../roman-office.js');
 for(const [iso,hour,ref,open,close,omit] of [
  ['2027-12-17','L','Isaiah 11:1-3a',/rod out of the root/,/fear of the Lord[.]$/,/shall not judge/],
  ['2027-12-17','V','1 Thessalonians 5:23-24',/God of peace/,/will do it[.]$/],
  ['2027-12-18','L','Romans 13:11-12',/ris[e] from sleep/,/armour of light[.]$/],
  ['2026-12-18','V','Philippians 4:4-5',/Rejoice in the Lord/,/Lord is nigh[.]$/],
  ['2025-12-19','L','Isaiah 2:3b',/^Come and let us go/,/word of the Lord from Jerusalem[.]$/,/many people shall go|plowshares/],
  ['2025-12-19','V','Philippians 3:20b-21',/^From whence also/,/subdue all things unto himself[.]$/,/conversation is in heaven/],
  ['2027-12-20','L','Genesis 49:10',/sceptre shall not be taken/,/expectation of nations[.]$/],
  ['2027-12-20','V','1 Corinthians 1:7b-9',/^Waiting for the manifestation/,/Son Jesus Christ our Lord[.]$/,/nothing is wanting/],
  ['2027-12-21','L','Isaiah 7:14b-15',/^Behold a virgin/,/choose the good[.]$/,/give you a sign/],
  ['2027-12-21','V','1 Corinthians 4:5',/judge not before the time/,/praise from God[.]$/],
  ['2027-12-22','L','Isaiah 45:8',/Drop down dew/,/have created him[.]$/],
  ['2027-12-22','V','James 5:7-8, 9b',/^Be patient/,/judge standeth before the door[.]$/,/Grudge not/],
  ['2027-12-23','L','Jeremiah 30:21a, 22',/their leader/,/I will be your God[.]$/,/who is this that setteth/],
  ['2027-12-23','V','2 Peter 3:8b-9',/^One day with the Lord/,/return to penance[.]$/,/be not ignorant/],
  ['2027-12-24','L','Isaiah 11:1-3a',/rod out of the root/,/fear of the Lord[.]$/,/shall not judge/]
 ]){
  const d=date(iso),ps=H.modernPsalmody(L,d,hour,us);
  assert.equal(ps.first,false,iso+hour);
  const r=RO.properReading(L,ps.d,hour,us,ps.first);
  assert.equal(r?.ref,ref,iso+hour); assert.equal(r.rights,'public-domain');
  assert.match(r.text,open);assert.match(r.text,close);if(omit)assert.doesNotMatch(r.text,omit);
  assert.ok(H.modern(L,d,hour,us).includes(ref));
 }
 for(const [iso,hour,ref] of [
  ['2027-12-18','V','1 Thessalonians 5:23-24'],
  ['2027-12-19','L','Romans 13:11-12'],['2027-12-19','V','Philippians 4:4-5'],
  ['2026-12-20','L','Romans 13:11-12'],['2027-12-24','V','Galatians 4:4-5']
 ]){
  const ps=H.modernPsalmody(L,date(iso),hour,us);
  assert.equal(RO.properReading(L,ps.d,hour,us,ps.first)?.ref,ref,iso+hour);
 }
});

test('Verified early Advent weekday readings cover both November and December without replacing propers',()=>{
 const RO=require('../roman-office.js');
 for(const [iso,hour,ref] of [
  ['2027-11-29','L','Isaiah 2:3b'],['2027-11-29','V','Philippians 3:20b-21'],
  ['2027-12-02','L','Isaiah 45:8'],['2027-12-02','V','James 5:7-8, 9b'],
  ['2027-12-06','L','Isaiah 2:3b'],['2027-12-06','V','Philippians 3:20b-21'],
  ['2027-12-11','L','Isaiah 11:1-3a'],
  ['2027-12-16','L','Isaiah 45:8'],['2027-12-16','V','James 5:7-8, 9b']
 ]){
  const d=date(iso),ps=H.modernPsalmody(L,d,hour,us);
  assert.equal(ps.first,false);
  assert.equal(RO.properReading(L,ps.d,hour,us,ps.first)?.ref,ref,iso+hour);
  assert.ok(H.modern(L,d,hour,us).includes(ref));
 }
 for(const [iso,hour,oldRef] of [
  ['2027-12-11','V',null],['2027-12-13','L','2 Corinthians 1:3-5'],
  ['2027-12-13','V','Philippians 3:20b-21'],['2027-11-22','L',null]
 ]){
  const ps=H.modernPsalmody(L,date(iso),hour,us);
  assert.equal(RO.properReading(L,ps.d,hour,us,ps.first)?.ref||null,oldRef,iso+hour);
 }
});

test('All Souls Sunday uses the ordinary Sunday Office for individual recitation, not Mass calendar',()=>{
 const RO=require('../roman-office.js'),RT=require('../roman-office-texts.js');
 for(const y of [2014,2025,2031,2036]) {
  const d=L.D(y,11,2);assert.equal(d.getUTCDay(),0);
  assert.match(L.roman(d,us).title,/All Souls/);
  assert.equal(L.romanOffice(d,us).kind,undefined);
  assert.equal(L.romanOffice(d,us).rank,'Sunday');
  const m=H.modernPsalmody(L,d,'L',us),v=H.modernPsalmody(L,d,'V',us);
  assert.equal(m.pw,3);assert.equal(v.first,false);assert.equal(v.pw,3);
  assert.notEqual(m.items[0],'p50');assert.notEqual(v.items[0],'p120');
  assert.equal(RT.properId(L,d,'L',us),'ord-w31-sun-mp');
  assert.equal(RT.properId(L,d,'V',us),'ord-w31-sun-ep2');
  assert.equal(RO.evening(L,d,us).observance.title,'31st Sunday in Ordinary Time');
  assert.equal(RO.night(L,d,us).kind,'sunday-ii');
  assert.match(H.modern(L,d,'L',us),/31st Sunday in Ordinary Time/);
  assert.match(H.modern(L,d,'V',us),/31st Sunday in Ordinary Time/);
  assert.equal(RO.evening(L,L.D(y,11,1),us).observance.title,'All Saints');
  assert.equal(RO.recordingMatchesOffice(L,d,'MorningPrayer',us,{u:'https://example.test/divine-1102-mp.mp3'}),false);
  assert.equal(RO.recordingMatchesOffice(L,d,'EveningPrayer',us,{u:'https://example.test/divine-1102-ep2.mp3'}),false);
  assert.equal(RO.recordingMatchesOffice(L,d,'MorningPrayer',us,{u:'https://example.test/divine-ord-w31-sun-mp.mp3'}),true);
  assert.equal(RO.recordingMatchesOffice(L,d,'EveningPrayer',us,{u:'https://example.test/divine-ord-w31-sun-mp.mp3'}),false);
 }
});
