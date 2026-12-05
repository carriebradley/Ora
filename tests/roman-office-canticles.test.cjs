const {test}=require('node:test'),assert=require('node:assert/strict');
const R=require('../roman-office.js'),H=require('../hours.js'),L=require('../calendar.js');
const us={epiphany:'sunday',ascension:'sunday',corpus:'sunday'};
const date=iso=>new Date(iso+'T00:00:00Z');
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
