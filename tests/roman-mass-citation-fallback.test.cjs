'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const source=fs.readFileSync(path.join(__dirname,'..','app.js'),'utf8');
const start=source.indexOf('  const hasReadingCitations =');
const end=source.indexOf('  const readingsSpeech =',start);
const audioHelpers=source.slice(source.indexOf('  const MONTHS ='),source.indexOf('  let feed = null;'));
assert.ok(start>=0&&end>start,'Mass citation loader is present');
const loader=new Function('feedP','fetch','store','st','updateRomanReadingsView','READINGS_API','S',
 audioHelpers+source.slice(start,end)+'\nreturn {loadReadings,hasReadingCitations};');
const htmlStart=source.indexOf('  function romanReadingsAudioHTML(');
const htmlEnd=source.indexOf('  /* OCA lists',htmlStart);
assert.ok(htmlStart>=0&&htmlEnd>htmlStart,'Roman readings renderer is present');
const citationValidator=new Function(source.slice(start,source.indexOf('  function loadReadings(',start))+
 '\nreturn hasReadingCitations;')();
const htmlFactory=new Function('st','esc','displayTitle','speakBtn','fathersBlock','readingsSpeech','hasReadingCitations','S',
 audioHelpers+source.slice(htmlStart,htmlEnd)+'\nreturn romanReadingsHTML;');
const iso='2027-01-12';
const verifiedIso='2027-01-11';

async function exercise(payload,{cached=null,feed={},reject=false,date=iso,ascension='sunday',epiphany='sunday'}={}){
 const st={date,readings:{}},writes=[];
 let requests=0;
 const fetch=async url=>{requests++;
  assert.equal(url,'https://cpbjr.github.io/catholic-readings-api/readings/'+date.slice(0,4)+'/'+date.slice(5)+'.json');
  if(reject)throw Error('network offline');
  return {ok:true,json:async()=>payload};
 };
 const store={get:(key)=>key==='ora.readings.'+date?cached:null,
  set:(key,value)=>writes.push({key,value})};
 const {loadReadings}=loader(Promise.resolve(feed),fetch,store,st,()=>{},
  'https://cpbjr.github.io/catholic-readings-api/readings',{ascension,epiphany});
 const done=loadReadings(date);
 assert.equal(st.readings[date],'loading');
 await done;
 return {reading:st.readings[date],writes,requests};
}
const render=(reading,date=iso,showAudio=true,simple=false,ascension='sunday',epiphany='sunday')=>{
 const st={readings:{[date]:reading}};
 const settings={ascension,epiphany};
 return htmlFactory(st,s=>String(s),s=>s,()=>'',()=>'',()=>' ',citationValidator,settings)(date,showAudio,simple);
};

test('invalid or missing third-party Mass citations never produce an empty truthy reading',async()=>{
 for(const payload of [{},{readings:{}},{readings:{firstReading:'  ',psalm:null,gospel:42}},
  {readings:[]},null]){
  const {reading,writes,requests}=await exercise(payload);
  assert.equal(reading,null,'invalid payload must be unavailable: '+JSON.stringify(payload));
  assert.deepEqual(writes,[]);
  assert.equal(requests,1);
  const html=render(reading);
  assert.match(html,/Readings aren.t available offline or for this date yet/);
  assert.match(html,/https:\/\/bible.usccb.org\/bible\/readings\/011227.cfm/);
 }
});

test('a legitimate partial citations result is available and cached without inventing text',async()=>{
 const {reading,writes,requests}=await exercise({readings:{gospel:' Mark 1:14-20 '}});
 assert.equal(requests,1);
 assert.deepEqual(reading,{first:'',psalm:'',second:'',gospel:'Mark 1:14-20'});
 assert.deepEqual(writes,[{key:'ora.readings.'+iso,value:reading}]);
 const html=render(reading);
 assert.match(html,/Gospel/);assert.match(html,/Mark 1:14-20/);
 assert.doesNotMatch(html,/Readings aren.t available/);
});

test('existing valid cached references are preferred to a network request',async()=>{
 const cached={first:'Hebrews 1:1-6',gospel:'Mark 1:14-20'};
 const {reading,writes,requests}=await exercise(null,{cached});
 assert.equal(reading,cached);
 assert.equal(requests,0);
 assert.deepEqual(writes,[]);
});

test('legacy empty cached records cannot conceal an unavailable or failed provider',async()=>{
 for(const cached of [{first:undefined,psalm:undefined},{first:'   '},[],{}]){
  const {reading,writes,requests}=await exercise(null,{cached,reject:true});
  assert.equal(reading,null);
  assert.equal(requests,1);
  assert.deepEqual(writes,[]);
 }
});

