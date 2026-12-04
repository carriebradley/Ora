const {test}=require('node:test'),assert=require('node:assert/strict');
const B=require('../byzantine-office.js'),C=require('../content.js'),H=require('../hours.js');
test('both church companions use their own sources and complete daily-cycle guidance',()=>{
 for(const church of ['ukrainian','melkite']){
  const p=B.plan('morning',church,'2026-11-13','2026-04-05');
  assert.match(p.outlines[0],/3, 37, 62, 87, 102, 142/);
  assert.ok(p.sources.every(([,u])=>church==='melkite'?/melkite.org/.test(u):/eeparchy.com/.test(u)));
  assert.match(p.church,church==='melkite'?/Newton/:/Edmonton/);
 }
 assert.match(C.HOURS.byz.find(h=>h.hour==='compline').d,/Great Compline has a different order/);
 assert.equal(C.HOURS.byz.length,8);
});

test('the Edmonton Matins readers preserve the dated psalter, Gospel and prayer order',()=>{
 const daily=B.edmontonMatins('morning','ukrainian','2026-12-03',C.TEXTS);
 const sunday=B.edmontonMatins('morning','ukrainian','2026-12-06',C.TEXTS);
 assert.equal(daily.title,'Daily Matins');
 assert.equal(sunday.title,'Great Matins');
 assert.match(daily.source,/stjosaphat\.ab\.ca/);
 assert.match(sunday.source,/liturgy\.royaldoors\.net/);
 assert.deepEqual(daily.steps.filter(s=>s.type==='byzpsalms').map(s=>s.psalms),['3;37;62','87;102;142','50','148;149;150','89(14-16)','89(17)','91(2-3)']);
 assert.deepEqual(sunday.steps.filter(s=>s.type==='byzpsalms').map(s=>s.psalms),[
  '3;37;62','87;102;142','9;10;11;12;13;14;15;16','17;18;19;20;21;22;23','50','148;149(1-8)'
 ]);
 assert.deepEqual(sunday.steps.slice(4,9),daily.steps.slice(4,9));
 assert.equal(sunday.steps[9].title,'God the Lord · Tone 3');
 const openingPsalms=daily.steps.filter(s=>s.title.startsWith('The Six Psalms'));
 const psalmNumbers=openingPsalms.flatMap(s=>s.psalms.split(';'));
 const repeats=openingPsalms[0].repeatedVerses;
 assert.deepEqual(psalmNumbers.map(n=>repeats[n].length),[1,2,2,2,1,3]);
 assert.equal(repeats[3][0],H.modernPsalm('3(6)')[0].rows[0][2]);
 assert.equal(repeats[142][0],repeats[142][1]);
 for(const step of sunday.steps.filter(s=>s.type==='byzpsalms')){
  assert.equal(H.modernPsalm(step.psalms).length,step.psalms.split(';').length);
 }
 const gospel=sunday.steps.find(s=>s.title==='Matins Gospel · Luke 24:36–53');
 const gospelParagraphs=gospel.text.split('\n\n');
 assert.equal(gospelParagraphs[0],'A reading of the holy Gospel according to Luke.');
 assert.equal(gospelParagraphs[1],'Glory be to You, O Lord, glory be to You!');
 assert.equal(gospelParagraphs.at(-1),gospelParagraphs[1]);
 assert.equal(gospelParagraphs.slice(2,-1).length,18);
 assert.match(gospel.credit,/1582/);
 const order=sunday.steps.map(s=>s.title);
 assert.ok(order.indexOf('Second appointed psalter reading')<order.indexOf(gospel.title));
 assert.ok(order.indexOf(gospel.title)<order.indexOf('Psalm of repentance'));
 const canon=sunday.steps.slice(order.indexOf('Lytia Litany · reader’s responses')+1,order.indexOf('The Praises'));
 assert.deepEqual(canon.map(s=>s.title),[
  'Resurrection Canon · Tone 3 · Ode 1','Ode 3','Ode 4','Ode 5','Ode 6','Kontakion','Ikos',
  'Ode 7','Ode 8','Magnificat','Ode 9','Small Litany · after Ode 9','Holy is the Lord','Hymn of Light'
 ]);
 assert.ok(canon.every(s=>s.type==='prayer'));
 assert.deepEqual(canon.map(s=>s.text.split('\n\n').length),[8,8,8,8,8,1,1,7,8,12,8,2,6,5]);
 assert.match(canon[0].credit,/Royal Doors/);
 assert.match(canon[2].text,/conversed with death for the sake of/);
 const magnificat=canon.find(s=>s.title==='Magnificat');
 assert.match(magnificat.credit,/1582.*Shann/);
 assert.deepEqual(magnificat.text.split('\n\n').filter((_,i)=>i%2===1),Array(6).fill(B.fixed.moreHonourable));
 assert.match(canon.at(-1).text,/Nicholas/);
 assert.equal(daily.steps.some(s=>s.title.startsWith('Matins Gospel')),false);
 assert.equal(daily.steps.some(s=>s.title==='Ode 9'&&s.type==='prayer'),false);
 assert.equal(B.edmontonMatins('morning','melkite','2026-12-03',C.TEXTS),null);
 assert.equal(B.edmontonMatins('morning','melkite','2026-12-06',C.TEXTS),null);
 assert.equal(B.edmontonMatins('evening','ukrainian','2026-12-06',C.TEXTS),null);
 assert.equal(B.edmontonMatins('morning','ukrainian','2026-12-09',C.TEXTS),null);
 assert.equal(B.edmontonMatins('morning','ukrainian','2027-12-06',C.TEXTS),null);
});
test('Selected December weekdays use the cathedral order and their own Edmonton troparia',()=>{
 const archive=require('../ukrainian-propers.json').days;
 for(const [date,saint,tone,weekday,firstLine] of [
  ['2026-12-07','St. Ambrose',4,'Monday','Archangels and angels'],
  ['2026-12-08','St. Patapius',8,'Tuesday','Glorious prophet and forerunner'],
  ['2026-12-10','the Holy Martyrs Menas, Hermogenes, and Eugraphus',1,'Thursday','Apostles of the Savior'],
  ['2026-12-11','St. Daniel the Stylite',1,'Friday','Rejoice, most holy Cross'],
  ['2026-12-14','the Holy Martyrs Thyrsus, Leucius, Philemon, Apollonius, and Callinicus',1,'Monday','Archangels and angels'],
  ['2026-12-16','Prophet Haggai',2,'Wednesday','In faith we sing of the divine Cross'],
  ['2026-12-18','the Holy Martyr Sebastian and his companions',1,'Friday','Rejoice, most holy Cross']
 ]){
  const matins=B.edmontonMatins('morning','ukrainian',date,C.TEXTS);
  assert.equal(matins.title,'Daily Matins');
  const troparion=matins.steps.find(s=>s.title===`Troparion of ${saint} · Tone ${tone}`);
  const proper=archive[date].groups.troparia[0].replace(/^Troparion, Tone \d+: /,'').replace(/\*\s*/g,' ');
  assert.deepEqual(troparion.text.split('\n\n'),[proper,proper]);
  assert.ok(matins.steps.find(s=>s.title===`Hymn of Light · ${weekday}`).text.startsWith(firstLine));
  assert.equal(matins.steps.find(s=>s.title===`Appointed Theotokion · Tone ${tone}`).type,'matinsgap');
  assert.equal(matins.steps.at(-1).title,'Reader’s dismissal');
  assert.equal(B.edmontonMatins('morning','melkite',date,C.TEXTS),null);
  assert.equal(B.edmontonMatins('evening','ukrainian',date,C.TEXTS),null);
 }
});
test('December 4 uses the cathedral order for two saints and the second saint’s tone for the Theotokion',()=>{
 const date='2026-12-04';
 const archive=require('../ukrainian-propers.json').days[date].groups.troparia;
 const {steps}=B.edmontonMatins('morning','ukrainian',date,C.TEXTS);
 const start=steps.findIndex(s=>s.title==='God the Lord');
 const [barbara,glory,john,now,theotokion]=steps.slice(start+1,start+6);
 const proper=index=>archive[index].replace(/^Troparion, Tone \d+: /,'').replace(/\*\s*/g,' ');
 assert.equal(barbara.title,'Troparion of St. Barbara · Tone 1');
 assert.deepEqual(barbara.text.split('\n\n'),[proper(0),proper(0)]);
 assert.equal(glory.text,'Glory to the Father, and to the Son, and to the Holy Spirit.');
 assert.equal(john.title,'Troparion of St. John of Damascus · Tone 8');
 assert.equal(john.text,proper(1));
 assert.equal(now.text,'Now and ever, and unto ages of ages. Amen.');
 assert.equal(theotokion.title,'Appointed Theotokion · Tone 8');
 assert.equal(theotokion.type,'matinsgap');
});

