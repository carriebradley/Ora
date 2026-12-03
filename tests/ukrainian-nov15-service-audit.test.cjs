'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const E=require('../edmonton.js');
const C=require('../calendar.js');
const S=require('../liturgy-schedule.js');
const D=require('../liturgy-document.js');
const data=require('../ukrainian-propers.json');
const iso='2026-11-15', church='ukrainian';
const source='https://eeparchy.com/calendar/'+iso;
const record=data.days[iso];
const groups=['troparia','prokeimenon','alleluia','communion'];
const context={iso,church,id:'chrysostom'};

test('Edmonton November 15 calendar, reading references and all four dated hymn groups agree',()=>{
 const date=new Date(iso+'T00:00:00Z');
 const day=C.byzantine(date,{byzChurch:church,byzSource:'edmonton'});
 assert.equal(day.rank,'Sunday');
 assert.equal(day.tone,8);
 assert.match(day.title,/Twenty-fifth Sunday after Pentecost/i);
 assert.match(day.fastSeason,/Nativity Fast/);
 assert.equal(day.sourceUrl,source);
 assert.deepEqual(E.read(iso).sets[0].r,[['Epistle','Ephesians 4:1-6'],['Gospel','Luke 10:25-37']]);
 const service=S.service(iso,church);
 assert.equal(service.id,'chrysostom');
 // The dated page supplies the Divine Liturgy propers, not a named service book.
 assert.equal(service.verification,'calculated');
 assert.ok(D.validRecord(record,context));
 assert.equal(record.source,source);
 assert.deepEqual(Object.keys(record.groups).sort(),groups.slice().sort());
 const g=record.groups;
 assert.equal(g.troparia.length,5);
 assert.match(g.troparia[0],/^Troparion, Tone 8:/);
 assert.match(g.troparia[2],/^Kontakion, Tone 8:/);
 assert.match(g.troparia[4],/^Theotokion, Tone 8:/);
 assert.equal(g.prokeimenon.length,3);
 assert.match(g.prokeimenon[0],/^Prokeimenon, Tone 8/i);
 assert.equal(g.alleluia.length,3);
 assert.match(g.alleluia[0],/^Alleluia, Tone 8/i);
 assert.equal(g.communion.length,1);
});

test('November 15 propers retain their order and never replace ordinary or alternate prayers',()=>{
 const book=[
  {heading:'Liturgy of the Word',lines:['PRIEST: Opening fixture.','Little Entrance']},
  {heading:'Sunday option',alternative:'sunday',lines:['ALL: Optional antiphon fixture.']},
  {heading:'Trisagion',lines:['ALL: Fixed hymn fixture.']},
  {heading:'Epistle',lines:['READER: Reading fixture.']},
  {heading:'Gospel',lines:['DEACON: Gospel fixture.']},
  {heading:'Liturgy of the Eucharist',lines:['One is Holy','Holy Communion','ALL: Closing fixture.']}
 ];
 const before=JSON.stringify(book);
 const result=D.compose(book,record,context);
 assert.equal(JSON.stringify(book),before);
 assert.deepEqual(result.placed,groups);
 assert.deepEqual(result.remaining,[]);
 assert.deepEqual(result.sections.filter(p=>p.dailyProper).map(p=>p.dailyProper),groups);
 for(const part of result.sections.filter(p=>p.dailyProper))
  assert.deepEqual(part.lines,record.groups[part.dailyProper].map(D.displayLine));
 assert.deepEqual(result.sections.find(p=>p.alternative),book[1]);
 assert.equal(result.sections.flatMap(p=>p.lines).filter(l=>l==='ALL: Fixed hymn fixture.').length,1);
 for(const invalid of [
  {...context,iso:'2026-11-16'},
  {...context,church:'melkite',id:'melkite-chrysostom'},
  {...context,id:'basil'},
  {...context,seasonal:true}
 ])assert.deepEqual(D.compose(book,record,invalid).placed,[]);
 assert.equal(S.service('2026-12-24',church).verification,'source-conflict');
 assert.equal(S.service('2026-12-24',church).id,'unknown');
});
