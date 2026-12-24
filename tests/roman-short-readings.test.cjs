const {test}=require('node:test'),assert=require('node:assert/strict');
const D=require('../roman-short-readings.js'),H=require('../hours.js'),L=require('../calendar.js');
test('appointed short readings have clean public-domain verse text and provenance',()=>{
 assert.equal(Object.keys(D.records).length,203);
 for(const [ref,r]of Object.entries(D.records)){
  assert.equal(r.officeRef,ref);assert.equal(r.rights,'public-domain');assert.ok(r.text.length>35,ref);
  assert.ok(r.source.length);for(const u of r.source)assert.match(u,/^https:\/\/(?:(?:www\.)?drbo\.org\/chapter\/\d{5}\.htm|ebible\.org\/eng-lxx2012\/JDT08\.htm)$/);
  assert.doesNotMatch(r.text,/【|L\d+:|TOP OF PAGE|Content type:|< prev|\[\d+\]/,ref);
 }
 assert.equal(D.records['Judith 8:25-27'].translation,'LXX2012','Greek passage uses a separately credited public-domain Septuagint');
 assert.match(D.records['Judith 8:25-27'].text,/Laban/);assert.match(D.records['Judith 8:25-27'].text,/to admonish them\.$/);
});
test('different biblical numbering is aligned at passage boundaries',()=>{
 const hosea=D.records['Hosea 5:15b-16:2'];assert.equal(hosea.ref,'Hosea 6:1-3a');
 assert.match(hosea.text,/third day/);assert.match(hosea.text,/live in his sight\.$/);assert.doesNotMatch(hosea.text,/We shall know/);
 const micah=D.records['Micah 5:2, 3, 4a'];assert.equal(micah.ref,'Micah 5:3, 4a, 5a');assert.equal(micah.boundedOfficeExcerpt,true);
 assert.match(micah.text,/name of the Lord his God\. And this man shall be our peace\.$/);
 assert.doesNotMatch(micah.text,/magnified even to the ends|they shall be converted/);
 assert.equal(D.records['Malachi 3:23-24'].ref,'Malachi 4:5-6');
 assert.equal(D.records['Zechariah 2:14-17'].ref,'Zechariah 2:10-13');
 assert.equal(D.records['Tobit 4:15a. 16a. 18a. 19'].ref,'Tobit 4:16,17,19,20');
});
test('ordinary appointed Scripture replaces historical chapters without changing section markup',()=>{
 const html=H.modern(L,new Date('2027-01-11T00:00:00Z'),'L',{epiphany:'sunday',ascension:'sunday',corpus:'sunday'});
 assert.match(html,/class="sec"><b>Short reading ·/);assert.doesNotMatch(html,/Short reading \(traditional chapter\)/);
 assert.match(html,/class="sec"><b>Responsory/);assert.match(html,/class="sec"><b>Intercessions/);
});

test('Sunday First Vespers lines up the Colossians greeting and ending across editions',()=>{
 const reading=D.records['Colossians 1:2b-6a'];
 assert.equal(reading.ref,'Colossians 1:3a-6a');
 assert.equal(reading.boundedOfficeExcerpt,true);
 assert.equal(reading.wholeVerses,false);
 assert.equal(reading.referenceAdjusted,true);
 assert.match(reading.text,/^Grace be to you and peace from God our Father\./);
 assert.match(reading.text,/even as it doth in you\.$/);
 assert.doesNotMatch(reading.text,/brethren in Christ Jesus, who are at Colossa|since the day you heard/);
 L.setData(require('../data.js'));
 const opts={epiphany:'sunday',ascension:'sunday',corpus:'sunday'};
 const render=(iso)=>H.modern(L,new Date(iso+'T00:00:00Z'),'V',opts);
 for(const iso of ['2027-01-16','2027-07-03']){
  const html=render(iso);
  assert.match(html,/Evening Prayer I/);
  assert.match(html,/Short reading · Colossians 1:3a-6a/);
  assert.match(html,/alternative translation\) · appointed excerpt/);
  assert.doesNotMatch(html,/since the day you heard/);
 }
 assert.doesNotMatch(render('2027-07-04'),/Short reading · Colossians 1:3a-6a/);
});