test('December 13 uses Edmonton’s seventh Resurrection Gospel without borrowing December 6 propers',()=>{
 const iso='2026-12-13';
 const {title,source,steps}=B.edmontonMatins('morning','ukrainian',iso,C.TEXTS);
 assert.match(title,/Holy Forefathers/);
 assert.match(source,/eeparchy\.com\/calendar/);
 const order=steps.map(s=>s.title);
 const gospel=order.indexOf('Matins Gospel · John 20:1–10');
 assert.deepEqual(order.slice(gospel-2,gospel+5),['Appointed prayers before the Gospel','Let everything that lives · Tone 4','Matins Gospel · John 20:1–10',
  'Hymn of Resurrection','Psalm of repentance','Appointed prayers after Psalm 50','Great Doxology']);
 const paragraphs=steps[gospel].text.split('\n\n');
 assert.equal(paragraphs[0],'A reading of the holy Gospel according to John.');
 assert.equal(paragraphs[1],paragraphs.at(-1));
 assert.equal(paragraphs.slice(2,-1).length,10);
 assert.match(paragraphs[2],/Mary Magdalen/);
 assert.match(paragraphs.at(-2),/departed again to their home/);
 assert.deepEqual(order.slice(order.indexOf('God the Lord · Tone 4'),gospel-2),['God the Lord · Tone 4',
  'Appointed opening hymns and psalter readings','Polyeleos · Psalms 134 and 135','Appointed Exaltation','Evlogitaria',
  'Small Litany · after the Evlogitaria']);
 assert.equal(steps.filter(s=>s.type==='matinsgap').length,5);
 assert.ok(steps.every(s=>!s.title.includes('Nicholas')&&!s.title.includes('Luke 24')));
 assert.equal(B.edmontonMatins('morning','melkite',iso,C.TEXTS),null);
 assert.equal(B.edmontonMatins('evening','ukrainian',iso,C.TEXTS),null);
});