test('valid locally published USCCB feed still takes precedence over citation-only API',async()=>{
 const full={link:'https://bible.usccb.org/bible/readings/011127.cfm',
  sections:[{label:'Reading 1',cite:'Hebrews 1:1-6',text:'Authorized local fixture only'}]};
 const {reading,requests,writes}=await exercise(null,{feed:{[iso]:full}});
 assert.equal(reading.full,full);assert.equal(requests,0);assert.deepEqual(writes,[]);
});
test('November 26 shows the official ordinary weekday citations and recording from a menu-only feed',async()=>{
 const date='2026-11-26';
 const publisherEntry={sections:[],audio:'2418304893'};
 const {reading,requests}=await exercise(null,{date,feed:{[date]:publisherEntry}});
 assert.equal(requests,0);
 assert.equal(reading.recording,publisherEntry);
 const html=render(reading,date);
 assert.match(html,/Revelation 18:1-2, 21-23; 19:1-3, 9a/);
 assert.match(html,/Luke 21:20-28/);
 assert.match(html,/U.S. Lectionary 506/);
 assert.match(html,/tracks%2F2418304893/);
 assert.match(html,/november-26-2026"/);
 assert.match(html,/readings\/112626\.cfm/);
});

test('Christmas pairs the daytime recording and official page with daytime citations in either year',async()=>{
 const night={sections:[{label:'Reading I',cite:'Isaiah 9:1-6',text:'Night fixture'},
  {label:'Gospel',cite:'Luke 2:1-14'}],audio:'12345',audio_suffix:'day'};
 for(const year of ['2026','2027']){
  const date=year+'-12-25';
  const {reading,requests}=await exercise(null,{feed:{[date]:night},date});
  assert.equal(requests,0);
  assert.equal(reading.recording,night);
  assert.equal(reading.full,undefined);
  const html=render(reading,date);
  assert.match(html,/Isaiah 52:7-10/);
  assert.match(html,/John 1:1-18/);
  assert.match(html,/tracks%2F12345/);
  assert.ok(html.includes('/1225'+year.slice(2)+'-Day.cfm'));
  assert.doesNotMatch(html,/Night fixture|Luke 2:1-14/);
 }
});

test('the 2027 Ascension setting selects the correct Mass on Thursday and Sunday',async()=>{
 for(const [date,ascension,gospel,page] of [
  ['2027-05-06','thursday','Mark 16:15-20','050627-Ascension'],
  ['2027-05-06','sunday','John 16:16-20','050627-Thursday.cfm'],
  ['2027-05-09','thursday','John 17:11b-19','050927-Sunday.cfm'],
  ['2027-05-09','sunday','Mark 16:15-20','050927-Ascension.cfm']
 ]){
  const wrong={sections:[{label:'Reading I',cite:'Acts 2:1-4',text:'Unrelated Mass fixture'},
   {label:'Gospel',cite:'John 20:19-23'}],audio:'321'};
  const {reading,requests}=await exercise(null,{feed:{[date]:wrong},date,ascension});
  assert.equal(requests,0);
  assert.equal(reading.gospel,gospel);
  const html=render(reading,date,true,false,ascension);
  assert.ok(html.includes(`https://bible.usccb.org/bible/readings/${page}"`));
  assert.doesNotMatch(html,/Unrelated Mass fixture|John 20:19-23|<iframe/);
 }
});

test('all seven affected January 2027 dates follow the chosen Epiphany calendar',async()=>{
 for(const [day,usGospel,fixedGospel] of [
  ['03','Matthew 2:1-12','John 1:1-18'],
  ['04','Matthew 4:12-17, 23-25','John 1:35-42'],
  ['05','Mark 6:34-44','John 1:43-51'],
  ['06','Mark 6:45-52','Matthew 2:1-12'],
  ['07','Luke 4:14-22','Matthew 4:12-17, 23-25'],
  ['08','Luke 5:12-16','Mark 6:34-44'],
  ['09','John 3:22-30','Mark 6:45-52']
 ]){
  const date=`2027-01-${day}`;
  const audioOnly={sections:[],audio:'654321'};
  const feed={[date]:audioOnly};
  const sunday=await exercise(null,{date,feed});
  assert.equal(sunday.reading.gospel,usGospel,date);
  assert.equal(sunday.reading.recording,audioOnly,date);
  assert.equal(sunday.requests,0,date);
  const fixed=await exercise(null,{date,feed,epiphany:'jan6'});
  assert.equal(fixed.reading.gospel,fixedGospel,date);
  assert.equal(fixed.reading.recording,undefined,date);
  assert.equal(fixed.requests,0,date);
  const html=render(fixed.reading,date,true,false,'sunday','jan6');
  assert.ok(html.includes(`/2027/01/${day}.html`),date);
  assert.match(html,/Vatican News \(Italian\)/);
  assert.doesNotMatch(html,/bible\.usccb\.org|<iframe/);
 }
});

test('Epiphany accepts dated US readings with equivalent citation punctuation and rejects the wrong Mass',async()=>{
 const date='2027-01-04';
 const full={audio:'1234',sections:[{label:'Reading I',cite:'1 John 3:22–4:6'},
  {label:'Gospel',cite:'Matthew 4:12–17, 23–25.'}]};
 const sunday=await exercise(null,{date,feed:{[date]:full}});
 assert.equal(sunday.reading.full,full);
 assert.match(render(sunday.reading,date),/tracks%2F1234/);
 const fixed=await exercise(null,{date,feed:{[date]:full},epiphany:'jan6'});
 assert.equal(fixed.reading.full,undefined);
 assert.equal(fixed.reading.gospel,'John 1:35-42');
 const wrong={...full,sections:[{label:'Reading I',cite:'1 John 3:7-10'},{label:'Gospel',cite:'John 1:35-42'}]};
 const switchedBack=await exercise(null,{date,feed:{[date]:wrong}});
 assert.equal(switchedBack.reading.full,undefined);
 assert.equal(switchedBack.reading.recording,undefined);
 assert.equal(switchedBack.reading.gospel,'Matthew 4:12-17, 23-25');
});

test('January 11 official citations display offline with all four dated references and source note',async()=>{
 const stale={first:'Unrelated',gospel:'Wrong reference'};
 const {reading,requests,writes}=await exercise(null,{cached:stale,reject:true,date:verifiedIso});
 assert.equal(requests,0,'verified references need no third-party API');
 assert.deepEqual(writes,[]);
 assert.equal(reading.first,'Hebrews 1:1-6');
 assert.equal(reading.psalm,'Psalm 97:1, 2b, 6, 7c, 9');
 assert.equal(reading.acclamation,'Mark 1:15');
 assert.equal(reading.gospel,'Mark 1:14-20');
 const html=render(reading,verifiedIso);
 for(const label of ['First Reading','Hebrews 1:1-6','Psalm 97:1, 2b, 6, 7c, 9','Gospel Acclamation','Mark 1:15','Mark 1:14-20'])
   assert.ok(html.includes(label),'missing '+label);
 assert.ok(html.indexOf('First Reading')<html.indexOf('Gospel Acclamation'));
 assert.ok(html.indexOf('Gospel Acclamation')<html.indexOf('Mark 1:14-20'));
 assert.match(html,/U.S. Lectionary 305/);
 assert.match(html,/verified references only/);
 assert.match(html,/bible.usccb.org\/bible\/readings\/011127.cfm/);
 assert.doesNotMatch(html,/class="tx"|<iframe/,'no unlicensed biblical text invented');
});

test('the complete USCCB feed for January 11 takes priority over fallback',async()=>{
 const full={sections:[{label:'Reading 1',cite:'Hebrews 1:1-6',text:'Test-only placeholder'}]};
 const {reading,requests}=await exercise(null,{feed:{[verifiedIso]:full},date:verifiedIso,reject:true});
 assert.equal(reading.full,full);
 assert.equal(requests,0);
 assert.doesNotMatch(render(reading,verifiedIso),/verified references only/);
});

test('reference-only Mass audit rows do not certify printed Lectionary wording',()=>{
 const f=require('../docs/roman-liturgical-day-parity-2027-01-11.json');
 for(const id of ['mass.first-reading','mass.psalm','mass.acclamation','mass.gospel']){
  const row=f.sections.find(x=>x.id===id);
  assert.equal(row.oraCompared,true,id);assert.equal(row.textCompared,false,id);
  assert.equal(row.comparison,'match-source-selection',id);
 }
});
test('invalid preloaded citation object renders a meaningful unavailable notice',()=>{
 const html=render({first:undefined,psalm:'',gospel:42});
 assert.match(html,/Readings aren.t available offline or for this date yet/);
 assert.doesNotMatch(html,/class="cite"/);
});

test('official daily Mass recording remains above the reading text with or without an imported ID',()=>{
 const full={title:'Daily Mass',sections:[{label:'Reading 1',cite:'Hebrews 1:1-6',text:'Test-only placeholder'}]};
 const audioLink='href="https://bible.usccb.org/podcasts/audio/daily-mass-reading-podcast-january-12-2027"';
 for(const audio of [undefined,'2418304374']){
  const html=render({full:{...full,audio}});
  assert.ok(html.includes(audioLink));
  assert.ok(html.indexOf(audioLink)<html.indexOf('Test-only placeholder'));
  assert.equal(html.includes('<iframe'),Boolean(audio));
 }
 for(const reading of ['loading',null,{first:'Hebrews 1:1-6'}]){
  const html=render(reading);
  assert.match(html,/Listen to daily Mass readings/);
  assert.doesNotMatch(html,/<iframe/);
 }
 const simple=render({full},iso,true,true);
 assert.match(simple,/Listen to daily Mass readings/);
 const suppressed=render({full:{...full,audio:'2418304374'}},iso,false,true);
 assert.doesNotMatch(suppressed,/<iframe|Listen to daily Mass readings|Open official recording/);
});

test('Pentecost day rejects Vigil text and audio without hiding a verified Day recording',async()=>{
 const date='2027-05-16';
 const run=full=>exercise(null,{date,feed:{[date]:full}});
 const vigil={audio:'456',audio_suffix:'vigil',sections:[
  {label:'Reading I',cite:'Genesis 11:1-9',text:'Vigil fixture'},
  {label:'Gospel',cite:'John 7:37-39'}
 ]};
 const {reading,requests}=await run(vigil);
 assert.equal(requests,0);
 assert.equal(reading.full,undefined);
 assert.equal(reading.first,'Acts 2:1-11');
 const html=render(reading,date);
 assert.match(html,/051627-Day\.cfm/);
 assert.match(html,/John 15:26-27; 16:12-15/);
 assert.doesNotMatch(html,/Vigil fixture|tracks%2F456|daily-mass-reading-podcast/);
 const day={audio:'789',sections:[
  {label:'Reading 1',cite:'Acts 2:1-11'}, {label:'Gospel',cite:'Jn 15:26-27; 16:12-15'}
 ]};
 assert.equal((await run(day)).reading.full,day);
 assert.match(render((await run(day)).reading,date),/tracks%2F789/);
 assert.doesNotMatch(render((await run({...day,audio_suffix:'extended-vigil'})).reading,date),/tracks%2F789/);
 const mixed={...day,sections:[...day.sections,{label:'Or',cite:'Jn 7:37-39'}]};
 assert.equal((await run(mixed)).reading.full,undefined);
});

test('the 2027 Roman appointments reject mismatched services, cycles and memorials',async()=>{
 for(const [date,first,gospel,wrongFirst,wrongGospel,suffix] of [
  ['2027-06-28','Genesis 18:16-33','Matthew 8:18-22','Acts 3:1-10','John 21:15-19','vigil'],
  ['2027-06-29','Acts 12:1-11','Matthew 16:13-19','Acts 3:1-10','John 21:15-19','vigil'],
  ['2027-08-06','Daniel 7:9-10, 13-14','Mark 9:2-10','Daniel 7:9-10, 13-14','Matthew 17:1-9',''],
  ['2027-09-15','1 Timothy 3:14-16','John 19:25-27 or Luke 2:33-35','Hebrews 5:7-9','John 19:25-27',''],
  ['2027-11-18','1 Maccabees 2:15-29','Luke 19:41-44','Acts 28:11-16, 30-31','Matthew 14:22-33','']
 ]){
  const wrong={sections:[{label:'Reading I',cite:wrongFirst,text:'Wrong appointment fixture'},{label:'Gospel',cite:wrongGospel}],audio:'9988',audio_suffix:suffix};
  const {reading,requests}=await exercise({readings:{firstReading:wrongFirst,gospel:wrongGospel}},{date,feed:{[date]:wrong}});
  assert.equal(reading.first,first,date);
  assert.equal(reading.gospel,gospel,date);
  assert.equal(requests,0,date);
  assert.doesNotMatch(render(reading,date),/Wrong appointment fixture|tracks%2F9988/);
 }
});

test('the Peter and Paul Day player needs a matching day recording and source',async()=>{
 const date='2027-06-29';
 const actual={sections:[{label:'Reading I',cite:'Acts 12:1-11'},{label:'Gospel',cite:'Matthew 16:13-19'}],audio:'929',audio_suffix:'day'};
 const {reading}=await exercise(null,{date,feed:{[date]:actual}});
 const html=render(reading,date);
 assert.match(html,/062927-Day\.cfm/);
 assert.match(html,/june-29-2027-day/);
 assert.match(html,/tracks%2F929/);
 const dubious=render({full:{...actual,audio_suffix:'vigil'}},date);
 assert.doesNotMatch(dubious,/vigil|<iframe/);
});

test('Visitation citation-only mode keeps Romans as a first-reading alternative',async()=>{
 const date='2027-05-31';
 const partial={sections:[{label:'Reading I',cite:'Zephaniah 3:14-18a'},{label:'Gospel',cite:'Luke 1:39-56'}]};
 const {reading}=await exercise(null,{date,feed:{[date]:partial}});
 assert.equal(reading.first,'Zephaniah 3:14-18a or Romans 12:9-16');
 assert.doesNotMatch(render(reading,date),/Second Reading/);
 assert.match(render(reading,date),/First Reading<\/span><span>Zephaniah.*or Romans 12:9-16/);
});