test('January 1 Morning Prayer shows only the appointed Micah excerpt',()=>{
 L.setData(require('../data.js'));
 const html=H.modern(L,new Date('2027-01-01T00:00:00Z'),'L',{epiphany:'sunday',ascension:'sunday',corpus:'sunday'});
 const reading=html.split('Short reading · ')[1]?.split('</div>')[0]||'';
 assert.match(reading,/Micah 5:3, 4a, 5a/);
 assert.match(reading,/name of the Lord his God\. And this man shall be our peace\./);
 assert.doesNotMatch(reading,/magnified even to the ends/);
});

test('Baptism of the Lord Morning Prayer ends at the acceptable year',()=>{
 L.setData(require('../data.js'));
 const r=D.records['Isaiah 61:1-2a'];
 assert.equal(r.wholeVerses,false);
 assert.equal(r.boundedOfficeExcerpt,true);
 const html=H.modern(L,new Date('2027-01-10T00:00:00Z'),'L',{epiphany:'sunday',ascension:'sunday',corpus:'sunday'});
 const reading=html.split('Short reading · ')[1]?.split('</div>')[0]||'';
 assert.match(reading,/Isaiah 61:1-2a/);
 assert.match(reading,/To proclaim the acceptable year of the Lord\./);
 assert.doesNotMatch(reading,/day of vengeance|comfort all that mourn/);
});

test('Saint Stephen Morning Prayer uses the appointed Acts clauses, not the whole verses',()=>{
 L.setData(require('../data.js'));
 const r=D.records['Acts 6:2b-5a'];
 assert.equal(r.wholeVerses,false);
 assert.equal(r.boundedOfficeExcerpt,true);
 const html=H.modern(L,new Date('2026-12-26T00:00:00Z'),'L',{epiphany:'sunday',ascension:'sunday',corpus:'sunday'});
 const reading=html.split('Short reading · ')[1]?.split('</div>')[0]||'';
 assert.match(reading,/Acts 6:2b-5a<\/b><div>It is not reason/);
 assert.match(reading,/And the saying was liked by all the multitude\.$/);
 assert.doesNotMatch(reading,/calling together|they chose Stephen/);
});

test('Friday Lauds after Epiphany includes the appointed final lines of Isaiah 45',()=>{
 L.setData(require('../data.js'));
 const r=D.records['Isaiah 45:22-23'];
 assert.equal(r.officeRef,'Isaiah 45:22-23');
 assert.equal(r.ref,'Isaiah 45:22-24');
 assert.equal(r.referenceAdjusted,true);
 const html=H.modern(L,new Date('2027-01-08T00:00:00Z'),'L',{epiphany:'sunday',ascension:'sunday',corpus:'sunday'});
 const reading=html.split('Short reading · ')[1]?.split('</div>')[0]||'';
 assert.match(reading,/Isaiah 45:22-24<\/b><div>Be converted to me/);
 assert.match(reading,/For every knee shall be bowed to me, and every tongue shall swear\.$/);
 assert.doesNotMatch(reading,/Therefore shall he say/);
});

test('memorials sharing Hebrews 13:7-9a stop at the appointed clause',()=>{
 L.setData(require('../data.js'));
 const r=D.records['Hebrews 13:7-9a'];
 assert.equal(r.wholeVerses,false);
 assert.equal(r.boundedOfficeExcerpt,true);
 assert.match(r.text,/Be not led away with various and strange doctrines\.$/);
 for(const day of ['2027-01-05','2027-01-26','2027-05-26','2027-12-03']){
  const html=H.modern(L,new Date(day+'T00:00:00Z'),'L',{epiphany:'sunday',ascension:'sunday',corpus:'sunday'});
  const reading=html.split('Short reading · ')[1]?.split('</div>')[0]||'';
  assert.match(reading,/Hebrews 13:7-9a<\/b><div>Remember your prelates/,day);
  assert.match(reading,/Be not led away with various and strange doctrines\.$/,day);
  assert.doesNotMatch(reading,/heart be established|not with meats/,day);
 }
});