test('December 20 distinguishes the Edmonton forefeast Gospel from the Holy Forefathers Gospel',()=>{
 const iso='2026-12-20';
 const {title,source,steps}=B.edmontonMatins('morning','ukrainian',iso,C.TEXTS);
 assert.match(title,/Sunday before the Nativity/);
 assert.match(source,/eeparchy\.com\/calendar\/2026-12-20/);
 const order=steps.map(s=>s.title);
 const index=order.indexOf('Matins Gospel · John 20:11–18');
 assert.equal(order[index-1],'Let everything that lives · Tone 5');
 const paragraphs=steps[index].text.split('\n\n');
 assert.equal(paragraphs.slice(2,-1).length,8);
 assert.match(paragraphs[2],/Mary stood at the sepulchre without, weeping/);
 assert.match(paragraphs.at(-2),/I have seen the Lord/);
 assert.equal(paragraphs[1],paragraphs.at(-1));
 assert.equal(steps.filter(s=>s.type==='matinsgap').length,4);
 assert.ok(order.every(t=>!/John 20:1–10|Exaltation|Polyeleos|Forefathers/.test(t)));
 assert.equal(B.edmontonMatins('morning','melkite',iso,C.TEXTS),null);
});

test('Christmas Matins uses the festal troparion and assigned Gospel in the reader’s order',()=>{
 const iso='2026-12-25';
 const {title,source,coverage,steps}=B.edmontonMatins('morning','ukrainian',iso,C.TEXTS);
 assert.equal(title,'Festal Matins · Nativity of Christ');
 assert.match(source,/stjosaphat\.ab\.ca\/.*Festal-Matins/);
 const order=steps.map(s=>s.title);
 const gospelIndex=order.indexOf('Matins Gospel · Matthew 1:18–25');
 assert.deepEqual(order.slice(gospelIndex-2,gospelIndex+2),[
  'Prokeimenon of the Nativity · Tone 4','Let everything that lives',
  'Matins Gospel · Matthew 1:18–25','Psalm of repentance'
 ]);
 const paragraphs=steps[gospelIndex].text.split('\n\n');
 assert.equal(paragraphs.slice(2,-1).length,8);
 assert.match(paragraphs[2],/his mother Mary was espoused to Joseph/);
 assert.match(paragraphs[7],/Emmanuel, which being interpreted is, God with us/);
 assert.equal(paragraphs[1],paragraphs.at(-1));
 const troparia=steps.filter(s=>s.title==='Troparion of the Nativity · Tone 4');
 const hymn=B.feastTroparia['12-25'].text;
 assert.deepEqual(troparia.map(s=>s.text.split('\n\n')),[[hymn,hymn,B.fixed.glory,hymn],[hymn]]);
 assert.equal(order[order.indexOf('Trisagion Hymn')+1],troparia[1].title);
 assert.equal(order.at(-1),'Reader’s dismissal');
 assert.deepEqual(order.filter(t=>t.startsWith('First Nativity Canon · Ode ')),
  [1,3,4,5,6,7,8,9].map(n=>'First Nativity Canon · Ode '+n));
 const verseIndex=order.indexOf('Verse before the Nativity sticheron');
 assert.equal(steps[verseIndex].psalms,'50(3)');
 assert.equal(order[verseIndex+1],'Sticheron after Psalm 50 · Tone 6');
 const odeThree=order.indexOf('First Nativity Canon · Ode 3');
 assert.deepEqual(order.slice(odeThree+1,odeThree+3),['Small Litany · after Ode 3','Hypakoe of the Nativity · Tone 8']);
 const odeSix=order.indexOf('First Nativity Canon · Ode 6');
 assert.deepEqual(order.slice(odeSix+1,odeSix+4),['Small Litany · after Ode 6','Kontakion of the Nativity · Tone 3','Ikos of the Nativity']);
 const odes=steps.filter(s=>s.title.startsWith('First Nativity Canon · Ode ')).map(s=>s.text.split('\n\n'));
 assert.deepEqual(odes.map(verses=>verses.length),[8,8,8,6,6,8,9,10]);
 assert.ok(odes.slice(0,-1).every(verses=>verses[0]===verses.at(-1)));
 assert.match(odes[6].at(-2),/^We praise, bless and worship/);
 assert.match(odes[7][0],/^Magnify, O my soul, the Virgin/);
 assert.equal(odes[7][0],odes[7].at(-2));
 assert.equal(odes[7][1],odes[7].at(-1));
 assert.match(odes[7][7],/returned to their country/);
 assert.equal(steps.some(s=>s.type==='matinsgap'),false);
 assert.match(coverage,/omitting the two Psalter readings and their litanies/);
 assert.match(coverage,/Second Nativity Canon is not yet available/);
 assert.deepEqual(order.slice(order.indexOf(troparia[0].title)+1,order.indexOf(troparia[0].title)+4),[
  'First sessional hymn · Tone 1','Second sessional hymn · Tone 3','Polyeleos · Psalms 134 and 135'
 ]);
 assert.doesNotMatch(order.join('\n'),/Hymn of Resurrection|Evlogitaria|Magnificat|Matthew 2:/);
 assert.equal(B.edmontonMatins('morning','melkite',iso,C.TEXTS),null);
 assert.equal(B.edmontonMatins('evening','ukrainian',iso,C.TEXTS),null);
});

