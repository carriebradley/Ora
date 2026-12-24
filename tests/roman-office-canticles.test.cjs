const {test}=require('node:test'),assert=require('node:assert/strict');
const R=require('../roman-office.js'),H=require('../hours.js'),L=require('../calendar.js');
const us={epiphany:'sunday',ascension:'sunday',corpus:'sunday'};
const date=iso=>new Date(iso+'T00:00:00Z');
test('Friday Week III Lauds renders the appointed Jeremiah lament and keeps the Matthias proper',()=>{
 const ref='Jeremiah 14:17-21';
 const text=R.canticleText(ref);
 assert.equal(text.officeRef,'Jeremiah 14:17–21');
 assert.equal(text.ref,'Jeremiah 14:17b–21');
 assert.equal(text.translation,'Douay-Rheims');
 assert.equal(text.edition,'1899 American Edition');
 assert.equal(text.rights,'public-domain');
 assert.equal(text.paragraphs.length,5);
 assert.match(text.paragraphs[0],/^Let my eyes shed down tears night and day/);
 assert.match(text.paragraphs.at(-1),/remember, break not thy covenant with us\.$/);

 const friday=date('2027-01-29');
 const plan=H.modernPsalmody(L,friday,'L',us);
 assert.equal(plan.pw,3);
 assert.equal(plan.items[1],`b:Canticle · Jeremiah 14|${ref}`);
 const html=H.modern(L,friday,'L',us);
 assert.match(html,/Canticle · Jeremiah 14:17–21/);
 assert.match(html,/Douay–Rheims \(1899 American Edition\)/);
 assert.doesNotMatch(html,/data-ref="Jeremia[hs] 14:/);

 const matthias=date('2027-05-14');
 const feast=H.modernPsalmody(L,matthias,'L',us);
 assert.equal(feast.pw,3);
 assert.equal(feast.items[1],'c210');
 const proper=H.modern(L,matthias,'L',us);
 assert.match(proper,/All ye works of the Lord/);
 assert.doesNotMatch(proper,/Canticle · Jeremiah 14|Let my eyes shed down tears/);
});

test('Thursday Week I Roman Lauds uses all five appointed Jeremiah verses in the credited Douay edition',()=>{
 const ref='Jeremias 31:10-14';
 const text=R.canticleText(ref);
 assert.equal(text.ref,'Jeremiah 31:10–14');
 assert.equal(text.translation,'Douay-Rheims');
 assert.equal(text.edition,'1899 American Edition');
 assert.equal(text.rights,'public-domain');
 assert.equal(text.paragraphs.length,5);
 assert.match(text.paragraphs[0],/^Hear the word of the Lord, O ye nations/);
 assert.match(text.paragraphs.at(-1),/my people shall be filled with my good things, saith the Lord\.$/);
 assert.doesNotMatch(text.paragraphs.join(' '),/Rachel weeping|A voice was heard/);
 const thursday=date('2027-01-14');
 assert.equal(H.modernPsalmody(L,thursday,'L',us).items[1],`b:Canticle · Jeremiah 31|${ref}`);
 const html=H.modern(L,thursday,'L',us);
 assert.match(html,/Canticle · Jeremiah 31:10–14/);
 assert.match(html,/Douay–Rheims \(1899 American Edition\)/);
 assert.match(html,/my people shall be filled with my good things, saith the Lord\.<\/p>/);
 assert.doesNotMatch(html,/data-ref="Jeremias 31:10-14"/);
 const wednesday=H.modern(L,date('2027-01-13'),'L',us);
 assert.match(wednesday,/Canticle · Judith 16:2–3a, 13–15/);
 assert.doesNotMatch(wednesday,/Canticle · Jeremiah 31/);
});
test('Friday Week I Roman Lauds renders all of the appointed Isaiah canticle from the bundled Breviary',()=>{
 const day=date('2027-01-15');
 const plan=H.modernPsalmody(L,day,'L',us);
 assert.equal(plan.pw,1);
 assert.equal(plan.items[1],'b:Canticle · Isaiah 45|Isaiah 45:15-25');
 const html=H.modern(L,day,'L',us);
 const canticle=html.match(/Canticle · Isaiah 45:15–25<\/div>(.+?)<div class="muted" style="margin-top:6px">/)?.[1];
 assert.ok(canticle);
 assert.match(canticle,/Douay–Rheims \(Roman Breviary\) · Isaiah 45:15–26/);
 const lines=[...canticle.matchAll(/<p>([^<]+)<\/p>/g)].map(match=>match[1]);
 assert.equal(lines.length,16);
 assert.equal(lines[0],'Verily thou art a hidden God, the God of Israel the saviour.');
 assert.match(lines[2],/with an eternal salvation/);
 assert.match(lines.at(-2),/all that resist him shall be confounded\.$/);
 assert.equal(lines.at(-1),'In the Lord shall all the seed of Israel be justified and praised.');
 assert.doesNotMatch(html,/data-ref="Isaiah 45:/);
 const saturday=H.modern(L,date('2027-01-16'),'L',us);
 assert.doesNotMatch(saturday,/Canticle · Isaiah 45/);
});
test('Revelation 11–12 canticle ends at the appointed clause instead of continuing into the woe',()=>{
 const text=R.canticleText('Revelation 11:17-18|Revelation 12:10-12');
 assert.equal(text.paragraphs.length,5);assert.equal(text.rights,'public-domain');
 assert.equal(text.paragraphs.at(-1),'Therefore rejoice, O heavens, and you that dwell therein.');
 assert.doesNotMatch(text.paragraphs.join(' '),/Woe to the earth|destroy them who have corrupted|I heard a loud voice/);
 assert.match(text.paragraphs.join(' '),/render reward to thy servants/);
 assert.match(text.paragraphs.join(' '),/blood of the Lamb/);
 for(const iso of ['2026-11-12','2027-05-08','2027-05-09']){
  const html=H.modern(L,date(iso),'V',us);
  assert.match(html,/Therefore rejoice, O heavens/);
  assert.doesNotMatch(html,/data-ref="Revelation 11:17/);
 }
});
test('Revelation 19 uses the four praise stanzas and excludes unappointed narrative',()=>{
 const text=R.canticleText('Revelation 19:1-7');assert.equal(text.paragraphs.length,4);
 assert.equal(text.translation,'Douay-Rheims');assert.equal(text.rights,'public-domain');
 const joined=text.paragraphs.join(' ');
 assert.doesNotMatch(joined,/harlot|smoke ascendeth|four and twenty ancients|voice of a great multitude/);
 assert.match(joined,/For true and just are his judgments/);
 assert.match(joined,/marriage of the Lamb is come/);
 for(const stanza of text.paragraphs){assert.ok(stanza.startsWith('Alleluia.'));assert.ok(stanza.endsWith('Alleluia.'));}
 for(const iso of ['2027-01-17','2027-03-30','2027-05-16']){
  const html=H.modern(L,date(iso),'V',us);assert.match(html,/marriage of the Lamb is come/);
  assert.doesNotMatch(html,/data-ref="Revelation 19:1-7/);
 }
});

test('Ephesians canticle includes the eight appointed Douay–Rheims verses in order',()=>{
 const text=R.canticleText('Ephesians 1:3-10');
 assert.ok(text,'Ephesians 1:3–10 must be bundled');
 assert.equal(text.ref,'Ephesians 1:3–10');
 assert.equal(text.translation,'Douay-Rheims');
 assert.equal(text.rights,'public-domain');
 assert.equal(text.paragraphs.length,8);
 const starts=[
  'Blessed be the God and Father','As he chose us in him','Who hath predestinated us',
  'Unto the praise of the glory of his grace','In whom we have redemption through his blood',
  'Which hath superabounded in us','That he might make known unto us','In the dispensation of the fulness of times'
 ];
 starts.forEach((start,i)=>assert.ok(text.paragraphs[i].startsWith(start),`verse ${i+3}`));
 assert.match(text.paragraphs[0],/spiritual blessings in heavenly places, in Christ:$/);
 assert.match(text.paragraphs[7],/to re-establish all things in Christ, that are in heaven and on earth, in him\.$/);
 assert.equal(R.canticleText('Ephesians 1:3-11'),null,'only the verified range is bundled');
});

test('ordinary Monday Vespers uses the bundled Ephesians canticle in all four Psalter weeks',()=>{
 const dates=['2027-01-11','2027-01-18','2027-06-14','2027-02-01'];
 dates.forEach((iso,i)=>{
  const monday=date(iso);
  assert.equal(R.psalterWeek(L,monday,us),i+1,iso);
  const plan=H.modernPsalmody(L,monday,'V',us);
  assert.equal(plan.items[2],'b:Canticle · Ephesians 1|Ephesians 1:3-10',iso);
  const html=H.modern(L,monday,'V',us);
  assert.match(html,/Canticle · Ephesians 1<\/div><p>Blessed be the God and Father/,iso);
  assert.match(html,/that are in heaven and on earth, in him\.<\/p>/,iso);
  assert.doesNotMatch(html,/data-ref="Ephesians 1:3-10"/,iso);
 });
});

test('Colossians canticle includes the end of verse 18 and all of verses 19–20',()=>{
 const text=R.canticleText('Colossians 1:12-20');
 assert.ok(text);
 assert.equal(text.paragraphs.length,9);
 assert.match(text.paragraphs[0],/^Giving thanks to God the Father.*saints in light:$/);
 assert.match(text.paragraphs[6],/the firstborn from the dead; that in all things he may hold the primacy:$/);
 assert.equal(text.paragraphs[7],'Because in him, it hath well pleased the Father, that all fullness should dwell;');
 assert.equal(text.paragraphs[8],'And through him to reconcile all things unto himself, making peace through the blood of his cross, both as to the things that are on earth, and the things that are in heaven.');
});

test('Philippians canticle runs from verse 6 through verse 11',()=>{
 const text=R.canticleText('Philippians 2:6-11');
 assert.ok(text);
 assert.equal(text.paragraphs.length,6);
 assert.match(text.paragraphs[0],/^Who being in the form of God, thought it not robbery to be equal with God:$/);
 assert.match(text.paragraphs.at(-1),/^And that every tongue should confess.*in the glory of God the Father\.$/);
 assert.doesNotMatch(text.paragraphs.join(' '),/For let this mind be in you/);
});

test('Revelation 15 keeps the appointed lookup and starts at the sung praise in verse 3',()=>{
 const text=R.canticleText('Revelation 15:3-4');
 assert.ok(text);
 assert.equal(text.ref,'Revelation 15:3b–4');
 assert.deepEqual(text.paragraphs,[
  'Great and wonderful are thy works, O Lord God Almighty; just and true are thy ways, O King of ages.',
  'Who shall not fear thee, O Lord, and magnify thy name? For thou only art holy: for all nations shall come, and shall adore in thy sight, because thy judgments are manifest.'
 ]);
});

test('dated Roman Vespers renders the bundled selections',()=>{
 const cases=[
  ['2027-01-13','Colossians 1','Colossians 1:12-20','Giving thanks to God the Father',false],
  ['2027-01-15','Revelation 15','Revelation 15:3-4','Great and wonderful are thy works',false],
  ['2027-01-16','Philippians 2','Philippians 2:6-11','Who being in the form of God',true]
 ];
 for(const [iso,label,ref,opening,first] of cases){
  const day=date(iso);
  assert.equal(R.evening(L,day,us).first,first,iso);
  assert.ok(H.modernPsalmody(L,day,'V',us).items.includes(`b:Canticle · ${label}|${ref}`),iso);
  const text=R.canticleText(ref);
  assert.equal(text.translation,'Douay-Rheims');
  assert.equal(text.rights,'public-domain');
  const html=H.modern(L,day,'V',us);
  assert.ok(html.includes(`Canticle · ${label}</div><p>${opening}`),iso);
  assert.ok(!html.includes(`data-ref="${ref}"`),iso);
 }
});

test('December 17 and 24 Lauds use complete appointed Isaiah selections without a network lookup',()=>{
 const cases=[
  ['2026-12-17',3,'Isaiah 40:10-17','Isaiah 40:10–17',8,/^Behold the Lord God/,/nothing, and vanity\.$/],
  ['2026-12-24',4,'Isaiah 66:10-14','Isaiah 66:10–14a',5,/^Rejoice with Jerusalem/,/your bones shall flourish like an herb\.$/]
 ];
 for(const [iso,week,key,citation,count,first,last] of cases){
  const day=date(iso);
  const plan=H.modernPsalmody(L,day,'L',us);
  assert.equal(plan.pw,week,iso);
  assert.ok(plan.items[1].endsWith('|'+key),iso);
  const text=R.canticleText(key);
  assert.equal(text.ref,citation);
  assert.equal(text.edition,'1899 American Edition');
  assert.equal(text.rights,'public-domain');
  assert.equal(text.paragraphs.length,count);
  assert.match(text.paragraphs[0],first);
  assert.match(text.paragraphs.at(-1),last);
  const html=H.modern(L,day,'L',us);
  assert.ok(html.includes('Canticle · '+citation));
  assert.ok(html.includes('Douay–Rheims (1899 American Edition)'));
  assert.ok(!html.includes('data-ref="'+key+'"'));
  assert.doesNotMatch(html,/the hand of the Lord shall be known|angry with his enemies/);
 }
});

const redemptionRef='Revelation 4:11|Revelation 5:9-10|Revelation 5:12';
test('the Redemption hymn preserves the six stanzas and the sung Revelation 5 boundaries',()=>{
 const text=R.canticleText(redemptionRef);
 assert.equal(text.officeRef,'Revelation 4:11; 5:9–10, 12');
 assert.equal(text.ref,'Revelation 4:11; 5:9b–10, 12b');
 assert.equal(text.translation,'Douay-Rheims');
 assert.equal(text.edition,'1899 American Edition');
 assert.equal(text.rights,'public-domain');
 assert.equal(text.paragraphs.length,6);
 assert.match(text.paragraphs[0],/^Thou art worthy, O Lord our God,.*power:$/);
 assert.match(text.paragraphs[1],/^because thou hast created all things;.*have been created\.$/);
 assert.match(text.paragraphs[2],/^Thou art worthy, O Lord, to take the book,.*seals thereof;$/);
 assert.match(text.paragraphs[3],/^because thou wast slain,.*people, and nation\.$/);
 assert.match(text.paragraphs[4],/^And hast made us to our God.*we shall reign on the earth\.$/);
 assert.match(text.paragraphs[5],/^The Lamb that was slain is worthy.*glory, and benediction\.$/);
 assert.doesNotMatch(text.paragraphs.join(' '),/sung a new canticle|thousands of thousands|Saying with a loud voice|every creature/);
});

test('the verified Tuesday Vespers slots render the Redemption hymn without a fallback',()=>{
 const cases=[
  ['2027-01-05',2],['2027-01-12',1],['2027-01-19',2],['2027-01-26',3],['2027-05-25',4],
  ['2027-02-16',1],['2027-03-23',2],
  ['2027-04-06',2],['2027-04-13',3],['2027-04-20',4],['2027-04-27',1],['2027-05-04',2],['2027-05-11',3],
  ['2026-12-01',1],['2026-12-15',3],['2026-12-22',4],['2027-12-21',4],
  ['2025-12-23',4],['2028-12-19',3],['2029-12-18',3],['2030-12-17',3],
  ['2031-12-23',4],['2032-12-21',4],['2033-12-20',4],['2034-12-19',3],['2035-12-18',3]
 ];
 for(const [iso,week] of cases){
  const plan=H.modernPsalmody(L,date(iso),'V',us);
  assert.equal(plan.pw,week,iso);
  assert.equal(plan.items[2],`b:Canticle · Revelation 4–5|${redemptionRef}`,iso);
  const html=H.modern(L,date(iso),'V',us);
  assert.match(html,/Canticle · Revelation 4:11; 5:9–10, 12/,iso);
  assert.match(html,/Douay–Rheims \(1899 American Edition\)/,iso);
  assert.ok(!html.includes(`data-ref="${redemptionRef}"`),iso);
 }
});

test('proper and unverified Evening Prayer selections retain their existing canticle paths',()=>{
 for(const [iso,label] of [['2027-02-02','Colossians 1'],['2027-03-30','Revelation 19'],['2027-08-24','Ephesians 1']]){
  const html=H.modern(L,date(iso),'V',us);
  assert.ok(html.includes(`Canticle · ${label}`),iso);
  assert.doesNotMatch(html,/Canticle · Revelation 4:11/,iso);
 }
 // December 24 Vespers is the Christmas proper, not the Tuesday psalter.
 for(const iso of ['2030-12-24','2041-12-24']){
  const plan=H.modernPsalmody(L,date(iso),'V',us);
  assert.ok(plan.first,iso);
  assert.ok(!plan.items.includes(`b:Canticle · Revelation 4–5|${redemptionRef}`),iso);
 }
});

test('All Saints II uses the same bundled Redemption hymn as verified Tuesday Vespers',()=>{
 for(const iso of ['2026-11-01','2027-11-01']){
  const d=new Date(iso+'T00:00:00Z'),html=H.modern(L,d,'V',us);
  assert.match(html,/Canticle · Revelation 4:11; 5:9–10, 12/);
  assert.match(html,/The Lamb that was slain is worthy/);
  assert.ok(!html.includes('data-ref="'+redemptionRef+'"'));
 }
});

test('Late Advent Week III–IV Lauds canticles render offline with the Office boundaries',()=>{
 const cases=[
  ['2026-12-19',3,'Wisdom 9','Wisdom 9:1-6|Wisdom 9:9-11','Wisdom 9:1–6, 9–11',9,/^God of my fathers, and Lord of mercy/,/preserve me by her power\.$/,/build a temple|king of thy people/],
  ['2026-12-21',4,'Isaiah 42','Isaiah 42:10-16','Isaiah 42:10–16',7,/^Sing ye to the Lord a new song/,/and crooked things straight\.$/,/have not forsaken them|Lora|I have I kept/],
  ['2026-12-22',4,'Daniel 3','Daniel 3:26-27|Daniel 3:29|Daniel 3:34-41','Daniel 3:26–27, 29, 34–41',11,/^Blessed art thou, O Lord, the God of our fathers/,/and seek thy face\.$/,/executed true judgments|hearkened to thy commandments|cannot open our mouths/],
  ['2026-12-23',4,'Isaiah 61','Isaiah 61:10-11|Isaiah 62:1-5','Isaiah 61:10–62:5',7,/^I will greatly rejoice in the Lord/,/thy God shall rejoice over thee\.$/,/Upon thy wa[il]ls/]
 ];
 for(const [iso,pw,label,ref,heading,count,first,last,absent] of cases){
  const text=R.canticleText(ref);
  assert.equal(text.translation,'Douay-Rheims',iso);assert.equal(text.edition,'1899 American Edition',iso);
  assert.equal(text.rights,'public-domain',iso);assert.equal(text.paragraphs.length,count,iso);
  assert.match(text.paragraphs[0],first,iso);assert.match(text.paragraphs.at(-1),last,iso);
  assert.doesNotMatch(text.paragraphs.join(' '),absent,iso);
  const plan=H.modernPsalmody(L,date(iso),'L',us);
  assert.equal(plan.pw,pw,iso);assert.equal(plan.items[1],`b:Canticle · ${label}|${ref}`,iso);
  const html=H.modern(L,date(iso),'L',us);
  assert.match(html,new RegExp('Canticle · '+heading.replace(/[.*+?^${}()|[\]\\]/g,'\\$&')),iso);
  assert.match(html,/Douay–Rheims \(1899 American Edition\)/,iso);
  assert.doesNotMatch(html,/data-ref="(?:Wisdom 9|Isaiah 42|Daniel 3|Isaiah 61)/,iso);
 }
 assert.equal(R.canticleText('Isaiah 42:10-16').ref,'Isaiah 42:10–16b');
 // Tuesday Vespers on December 22 keeps the already bundled Redemption hymn.
 const vespers=H.modern(L,date('2026-12-22'),'V',us);
 assert.match(vespers,/Canticle · Revelation 4:11; 5:9–10, 12/);
 assert.doesNotMatch(vespers,/data-ref="Revelation 4/);
});

test('Saturday Week I Lauds renders the appointed Exodus hymn offline',()=>{
 const key='Exodus 15:1-4|Exodus 15:8-13|Exodus 15:17-18';
 const text=R.canticleText(key);
 assert.equal(text?.ref,'Exodus 15:1b–4a, 8–13, 17–18');
 assert.equal(text.paragraphs.length,12);
 assert.match(text.paragraphs[0],/^Let us sing to the Lord/);
 assert.equal(text.paragraphs[3],"Pharao's chariots and his army he hath cast into the sea.");
 assert.match(text.paragraphs[4],/^And with the blast/);
 assert.match(text.paragraphs[10],/^Thou shalt bring them in/);
 assert.equal(text.paragraphs[11],'The Lord shall reign for ever and ever.');
 for(const iso of ['2027-01-02','2027-01-16']){
   const html=H.modern(L,date(iso),'L',us);
   assert.match(html,/Canticle · Exodus 15:1–4a, 8–13, 17–18/);
   assert.match(html,/The Lord shall reign for ever and ever/);
   assert.doesNotMatch(html,/data-ref="Exodus 15|Then Moses and the children|his chosen captains|Nations rose up/);
 }
});

test('Thursday Week II Lauds renders the appointed Isaiah 12 canticle offline',()=>{
 const text=R.canticleText('Isaiah 12:1-6');
 assert.equal(text?.ref,'Isaiah 12:1b–6');
 assert.equal(text.paragraphs.length,6);
 assert.match(text.paragraphs[0],/^I will give thanks to thee, O Lord/);
 assert.match(text.paragraphs[3],/^And you shall say in that day:/);
 assert.match(text.paragraphs[5],/the Holy One of Israel\.$/);
 const html=H.modern(L,date('2027-01-07'),'L',us);
 assert.match(html,/Canticle · Isaiah 12:1–6/);
 assert.match(html,/the Holy One of Israel/);
 assert.doesNotMatch(html,/data-ref="Isaiah 12|And thou shalt say in that day/);
 // St Agnes uses her festal psalmody, not the Thursday canticle.
 const agnes=H.modern(L,date('2027-01-21'),'L',us);
 assert.match(agnes,/Canticle of the Three Young Men/);
 assert.doesNotMatch(agnes,/Canticle · Isaiah 12/);
});

test('Wednesday Week II Lauds includes the ten verses of the Song of Hannah offline',()=>{
 const text=R.canticleText('1 Samuel 2:1-10');
 assert.equal(text?.ref,'1 Samuel 2:1–10');
 assert.equal(text.paragraphs.length,10);
 assert.match(text.paragraphs[0],/^My heart hath rejoiced in the Lord/);
 assert.match(text.paragraphs[9],/exalt the horn of his Christ\.$/);
 const html=H.modern(L,date('2027-01-06'),'L',us);
 assert.match(html,/Canticle · 1 Samuel 2:1–10/);
 assert.match(html,/exalt the horn of his Christ/);
 assert.doesNotMatch(html,/data-ref="1 Samuel 2/);
});

test('Friday Week II Lauds renders only the appointed Habakkuk clauses offline',()=>{
 const refs='Habakkuk 3:2-4|Habakkuk 3:13|Habakkuk 3:15-19';
 const text=R.canticleText(refs);
 assert.equal(text?.ref,'Habakkuk 3:2–4, 13a, 15–19');
 assert.equal(text.paragraphs.length,9);
 assert.match(text.paragraphs[0],/^O Lord, I have heard thy hearing/);
 assert.equal(text.paragraphs[3],'Thou wentest forth for the salvation of thy people: for salvation with thy Christ.');
 assert.match(text.paragraphs[4],/^Thou madest a way in the sea/);
 assert.match(text.paragraphs[8],/lead me upon my high places\.$/);
 const html=H.modern(L,date('2027-01-08'),'L',us);
 assert.match(html,/Canticle · Habakkuk 3:2–4, 13a, 15–19/);
 assert.match(html,/lead me upon my high places/);
 assert.doesNotMatch(html,/data-ref="Habakkuk 3|Thou struckest the head|Death shall go before his face/);
});

test('Saturday Week II Lauds renders the appointed Song of Moses offline',()=>{
 const text=R.canticleText('Deuteronomy 32:1-12');
 assert.equal(text?.ref,'Deuteronomy 32:1–12');
 assert.equal(text.paragraphs.length,12);
 assert.match(text.paragraphs[0],/^Hear, O ye heavens/);
 assert.match(text.paragraphs[11],/there was no strange god with him\.$/);
 const html=H.modern(L,date('2027-01-09'),'L',us);
 assert.match(html,/Canticle · Deuteronomy 32:1–12/);
 assert.match(html,/there was no strange god with him/);
 assert.doesNotMatch(html,/data-ref="Deuteronomy 32|He set him upon high land/);
});

test('Monday Week II Lauds maps the appointed Sirach canticle to the Douay numbering',()=>{
 const refs='Sirach 36:1-5|Sirach 36:10-13';
 const text=R.canticleText(refs);
 assert.equal(text?.officeRef,'Sirach 36:1–5, 10–13');
 assert.equal(text.ref,'Sirach 36:1–7, 13–16');
 assert.equal(text.paragraphs.length,11);
 assert.match(text.paragraphs[0],/^Have mercy upon us, O God of all/);
 assert.equal(text.paragraphs[7],'Gather together all the tribes of Jacob: and thou shalt inherit them as from the beginning.');
 assert.match(text.paragraphs[10],/thy people with thy glory\.$/);
 const html=H.modern(L,date('2027-01-04'),'L',us);
 assert.match(html,/Canticle · Sirach 36:1–5, 10–13/);
 assert.match(html,/Elizabeth Ann Seton/);
 assert.doesNotMatch(html,/data-ref="Sirach 36|Crush the head of the princes|Raise up indignation/);
});

test('Saint John Neumann keeps his memorial and the verified Tuesday Vespers hymn',()=>{
 const d=date('2027-01-05');
 const html=H.modern(L,d,'V',us);
 assert.match(html,/Saint John Neumann/);
 assert.match(html,/The Lamb that was slain is worthy/);
 assert.ok(!html.includes(`data-ref="${redemptionRef}"`));
});

test('Week III Monday Lauds includes the four appointed Isaiah 2 verses without a network request',()=>{
 const iso=date('2026-12-14');
 const plan=H.modernPsalmody(L,iso,'L',us);
 assert.equal(plan.pw,3);
 assert.equal(plan.items[1],'b:Canticle · Isaiah 2|Isaiah 2:2-5');
 const html=H.modern(L,iso,'L',us);
 const section=html.match(/Canticle · Isaiah 2:2–5<\/div>(.+?)<div class="muted" style="margin-top:6px">/)?.[1];
 assert.ok(section,'exact appointed canticle and its body should render');
 assert.match(section,/Douay–Rheims \(1899 American Edition\)/);
 assert.equal([...section.matchAll(/<p>[^<]+<\/p>/g)].length,4);
 assert.match(section,/swords into ploughshares/i);
 assert.doesNotMatch(html,/data-ref="Isaiah 2:2-5"/);
 const next=H.modern(L,date('2026-12-21'),'L',us);
 assert.match(next,/Canticle · Isaiah 42/);
 assert.doesNotMatch(next,/Canticle · Isaiah 2:2–5/);
});

test('Wednesday Week III Lauds renders all four appointed Isaiah 33 verses offline',()=>{
 const refs='Isaiah 33:13-16';
 for(const day of ['2026-12-16','2027-01-27']){
  const iso=date(day),plan=H.modernPsalmody(L,iso,'L',us);
  assert.equal(plan.pw,3,day);
  assert.ok(plan.items[1].endsWith('|'+refs),day);
  const html=H.modern(L,iso,'L',us);
  const section=html.match(/Canticle · Isaiah 33:13–16<\/div>(.+?)<div class="muted" style="margin-top:6px">/)?.[1];
  assert.ok(section,day);
  assert.match(section,/Douay–Rheims \(1899 American Edition\)/);
  assert.equal([...section.matchAll(/<p>[^<]+<\/p>/g)].length,4);
  assert.match(section,/Hear, you that are far off/);
  assert.match(section,/his waters are sure\.<\/p>/);
  assert.doesNotMatch(html,/data-ref="Isaiah 33:13-16"|His eyes shall see the king in his beauty/);
 }
 assert.doesNotMatch(H.modern(L,date('2026-12-17'),'L',us),/Canticle · Isaiah 33/);
});

test('Saturday Week IV Lauds renders all five verses of Ezekiel 36 without a Scripture fetch',()=>{
 const ref='Ezekiel 36:24-28';
 const saturday=date('2027-02-06');
 const plan=H.modernPsalmody(L,saturday,'L',us);
 assert.equal(plan.pw,4);
 assert.equal(plan.items[1],`b:Canticle · Ezekiel 36|${ref}`);
 const text=R.canticleText(ref);
 assert.equal(text?.ref,'Ezekiel 36:24–28');
 assert.equal(text.paragraphs.length,5);
 assert.match(text.paragraphs[0],/^For I will take you from among the Gentiles/);
 assert.match(text.paragraphs[4],/and I will be your God\.$/);
 const html=H.modern(L,saturday,'L',us);
 assert.match(html,/Canticle · Ezekiel 36:24–28/);
 assert.match(html,/Douay–Rheims \(1899 American Edition\)/);
 assert.doesNotMatch(html,/data-ref="Ezekiel 36:24-28"/);
 assert.doesNotMatch(H.modern(L,date('2027-02-07'),'L',us),/Canticle · Ezekiel 36/);
});

test('Wednesday Week I Lauds bundles the two appointed Judith segments in order',()=>{
 const ref='Judith 16:2|Judith 16:15-19';
 const day=date('2027-01-13');
 const plan=H.modernPsalmody(L,day,'L',us);
 assert.equal(plan.pw,1);
 assert.ok(plan.items[1].endsWith('|'+ref));
 const html=H.modern(L,day,'L',us);
 assert.match(html,/Canticle · Judith 16:2–3a, 13–15/);
 assert.match(html,/Douay–Rheims \(1899 American Edition\) · Judith 16:2, 15–19/);
 assert.equal(R.canticleText(ref)?.paragraphs.length,6);
 assert.match(R.canticleText(ref).paragraphs[1],/^Let us sing a hymn/);
 assert.match(R.canticleText(ref).paragraphs[4],/the rocks shall melt as wax/);
 assert.doesNotMatch(html,/data-ref="Judith 16:/);
 assert.doesNotMatch(H.modern(L,date('2027-01-14'),'L',us),/Canticle · Judith 16/);
});

test('Tuesday Week III Lauds bundles only the appointed Isaiah 26 stanzas',()=>{
 const day=date('2027-01-26');
 const key='Isaiah 26:1-4|Isaiah 26:7-9|Isaiah 26:12';
 assert.equal(H.modernPsalmody(L,day,'L',us).items[1],'b:Canticle · Isaiah 26|'+key);
 const entry=R.canticleText(key);
 assert.equal(entry?.paragraphs.length,8);
 assert.match(entry.paragraphs[0],/^Sion the city of our strength/);
 assert.match(entry.paragraphs[4],/^The way of the just/);
 assert.match(entry.paragraphs[7],/^Lord, thou wilt give us peace/);
 assert.doesNotMatch(entry.paragraphs.join(' '),/In that day shall this canticle|Let us have pity on the wicked/);
 const html=H.modern(L,day,'L',us);
 assert.match(html,/Canticle · Isaiah 26:1–4, 7–9, 12/);
 assert.match(html,/Douay–Rheims \(1899 American Edition\) · Isaiah 26:1b–4, 7–9, 12/);
 assert.doesNotMatch(html,/data-ref="Isaiah 26:/);
 assert.match(H.modern(L,date('2027-01-27'),'L',us),/Canticle · Isaiah 33:13–16/);
});


test('Tobit Morning Prayer uses the two labeled Simpson selections offline',()=>{
 const one=R.canticleText('Tobit 13:1-8');
 const two=R.canticleText('Tobit 13:8-11|Tobit 13:13-15');
 assert.equal(R.canticleText('Tobit 13:1b-8'),one);
 assert.equal(one.paragraphs.length,8);
 assert.equal(two.paragraphs.length,7);
 assert.equal(one.paragraphs.at(-1),two.paragraphs[0]);
 assert.match(one.paragraphs[0],/^Blessed is God/);
 assert.match(two.paragraphs.at(-1),/^My soul doth bless the Lord the great King;$/);
 assert.doesNotMatch(two.paragraphs.join(' '),/Cursed shall|Jerusalem shall be builded again/);
 for(const [iso,expected] of [['2027-01-12',one],['2027-02-05',two],['2027-02-09',one]]){
  const html=H.modern(L,date(iso),'L',us);
  assert.ok(html.includes('Canticle · '+expected.officeRef),iso);
  assert.ok(html.includes('D. C. Simpson (1913 historical translation) · '+expected.ref),iso);
  assert.doesNotMatch(html,/data-ref="Tobit 13:/,iso);
 }
 assert.doesNotMatch(H.modern(L,date('2027-01-13'),'L',us),/D\. C\. Simpson/);
});

test('Lenten Sunday Evening Prayer II renders 1 Peter offline without changing neighboring offices',()=>{
 const ref='1 Peter 2:21-24';
 for(const iso of ['2027-02-14','2027-02-21','2027-02-28','2027-03-07','2027-03-14']){
  const d=date(iso);
  assert.equal(H.modernPsalmody(L,d,'V',us).items[2],`b:Canticle · 1 Peter 2|${ref}`);
  const html=H.modern(L,d,'V',us);
  assert.match(html,/Canticle · 1 Peter 2:21–24/);
  assert.match(html,/Douay–Rheims \(1899 American Edition\)/);
  assert.match(html,/Christ also suffered for us, leaving you an example/);
  assert.match(html,/by whose stripes you were healed\.<\/p>/);
  assert.doesNotMatch(html,/data-ref="1 Peter 2:21-24"|For unto this are you called|sheep going astray/);
 }
 for(const iso of ['2027-02-07','2027-02-13']){
  assert.doesNotMatch(H.modern(L,date(iso),'V',us),/Canticle · 1 Peter/);
 }
});

test('Sacred Heart Evening Prayer I bundles its appointed Redemption canticle',()=>{
 const first=date('2027-06-03'),second=date('2027-06-04');
 const plan=H.modernPsalmody(L,first,'V',us);
 assert.equal(plan.first,true);
 assert.equal(L.roman(plan.d,us).title,'The Most Sacred Heart of Jesus');
 const html=H.modern(L,first,'V',us);
 const stanza=html.match(/Canticle · Revelation 4:11; 5:9–10, 12<\/div>(.+?)<div class="muted" style="margin-top:6px">/)?.[1];
 assert.ok(stanza,'the canticle includes its bundled citation');
 assert.equal((stanza.match(/<p>/g)||[]).length,6);
 assert.match(stanza,/The Lamb that was slain is worthy/);
 assert.doesNotMatch(html,/data-ref="Revelation 4:11/);
 assert.doesNotMatch(H.modern(L,second,'V',us),/The Lamb that was slain is worthy/);
});

test('Christ the King Evening Prayer I bundles its appointed Redemption canticle',()=>{
 const first=date('2027-11-20'),second=date('2027-11-21');
 const plan=H.modernPsalmody(L,first,'V',us);
 assert.equal(plan.first,true);
 assert.equal(L.roman(plan.d,us).title,'Our Lord Jesus Christ, King of the Universe');
 const html=H.modern(L,first,'V',us);
 const stanza=html.match(/Canticle · Revelation 4:11; 5:9–10, 12<\/div>(.+?)<div class="muted" style="margin-top:6px">/)?.[1];
 assert.ok(stanza,'the canticle includes its bundled citation');
 assert.equal((stanza.match(/<p>/g)||[]).length,6);
 assert.match(stanza,/The Lamb that was slain is worthy/);
 assert.doesNotMatch(html,/data-ref="Revelation 4:11/);
 assert.doesNotMatch(H.modern(L,second,'V',us),/The Lamb that was slain is worthy/);
});

test('Holy Cross Vespers bundles the proper Redemption canticle when the feast is observed',()=>{
 for(const iso of ['2026-09-14','2027-09-14','2028-09-14']){
  const d=date(iso),plan=H.modernPsalmody(L,d,'V',us);
  assert.equal(plan.first,false,iso);
  assert.equal(L.roman(plan.d,us).title,'Exaltation of the Holy Cross');
  const html=H.modern(L,d,'V',us);
  const stanza=html.match(/Canticle · Revelation 4:11; 5:9–10, 12<\/div>(.+?)<div class="muted" style="margin-top:6px">/)?.[1];
  assert.ok(stanza,iso);
  assert.equal((stanza.match(/<p>/g)||[]).length,6);
  assert.match(stanza,/The Lamb that was slain is worthy/);
  assert.doesNotMatch(html,/data-ref="Revelation 4:11/);
 }
 assert.doesNotMatch(H.modern(L,date('2027-09-15'),'V',us),/The Lamb that was slain is worthy/);
});

test('Saint Lawrence Vespers bundles the proper Redemption canticle when the feast is observed',()=>{
 for(const iso of ['2026-08-10','2027-08-10','2028-08-10']){
  const d=date(iso),plan=H.modernPsalmody(L,d,'V',us);
  assert.equal(plan.first,false,iso);
  assert.equal(L.roman(plan.d,us).title,'Saint Lawrence, Deacon and Martyr');
  const html=H.modern(L,d,'V',us);
  const stanza=html.match(/Canticle · Revelation 4:11; 5:9–10, 12<\/div>(.+?)<div class="muted" style="margin-top:6px">/)?.[1];
  assert.ok(stanza,iso);
  assert.equal((stanza.match(/<p>/g)||[]).length,6);
  assert.match(stanza,/The Lamb that was slain is worthy/);
  assert.doesNotMatch(html,/data-ref="Revelation 4:11/);
 }
 assert.doesNotMatch(H.modern(L,date('2027-08-11'),'V',us),/The Lamb that was slain is worthy/);
});

test('Saint Justin keeps his memorial and Week I Tuesday psalmody offline in 2027',()=>{
 const d=date('2027-06-01'),plan=H.modernPsalmody(L,d,'V',us);
 assert.equal(plan.pw,1);
 assert.equal(plan.dow,2);
 assert.deepEqual(plan.items,['p19','p20(2-8,14)',`b:Canticle · Revelation 4–5|${redemptionRef}`]);
 assert.equal(L.roman(plan.d,us).title,'Saint Justin, Martyr');
 const html=H.modern(L,d,'V',us);
 const stanza=html.match(/Canticle · Revelation 4:11; 5:9–10, 12<\/div>(.+?)<div class="muted" style="margin-top:6px">/)?.[1];
 assert.ok(stanza);
 assert.equal((stanza.match(/<p>/g)||[]).length,6);
 assert.match(stanza,/The Lamb that was slain is worthy/);
 assert.doesNotMatch(html,/data-ref="Revelation 4:11/);
 assert.match(html,/Suddenly my soul caught fire/);
 const monday=H.modern(L,date('2026-06-01'),'V',us);
 assert.match(monday,/Canticle · Ephesians 1/);
 assert.doesNotMatch(monday,/The Lamb that was slain is worthy/);
});

test('Saint John of the Cross keeps the Week III Tuesday Redemption hymn offline in 2027',()=>{
 const d=date('2027-12-14'), plan=H.modernPsalmody(L,d,'V',us),html=H.modern(L,d,'V',us);
 assert.equal(plan.first,false);
 assert.equal(plan.pw,3);
 assert.equal(L.roman(plan.d,us).title,'Saint John of the Cross, Priest and Doctor');
 assert.deepEqual(plan.items.slice(0,2),['p124','p130']);
 const hymn=html.match(/Canticle · Revelation 4:11; 5:9–10, 12<\/div>(.+?)<div class="muted" style="margin-top:6px">/)?.[1];
 assert.equal((hymn?.match(/<p>/g)||[]).length,6);
 assert.doesNotMatch(html,/data-ref="Revelation 4:11/);
 assert.match(html,/O blessed doctor, Saint John/);
 const monday=H.modern(L,date('2026-12-14'),'V',us);
 assert.match(monday,/Canticle · Ephesians 1/);
 assert.doesNotMatch(monday,/The Lamb that was slain is worthy/);
});