test('Ash Wednesday and four Lenten Wednesdays keep the Philippians evening reading within the appointed clauses',()=>{
 L.setData(require('../data.js'));
 const r=D.records['Philippians 2:12b-15a'];
 assert.equal(r.ref,r.officeRef);
 assert.equal(r.wholeVerses,false);
 assert.equal(r.boundedOfficeExcerpt,true);
 for(const day of ['2027-02-10','2027-02-17','2027-02-24','2027-03-03','2027-03-10']){
  const html=H.modern(L,new Date(day+'T00:00:00Z'),'V',{epiphany:'sunday',ascension:'thursday',corpus:'sunday'});
  const reading=html.split('Short reading · ')[1]?.split('</div>')[0]||'';
  assert.match(reading,/^Philippians 2:12b-15a<\/b><div>With fear and trembling work out your salvation\./,day);
  assert.match(reading,/sincere children of God, without reproof\.$/,day);
  assert.doesNotMatch(reading,/my dearly beloved|crooked and perverse generation|shine as lights/,day);
 }
});

test('Lent Sunday First Vespers stops 2 Corinthians at the appointed clause',()=>{
 L.setData(require('../data.js'));
 const s={epiphany:'sunday',ascension:'thursday',corpus:'sunday'};
 const r=D.records['2 Corinthians 6:1-4a'];
 assert.equal(r.ref,r.officeRef);
 assert.equal(r.boundedOfficeExcerpt,true);
 assert.equal(r.wholeVerses,false);
 for(const day of ['2027-02-13','2027-02-20','2027-02-27','2027-03-06']){
  const html=H.modern(L,new Date(day+'T00:00:00Z'),'V',s);
  const reading=html.split('Short reading · ')[1]?.split('</div>')[0]||'';
  assert.match(reading,/^2 Corinthians 6:1-4a<\/b><div>And we helping/,day);
  assert.match(reading,/as the ministers of God\.$/,day);
  assert.doesNotMatch(reading,/in much patience|in tribulation|in distresses/,day);
 }
});

test('Lent Sunday Lauds uses only the appointed clauses from Nehemiah',()=>{
 L.setData(require('../data.js'));
 const settings={epiphany:'sunday',ascension:'thursday',corpus:'sunday'};
 const item=D.records['See Nehemiah 8:9, 10'];
 for(const day of ['2027-02-14','2027-02-21','2027-02-28','2027-03-07']){
  const html=H.modern(L,new Date(day+'T00:00:00Z'),'L',settings);
  const reading=html.split('Short reading · ')[1]?.split('</div>')[0]||'';
  assert.match(reading,/^Nehemiah 8:9, 10<\/b><div>This is a holy day to the Lord our God:/,day);
  assert.match(reading,/do not mourn, nor weep, because it is the holy day of the Lord\./,day);
  assert.match(reading,/the joy of the Lord is our strength\.$/,day);
  assert.doesNotMatch(reading,/Esdras|people wept|fat meats|sweet wine|send portions/,day);
 }
 assert.equal(item.boundedOfficeExcerpt,true);
 assert.equal(item.wholeVerses,false);
});