test('Christmas Matins interleaves its festal verses and repeats the Hymn of Light three times',()=>{
 const {steps}=B.edmontonMatins('morning','ukrainian','2026-12-25',C.TEXTS);
 const titles=steps.map(s=>s.title);
 const exaltation=steps[titles.indexOf('Exaltation of the Nativity')].text.split('\n\n');
 assert.equal(exaltation.filter(verse=>verse===exaltation[0]).length,6);
 assert.match(exaltation[7],/this day have I begotten thee/);
 const refrains=steps[titles.indexOf('Nativity refrains after Psalm 50 · Tone 2')].text.split('\n\n');
 assert.match(refrains[1],/born of the Virgin/);
 assert.match(refrains[3],/born in Bethlehem/);
 const lightIndex=titles.indexOf('Hymn of Light · Nativity');
 assert.equal(titles[lightIndex-1],'Small Litany · after Ode 9');
 const light=steps[lightIndex].text.split('\n\n');
 assert.equal(light.length,3);
 assert.equal(new Set(light).size,1);
 assert.match(light[0],/shadow and darkness/);
 const praises=steps.slice(lightIndex+1,titles.indexOf('Great Doxology'));
 assert.equal(praises[0].title,'Opening of the Praises · Tone 4');
 assert.equal(praises[0].text.match(/For to thee is due a song, O God\./g)?.length,2);
 assert.deepEqual(praises.filter(s=>s.type==='byzpsalms').map(s=>s.psalms),[
  '148(3-14);149;150(1)','150(2)','150(3)','150(4)','150(5-6)'
 ]);
 assert.deepEqual(praises.map(s=>s.type),[
  'prayer','byzpsalms','byzpsalms','prayer','byzpsalms','prayer','byzpsalms','prayer','byzpsalms','prayer','prayer','prayer'
 ]);
});