test('Advent weekday Hours and their fallback records use the exact appointed reading boundaries',()=>{
 L.setData(require('../data.js'));
 const settings={epiphany:'sunday',ascension:'thursday',corpus:'sunday'};
 const cases=[
  ['2026-12-04','V','2 Peter 3:8b-9',/^One day with the Lord/,/all should return to penance\.$/,/be not ignorant, my beloved/],
  ['2026-12-11','V','2 Peter 3:8b-9',/^One day with the Lord/,/all should return to penance\.$/,/be not ignorant, my beloved/],
  ['2027-12-10','V','2 Peter 3:8b-9',/^One day with the Lord/,/all should return to penance\.$/,/be not ignorant, my beloved/],
  ['2026-12-22','V','James 5:7-8, 9b',/^Be patient therefore/,/Behold the judge standeth before the door\.$/,/Grudge not/],
  ['2026-12-23','V','2 Peter 3:8b-9',/^One day with the Lord/,/all should return to penance\.$/,/be not ignorant, my beloved/],
  ['2026-12-24','L','Isaiah 11:1-3a',/^And there shall come forth a rod/,/filled with the spirit of the fear of the Lord\.$/,/He shall not judge according to the sight/],
  ['2027-12-17','L','Isaiah 11:1-3a',/^And there shall come forth a rod/,/filled with the spirit of the fear of the Lord\.$/,/He shall not judge according to the sight/],
 ];
 for(const [date,hour,ref,start,end,excluded] of cases){
  const record=D.records[ref];
  const html=H.modern(L,new Date(date+'T00:00:00Z'),hour,settings);
  const reading=html.split('Short reading · ')[1]?.split('</div>')[0]||'';
  const [citation,body]=reading.split('</b><div>');
  assert.equal(citation,ref,date);
  assert.match(body,start,date);assert.match(body,end,date);assert.doesNotMatch(body,excluded,date);
  assert.equal(record.wholeVerses,false);assert.equal(record.boundedOfficeExcerpt,true);
 }
 assert.match(D.records['Isaiah 11:1-5'].text,/He shall not judge according to the sight/,'full passage remains intact');
});

test('ordinary partial-verse excerpts are bounded on weekdays and the Visitation',()=>{
 L.setData(require('../data.js'));
 const opts={epiphany:'sunday',ascension:'thursday',corpus:'sunday'};
 const cases=[
  ['1 John 3:1a, 2','V',['2027-01-12','2027-02-09','2027-07-27'],/^Behold what manner of charity/,/we shall see him as he is\.$/,/Therefore the world knoweth not us/],
  ['Romans 3:23-25a','V',['2027-01-19','2027-06-08','2027-07-06'],/^For all have sinned/,/to the shewing of his justice\.$/,/remission of former sins/],
  ['1 Peter 5:5b-7','V',['2027-01-20','2027-05-31','2027-06-09','2027-07-07'],/^And do you all insinuate humility/,/he hath care of you\.$/,/young men, be subject/],
  ['1 Corinthians 2:7-10a','V',['2027-01-22','2027-07-09','2027-09-03'],/^But we speak the wisdom of God/,/by his Spirit\.$/,/Spirit searcheth all things/],
  ['Romans 12:14-16a','L',['2027-01-23','2027-06-12','2027-07-10'],/^Bless them that persecute you/,/consenting to the humble\.$/,/wise in your own conceits/],
 ];
 for(const [ref,h,dates,start,end,excluded] of cases){
  assert.equal(D.records[ref].wholeVerses,false,ref);
  assert.equal(D.records[ref].boundedOfficeExcerpt,true,ref);
  for(const date of dates){
   const html=H.modern(L,new Date(date+'T00:00:00Z'),h,opts);
   const reading=html.split('Short reading · ')[1]?.split('</div>')[0]||'';
   assert.equal(reading,ref+'</b><div>'+D.records[ref].text,date);
   const verse=reading.split('</b><div>')[1];
   assert.match(verse,start,date);assert.match(verse,end,date);assert.doesNotMatch(verse,excluded,date);
   assert.match(html,/alternative translation\) · appointed excerpt/,date);
  }
 }
});