test('the Sunday after Christmas uses the ninth Resurrection Gospel in tone six',()=>{
 const iso='2026-12-27';
 const {title,source,coverage,steps}=B.edmontonMatins('morning','ukrainian',iso,C.TEXTS);
 assert.equal(title,'Great Matins · Sunday after the Nativity of Christ');
 assert.match(source,/eeparchy\.com\/calendar\/2026-12-27/);
 assert.match(coverage,/Edmonton’s Tone 6 and ninth Resurrection Gospel[\s\S]*Tone 5 and the eighth Gospel/);
 assert.match(coverage,/separate Theotokos canon and the appointed Nativity troparia are pending verification/);
 assert.ok(steps.every(step=>step.type!=='matinsgap'));
 const gospelIndex=steps.findIndex(s=>s.title==='Matins Gospel · John 20:19–31');
 const psalmIndex=steps.findIndex(s=>s.title==='Psalm 118 · Blessed are the undefiled');
 const openingIndex=steps.findIndex(s=>s.title==='God the Lord · Tone 6');
 assert.deepEqual(steps.slice(openingIndex+1,psalmIndex).map(s=>s.title),[
  'Resurrection troparion · Tone 6','Glory · Troparion of the relatives of the Lord · Tone 2',
  'Now · Troparion of the Nativity · Tone 4','First Psalter reading · Kathisma 2','Sessional hymn 1 · Tone 6',
  'Second Psalter reading · Kathisma 3','Sessional hymn 2 · Tone 6'
 ]);
 const readings=steps.slice(openingIndex,psalmIndex).filter(step=>step.type==='byzpsalms');
 assert.deepEqual(readings.map(step=>H.modernPsalm(step.psalms).map(psalm=>Number(psalm.n))),[
  [9,10,11,12,13,14,15,16],[17,18,19,20,21,22,23]
 ]);
 assert.deepEqual(steps[openingIndex+1].text.split('\n\n'),Array(2).fill(B.resurrection[6].text));
 assert.match(steps[openingIndex+2].text,/^Glory[\s\S]*Tell David/);
 assert.match(steps[openingIndex+3].text,/^Now[\s\S]*Dayspring from on high/);
 assert.equal(steps[psalmIndex].psalms,'118');
 assert.equal(H.modernPsalm('118')[0].rows.length,176);
 assert.deepEqual(steps.slice(psalmIndex+1,gospelIndex).map(s=>s.title),[
  'Evlogitaria','Small Litany · after the Evlogitaria','Hypakoe · Tone 6',
  'Hymn of Ascent · Tone 6 · Antiphon 1','Hymn of Ascent · Tone 6 · Antiphon 2',
  'Hymn of Ascent · Tone 6 · Antiphon 3','Prokeimenon · Tone 6','Let everything that lives · Tone 6'
 ]);
 assert.match(steps[gospelIndex-2].text,/stir up thy strength[\s\S]*leadest Joseph like a flock/);
 assert.equal(steps[gospelIndex-1].title,'Let everything that lives · Tone 6');
 assert.equal(steps[gospelIndex+1].title,'Hymn of Resurrection');
 const paragraphs=steps[gospelIndex].text.split('\n\n');
 assert.equal(paragraphs.slice(2,-1).length,13);
 assert.match(paragraphs[2],/the doors were shut/);
 assert.match(paragraphs[11],/My Lord, and my God/);
 assert.match(paragraphs.at(-2),/you may have life in his name/);
 const titles=steps.map(s=>s.title);
 const lightIndex=titles.indexOf('Hymn of Light · Ninth Resurrection Gospel');
 assert.deepEqual(titles.slice(lightIndex-1,lightIndex+3),[
  'Holy is the Lord','Hymn of Light · Ninth Resurrection Gospel','Glory · Hymn of Light of the relatives of the Lord',
  'Now · Hymn of Light of the Nativity'
 ]);
 assert.match(steps[lightIndex].text,/Though the doors were shut[\s\S]*Eight days later you showed Thomas/);
 assert.deepEqual(titles.slice(lightIndex-7,lightIndex),[
  'Magnificat','Tone 6 Resurrection canon · Ode 9','Trinity hymn of the Resurrection canon · Ode 9',
  'Canon of the relatives of the Lord · Ode 9','Nativity katavasia · Ode 9',
  'Small Litany · after Ode 9','Holy is the Lord'
 ]);
 const canon=steps.filter(step=>step.title.startsWith('Canon of the relatives of the Lord · Ode '));
 assert.deepEqual(canon.map(step=>Number(step.title.at(-1))),[1,3,4,5,6,7,8,9]);
 const resurrectionOpenings=[/Israel, passing/,/O Lord, my God/,/Christ is my Might/,/Shine, I pray thee/,
  /Beholding the sea of life/,/As the Angel/,/In the flame/,/Man cannot look on God/];
 for(const ode of canon){
  const number=Number(ode.title.at(-1));
  const [resurrection,closing]=steps.slice(steps.indexOf(ode)-2,steps.indexOf(ode));
  assert.equal(resurrection.title,'Tone 6 Resurrection canon · Ode '+number);
  assert.match(resurrection.credit,/Shann.*Lviv Octoechos/);
  const [irmos,refrain,first,repeated,second]=resurrection.text.split('\n\n');
  assert.equal(resurrection.text.split('\n\n').length,5);
  assert.match(irmos,resurrectionOpenings[canon.indexOf(ode)]);
  assert.equal(refrain,'Glory to thy holy Resurrection, O Lord.');
  assert.equal(repeated,refrain);
  assert.ok(first&&second);
  assert.equal(closing.title,(number<7?'Theotokion':'Trinity hymn')+' of the Resurrection canon · Ode '+number);
  assert.equal(closing.text.split('\n\n')[0],number<7?'Most holy Theotokos, save us.':'Most holy Trinity, our God, glory to you.');
  assert.match(closing.credit,number===7||number===8?/Ora English rendering.*Lviv Octoechos/:/Shann.*Lviv Octoechos/);
  assert.match(ode.credit,/Pochaiv December Menaion \(1761\)/);
  assert.equal(ode.text.split('\n\n').length,8);
  assert.equal(steps[steps.indexOf(ode)+1].title,'Nativity katavasia · Ode '+ode.title.at(-1));
 }
 const odeOne=steps[titles.indexOf('Tone 6 Resurrection canon · Ode 1')];
 assert.match(odeOne.text,/stretch forth thine hands[\s\S]*Death, as a bidden servant/);
 assert.doesNotMatch(odeOne.text,/Pilate/);
 assert.match(steps[titles.indexOf('Trinity hymn of the Resurrection canon · Ode 8')].text,/one nature of the Trinity/);
 const odeThree=titles.indexOf('Nativity katavasia · Ode 3');
 assert.deepEqual(titles.slice(odeThree+1,odeThree+5),[
  'Small Litany · after Ode 3','Kontakion of the Nativity · Tone 3','Ikos of the Nativity','Sessional hymns · after Ode 3'
 ]);
 const odeSix=titles.indexOf('Nativity katavasia · Ode 6');
 assert.deepEqual(titles.slice(odeSix+1,odeSix+4),[
  'Small Litany · after Ode 6','Kontakion of the relatives of the Lord · Tone 3','Ikos of the relatives of the Lord'
 ]);
 const odeEight=titles.indexOf('Nativity katavasia · Ode 8');
 assert.match(steps[odeEight-1].text,/Let us bless the Father[\s\S]*Christ the King was born for us/);
 assert.match(steps[odeEight].text,/We praise, bless and worship the Lord/);
 const praiseIndex=titles.indexOf('Opening of the Praises · Tone 6');
 const praises=steps.slice(praiseIndex,titles.indexOf('Great Doxology'));
 assert.deepEqual(praises.filter(s=>s.type==='byzpsalms').map(s=>s.psalms),[
  '148(3-14);149(1-8)','149(9)','150(1)','150(2)','150(3)','150(4)','150(5-6)','109(1)'
 ]);
 assert.deepEqual(praises.filter(s=>/^(Resurrection|Nativity) sticheron/.test(s.title)).map(s=>s.title),
  [...[1,2,3,4].map(n=>'Resurrection sticheron '+n+' · Tone 6'),...[1,2,3,4].map(n=>'Nativity sticheron '+n+' · Tone 4')]);
 assert.equal(praises[praises.findIndex(s=>s.title==='Nativity sticheron 3 · Tone 4')-1].title,'Festal verse · Psalm 109:3–4');
 assert.match(praises.at(-2).text,/wonders that Joel foresaw/);
 assert.match(praises.at(-1).text,/All-blessed are you/);
 assert.deepEqual(titles.slice(gospelIndex+2,gospelIndex+5),[
  'Psalm of repentance','Verses at Psalm 50 · Tone 6','Lytia Litany · reader’s responses'
 ]);
 const closing=steps[titles.indexOf('Trisagion Hymn')+1];
 assert.equal(closing.title,'Sunday closing troparion');
 assert.match(closing.text,/burst the bonds of hades/);
 assert.ok(titles.every(title=>!title.startsWith('Polyeleos')));
 assert.equal(B.edmontonMatins('morning','melkite',iso,C.TEXTS),null);
});

test('December 6 interleaves the appointed Praises verses and preserves reader-service repetitions',()=>{
 const {steps}=B.edmontonMatins('morning','ukrainian','2026-12-06',C.TEXTS);
 const order=steps.map(step=>step.title);
 assert.equal(steps.some(step=>step.type==='matinsgap'),false);
 assert.ok(order.indexOf('God the Lord · Tone 3')<order.indexOf('Troparion of St. Nicholas · Tone 4'));
 assert.ok(order.indexOf('First Sessional Hymn · Tone 3')<order.indexOf('Second appointed psalter reading'));
 assert.ok(order.indexOf('Second Sessional Hymn · Tone 3')<order.indexOf('Polyeleos · Psalms 134 and 135'));
 assert.ok(order.indexOf('Let everything that lives · Tone 3')<order.indexOf('Matins Gospel · Luke 24:36–53'));
 assert.deepEqual(order.slice(order.indexOf('Matins Gospel · Luke 24:36–53')+1,order.indexOf('Resurrection Canon · Tone 3 · Ode 1')),
  ['Hymn of Resurrection','Psalm of repentance','Verses at Psalm 50 · Tone 6','Lytia Litany · reader’s responses']);
 const split=title=>steps.find(step=>step.title===title).text.split('\n\n');
 assert.deepEqual(order.slice(order.indexOf('Evlogitaria')+1,order.indexOf('Hypakoe · Tone 3')),
  ['Small Litany · after the Evlogitaria']);
 for(const [title,count] of [['Small Litany · after the Evlogitaria',3],['Lytia Litany · reader’s responses',12],['Small Litany · after Ode 9',3]]){
  assert.deepEqual(split(title),[Array(count).fill('Lord, have mercy.').join(' '),B.fixed.glory]);
 }
 const troparion=split('Resurrection troparion · Tone 3');
 assert.equal(troparion.length,2);
 assert.equal(troparion[0],troparion[1]);
 const evlogitaria=split('Evlogitaria');
 assert.equal(evlogitaria.length,15);
 assert.ok(evlogitaria.slice(-3).every(line=>line===evlogitaria.at(-1)));
 const praise=steps.slice(order.indexOf('The Praises')+1,order.indexOf('Great Doxology'));
 assert.deepEqual(praise.map(s=>s.title),['Stichera of the Praises · Tone 3','Stichera of the Praises · Tone 1','Stichera of the Praises · Tone 5','Glory · Tone 6','Now · Tone 2']);
 assert.deepEqual(praise.map(s=>s.text.split('\n\n').length),[8,6,2,2,2]);
 assert.match(split('Stichera of the Praises · Tone 1').at(-2),/^Precious in the eyes/);
 assert.match(split('Stichera of the Praises · Tone 5')[0],/^Your priests/);
 assert.deepEqual(order.slice(-7),['Great Doxology','Trisagion Hymn','Closing troparion · Tone 2','Lord, have mercy · 40 times',
  'More honourable than the Cherubim','Glory and now · final prayers','Reader’s dismissal']);
 const trisagion=split('Trisagion Hymn');
 assert.equal(trisagion.length,5);
 assert.equal(trisagion.filter(line=>line===trisagion[0]).length,4);
 assert.equal((split('Lord, have mercy · 40 times').join(' ').match(/Lord, have mercy\./g)||[]).length,40);
 const daily=B.edmontonMatins('morning','ukrainian','2026-12-03',C.TEXTS).steps;
 assert.equal(daily.find(s=>s.title==='Small Doxology').text.split('\n\n').length,12);
 assert.equal(daily.some(s=>s.title==='Great Doxology'),false);
 assert.deepEqual(daily.slice(daily.findIndex(s=>s.title==='Small Doxology')).map(s=>s.title),[
  'Small Doxology','Vouchsafe, O Lord','Lord, have mercy · 12 times',
  'Appointed aposticha · first hymn','Aposticha verses · Psalm 89:14–16','Appointed aposticha · second hymn',
  'Aposticha verse · Psalm 89:17','Appointed aposticha · third hymn','Aposticha · Glory and now','Appointed aposticha · final hymn','Psalm 91:2–3',
  'Trisagion Prayers','Our Father','Appointed closing troparia','Lord, have mercy · 40 times',
  'More honourable than the Cherubim','Glory and now · final prayers','Reader’s dismissal'
 ]);
 assert.match(daily.find(s=>s.title==='Vouchsafe, O Lord').text,/this day without sin/);
 assert.doesNotMatch(daily.find(s=>s.title==='Vouchsafe, O Lord').text,/this evening/);
 for(const n of [12,40]){
  const step=daily.find(s=>s.title===`Lord, have mercy · ${n} times`);
  assert.equal((step.text.match(/Lord, have mercy\./g)||[]).length,n);
 }
 assert.equal(H.modernPsalm('91(2-3)')[0].rows.length,2);
 const missingAposticha=daily.filter(s=>s.title.startsWith('Appointed aposticha'));
 assert.equal(missingAposticha.length,4);
 assert.ok(missingAposticha.every(s=>s.type==='matinsgap'));
 for(const [ref,expected] of [['89(14-16)',[14,15,16]],['89(17)',[17]]]){
  const rows=H.modernPsalm(ref)[0].rows;
  assert.deepEqual([...new Set(rows.map(r=>Number(r[0])))],expected);
  assert.ok(rows.every(r=>r[2].trim().length));
 }
 assert.equal(daily.find(s=>s.title==='Aposticha · Glory and now').text,B.fixed.glory);
 assert.equal(daily.find(s=>s.title==='Appointed closing troparia').type,'matinsgap');
 const finalFormula=C.TEXTS.dismissal.replace('have mercy on us and save us.','have mercy on us.');
 assert.equal(daily.find(s=>s.title==='Reader’s opening').text,finalFormula);
 assert.ok(daily.find(s=>s.title==='Our Father').text.endsWith(finalFormula));
 assert.equal(daily.at(-3).text,B.fixed.moreHonourable);
 assert.equal(daily.at(-2).text,B.fixed.glory+'\n\n'+Array(3).fill('Lord, have mercy.').join(' '));
 assert.equal(daily.at(-1).text,finalFormula);
 assert.doesNotMatch(daily.at(-1).text,/and save us/);
 assert.deepEqual(steps.slice(-4),daily.slice(-4));
 assert.equal(steps.find(s=>s.title==='Reader’s opening').text,finalFormula);
});
test('weekday Matins preserves the reader opening and the order from Magnificat to Praises',()=>{
 const {steps}=B.edmontonMatins('morning','ukrainian','2026-12-03',C.TEXTS);
 const order=steps.map(s=>s.title);
 assert.deepEqual(order.slice(order.indexOf('Opening verses')+1,order.indexOf('Psalm of repentance')),[
  'The Six Psalms · First group','Between the two groups of psalms','The Six Psalms · Second group',
  'Conclusion of the Six Psalms','Great Litany · reader’s responses','God the Lord','Troparion of Prophet Zephaniah · Tone 2','Glory and now','Appointed Theotokion · Tone 2',
  'First psalter reading and sessional hymn','Second psalter reading and sessional hymn'
 ]);
 const find=title=>steps.find(s=>s.title===title);
 assert.equal((find('Great Litany · reader’s responses').text.match(/Lord, have mercy\./g)||[]).length,12);
 assert.equal((find('Conclusion of the Six Psalms').text.match(/Alleluia, alleluia, alleluia/g)||[]).length,3);
 const [openingGlory,alleluias,mercy,closingGlory]=find('Between the two groups of psalms').text.split('\n\n');
 assert.equal(openingGlory,B.fixed.glory);
 assert.equal(alleluias.split('\n').filter(line=>line==='Alleluia, alleluia, alleluia, glory to Thee, O God.').length,3);
 assert.equal(mercy,'Lord, have mercy. Lord, have mercy. Lord, have mercy.');
 assert.equal(closingGlory,B.fixed.glory);
 const refrain=find('God the Lord').text.split('\n\n');
 assert.equal(refrain.length,9);
 assert.deepEqual(refrain.filter((_,i)=>i%2===0),Array(5).fill(refrain[0]));
 const mag=find('Magnificat').text.split('\n\n');
 assert.equal(mag.length,12);
 assert.deepEqual(mag.filter((_,i)=>i%2===1),Array(6).fill(B.fixed.moreHonourable));
 const troparion=find('Troparion of Prophet Zephaniah · Tone 2');
 const dated=require('../ukrainian-propers.json').days['2026-12-03'];
 assert.equal(dated.church,'ukrainian');
 const sourceHymn=dated.groups.troparia.find(t=>t.startsWith('Troparion, Tone 2:')).replace(/^Troparion, Tone 2:\s*/,'').replace(/\*\s*/g,' ').trim();
 assert.deepEqual(troparion.text.split('\n\n'),Array(2).fill(sourceHymn));
 assert.match(troparion.credit,/Edmonton.*Divine Liturgy.*Daily Matins/);
 assert.equal(find('Appointed Theotokion · Tone 2').type,'matinsgap');
 assert.equal(find('Ode 9').type,'matinsgap');
 assert.deepEqual(order.slice(order.indexOf('Magnificat'),order.indexOf('The Praises')+1),[
  'Magnificat','Ode 9','It is Truly Right','Small Litany · reader’s responses','Hymn of Light · Thursday','The Praises'
 ]);
 assert.equal(find('It is Truly Right').text,B.fixed.worthy);
 assert.equal(find('Small Litany · reader’s responses').text,'Lord, have mercy. Lord, have mercy. Lord, have mercy.\n\n'+B.fixed.glory);
 const light=find('Hymn of Light · Thursday');
 const [apostles,doxology,theotokion]=light.text.split('\n\n');
 assert.match(apostles,/^Apostles of the Savior.*Holy Trinity\.$/);
 assert.equal(doxology,B.fixed.glory);
 assert.match(theotokion,/^All-pure Virgin.*Nicholas.*placed our hope\.$/);
 assert.match(light.credit,/Ora English rendering.*St\. Josaphat Cathedral/);
 assert.equal(order.includes('Resurrection troparion · Tone 3'),false);
 assert.equal(order.includes('Troparion of St. Nicholas · Tone 4'),false);
});
test('Paschal opening and Heavenly King follow the Pascha to Pentecost boundaries',()=>{
 const p=day=>B.plan('morning','melkite',day,'2026-04-05');
 assert.equal(p('2026-04-04').heavenlyKing,true);
 assert.equal(p('2026-04-05').paschal,true);assert.equal(p('2026-04-11').brightWeek,true);
 assert.equal(p('2026-04-12').brightWeek,false);
 assert.equal(p('2026-05-13').paschal,true);assert.equal(p('2026-05-14').paschal,false);
 assert.equal(p('2026-05-23').heavenlyKing,false);assert.equal(p('2026-05-24').heavenlyKing,true);
});
test('private companions use a reader opening and Small Compline psalms instead of Simeon',()=>{
 for(const flow of Object.values(C.FLOWS.byz)){
  assert.equal(flow[0].title,'Sign of the Cross');assert.equal(flow[1].title,'Reader’s opening');
  for(const s of flow.filter(s=>s.type==='byzpsalms'))for(const n of s.psalms.split(';'))assert.ok(H.modernPsalm(n)[0]?.rows.length);
 }
 assert.equal(C.FLOWS.byz.night.some(s=>s.title==='Song of Simeon'),false);
 assert.equal(C.FLOWS.byz.night.find(s=>s.type==='byzpsalms').psalms,'50;69;142');
});


test('fixed Compline additions preserve the Byzantine Creed and source provenance',()=>{
 assert.equal(B.fixedSource.rights,'public-domain');assert.match(B.fixedSource.translation,/1891/);
 assert.match(B.fixed.creed,/who proceedeth from the Father/);assert.doesNotMatch(B.fixed.creed,/proceedeth from the Father and the Son/);
 assert.match(B.fixed.doxology,/Every evening will I bless thee/);
 assert.match(B.fixed.prayerHours,/Sanctify our souls/);
 assert.deepEqual(C.FLOWS.byz.night.filter(s=>s.type==='byzfixed').map(s=>s.key),['comeWorship','doxology','creed','worthy','prayerHours','glory','moreHonourable','motherOfGod','beforeSleep','mostGlorious','trinityProtection']);
});
test('expanded companions preserve the order of fixed prayers and psalm groups',()=>{
 const night=C.FLOWS.byz.night.map(s=>s.key||s.title),v=C.FLOWS.byz.evening;
 assert.ok(night.indexOf('creed')<night.indexOf('worthy'));
 assert.ok(night.indexOf('worthy')<night.indexOf('prayerHours'));
 assert.ok(night.indexOf('motherOfGod')<night.indexOf('beforeSleep'));
 assert.match(B.fixed.motherOfGod,/^O thou Virgin/);assert.match(B.fixed.beforeSleep,/^And grant unto us/);
 assert.match(B.fixed.vespersVouchsafe,/despise not thou the works of thine own hands/);
 assert.equal(v.find(s=>s.title==='Lord, I have cried').psalms,'140;141;129;116');
 assert.ok(v.findIndex(s=>s.title==='Song of Simeon')<v.findIndex(s=>s.title==='Other appointed troparia · service book'));
});
test('Resurrection hymns use the verified Sunday tone, including Saturday Vespers',()=>{
 const d={tone:8,pascha:'2026-04-05',title:'Sunday'};
 assert.equal(B.resurrectionFor('morning','2026-11-15',d,true).text,B.resurrection['8'].text);
 assert.equal(B.resurrectionFor('evening','2026-11-14',d,true).date,'2026-11-15');
 for(const [kind,date,verified]of [['evening','2026-11-15',true],['morning','2026-11-14',true],['night','2026-11-15',true],['morning','2026-11-15',false],['morning','2026-04-05',true],['morning','2026-05-24',true]])assert.equal(B.resurrectionFor(kind,date,d,verified),null);
 assert.equal(Object.keys(B.resurrection).length,8);
 for(const h of Object.values(B.resurrection)){assert.ok(h.text.length>150);assert.doesNotMatch(h.text,/【|‚Ä|\ufffd/);}
});

test('upcoming great-feast troparia follow the feast and its preceding Vespers',()=>{
 const day={tone:8,pascha:'2026-04-05',title:'Great Feast'};
 for(const [morning,eve,title]of [['2026-11-21','2026-11-20',/Entrance/],['2026-12-25','2026-12-24',/Nativity/]]){
  const a=B.troparionFor('morning',morning,day,true),b=B.troparionFor('evening',eve,day,true);
  assert.match(a.title,title);assert.equal(a.text,b.text);assert.equal(b.date,morning);
  assert.equal(B.troparionFor('morning',morning,day,false),null);
  assert.equal(B.troparionFor('night',morning,day,true),null);
  assert.ok(!B.troparionFor('evening',morning,day,true)?.title.match(title));
 }
});
