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
// A future date deliberately outside the bundled coverage exercises the provider.
const iso='2030-02-12';
const jan12='2027-01-12';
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
const render=(reading,date=iso,showAudio=true,simple=false,ascension='sunday',epiphany='sunday',christmasMassForm)=>{
 const st={readings:{[date]:reading},christmasMassForm};
 const settings={ascension,epiphany};
 return htmlFactory(st,s=>String(s),s=>s,()=>'',()=>'',()=>' ',citationValidator,settings)(date,showAudio,simple);
};


test('Good Friday uses the five verified references when the dated feed is missing',async()=>{
 const date='2027-03-26';
 const {reading,requests}=await exercise(null,{date,reject:true});
 assert.equal(requests,0);
 const html=render(reading,date,false);
 for(const ref of ['Isaiah 52:13-53:12','Psalm 31:2, 6, 12-13, 15-16, 17, 25',
  'Hebrews 4:14-16; 5:7-9','Philippians 2:8-9','John 18:1-19:42']){
  assert.ok(html.includes(ref),ref);
 }
 assert.match(html,/readings\/032627\.cfm/);
 assert.match(html,/U.S. Lectionary 40/);
 const refs=['Isaiah 52:13—53:12','Psalm 31:2, 6, 12-13, 15-16, 17, 25',
  'Hebrews 4:14-16; 5:7-9','Philippians 2:8-9','John 18:1—19:42'];
 const labels=['Reading I','Responsorial Psalm','Reading II','Verse Before the Gospel','Gospel'];
 const full={title:'Good Friday of the Lord’s Passion',audio:'12345678',sections:refs.map((cite,i)=>({label:labels[i],cite,text:'Synthetic appointed section '+i}))};
 const supplied=await exercise(null,{date,feed:{[date]:full}});
 assert.equal(supplied.reading.full,full);
 assert.equal(supplied.requests,0);
 assert.match(render(supplied.reading,date,true),/12345678/);
 const invalid=[
  {...full,sections:[full.sections[4]]},
  {...full,sections:full.sections.filter((_,i)=>i!==2)},
  {...full,sections:full.sections.map((s,i)=>i===2?{...s,cite:'Hebrews 4:14-16'}:s)},
  {...full,sections:full.sections.map((s,i)=>i===4?{...s,cite:'John 19:1-42'}:s)},
  {...full,sections:full.sections.map((s,i)=>i===4?{...s,text:''}:s)},
  {...full,sections:full.sections.map((s,i)=>i===3?{...s,label:'Alleluia'}:s)},
  {...full,sections:[...full.sections.slice(0,4),{label:'',cite:'',text:'Unverified supplementary label'},full.sections[4]]}
 ];
 for(const record of invalid){
  const refused=await exercise(null,{date,feed:{[date]:record}});
  assert.equal(refused.reading.full,undefined,'unverified partial service must not hide the five references');
  assert.equal(refused.requests,0);
  assert.match(render(refused.reading,date,false),/Hebrews 4:14-16; 5:7-9/);
 }
 const audioOnly=await exercise(null,{date,feed:{[date]:{audio:'12345678',sections:[]}}});
 assert.match(render(audioOnly.reading,date,true),/12345678/);
});

test('invalid or missing third-party Mass citations never produce an empty truthy reading',async()=>{
 for(const payload of [{},{readings:{}},{readings:{firstReading:'  ',psalm:null,gospel:42}},
  {readings:[]},null]){
  const {reading,writes,requests}=await exercise(payload);
  assert.equal(reading,null,'invalid payload must be unavailable: '+JSON.stringify(payload));
  assert.deepEqual(writes,[]);
  assert.equal(requests,1);
  const html=render(reading);
  assert.match(html,/Readings aren.t available offline or for this date yet/);
  assert.match(html,/https:\/\/bible.usccb.org\/bible\/readings\/021230.cfm/);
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
 for(const [year,track] of [['2026','2439185304'],['2027','12345']]){
  const archive={sections:[{label:'Reading I',cite:'Isaiah 9:1-6',text:'Night fixture'},
   {label:'Gospel',cite:'Luke 2:1-14'}],audio:track,audio_suffix:'day'};
  const date=year+'-12-25';
  const {reading,requests}=await exercise(null,{feed:{[date]:archive},date});
  assert.equal(requests,0);
  assert.equal(reading.recording,year==='2026'?archive:undefined);
  assert.equal(reading.full,undefined);
  const html=render(reading,date);
  assert.match(html,/Isaiah 52:7-10/);
  assert.match(html,/John 1:1-18/);
  assert.equal(html.includes('tracks%2F'+track+'&'),year==='2026');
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

for(const [day,number,first,psalm,acclamation,gospel] of [
 ['13',307,'Hebrews 2:14-18','Psalm 105:1-2, 3-4, 6-7, 8-9','John 10:27','Mark 1:29-39'],
 ['14',308,'Hebrews 3:7-14','Psalm 95:6-7c, 8-9, 10-11','Matthew 4:23','Mark 1:40-45'],
 ['15',309,'Hebrews 4:1-5, 11','Psalm 78:3 & 4bc, 6c-7, 8','Luke 7:16','Mark 2:1-12'],
 ['16',310,'Hebrews 4:12-16','Psalm 19:8, 9, 10, 15','Luke 4:18','Mark 2:13-17']
]){
 test('January '+day+' verified weekday citations and dated feed precedence',async()=>{
  const date='2027-01-'+day;
  const refs={first,psalm,acclamation,gospel};
  for(const cached of [null,{first:'Wrong',gospel:'Wrong'}]){
   const {reading,requests,writes}=await exercise(null,{date,cached,reject:true});
   assert.equal(requests,0);assert.deepEqual(writes,[]);
   for(const [key,cite] of Object.entries(refs))assert.equal(reading[key],cite,key);
   assert.equal(reading.second,undefined);
   const html=render(reading,date);
   for(const cite of Object.values(refs))assert.ok(html.includes(cite),cite);
   assert.match(html,/Gospel Acclamation/);
   assert.ok(html.includes('U.S. Lectionary '+number));
   assert.ok(html.includes('/01'+day+'27.cfm'));
   assert.doesNotMatch(html,/Second Reading|class="tx"|Readings aren.t available/);
  }
  const full={sections:[{label:'Reading I',cite:first,text:'Fixture'},
   {label:'Responsorial Psalm',cite:psalm,text:'Fixture'},
   {label:'Alleluia',cite:acclamation,text:'Fixture'},
   {label:'Gospel',cite:gospel,text:'Fixture'}]};
  const online=await exercise(null,{date,feed:{[date]:full},cached:{gospel:'Wrong'},reject:true});
  assert.equal(online.reading.full,full);assert.equal(online.requests,0);
  const html=render(online.reading,date);
  for(const cite of Object.values(refs))assert.ok(html.includes(cite),cite);
  assert.doesNotMatch(html,/Second Reading|verified references only/);
 });
}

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
 const audioLink='href="https://bible.usccb.org/podcasts/audio/daily-mass-reading-podcast-february-12-2030"';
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

test('January 12 verified Mass citations work offline and retain official feed precedence',async()=>{
 const refs={first:'Hebrews 2:5-12',psalm:'Psalm 8:2ab and 5, 6-7, 8-9',
  acclamation:'1 Thessalonians 2:13',gospel:'Mark 1:21-28'};
 for(const cached of [null,{first:'Wrong',gospel:'Wrong'}]){
  const {reading,requests,writes}=await exercise(null,{date:jan12,cached,reject:true});
  assert.equal(requests,0);assert.deepEqual(writes,[]);
  for(const [key,cite] of Object.entries(refs))assert.equal(reading[key],cite,key);
  const html=render(reading,jan12);
  for(const cite of Object.values(refs))assert.ok(html.includes(cite),cite);
  assert.match(html,/U.S. Lectionary 306/);
  assert.match(html,/011227\.cfm/);
  assert.match(html,/verified references only/);
  assert.doesNotMatch(html,/Second Reading|class="tx"|Readings aren.t available/);
 }
 const full={sections:[{label:'Reading I',cite:refs.first,text:'Test-only placeholder'},
  {label:'Responsorial Psalm',cite:refs.psalm,text:'Test-only placeholder'},
  {label:'Alleluia',cite:refs.acclamation,text:'Test-only placeholder'},
  {label:'Gospel',cite:refs.gospel,text:'Test-only placeholder'}]};
 const online=await exercise(null,{date:jan12,feed:{[jan12]:full},reject:true});
 assert.equal(online.reading.full,full);assert.equal(online.requests,0);
 assert.doesNotMatch(render(online.reading,jan12),/verified references only/);
 const audio={sections:[],audio:'12345'};
 const audioOnly=await exercise(null,{date:jan12,feed:{[jan12]:audio},reject:true});
 assert.equal(audioOnly.reading.recording,audio);assert.equal(audioOnly.requests,0);
 assert.match(render(audioOnly.reading,jan12),/tracks%2F12345/);
});

test('audited 2027 Mass citation fallbacks retain the acclamations and St. Joseph’s alternate Gospel',async()=>{
 const cases=[
  ['2027-02-10','Psalm 95:8','Matthew 6:1-6, 16-18','february-10'],
  ['2027-02-11','Matthew 4:17','Luke 9:22-25','february-11'],
  ['2027-03-19','Psalm 84:5','Matthew 1:16, 18-21, 24a or Luke 2:41-51a','march-19'],
  ['2027-04-05','John 1:14ab','Luke 1:26-38','april-5'],
  ['2027-11-27','Luke 21:36','Luke 21:34-36','november-27'],
  ['2027-11-28','Psalm 85:8','Luke 21:25-28, 34-36','november-28']
 ];
 for(const [date,acclamation,gospel,podcast] of cases){
  const {reading,requests,writes}=await exercise(null,{date,reject:true,cached:{first:'Stale',gospel:'Stale'}});
  assert.deepEqual(writes,[]);
  assert.equal(reading?.acclamation,acclamation,date);
  assert.equal(reading?.gospel,gospel,date);
  assert.equal(requests,0,date+' has verified local citations');
  const html=render(reading,date);
  assert.ok(html.includes('Gospel Acclamation</span><span>'+acclamation),date);
  assert.ok(html.includes('/daily-mass-reading-podcast-'+podcast+'-2027"'),date);
  assert.doesNotMatch(html,/<iframe|Stale/,date);
  const [primary,alternate]=gospel.split(' or ');
  if(alternate)assert.equal(html.split(alternate).length-1,1,date);
  const full={audio:'123456',sections:[{label:'Gospel',cite:primary,text:'Official feed fixture'}]};
  if(alternate)full.sections.push({label:'Or',cite:alternate,text:'Alternative Gospel fixture'});
  const online=await exercise(null,{date,feed:{[date]:full},reject:true});
  assert.equal(online.reading.full,full,date+' retains official feed precedence');
  assert.equal(online.requests,0);
  const fullHTML=render(online.reading,date);
  assert.match(fullHTML,/Official feed fixture/);
  assert.match(fullHTML,/tracks%2F123456/);
  if(alternate)assert.equal(fullHTML.split(alternate).length-1,1,date);
 }
});

test('November 29 2027 uses the Year C Advent appointment, not a mismatched archive',async()=>{
 const date='2027-11-29', audio='99029';
 const passage=cite=>({sections:[{label:'Reading 1',cite,text:'Synthetic first reading'},
  {label:'Gospel',cite:'Matthew 8:5-11',text:'Synthetic Gospel'}],audio});
 const staleCitation={first:'Isaiah 4:2-6',gospel:'Matthew 8:5-11'};
 for(const feed of [{},{[date]:passage('Isaiah 4:2-6')},{[date]:{sections:[],audio}}]){
  const {reading,requests}=await exercise(null,{date,feed,cached:staleCitation,reject:true});
  assert.equal(requests,0);
  for(const [key,expected] of Object.entries({
   first:'Isaiah 2:1-5',psalm:'Psalm 122:1-2, 3-4b, 4cd-5, 6-7, 8-9',
   acclamation:'See Psalm 80:4',gospel:'Matthew 8:5-11'
  }))assert.equal(reading[key],expected,key);
  for(const showAudio of [true,false]){
   const html=render(reading,date,showAudio);
   assert.match(html,/112927\.cfm/);
   assert.match(html,/112921\.cfm/);
   assert.doesNotMatch(html,/Isaiah 4:2|Synthetic first reading|<iframe|podcasts\/audio\//);
  }
 }
 const matching=passage('Isaiah 2:1–5');
 const {reading}=await exercise(null,{date,feed:{[date]:matching}});
 assert.equal(reading.full,matching);
 assert.match(render(reading,date),/Synthetic first reading/);
 assert.match(render(reading,date),/tracks%2F99029/);
 assert.doesNotMatch(render(reading,date),/112921\.cfm/);
});

test('June 28 and June 29 reject Vigil text, mixed feeds, and Vigil audio in the daytime slot',async()=>{
 const vigilSections=[{label:'Reading I',cite:'Acts 3:1-10',text:'Synthetic Vigil first'},
  {label:'Reading II',cite:'Galatians 1:11-20'},{label:'Gospel',cite:'John 21:15-19',text:'Synthetic Vigil Gospel'}];
 for(const [date,first,gospel,link,acclamation] of [
  ['2027-06-28','Genesis 18:16-33','Matthew 8:18-22','062827.cfm','Psalm 95:8'],
  ['2027-06-29','Acts 12:1-11','Matthew 16:13-19','062927-Day.cfm','Matthew 16:18']
 ]){
  const mixed=[{label:'Reading I',cite:first},{label:'Reading II',cite:'Gal 1:11–20'},
   {label:'Gospel',cite:gospel},{label:'Or',cite:'Jn 21:15–19'}];
  for(const sections of [vigilSections,mixed,[]]){
   const feed={[date]:{sections,audio:'92800000',audio_suffix:'vigil'}};
   const {reading,requests}=await exercise(null,{date,feed,cached:{gospel:'John 21:15-19'}});
   assert.equal(requests,0);
   assert.equal(reading.full,undefined);
   assert.equal(reading.first,first);
   assert.equal(reading.gospel,gospel);
   assert.equal(reading.acclamation,acclamation);
   const html=render(reading,date);
   assert.ok(html.includes(link));
   assert.doesNotMatch(html,/Synthetic Vigil|92800000|\.cfm-vigil|<iframe|podcasts\/audio/);
  }
 }
});

test('verified June 28 and June 29 dated text wins, with only applicable audio',async()=>{
 for(const [date,first,gospel,suffix] of [
  ['2027-06-28','Gn 18:16–33','Mt 8:18–22',''],
  ['2027-06-29','Acts 12:1–11','Matthew 16:13–19','day']
 ]){
  const record={audio:'92900000',audio_suffix:suffix,sections:[
   {label:'Reading I',cite:first,text:'Synthetic correct opening'},
   {label:'Gospel',cite:gospel,text:'Synthetic correct Gospel'}]};
  const good=await exercise(null,{date,feed:{[date]:record}});
  assert.equal(good.reading.full,record);
  assert.match(render(good.reading,date),/tracks%2F92900000/);
  const badRecord={...record,audio_suffix:'vigil'};
  const {reading}=await exercise(null,{date,feed:{[date]:badRecord}});
  const html=render(reading,date);
  assert.match(html,/Synthetic correct Gospel/);
  assert.doesNotMatch(html,/tracks%2F92900000|podcasts\/audio/);
 }
});

test('June 29 can offer an explicitly marked Day audio-only record, but never an unmarked one',async()=>{
 const date='2027-06-29';
 for(const suffix of ['day','']){
  const record={audio:'92900000',audio_suffix:suffix,sections:[]};
  const {reading}=await exercise(null,{date,feed:{[date]:record}});
  const html=render(reading,date);
  assert.match(html,/2 Timothy 4:6-8, 17-18/);
  if(suffix)assert.match(html,/june-29-2027-day/);
  else assert.doesNotMatch(html,/tracks%2F92900000|podcasts\/audio/);
 }
});

test('July 3 2027 offers the appointed Saint Thomas Mass references without a dated feed',async()=>{
 const date='2027-07-03';
 const {reading,requests}=await exercise(null,{date,reject:true,cached:{gospel:'Matthew 9:14-17'}});
 assert.equal(requests,0);
 assert.deepEqual([reading.first,reading.psalm,reading.acclamation,reading.gospel],
  ['Ephesians 2:19-22','Psalm 117:1bc, 2','John 20:29','John 20:24-29']);
 assert.equal(reading.second,undefined);
 const view=render(reading,date,false);
 assert.match(view,/readings\/070327\.cfm/);
 assert.match(view,/U.S. Lectionary 593/);
 const full={title:'Feast of Saint Thomas, Apostle',sections:[
  {label:'Reading 1',cite:'Ephesians 2:19–22',text:'Local fixture.'},
  {label:'Gospel',cite:'John 20:24–29',text:'Local fixture.'}]};
 const official=await exercise(null,{date,reject:true,feed:{[date]:full}});
 assert.equal(official.reading.full,full);
 assert.equal(official.requests,0);
});

test('2027 Transfiguration refuses a wrong-year feed and offers the Year B Mass',async()=>{
 const date='2027-08-06';
 const full=(book)=>({title:'Feast of the Transfiguration of the Lord',audio:'123456',
  sections:[{label:'Reading 1',cite:'Daniel 7:9–10, 13–14',text:'Local fixture.'},
   {label:'Gospel',cite:book,text:'Local fixture.'}]});
 for(const bad of ['Matthew 17:1-9','Luke 9:28b-36']){
  const {reading,requests}=await exercise(null,{date,reject:true,feed:{[date]:full(bad)}});
  assert.equal(requests,0);
  assert.equal(reading.full,undefined);
  assert.equal(reading.recording,undefined);
  const view=render(reading,date);
  for(const cite of ['Daniel 7:9-10, 13-14','Psalm 97:1-2, 5-6, 9','2 Peter 1:16-19','Matthew 17:5','Mark 9:2-10'])
   assert.ok(view.includes(cite),cite);
  assert.match(view,/readings\/080627\.cfm/);
  assert.doesNotMatch(view,/<iframe/);
 }
 const correct=full('Mark 9:2–10');
 const supplied=await exercise(null,{date,reject:true,feed:{[date]:correct}});
 assert.equal(supplied.reading.full,correct);
 assert.match(render(supplied.reading,date),/tracks%2F123456/);
 const recording={audio:'321'};
 const audioOnly=await exercise(null,{date,reject:true,feed:{[date]:recording}});
 assert.equal(audioOnly.reading.recording,recording);
});

test('Visitation 2027 keeps the two appointed first-reading options and correct Gospel',async()=>{
 const date='2027-05-31';
 const sources=['Zephaniah 3:14–18a','Romans 12:9–16'];
 const full=(first)=>({audio:'123456',
  sections:[{label:'Reading I',cite:first,text:'Local first reading fixture.'},
   {label:'Gospel',cite:'Luke 1:39–56',text:'Local Gospel fixture.'}]});
 const unrelated=full('Tobit 1:3; 2:1a-8');
 const {reading,requests}=await exercise(null,{date,reject:true,feed:{[date]:unrelated}});
 assert.equal(requests,0);
 assert.equal(reading.full,undefined);
 assert.equal(reading.recording,undefined);
 assert.equal(reading.second,undefined);
 const view=render(reading,date);
 for(const cite of ['Zephaniah 3:14-18a or Romans 12:9-16','Isaiah 12:2-3, 4bcd, 5-6','See Luke 1:45','Luke 1:39-56'])
  assert.ok(view.includes(cite),cite);
 assert.match(view,/readings\/053127\.cfm/);
 assert.doesNotMatch(view,/<iframe/);
 const all=full(sources[0]);all.sections.splice(1,0,{label:'Or',cite:sources[1],text:'Local alternative fixture.'});
 for(const official of [...sources.map(full),all]){
  const loaded=await exercise(null,{date,feed:{[date]:official}});
  assert.equal(loaded.reading.full,official);
  assert.match(render(loaded.reading,date),/tracks%2F123456/);
 }
});

test('2027 Our Lady of Sorrows shows the September 15 appointments if text or correct audio is missing',async()=>{
 const date='2027-09-15';
 const weekday={audio:'123123',sections:[
  {label:'Reading I',cite:'1 Timothy 3:14–16',text:'Local fixture.'},
  {label:'Gospel',cite:'Luke 7:31–35',text:'Local fixture.'}]};
 for(const feed of [{},{[date]:weekday}]){
  const {reading,requests}=await exercise(null,{date,feed,reject:true});
  assert.equal(requests,0);
  assert.equal(reading.full,undefined);
  assert.equal(reading.recording,undefined);
  assert.equal(reading.second,undefined);
  const html=render(reading,date);
  for(const cite of ['1 Timothy 3:14-16','Psalm 111:1-2, 3-4, 5-6','John 19:25-27 or Luke 2:33-35'])
   assert.ok(html.includes(cite),cite);
  assert.match(html,/optional Sequence/);
  assert.match(html,/readings\/091527\.cfm/);
  assert.doesNotMatch(html,/<iframe/);
 }
});

test('Our Lady of Sorrows accepts both appointed Gospel options and does not require the Sequence',async()=>{
 const date='2027-09-15';
 const section=(label,cite)=>({label,cite,text:'Local fixture.'});
 const first=section('Reading I','1 Timothy 3:14–16');
 const john=section('Gospel','John 19:25–27');
 const luke=section('Gospel','Luke 2:33–35');
 for(const sections of [[first,john],[first,luke],[first,section('Sequence',''),john,section('OR:','Luke 2:33–35')],[first,john,luke]]){
  const record={audio:'456456',sections};
  const {reading}=await exercise(null,{date,feed:{[date]:record}});
  assert.equal(reading.full,record);
  assert.match(render(reading,date),/tracks%2F456456/);
  if(sections.some(s=>s.label==='Sequence')) assert.match(render(reading,date),/>Sequence</);
 }
 for(const sections of [[first,john,section('Or','Luke 7:31–35')],[section('Reading I','Hebrews 5:7–9'),john]]){
  const {reading}=await exercise(null,{date,feed:{[date]:{audio:'456456',sections}}});
  assert.equal(reading.full,undefined);
  assert.equal(reading.recording,undefined);
 }
 const recording={audio:'456456'};
 const {reading}=await exercise(null,{date,feed:{[date]:recording}});
 assert.equal(reading.recording,recording);
});

test('November 18 2027 keeps the appointed weekday Mass without replacing the optional calendar observance',async()=>{
 const date='2027-11-18';
 const wrong={audio:'1818',sections:[{label:'Reading I',cite:'Acts 28:11-16, 30-31',text:'Local fixture.'},
  {label:'Gospel',cite:'Matthew 14:22-33',text:'Local fixture.'}]};
 for(const feed of [{},{[date]:wrong}]){
  const {reading,requests}=await exercise(null,{date,feed,reject:true,cached:{gospel:'Luke 19:11-28'}});
  assert.equal(requests,0);
  assert.equal(reading.full,undefined);
  assert.equal(reading.recording,undefined);
  assert.equal(reading.second,undefined);
  const html=render(reading,date);
  for(const cite of ['1 Maccabees 2:15-29','Psalm 50:1b-2, 5-6, 14-15','Psalm 95:8','Luke 19:41-44'])
   assert.ok(html.includes(cite),cite);
  assert.match(html,/readings\/111827\.cfm/);
  assert.doesNotMatch(html,/<iframe/);
 }
 const official={audio:'1127',sections:[{label:'Reading I',cite:'1 Maccabees 2:15–29',text:'Local fixture.'},
  {label:'Gospel',cite:'Luke 19:41–44',text:'Local fixture.'}]};
 const {reading}=await exercise(null,{date,feed:{[date]:official}});
 assert.equal(reading.full,official);
 assert.match(render(reading,date),/tracks%2F1127/);
 const recording={audio:'111827'};
 const audioOnly=await exercise(null,{date,feed:{[date]:recording}});
 assert.equal(audioOnly.reading.recording,recording);
});

test('in 2027, Christmas Eve morning and Vigil offer the correct distinct references',async()=>{
 const date='2027-12-24';
 const mismatched={audio:'1234',audio_suffix:'vigil',sections:[
  {label:'Reading I',cite:'Isaiah 62:1–5',text:'Local fixture.'},{label:'Gospel',cite:'Matthew 1:1–25'}]};
 const {reading,requests}=await exercise(null,{date,feed:{[date]:mismatched},reject:true});
 assert.equal(requests,0);
 assert.equal(reading.full,undefined);
 assert.equal(reading.recording,undefined);
 const morning=render(reading,date);
 assert.match(morning,/Luke 1:67-79/);
 assert.match(morning,/readings\/122427\.cfm/);
 assert.doesNotMatch(morning,/tracks%2F1234|Matthew 1:/);
 const vigil=render(reading,date,true,false,'sunday','sunday','vigil');
 assert.match(vigil,/Matthew 1:1-25 or Matthew 1:18-25/);
 assert.match(vigil,/readings\/122527-Vigil\.cfm/);
 assert.doesNotMatch(vigil,/tracks%2F|\/podcasts\/audio\//);
 const official={sections:[{label:'Reading I',cite:'2 Samuel 7:1–5, 8b–12, 14a, 16',text:'Local fixture.'},
  {label:'Gospel',cite:'Luke 1:67–79'}],audio:'4321'};
 const result=await exercise(null,{date,feed:{[date]:official}});
 assert.equal(result.reading.full,official);
 assert.match(render(result.reading,date),/tracks%2F4321/);
});

test('in 2027, Christmas Day retains both complete Gospel forms and distinct Night and Dawn references',async()=>{
 const date='2027-12-25';
 const sections=[{label:'Reading I',cite:'Isaiah 52:7–10',text:'Local fixture.'}];
 for(const [cite,valid] of [['John 1:1–18',true],['John 1:1–5, 9–14',true],['John 1:1–5',false]]){
  const record={sections:[...sections,{label:'Gospel',cite,text:'Local fixture.'}],audio:'98765',audio_suffix:'day'};
  const result=await exercise(null,{date,feed:{[date]:record}});
  assert.equal(result.reading.full,valid?record:undefined,cite);
  assert.equal(render(result.reading,date).includes('tracks%2F98765'),valid,cite);
 }
 for(const [form,source,gospel] of [['night','Night','Luke 2:1-14'],['dawn','Dawn','Luke 2:15-20']]){
  const html=render(null,date,true,false,'sunday','sunday',form);
  assert.ok(html.includes(gospel),gospel);
  assert.ok(html.includes(`/122527-${source}.cfm`));
  assert.doesNotMatch(html,/tracks%2F|\/podcasts\/audio\//);
 }
});

test('October 2027 apostolic feasts retain their appointed citations and reject unrelated weekday feeds',async()=>{
 for(const [date,first,psalm,acclamation,gospel,page,number,slug] of [
  ['2027-10-18','2 Timothy 4:10-17b','Psalm 145:10-11, 12-13, 17-18','See John 15:16','Luke 10:1-9','101827','661','october-18-2027'],
  ['2027-10-28','Ephesians 2:19-22','Psalm 19:2-3, 4-5','See Te Deum','Luke 6:12-16','102827','666','october-28-2027']
 ]){
  const section=(label,cite)=>({label,cite,text:'Local fixture.'});
  const good={audio:'123456',sections:[section('Reading 1',first.replace(/-/g,'–')),section('Responsorial Psalm',psalm),
   section('Alleluia',acclamation),section('Gospel',gospel.replace(/-/g,'–'))]};
  const weekday={audio:'654321',sections:[section('Reading 1','Romans 4:20-25'),section('Gospel','Luke 12:13-21')]};
  for(const feed of [{},{[date]:weekday},{[date]:{...good,sections:[good.sections[0],weekday.sections[1]]}},
    {[date]:{...good,sections:[weekday.sections[0],good.sections[3]]}},{[date]:{audio:'654321',audio_suffix:'weekday'}}]){
   const {reading,requests}=await exercise(null,{date,feed,reject:true,cached:{gospel:'Luke 12:13-21'}});
   assert.equal(requests,0);
   assert.equal(reading.full,undefined);
   assert.equal(reading.recording,undefined);
   assert.equal(reading.second,undefined);
   const html=render(reading,date);
   for(const cite of [first,psalm,acclamation,gospel])assert.ok(html.includes(cite),cite);
   assert.ok(html.includes('readings/'+page+'.cfm'));
   assert.ok(html.includes('U.S. Lectionary '+number));
   assert.ok(html.includes(slug+'"'));
   assert.doesNotMatch(html,/<iframe|Luke 12:13-21/);
  }
  const offline=await exercise(null,{date,reject:true});
  assert.equal(offline.requests,0);
  assert.equal(offline.reading.gospel,gospel);
  const supplied=await exercise(null,{date,feed:{[date]:good}});
  assert.equal(supplied.reading.full,good);
  assert.equal(supplied.requests,0);
  assert.match(render(supplied.reading,date),/tracks%2F123456/);
  const badSuffix=await exercise(null,{date,feed:{[date]:{...good,audio_suffix:'weekday'}}});
  assert.equal(badSuffix.reading.full.sections,good.sections);
  assert.doesNotMatch(render(badSuffix.reading,date),/<iframe|2027-weekday/);
  const recording={audio:'234567'};
  const audioOnly=await exercise(null,{date,feed:{[date]:recording}});
  assert.equal(audioOnly.reading.recording,recording);
  assert.match(render(audioOnly.reading,date),/tracks%2F234567/);
 }
 // Adjacent dates still use the normal provider and retain ordinary feeds.
 for(const date of ['2027-10-19','2027-10-26']){
  const ordinary={sections:[{label:'Gospel',cite:'Luke 12:35-38',text:'Local fixture.'}],audio:'111111'};
  const loaded=await exercise(null,{date,feed:{[date]:ordinary}});
  assert.equal(loaded.reading.full,ordinary);
  assert.match(render(loaded.reading,date),/tracks%2F111111/);
  const offline=await exercise(null,{date,reject:true});
  assert.equal(offline.requests,1);
  assert.equal(offline.reading,null);
 }
});

test('Immaculate Conception 2027 preserves appointed citations and rejects unrelated feeds',async()=>{
 const date='2027-12-08';
 const refs=['Genesis 3:9-15, 20','Psalm 98:1, 2-3ab, 3cd-4','Ephesians 1:3-6, 11-12','See Luke 1:28','Luke 1:26-38'];
 const labels=['Reading 1','Responsorial Psalm','Reading 2','Alleluia','Gospel'];
 const full={title:'Solemnity of the Immaculate Conception',audio:'987654',sections:refs.map((cite,i)=>({label:labels[i],cite,text:'Fixture only for '+labels[i]}))};
 const wrong={title:'Wednesday of Advent',audio:'887654',sections:[{label:'Reading 1',cite:'Isaiah 40:25-31',text:'Unrelated weekday fixture'},{label:'Gospel',cite:'Matthew 11:28-30',text:'Unrelated weekday fixture'}]};
 for(const feed of [{},{[date]:wrong}]){
  const r=await exercise(null,{date,feed,reject:true});
  assert.equal(r.requests,0);assert.ok(!r.reading.full);
  const html=render(r.reading,date,true);
  for(const ref of refs)assert.ok(html.includes(ref),ref);
  assert.match(html,/120827[.]cfm/);assert.match(html,/Lectionary 689/);
  assert.doesNotMatch(html,/Unrelated weekday|887654/);
 }
 const r=await exercise(null,{date,feed:{[date]:full},reject:true});
 assert.equal(r.requests,0);assert.equal(r.reading.full,full);
 assert.match(render(r.reading,date,true),/Fixture only for Gospel/);
 assert.match(render(r.reading,date,true),/987654/);
 const wrongTrack={...full,audio_suffix:'vigil'};
 const ra=await exercise(null,{date,feed:{[date]:wrongTrack},reject:true});
 const html=render(ra.reading,date,true);
 assert.match(html,/Fixture only for Gospel/);
 assert.doesNotMatch(html,/987654|2027-vigil/);
 assert.match(html,/daily-mass-reading-podcast-december-8-2027/);
 const neighbor='2027-12-09',control=await exercise(null,{date:neighbor,feed:{[neighbor]:wrong}});
 assert.equal(control.reading.full,wrong);
 assert.match(render(control.reading,neighbor,true),/887654/);
});

test('First Sunday of Lent 2027 preserves appointed citations and rejects unrelated feeds',async()=>{
 const date='2027-02-14';
 const refs=['Genesis 9:8-15','Psalm 25:4-5, 6-7, 8-9','1 Peter 3:18-22','Matthew 4:4b','Mark 1:12-15'];
 const labels=['Reading 1','Responsorial Psalm','Reading 2','Verse Before the Gospel','Gospel'];
 const full={title:'First Sunday of Lent',audio:'987654',sections:refs.map((cite,i)=>({label:labels[i],cite,text:'Fixture only for '+labels[i]}))};
 const wrong={title:'Saturday after Ash Wednesday',audio:'887654',sections:[{label:'Reading 1',cite:'Isaiah 58:9b-14',text:'Unrelated weekday fixture'},{label:'Gospel',cite:'Luke 5:27-32',text:'Unrelated weekday fixture'}]};
 for(const feed of [{},{[date]:wrong}]){
  const r=await exercise(null,{date,feed,reject:true});
  assert.equal(r.requests,0);assert.ok(!r.reading.full);
  const html=render(r.reading,date,true);
  for(const ref of refs)assert.ok(html.includes(ref),ref);
  assert.match(html,/021427[.]cfm/);assert.match(html,/Lectionary 23/);
  assert.doesNotMatch(html,/Unrelated weekday|887654/);
 }
 const r=await exercise(null,{date,feed:{[date]:full},reject:true});
 assert.equal(r.requests,0);assert.equal(r.reading.full,full);
 assert.match(render(r.reading,date,true),/Fixture only for Verse Before the Gospel/);
 assert.match(render(r.reading,date,true),/987654/);
 const ra=await exercise(null,{date,feed:{[date]:{...full,audio_suffix:'vigil'}},reject:true});
 const html=render(ra.reading,date,true);
 assert.match(html,/Fixture only for Gospel/);
 assert.doesNotMatch(html,/987654|2027-vigil/);
 assert.match(html,/daily-mass-reading-podcast-february-14-2027/);
 const neighbor='2027-02-13',control=await exercise(null,{date:neighbor,feed:{[neighbor]:wrong}});
 assert.equal(control.reading.full,wrong);
 assert.match(render(control.reading,neighbor,true),/887654/);
});

test('December 19–21 keep all Mass citations and reject the wrong Sunday text or recording',async()=>{
 const saturday='2026-12-19', sunday='2026-12-20', monday='2026-12-21';
 const sets={
  [saturday]:['Judges 13:2-7, 24-25a','Psalm 71:3-4a, 5-6ab, 16-17','O Root of Jesse','Luke 1:5-25'],
  [sunday]:['2 Samuel 7:1-5, 8b-12, 14a, 16','Psalm 89:2-3, 4-5, 27, 29','Romans 16:25-27','Luke 1:38','Luke 1:26-38'],
  [monday]:['Song of Songs 2:8-14 or Zephaniah 3:14-18a','Psalm 33:2-3, 11-12, 20-21','O Emmanuel','Luke 1:39-45']
 };
 const recording='2439184323', wrongTrack='2439184251';
 const standard=(date,audio,refs=sets[date])=>{
  const labels=date===sunday?['Reading 1','Responsorial Psalm','Reading 2','Alleluia','Gospel']:
   ['Reading 1','Responsorial Psalm','Alleluia','Gospel'];
  return {audio,sections:refs.map((cite,i)=>({label:labels[i],cite,text:'Fixture '+labels[i]}))};
 };
 const good=standard(sunday,recording);
 const sat=standard(saturday,wrongTrack),mon=standard(monday,'778899');
 for(const [date,refs] of Object.entries(sets)){
  const r=await exercise(null,{date,feed:{},reject:true});
  assert.equal(r.requests,0);assert.ok(!r.reading.full);
  const html=render(r.reading,date,true);
  for(const ref of refs)assert.ok(html.includes(ref),ref);
 }
 for(const wrong of [sat,mon,{...good,sections:good.sections.filter(s=>s.label!=='Reading 2')},
   {...good,sections:good.sections.map(s=>s.label==='Reading 2'?{...s,cite:'Romans 8:14-17'}:s)}]){
  const r=await exercise(null,{date:sunday,feed:{[sunday]:wrong},reject:true});
  assert.equal(r.requests,0);assert.ok(!r.reading.full);
  const html=render(r.reading,sunday,true);assert.match(html,/Lectionary 11/);
  assert.doesNotMatch(html,/Fixture|2439184251|2439184323|778899/);
 }
 for(const [sample,isFull,isAudio] of [[good,true,true],[{audio:recording,sections:[]},false,true],
   [{...good,audio:wrongTrack,audio_suffix:'vigil'},true,false],[{audio:wrongTrack,sections:[]},false,false]]){
  const r=await exercise(null,{date:sunday,feed:{[sunday]:sample},reject:true});
  assert.equal(Boolean(r.reading.full),isFull);
  const html=render(r.reading,sunday,true);
  assert.equal(html.includes(recording),isAudio);assert.doesNotMatch(html,/2439184251|2026-vigil/);
  assert.match(html,/daily-mass-reading-podcast-december-20-2026/);
 }
 const feed={[saturday]:sat,[monday]:mon};
 const neighbors=await exercise(null,{date:sunday,feed,reject:true});
 assert.ok(!neighbors.reading.full);assert.match(render(neighbors.reading,sunday,true),/Lectionary 11/);
 for(const [date,full] of Object.entries(feed)){
  const r=await exercise(null,{date,feed});assert.equal(r.reading.full,full);
 }
});

const lateMay2027Cases=[
 ['2027-05-23','052327','165',['Deuteronomy 4:32-34, 39-40','Psalm 33:4-5, 6, 9, 18-19, 20, 22','Romans 8:14-17','Revelation 1:8','Matthew 28:16-20']],
 ['2027-05-30','053027','168',['Exodus 24:3-8','Psalm 116:12-13, 15-16, 17-18','Hebrews 9:11-15','John 6:51','Mark 14:12-16, 22-26']]
];
const lateMayFixture=(refs, audio, corpusChristi=false)=>{
 const labels=['Reading 1','Responsorial Psalm','Reading 2','Alleluia','Gospel'];
 const sections=refs.map((cite,i)=>({label:labels[i],cite,text:'Synthetic '+labels[i]}));
 if(corpusChristi)sections.splice(3,0,{label:'Sequence',text:'Synthetic longer sequence'},{label:'OR',text:'Synthetic shorter sequence'});
 return {sections,audio};
};
for (const [date,page,number,refs] of lateMay2027Cases) {
 test(date+' solemnity keeps its own readings, audio, and offline citations',async()=>{
  const full=lateMayFixture(refs,'987654',number==='168');
  const other=lateMay2027Cases.find(c=>c[0]!==date);
  const wrong=lateMayFixture(other[3],'887654',number==='165');
  for(const feed of [{},{[date]:wrong}]){
   const r=await exercise(null,{date,feed,reject:true});
   assert.equal(r.requests,0);assert.ok(!r.reading.full);
   const html=render(r.reading,date,true);
   for(const ref of refs)assert.ok(html.includes(ref),ref);
   assert.ok(html.includes(page+'.cfm'));assert.ok(html.includes('Lectionary '+number));
   assert.doesNotMatch(html,/887654|Synthetic/);
  }
  const ok=await exercise(null,{date,feed:{[date]:full},reject:true});
  assert.equal(ok.reading.full,full);
  assert.match(render(ok.reading,date,true),/987654/);
  if(number==='168'){
   assert.match(render(ok.reading,date,true),/Synthetic longer sequence[\s\S]*Synthetic shorter sequence/);
   const shorter={...full,sections:full.sections.filter(s=>!['Sequence','OR'].includes(s.label))};
   const r=await exercise(null,{date,feed:{[date]:shorter},reject:true});
   assert.equal(r.reading.full,shorter);
  }
  const wrongAudio=await exercise(null,{date,feed:{[date]:{...full,audio_suffix:'vigil'}},reject:true});
  const html=render(wrongAudio.reading,date,true);
  assert.match(html,/Synthetic Gospel/);assert.doesNotMatch(html,/987654|2027-vigil/);
 });
}

const dec22And23=[
 ['2026-12-22','22','198','2439184614',['1 Samuel 1:24-28','1 Samuel 2:1, 4-5, 6-7, 8abcd','O King of all nations','Luke 1:46-56']],
 ['2026-12-23','23','199','2439184740',['Malachi 3:1-4, 23-24','Psalm 25:4-5ab, 8-9, 10 and 14','O King of all nations','Luke 1:57-66']]
];
for(const [date,day,number,track,refs] of dec22And23){
 test(date+' keeps complete offline citations and rejects the neighboring Mass and recording',async()=>{
  const labels=['Reading 1','Responsorial Psalm','Alleluia','Gospel'];
  const fixture=(cites,audio)=>({audio,sections:cites.map((cite,i)=>({
    label:labels[i],cite:i===2?'':cite,text:'Synthetic '+labels[i]
  }))});
  const [neighbor,,,neighborTrack,otherRefs]=dec22And23.find(c=>c[0]!==date);
  const valid=fixture(refs,track), swapped=fixture(otherRefs,neighborTrack);
  for(const feed of [{},{[neighbor]:swapped},{[date]:swapped}]){
   const r=await exercise(null,{date,feed,reject:true});
   assert.equal(r.requests,0);assert.ok(!r.reading.full);
   const html=render(r.reading,date,true);
   for(const ref of refs)assert.ok(html.includes(ref),ref);
   assert.match(html,new RegExp('Lectionary '+number));
   assert.doesNotMatch(html,/Synthetic|2439184614|2439184740/);
  }
  for(const [sample,full,audio] of [
   [valid,true,true],[{audio:track,sections:[]},false,true],
   [{audio:neighborTrack,sections:[]},false,false],
   [{...valid,audio:neighborTrack},true,false],[{...valid,audio_suffix:'vigil'},true,false],
   [{...swapped,audio:track},false,false]
  ]){
   const r=await exercise(null,{date,feed:{[date]:sample},reject:true});
   assert.equal(Boolean(r.reading.full),full);
   const html=render(r.reading,date,true);
   assert.equal(html.includes('Synthetic Gospel'),full);
   assert.equal(html.includes(track),audio);
   assert.ok(!html.includes(neighborTrack));
   assert.match(html,new RegExp('daily-mass-reading-podcast-december-'+day+'-2026(?:["?]|$)'));
  }
 });
}

const adventDec14To16=[
 ['14','187',['Numbers 24:2-7, 15-17a','Psalm 25:4-5ab, 6 and 7bc, 8-9','Psalm 85:8','Matthew 21:23-27']],
 ['15','188',['Zephaniah 3:1-2, 9-13','Psalm 34:2-3, 6-7, 17-18, 19 and 23','Come, O Lord, do not delay','Matthew 21:28-32']],
 ['16','189',['Isaiah 45:6c-8, 18, 21c-25','Psalm 85:9ab, 10, 11-12, 13-14','See Isaiah 40:9-10','Luke 7:18b-23']]
];
for(const [day,number,refs] of adventDec14To16){
 const date='2026-12-'+day;
 test(date+' preserves all appointed Mass references and prioritizes the official feed',async()=>{
  const fallback=await exercise(null,{date,reject:true});
  assert.equal(fallback.requests,0);assert.ok(!fallback.reading.full);
  const html=render(fallback.reading,date,true);
  for(const ref of refs)assert.ok(html.includes(ref),ref);
  assert.ok(!fallback.reading.second);
  assert.match(html,new RegExp('Lectionary '+number));
  assert.match(html,new RegExp('12'+day+'26[.]cfm'));
  assert.match(html,new RegExp('daily-mass-reading-podcast-december-'+day+'-2026'));
  const labels=[day==='15'?'Reading I':'Reading 1','Responsorial Psalm','Alleluia','Gospel'];
  const full={audio:'12345',sections:refs.map((cite,i)=>({
   label:labels[i],cite:day==='15'&&i===2?'':cite,text:'Synthetic '+labels[i]
  }))};
  const supplied=await exercise(null,{date,feed:{[date]:full},reject:true});
  assert.equal(supplied.requests,0);assert.equal(supplied.reading.full,full);
  assert.match(render(supplied.reading,date,true),/Synthetic Gospel/);
  assert.match(render(supplied.reading,date,true),/12345/);
 });
}

const adventDec13And17To18=[
 ['13','8',['Isaiah 61:1-2a, 10-11','Luke 1:46-48, 49-50, 53-54','1 Thessalonians 5:16-24','Isaiah 61:1 (cited in Luke 4:18)','John 1:6-8, 19-28']],
 ['17','193',['Genesis 49:2, 8-10','Psalm 72:1-2, 3-4ab, 7-8, 17','O Wisdom of our God Most High','Matthew 1:1-17']],
 ['18','194',['Jeremiah 23:5-8','Psalm 72:1-2, 12-13, 18-19','O Leader of the House of Israel','Matthew 1:18-25']]
];
for(const [day,number,refs] of adventDec13And17To18){
 const date='2026-12-'+day;
 test(date+' provides the verified Advent references, without overriding a valid official feed',async()=>{
  const fallback=await exercise(null,{date,reject:true});
  assert.equal(fallback.requests,0);
  assert.ok(!fallback.reading.full);
  assert.equal(Boolean(fallback.reading.second),day==='13');
  const html=render(fallback.reading,date,true);
  for(const ref of refs)assert.ok(html.includes(ref),ref);
  assert.match(html,new RegExp('Lectionary '+number+'[.]'));
  assert.match(html,new RegExp('12'+day+'26[.]cfm'));
  assert.match(html,new RegExp('daily-mass-reading-podcast-december-'+day+'-2026'));
  const labels=day==='13'?['Reading 1','Responsorial Psalm','Reading 2','Alleluia','Gospel']:
   ['Reading 1','Responsorial Psalm','Alleluia','Gospel'];
  const full={audio:'12345',sections:refs.map((cite,i)=>({
   label:labels[i],cite:labels[i]==='Alleluia'&&day!=='13'?'':cite,text:'Synthetic '+labels[i]
  }))};
  const supplied=await exercise(null,{date,feed:{[date]:full},reject:true});
  assert.equal(supplied.requests,0);
  assert.equal(supplied.reading.full,full);
  const rendered=render(supplied.reading,date,true);
  assert.match(rendered,/Synthetic Gospel/);
  assert.match(rendered,/12345/);
 });
}

const january2027Sundays=[
 ['17',65,['1 Samuel 3:3b-10, 19','Psalm 40:2, 4, 7-8, 8-9, 10','1 Corinthians 6:13c-15a, 17-20','John 1:41, 17b','John 1:35-42']],
 ['24',68,['Jonah 3:1-5, 10','Psalm 25:4-5, 6-7, 8-9','1 Corinthians 7:29-31','Mark 1:15','Mark 1:14-20']],
 ['31',71,['Deuteronomy 18:15-20','Psalm 95:1-2, 6-7, 7-9','1 Corinthians 7:32-35','Matthew 4:16','Mark 1:21-28']]
];
for(const [day,lectionary,refs] of january2027Sundays){
 const date='2027-01-'+day;
 test(date+' shows the five verified Sunday references offline and preserves the dated official feed',async()=>{
  const offline=await exercise(null,{date,reject:true});
  assert.equal(offline.requests,0);
  assert.ok(!offline.reading.full);
  const html=render(offline.reading,date,true);
  for(const ref of refs)assert.ok(html.includes(ref),ref);
  assert.match(html,new RegExp('Lectionary '+lectionary+'[.]'));
  assert.match(html,new RegExp('01'+day+'27[.]cfm'));
  assert.match(html,new RegExp('daily-mass-reading-podcast-january-'+day+'-2027'));
  const labels=['Reading 1','Responsorial Psalm',day==='17'?'Reading II':'Reading 2','Alleluia','Gospel'];
  const full={audio:'12345',sections:refs.map((cite,i)=>({
   cite,label:labels[i],text:'Synthetic '+labels[i]
  }))};
  const online=await exercise(null,{date,feed:{[date]:full},reject:true});
  assert.equal(online.requests,0);
  assert.equal(online.reading.full,full);
  const rendered=render(online.reading,date,true);
  assert.match(rendered,/Synthetic Gospel/);
  assert.match(rendered,/12345/);
 });
}

test('Offline Mass citations agree with every verified dated-page row from December 13 onward',async()=>{
 // The Readings import publishes only these verified rows; Mass must show the same service offline.
 const rows=JSON.parse(fs.readFileSync(path.join(__dirname,'..','tools','dec11-readings-pilot','verified.json'),'utf8'));
 const dash=s=>String(s).replace(/[‐-―−]/g,'-');
 const dates=Object.keys(rows).filter(date=>date>='2026-12-13').sort();
 assert.ok(dates.includes('2027-01-10'),'coverage runs through the Baptism of the Lord');
 for(const date of dates){
  const r=await exercise(null,{date,reject:true});
  assert.equal(r.requests,0,date+' has offline citations');
  const html=dash(render(r.reading,date,false));
  const row=rows[date];
  for(const key of ['first','psalm','second','acclamation','gospel']){
   const ref=row[key];
   if(!ref)continue;
   // Match the exact verse range in the selected field as well as the
   // rendered view. A substring elsewhere or a longer wrong verse range
   // is not a match. Existing authorized alternatives can accompany a
   // default-only backend pin; explicit option lists must match in order.
   const normalize=key==='psalm'?s=>s.replace(/(\d[abcde]*)\s+and\s+(?=\d)/g,'$1, '):s=>s;
   const canonical=s=>normalize(dash(s)).replace(/\s+/g,' ').trim();
   const options=s=>String(s||'').split(/\bor\b/i).map(canonical);
   const got=options(r.reading[key]);
   const want=options(ref);
   for(const expected of want)assert.ok(got.includes(expected),`${date} ${key} ${expected}; got ${got.join(' or ')}`);
   if(row[key+'_options'])assert.deepEqual(got,row[key+'_options'].map(canonical),`${date} ${key} option order`);
   assert.ok(normalize(html).includes(normalize(dash(ref))),`${date} ${key} ${ref}`);
  }
  // This historical fallback deliberately displays the witnessed acclamation
  // incipit rather than a Scripture citation. Preserve it; no other nonempty
  // value is permitted for an uncited pin.
  if(row.acclamation_uncited){
   if(date==='2026-12-21')assert.equal(r.reading.acclamation,'O Emmanuel');
   else assert.ok(!r.reading.acclamation,`${date} uncited acclamation must not invent a citation`);
  }
 }
});

test('Christmas-season fallbacks keep printed options and the Baptism Gospel from Mark 1:7',async()=>{
 const baptism=render((await exercise(null,{date:'2027-01-10',reject:true})).reading,'2027-01-10',false);
 for(const ref of ['Isaiah 42:1-4, 6-7 or Isaiah 55:1-11','Acts 10:34-38 or 1 John 5:1-9','Mark 1:7-11','U.S. Lectionary 21'])
  assert.ok(baptism.includes(ref),ref);
 assert.doesNotMatch(baptism,/Mark 1:9-11/);
 const family=render((await exercise(null,{date:'2026-12-27',reject:true})).reading,'2026-12-27',false);
 assert.ok(family.includes('Sirach 3:2-6, 12-14 or Genesis 15:1-6; 21:1-3'));
 assert.ok(family.includes('Luke 2:22-40 or Luke 2:22, 39-40'));
});

test('the Christmas-season citations yield to a complete dated download',async()=>{
 for(const date of ['2026-12-26','2026-12-27','2027-01-01','2027-01-10']){
  const rows=JSON.parse(fs.readFileSync(path.join(__dirname,'..','tools','dec11-readings-pilot','verified.json'),'utf8'));
  const row=rows[date];
  const sections=[['Reading 1',row.first],['Responsorial Psalm',row.psalm],
    ...(row.second?[['Reading 2',row.second]]:[]),['Alleluia',''],['Gospel',row.gospel]]
    .map(([label,cite])=>({label,cite,text:'Synthetic '+label}));
  const full={link:row.source,sections};
  const r=await exercise(null,{date,feed:{[date]:full},reject:true});
  assert.equal(r.requests,0,date);
  assert.equal(r.reading.full,full,date);
  assert.match(render(r.reading,date,false),/Synthetic Gospel/);
 }
});

test('January 19 shows its four verified citations without fetching the provider', async()=>{
 const date='2027-01-19';
 const {reading,requests}=await exercise(null,{date,reject:true});
 assert.equal(requests,0);
 const html=render(reading,date,false);
 for(const reference of ['Hebrews 6:10-20','Psalm 111:1-2, 4-5, 9, 10c','Ephesians 1:17-18','Mark 2:23-28']){
  assert.ok(html.includes(reference),reference);
 }
 assert.match(html,/readings\/011927\.cfm/);
});

test('January 20 shows its four verified citations without fetching the provider', async()=>{
 const date='2027-01-20';
 const {reading,requests}=await exercise(null,{date,reject:true});
 assert.equal(requests,0);
 const html=render(reading,date,false);
 for(const reference of ['Hebrews 7:1-3, 15-17','Psalm 110:1, 2, 3, 4','See Matthew 4:23','Mark 3:1-6']){
  assert.ok(html.includes(reference),reference);
 }
 assert.match(html,/readings\/012027\.cfm/);
});

test('January 21 stays on its default dated readings without fetching the provider', async()=>{
 const date='2027-01-21';
 const {reading,requests}=await exercise(null,{date,reject:true});
 assert.equal(requests,0);
 const html=render(reading,date,false);
 for(const reference of ['Hebrews 7:25—8:6','Psalm 40:7-8a, 8b-9, 10, 17','2 Timothy 1:10','Mark 3:7-12']){
  assert.ok(html.includes(reference),reference);
 }
 assert.match(html,/readings\/012127\.cfm/);
 assert.doesNotMatch(html,/0121-memorial-agnes/);
});

test('January 22 stays on its default dated readings without fetching the provider', async()=>{
 const date='2027-01-22';
 const {reading,requests}=await exercise(null,{date,reject:true});
 assert.equal(requests,0);
 const html=render(reading,date,false);
 for(const reference of ['Hebrews 8:6-13','Psalm 85:8 and 10, 11-12, 13-14','2 Corinthians 5:19','Mark 3:13-19']){
  assert.ok(html.includes(reference),reference);
 }
 assert.match(html,/readings\/012227\.cfm/);
 assert.doesNotMatch(html,/0122-memorial-legal-protection/);
});

test('January 23 and 24 retain distinct offline readings and default USCCB links', async()=>{
 const expectations={
  '2027-01-23':['Hebrews 9:2-3, 11-14','Psalm 47:2-3, 6-7, 8-9','See Acts 16:14b','Mark 3:20-21'],
  '2027-01-24':['Jonah 3:1-5, 10','Psalm 25:4-5, 6-7, 8-9','1 Corinthians 7:29-31','Mark 1:15','Mark 1:14-20']
 };
 for(const [date,refs] of Object.entries(expectations)){
  const {reading,requests}=await exercise(null,{date,reject:true});
  assert.equal(requests,0);
  const html=render(reading,date,false);
  for(const ref of refs)assert.ok(html.includes(ref),ref);
  assert.ok(html.includes('/readings/01'+date.slice(-2)+'27.cfm'));
  assert.doesNotMatch(html,/0123-memorial-/);
  const other=date.endsWith('23')?'2027-01-24':'2027-01-23';
  assert.ok(!html.includes(expectations[other].at(-1)),date+' does not show the neighboring Gospel');
 }
});

test('January 25 offline keeps both first-readings for the Conversion of Saint Paul', async()=>{
 const date='2027-01-25';
 const {reading,requests}=await exercise(null,{date,reject:true});
 assert.equal(requests,0);
 const html=render(reading,date,false);
 for(const ref of ['Acts 22:3-16','Acts 9:1-22','Psalm 117:1bc, 2','John 15:16','Mark 16:15-18']){
  assert.ok(html.includes(ref),ref);
 }
 assert.match(html,/readings\/012527\.cfm/);
 assert.doesNotMatch(html,/Mark 1:14-20/);
});

test('recovered first-reading alternative is separate from the default and Gospel', async()=>{
 const date='2027-01-25';
 const sections=[
  {label:'Reading 1',cite:'Acts 22:3-16',text:'Synthetic default text.',alternatives:[{cite:'Acts 9:1-22',text:'Synthetic alternate text.'}]},
  {label:'Responsorial Psalm',cite:'Psalm 117:1bc, 2',text:'Synthetic Psalm text.'},
  {label:'Alleluia',cite:'John 15:16',text:'Synthetic acclamation text.'},
  {label:'Gospel',cite:'Mark 16:15-18',text:'Synthetic Gospel text.'}
 ];
 const {reading}=await exercise(null,{date,reject:true,feed:{[date]:{sections,link:'https://bible.usccb.org/bible/readings/012527.cfm'}}});
 const html=render(reading,date,false);
 assert.match(html,/Synthetic default text.*<summary>Alternative · Acts 9:1-22<\/summary>.*Synthetic alternate text.*<\/details>.*Mark 16:15-18/s);
 assert.equal((html.match(/Alternative · Acts 9:1-22/g)||[]).length,1);
 const refsOnly=render({full:{sections:[{label:'Reading 1',cite:'Acts 22:3-16',alternatives:[{cite:'Acts 9:1-22'}]}]}},date,false);
 assert.match(refsOnly,/Alternative · Acts 9:1-22/);
 assert.match(refsOnly,/Read the full readings online/);
});

test('January 27 offline uses weekday citations rather than the optional memorial', async()=>{
 const date='2027-01-27';
 const {reading,requests}=await exercise(null,{date,reject:true});
 assert.equal(requests,0);
 const html=render(reading,date,false);
 for(const ref of ['Hebrews 10:11-18','Psalm 110:1, 2, 3, 4','Mark 4:1-20']) assert.ok(html.includes(ref),ref);
 assert.match(html,/readings\/012727\.cfm/);
 assert.doesNotMatch(html,/0127-memorial-angela-merici|Mark 16:15-18/);
});

test('January 26 and 28 show their own default dated references offline',async()=>{
 const cases=[
  ['2027-01-26',['2 Timothy 1:1-8','Titus 1:1-5','Psalm 96:1-2a, 2b-3, 7-8a, 10','See Matthew 11:25','Mark 3:31-35']],
  ['2027-01-28',['Hebrews 10:19-25','Psalm 24:1-2, 3-4ab, 5-6','Psalm 119:105','Mark 4:21-25']]
 ];
 for(const [date,refs] of cases){
  const {reading,requests}=await exercise(null,{date,reject:true});
  assert.equal(requests,0);
  const html=render(reading,date,false);
  for(const ref of refs)assert.ok(html.includes(ref),ref);
  assert.ok(html.includes('/readings/01'+date.slice(-2)+'27.cfm'));
  assert.doesNotMatch(html,/012[68]-memorial-|Wisdom 7:7-10/);
 }
});

test('January 29 keeps four source-checked citations offline',async()=>{
 const date='2027-01-29';
 const {reading,requests}=await exercise(null,{date,reject:true});
 assert.equal(requests,0);
 const html=render(reading,date,false);
 for(const ref of ['Hebrews 10:32-39', 'Psalm 37:3-4, 5-6, 23-24, 39-40', 'See Matthew 11:25', 'Mark 4:26-34'])assert.ok(html.includes(ref),ref);
 assert.ok(html.includes('/readings/012927.cfm'));
 assert.doesNotMatch(html,/Mark 4:21-25|Mark 4:35-41/);
});

test('January 30 keeps the Benedictus in the responsorial slot offline',async()=>{
 const date='2027-01-30';
 const {reading,requests}=await exercise(null,{date,reject:true});
 assert.equal(requests,0);
 const html=render(reading,date,false);
 for(const ref of ['Hebrews 11:1-2, 8-19','Luke 1:69-70, 71-72, 73-75','John 3:16','Mark 4:35-41']) assert.ok(html.includes(ref),ref);
 assert.ok(html.includes('/readings/013027.cfm'));
 assert.doesNotMatch(html,/Psalm 37|Psalm 95|Mark 4:26-34|Mark 1:21-28/);
});

test('Holy Saturday does not treat flattened citations or a generic recording as the Vigil', async () => {
 const date='2027-03-27', audio='12345';
 const cached={first:'Genesis 1:1—2:2',psalm:'Psalm 118:1-2, 16-17, 22-23',gospel:'Mark 16:1-7'};
 const state=await exercise({readings:{firstReading:cached.first,psalm:cached.psalm,gospel:cached.gospel}},
   {date,cached,feed:{[date]:{sections:[],audio}}});
 assert.equal(state.requests,0);
 for(const fullUI of [true,false]){
  for(const input of [state.reading,{...cached,recording:{audio}}]){
   const html=render(input,date,fullUI);
   assert.match(html,/No Mass is celebrated during the day/);
   assert.match(html,/Easter Vigil after nightfall/);
   assert.match(html,/readings\/032727\.cfm/);
   assert.doesNotMatch(html,/Genesis|Psalm 118|12345|USCCB audio|Listen to daily Mass/);
  }
 }
});

test('both readers preserve existing Vigil archive text without revalidating the feed',async()=>{
 const date='2027-03-27';
 const sections=[
  ['Reading I','Genesis 1:1—2:2'],['Responsorial Psalm','Psalm 104:1-2, 5-6'],
  ['Reading III','Exodus 14:15—15:1'],['Responsorial Psalm','Exodus 15:1-2, 3-4, 5-6, 17-18'],
  ['Epistle','Romans 6:3-11'],['Responsorial Psalm','Psalm 118:1-2, 16-17, 22-23'],
  ['Gospel','Mark 16:1-7']
 ].map(([label,cite],i)=>({label,cite,text:'Synthetic Vigil passage '+i}));
 const full={title:'Holy Saturday At the Easter Vigil',sections,audio:'12345'};
 const verified=await exercise(null,{date,feed:{[date]:full}});
 assert.equal(verified.reading.full,full);
 assert.equal(verified.requests,0);
 for(const fullUI of [true,false]){
  const html=render(verified.reading,date,fullUI);
  let previous=-1;
  for(const section of sections){
   const next=html.indexOf(section.text); assert.ok(next>previous); previous=next;
  }
  assert.doesNotMatch(html,/12345/);
 }
 const easter='2027-03-28';
 const next=await exercise(null,{date:easter,feed:{[easter]:{sections:[{label:'Gospel',cite:'John 20:1-9',text:'Easter Day fixture'}]}}});
 const nextHtml=render(next.reading,easter);
 assert.match(nextHtml,/Easter Day fixture/); assert.doesNotMatch(nextHtml,/Easter Vigil/);
});

test('February and March verified dates include the exact acclamation, lectionary and dated link offline',async()=>{
 const rows={
  '2027-02-01':['Hebrews 11:32-40','Psalm 31:20, 21, 22, 23, 24','Luke 7:16','Mark 5:1-20','323','020127'],
  '2027-02-04':['Hebrews 12:18-19, 21-24','Psalm 48:2-3ab, 3cd-4, 9, 10-11','Mark 1:15','Mark 6:7-13','326','020427'],
  '2027-02-06':['Hebrews 13:15-17, 20-21','Psalm 23:1-3a, 3b-4, 5, 6','John 10:27','Mark 6:30-34','328','020627'],
  '2027-02-08':['Genesis 1:1-19','Psalm 104:1-2a, 5-6, 10, 12, 24, 35c','Matthew 4:23','Mark 6:53-56','329','020827'],
  '2027-02-11':['Deuteronomy 30:15-20','Psalm 1:1-2, 3, 4 and 6','Matthew 4:17','Luke 9:22-25','220','021127'],
  '2027-02-12':['Isaiah 58:1-9a','Psalm 51:3-4, 5-6ab, 18-19','See Amos 5:14','Matthew 9:14-15','221','021227'],
  '2027-02-13':['Isaiah 58:9b-14','Psalm 86:1-2, 3-4, 5-6','Ezekiel 33:11','Luke 5:27-32','222','021327'],
  '2027-02-18':['Esther C:12, 14-16, 23-25','Psalm 138:1-2ab, 2cde-3, 7c-8','Psalm 51:12a, 14a','Matthew 7:7-12','227','021827'],
  '2027-02-20':['Deuteronomy 26:16-19','Psalm 119:1-2, 4-5, 7-8','2 Corinthians 6:2b','Matthew 5:43-48','229','022027'],
  '2027-02-22':['1 Peter 5:1-4','Psalm 23:1-3a, 4, 5, 6','Matthew 16:18','Matthew 16:13-19','535','022227'],
  '2027-02-24':['Jeremiah 18:18-20','Psalm 31:5-6, 14, 15-16','John 8:12','Matthew 20:17-28','232','022427'],
  '2027-02-26':['Genesis 37:3-4, 12-13a, 17b-28a','Psalm 105:16-17, 18-19, 20-21','John 3:16','Matthew 21:33-43, 45-46','234','022627'],
  '2027-03-02':['Daniel 3:25, 34-43','Psalm 25:4-5ab, 6 and 7bc, 8-9','Joel 2:12-13','Matthew 18:21-35','238','030227'],
  '2027-03-04':['Jeremiah 7:23-28','Psalm 95:1-2, 6-7, 8-9','Joel 2:12-13','Luke 11:14-23','240','030427'],
  '2027-03-06':['Hosea 6:1-6','Psalm 51:3-4, 18-19, 20-21ab','Psalm 95:8','Luke 18:9-14','242','030627'],
  '2027-03-08':['Isaiah 65:17-21','Psalm 30:2 and 4, 5-6, 11-12a and 13b','Amos 5:14','John 4:43-54','244','030827'],
  '2027-03-10':['Isaiah 49:8-15','Psalm 145:8-9, 13cd-14, 17-18','John 11:25a, 26','John 5:17-30','246','031027'],
  '2027-03-12':['Wisdom 2:1a, 12-22','Psalm 34:17-18, 19-20, 21 and 23','Matthew 4:4b','John 7:1-2, 10, 25-30','248','031227'],
  '2027-03-17':['Daniel 3:14-20, 91-92, 95','Daniel 3:52, 53, 54, 55, 56','See Luke 8:15','John 8:31-42','253','031727'],
  '2027-03-20':['Ezekiel 37:21-28','Jeremiah 31:10, 11-12abcd, 13','Ezekiel 18:31','John 11:45-56','256','032027'],
  '2027-03-22':['Isaiah 42:1-7','Psalm 27:1, 2, 3, 13-14','No Scripture citation printed','John 12:1-11','257','032227']
 };
 for(const [date,[first,psalm,acclamation,gospel,lectionary,slug]] of Object.entries(rows)){
  const {reading,requests}=await exercise(null,{date,reject:true});
  assert.equal(requests,0,date);
  const html=render(reading,date,false);
  for(const ref of [first,psalm,acclamation,gospel,'U.S. Lectionary '+lectionary,'/readings/'+slug+'.cfm'])
   assert.ok(html.includes(ref),date+' '+ref);
  for(const [other,refs] of Object.entries(rows)){
   if(other!==date) assert.ok(!html.includes(refs[3]),date+' must not show '+other+' Gospel');
  }
 }
});

test('February 7 Sunday fallback includes the verified second reading as well as its other four appointments',async()=>{
 const date='2027-02-07';
 const {reading,requests}=await exercise(null,{date,reject:true});
 assert.equal(requests,0,date);
 const html=render(reading,date,false);
 for(const ref of ['Job 7:1-4, 6-7','Psalm 147:1-2, 3-4, 5-6','1 Corinthians 9:16-19, 22-23','Matthew 8:17','Mark 1:29-39','U.S. Lectionary 74','/readings/020727.cfm']) assert.ok(html.includes(ref),ref);
 assert.doesNotMatch(html,/Hebrews 13:15-17|Genesis 1:1-19/);
});

test('Easter octave Monday fallback identifies all four citations and the optional Sequence',async()=>{
 const date='2027-03-29';
 const {reading,requests}=await exercise(null,{date,reject:true});
 assert.equal(requests,0,date);
 const html=render(reading,date,false);
 for(const ref of ['Acts 2:14, 22-33','Psalm 16:1-2a and 5, 7-8, 9-10, 11','Psalm 118:24','Matthew 28:8-15','U.S. Lectionary 261','/readings/032927.cfm','optional Sequence'])
  assert.ok(html.includes(ref),ref);
 assert.doesNotMatch(html,/John 20:1-9|Isaiah 42:1-7/);
});

test('Easter octave Wednesday has independently verified citations and optional Sequence offline',async()=>{
 const date='2027-03-31';
 const {reading,requests}=await exercise(null,{date,reject:true});
 assert.equal(requests,0,date);
 const html=render(reading,date,false);
 for(const ref of ['Acts 3:1-10','Psalm 105:1-2, 3-4, 6-7, 8-9','Psalm 118:24','Luke 24:13-35','U.S. Lectionary 263','/readings/033127.cfm','optional Sequence'])
  assert.ok(html.includes(ref),ref);
 assert.doesNotMatch(html,/Matthew 28:8-15|John 20:1-9/);
});

test('Easter octave Friday has independently verified citations and optional Sequence offline',async()=>{
 const date='2027-04-02';
 const {reading,requests}=await exercise(null,{date,reject:true});
 assert.equal(requests,0,date);
 const html=render(reading,date,false);
 for(const ref of ['Acts 4:1-12','Psalm 118:1-2 and 4, 22-24, 25-27a','Psalm 118:24','John 21:1-14','U.S. Lectionary 265','/readings/040227.cfm','optional Sequence'])
  assert.ok(html.includes(ref),ref);
 assert.doesNotMatch(html,/Luke 24:13-35|John 20:1-9/);
});

test('Easter octave Saturday has independently verified citations and optional Sequence offline',async()=>{
 const date='2027-04-03';
 const {reading,requests}=await exercise(null,{date,reject:true});
 assert.equal(requests,0,date);
 const html=render(reading,date,false);
 for(const ref of ['Acts 4:13-21','Psalm 118:1 and 14-15ab, 16-18, 19-21','Psalm 118:24','Mark 16:9-15','U.S. Lectionary 266','/readings/040327.cfm','optional Sequence'])
  assert.ok(html.includes(ref),ref);
 assert.doesNotMatch(html,/John 21:1-14|John 20:1-9/);
});


test('April 14 has independently verified weekday citations offline',async()=>{
 const date='2027-04-14';
 const {reading,requests}=await exercise(null,{date,reject:true});
 assert.equal(requests,0,date);
 const html=render(reading,date,false);
 for(const ref of ['Acts 8:1b-8','Psalm 66:1-3a, 4-5, 6-7a','See John 6:40','John 6:35-40','U.S. Lectionary 275','/readings/041427.cfm'])
  assert.ok(html.includes(ref),ref);
 assert.doesNotMatch(html,/Mark 16:9-15|Acts 4:13-21/);
});

test('April 16 has independently verified weekday citations offline',async()=>{
 const date='2027-04-16';
 const {reading,requests}=await exercise(null,{date,reject:true});
 assert.equal(requests,0,date);
 const html=render(reading,date,false);
 for(const ref of ['Acts 9:1-20','Psalm 117:1bc, 2','John 6:56','John 6:52-59','U.S. Lectionary 277','/readings/041627.cfm'])
  assert.ok(html.includes(ref),ref);
 assert.doesNotMatch(html,/John 6:35-40|Acts 8:1b-8/);
});

test('April 17 has independently verified weekday citations offline',async()=>{
 const date='2027-04-17';
 const {reading,requests}=await exercise(null,{date,reject:true});
 assert.equal(requests,0,date);
 const html=render(reading,date,false);
 for(const ref of ['Acts 9:31-42','Psalm 116:12-13, 14-15, 16-17','See John 6:63c, 68c','John 6:60-69','U.S. Lectionary 278','/readings/041727.cfm'])
  assert.ok(html.includes(ref),ref);
 assert.doesNotMatch(html,/John 6:52-59|Acts 9:1-20/);
});

test('April 19 has independently verified weekday citations offline',async()=>{
 const date='2027-04-19';
 const {reading,requests}=await exercise(null,{date,reject:true});
 assert.equal(requests,0,date);
 const html=render(reading,date,false);
 for(const ref of ['Acts 11:1-18','Psalm 42:2-3; 43:3, 4','John 10:14','John 10:1-10','U.S. Lectionary 279','/readings/041927.cfm'])
  assert.ok(html.includes(ref),ref);
 assert.doesNotMatch(html,/John 6:60-69|Acts 9:31-42/);
});

test('April 21 has independently verified weekday citations offline',async()=>{
 const date='2027-04-21';
 const {reading,requests}=await exercise(null,{date,reject:true});
 assert.equal(requests,0,date);
 const html=render(reading,date,false);
 for(const ref of ['Acts 12:24—13:5a','Psalm 67:2-3, 5, 6 and 8','John 8:12','John 12:44-50','U.S. Lectionary 281','/readings/042127.cfm'])
  assert.ok(html.includes(ref),ref);
 assert.doesNotMatch(html,/John 10:1-10|Acts 11:1-18/);
});

test('April 23 has independently verified weekday citations offline',async()=>{
 const date='2027-04-23';
 const {reading,requests}=await exercise(null,{date,reject:true});
 assert.equal(requests,0,date);
 const html=render(reading,date,false);
 for(const ref of ['Acts 13:26-33','Psalm 2:6-7, 8-9, 10-11ab','John 14:6','John 14:1-6','U.S. Lectionary 283','/readings/042327.cfm'])
  assert.ok(html.includes(ref),ref);
 assert.doesNotMatch(html,/John 12:44-50|Acts 12:24—13:5a/);
});

test('Fifth Sunday of Easter takes precedence on April 25 with all five citations offline',async()=>{
 const date='2027-04-25';
 const {reading,requests}=await exercise(null,{date,reject:true});
 assert.equal(requests,0,date);
 const html=render(reading,date,false);
 for(const ref of ['Acts 9:26-31','Psalm 22:26-27, 28, 30, 31-32','1 John 3:18-24','John 15:4a, 5b','John 15:1-8','U.S. Lectionary 53','/readings/042527.cfm'])
  assert.ok(html.includes(ref),ref);
 assert.doesNotMatch(html,/Mark 16:15-20|1 Peter 5:5b-14|Acts 13:26-33/);
});

test('April 27 has independently verified weekday citations offline',async()=>{
 const date='2027-04-27';
 const {reading,requests}=await exercise(null,{date,reject:true});
 assert.equal(requests,0,date);
 const html=render(reading,date,false);
 for(const ref of ['Acts 14:19-28','Psalm 145:10-11, 12-13ab, 21','See Luke 24:46, 26','John 14:27-31a','U.S. Lectionary 286','/readings/042727.cfm'])
  assert.ok(html.includes(ref),ref);
 assert.doesNotMatch(html,/John 15:1-8|Acts 9:26-31/);
});

test('April 29 Saint Catherine memorial has independently verified dated citations offline',async()=>{
 const date='2027-04-29';
 const {reading,requests}=await exercise(null,{date,reject:true});
 assert.equal(requests,0,date);
 const html=render(reading,date,false);
 for(const ref of ['Acts 15:7-21','Psalm 96:1-2a, 2b-3, 10','John 10:27','John 15:9-11','U.S. Lectionary 288','/readings/042927.cfm'])
  assert.ok(html.includes(ref),ref);
 assert.doesNotMatch(html,/John 14:27-31a|Acts 14:19-28/);
});

test('May 1, 5, 7 and 10 dated weekdays and May 3 and 14 apostles feasts have verified offline citations',async()=>{
 for(const [date,refs,wrong] of [
  ['2027-05-01',['Acts 16:1-10','Psalm 100:1b-2, 3, 5','Colossians 3:1','John 15:18-21','U.S. Lectionary 290','/readings/050127.cfm'],/Matthew 13:54-58|Colossians 3:14-15/],
  ['2027-05-03',['1 Corinthians 15:1-8','Psalm 19:2-3, 4-5','John 14:6b, 9c','John 14:6-14','U.S. Lectionary 561','/readings/050327.cfm'],/John 15:18-21|Acts 16:1-10/],
  ['2027-05-05',['Acts 17:15, 22—18:1','Psalm 148:1-2, 11-12, 13, 14','John 14:16','John 16:12-15','U.S. Lectionary 293','/readings/050527.cfm'],/John 14:6-14|1 Corinthians 15:1-8/],
  ['2027-05-07',['Acts 18:9-18','Psalm 47:2-3, 4-5, 6-7','See Luke 24:46, 26','John 16:20-23','U.S. Lectionary 295','/readings/050727.cfm'],/John 16:12-15|Acts 17:15/ ],
  ['2027-05-10',['Acts 19:1-8','Psalm 68:2-3ab, 4-5acd, 6-7ab','Colossians 3:1','John 16:29-33','U.S. Lectionary 297','/readings/051027.cfm'],/John 16:20-23|Acts 18:9-18/],
  ['2027-05-14',['Acts 1:15-17, 20-26','Psalm 113:1-2, 3-4, 5-6, 7-8','See John 15:16','John 15:9-17','U.S. Lectionary 564','/readings/051427.cfm'],/John 16:29-33|Acts 19:1-8/]
 ]){
  const {reading,requests}=await exercise(null,{date,reject:true});
  assert.equal(requests,0,date);
  const html=render(reading,date,false);
  for(const ref of refs)assert.ok(html.includes(ref),date+': '+ref);
  assert.doesNotMatch(html,wrong);
 }
});

test('May 17 Mother of the Church has both first-reading choices and no invented acclamation citation offline',async()=>{
 const {reading,requests}=await exercise(null,{date:'2027-05-17',reject:true});
 assert.equal(requests,0);
 const html=render(reading,'2027-05-17',false);
 for(const ref of ['Genesis 3:9-15, 20','Acts 1:12-14','Psalm 87:1-2, 3 and 5, 6-7','John 19:25-34','U.S. Lectionary 572A','/readings/051727.cfm','no separate Alleluia citation is printed']){
  assert.ok(html.includes(ref),ref);
 }
 assert.doesNotMatch(html,/Acts 1:15-17|John 15:9-17/);
});

test('May 19, 21, 25, 27 and 29 Ordinary Time dated weekdays cite exact appointments offline',async()=>{
 for(const [date,refs,wrong] of [
  ['2027-05-19',['Sirach 4:11-19','Psalm 119:165, 168, 171, 172, 174, 175','John 14:6','Mark 9:38-40','U.S. Lectionary 343','/readings/051927.cfm'],/Genesis 3:9-15|Mark 9:41-50/],
  ['2027-05-21',['Sirach 6:5-17','Psalm 119:12, 16, 18, 27, 34, 35','John 17:17b, 17a','Mark 10:1-12','U.S. Lectionary 345','/readings/052127.cfm'],/Sirach 4:11-19|Mark 9:38-40/],
  ['2027-05-25',['Sirach 35:1-12','Psalm 50:5-6, 7-8, 14, 23','Matthew 11:25','Mark 10:28-31','U.S. Lectionary 348','/readings/052527.cfm'],/Sirach 6:5-17|Mark 10:1-12/],
  ['2027-05-27',['Sirach 42:15-25','Psalm 33:2-3, 4-5, 6-7, 8-9','John 8:12','Mark 10:46-52','U.S. Lectionary 350','/readings/052727.cfm'],/Sirach 35:1-12|Mark 10:28-31/],
  ['2027-05-29',['Sirach 51:12 cd-20','Psalm 19:8, 9, 10, 11','See Colossians 3:16a, 17c','Mark 11:27-33','U.S. Lectionary 352','/readings/052927.cfm'],/Sirach 42:15-25|Mark 10:46-52/]
 ]){
  const {reading,requests}=await exercise(null,{date,reject:true});
  assert.equal(requests,0,date);
  const html=render(reading,date,false);
  for(const ref of refs)assert.ok(html.includes(ref),date+': '+ref);
  assert.doesNotMatch(html,wrong);
 }
});

test('June 1 Saint Justin memorial cites dated weekday readings and both Psalm response options offline',async()=>{
 const date='2027-06-01';
 const {reading,requests}=await exercise(null,{date,reject:true});
 assert.equal(requests,0);
 const html=render(reading,date,false);
 for(const ref of ['Tobit 2:9-14','Psalm 112:1-2, 7-8, 9','See Ephesians 1:17-18','Mark 12:13-17','U.S. Lectionary 354','/readings/060127.cfm','alternate Psalm refrains'])assert.ok(html.includes(ref),ref);
 assert.doesNotMatch(html,/Sirach 51:12 cd-20|Mark 11:27-33/);
});

test('June 3 Charles Lwanga memorial preserves the complete multi-chapter first reading citation offline',async()=>{
 const date='2027-06-03';
 const {reading,requests}=await exercise(null,{date,reject:true});
 assert.equal(requests,0);
 const html=render(reading,date,false);
 for(const ref of ['Tobit 6:10-11; 7:1bcde, 9-17; 8:4-9a','Psalm 128:1-2, 3, 4-5','See 2 Timothy 1:10','Mark 12:28-34','U.S. Lectionary 356','/readings/060327.cfm'])assert.ok(html.includes(ref),ref);
 assert.doesNotMatch(html,/Tobit 2:9-14|Mark 12:13-17/);
});

test('June 6 Tenth Sunday in Ordinary Time has five exact citations offline',async()=>{
 const date='2027-06-06';
 const {reading,requests}=await exercise(null,{date,reject:true});
 assert.equal(requests,0);
 const html=render(reading,date,true);
 for(const ref of ['Genesis 3:9-15','Psalm 130:1-2, 3-4, 5-6, 7-8','2 Corinthians 4:13—5:1','John 12:31b-32','Mark 3:20-35','U.S. Lectionary 89','/readings/060627.cfm']) assert.ok(html.includes(ref),ref);
 assert.doesNotMatch(html,/Tobit 6:10-11|Mark 12:28-34|Matthew 28:16-20/);
});

test('June 8 Ordinary Time weekday keeps all exact citations offline',async()=>{
 const date='2027-06-08';
 const {reading,requests}=await exercise(null,{date,reject:true});
 assert.equal(requests,0);
 const html=render(reading,date,false);
 for(const ref of ['2 Corinthians 1:18-22','Psalm 119:129, 130, 131, 132, 133, 135','Matthew 5:16','Matthew 5:13-16','U.S. Lectionary 360','/readings/060827.cfm']) assert.ok(html.includes(ref),ref);
 assert.doesNotMatch(html,/Genesis 3:9-15|Mark 3:20-35|2 Corinthians 4:13/);
});

test('June 10 Ordinary Time weekday keeps exact cross-chapter citations offline',async()=>{
 const date='2027-06-10';
 const {reading,requests}=await exercise(null,{date,reject:true});
 assert.equal(requests,0);
 const html=render(reading,date,false);
 for(const ref of ['2 Corinthians 3:15 - 4:1, 3-6','Psalm 85:9ab and 10, 11-12, 13-14','John 13:34','Matthew 5:20-26','U.S. Lectionary 362','/readings/061027.cfm']) assert.ok(html.includes(ref),ref);
 assert.doesNotMatch(html,/2 Corinthians 1:18-22|Matthew 5:13-16|Mark 3:20-35/);
});

test('June 12 Ordinary Time weekday keeps exact citations offline',async()=>{
 const date='2027-06-12';
 const {reading,requests}=await exercise(null,{date,reject:true});
 assert.equal(requests,0);
 const html=render(reading,date,false);
 for(const ref of ['2 Corinthians 5:14-21','Psalm 103:1-2, 3-4, 9-10, 11-12','Psalm 119:36a, 29b','Matthew 5:33-37','U.S. Lectionary 364','/readings/061227.cfm']) assert.ok(html.includes(ref),ref);
 assert.doesNotMatch(html,/2 Corinthians 3:15|Matthew 5:20-26|Matthew 5:13-16/);
});

test('June 14 Ordinary Time weekday keeps exact citations offline',async()=>{
 const date='2027-06-14';
 const {reading,requests}=await exercise(null,{date,reject:true});
 assert.equal(requests,0);
 const html=render(reading,date,false);
 for(const ref of ['2 Corinthians 6:1-10','Psalm 98:1, 2b, 3ab, 3cd-4','Psalm 119:105','Matthew 5:38-42','U.S. Lectionary 365','/readings/061427.cfm']) assert.ok(html.includes(ref),ref);
 assert.doesNotMatch(html,/2 Corinthians 5:14-21|Matthew 5:33-37|Matthew 5:20-26/);
});

test('June 16 Ordinary Time weekday keeps exact citations offline',async()=>{
 const date='2027-06-16';
 const {reading,requests}=await exercise(null,{date,reject:true});
 assert.equal(requests,0);
 const html=render(reading,date,false);
 for(const ref of ['2 Corinthians 9:6-11','Psalm 112:1bc-2, 3-4, 9','John 14:23','Matthew 6:1-6, 16-18','U.S. Lectionary 367','/readings/061627.cfm']) assert.ok(html.includes(ref),ref);
 assert.doesNotMatch(html,/2 Corinthians 6:1-10|Matthew 5:38-42|Matthew 5:33-37/);
});

test('June 17 Ordinary Time weekday keeps exact citations offline',async()=>{
 const date='2027-06-17';
 const {reading,requests}=await exercise(null,{date,reject:true});
 assert.equal(requests,0);
 const html=render(reading,date,false);
 for(const ref of ['2 Corinthians 11:1-11','Psalm 111:1b-2, 3-4, 7-8','Romans 8:15bc','Matthew 6:7-15','U.S. Lectionary 368','/readings/061727.cfm']) assert.ok(html.includes(ref),ref);
 assert.doesNotMatch(html,/2 Corinthians 9:6-11|Matthew 6:1-6|Matthew 5:38-42/);
});

test('June 18 Ordinary Time weekday keeps exact citations offline',async()=>{
 const date='2027-06-18';
 const {reading,requests}=await exercise(null,{date,reject:true});
 assert.equal(requests,0);
 const html=render(reading,date,false);
 for(const ref of ['2 Corinthians 11:18, 21-30','Psalm 34:2-3, 4-5, 6-7','Matthew 5:3','Matthew 6:19-23','U.S. Lectionary 369','/readings/061827.cfm']) assert.ok(html.includes(ref),ref);
 assert.doesNotMatch(html,/2 Corinthians 11:1-11|Matthew 6:7-15|Matthew 6:1-6/);
});

test('June 20 Ordinary Time Sunday keeps all five citations offline',async()=>{
 const date='2027-06-20';
 const {reading,requests}=await exercise(null,{date,reject:true});
 assert.equal(requests,0);
 const html=render(reading,date,false);
 for(const ref of ['Job 38:1, 8-11','Psalm 107:23-24, 25-26, 28-29, 30-31','2 Corinthians 5:14-17','Luke 7:16','Mark 4:35-41','U.S. Lectionary 95','/readings/062027.cfm']) assert.ok(html.includes(ref),ref);
 assert.doesNotMatch(html,/2 Corinthians 11:18|Matthew 6:19-23|Matthew 6:7-15/);
});

test('June 21 St Aloysius Gonzaga memorial keeps exact citations offline',async()=>{
 const date='2027-06-21';
 const {reading,requests}=await exercise(null,{date,reject:true});
 assert.equal(requests,0);
 const html=render(reading,date,false);
 for(const ref of ['Genesis 12:1-9','Psalm 33:12-13, 18-19, 20 and 22','Hebrews 4:12','Matthew 7:1-5','U.S. Lectionary 371','/readings/062127.cfm']) assert.ok(html.includes(ref),ref);
 assert.doesNotMatch(html,/Job 38:1, 8-11|Mark 4:35-41|Matthew 6:19-23/);
});

test('June 23 Ordinary Time weekday keeps exact citations offline',async()=>{
 const date='2027-06-23';
 const {reading,requests}=await exercise(null,{date,reject:true});
 assert.equal(requests,0);
 const html=render(reading,date,false);
 for(const ref of ['Genesis 15:1-12, 17-18','Psalm 105:1-2, 3-4, 6-7, 8-9','John 15:4a, 5b','Matthew 7:15-20','U.S. Lectionary 373','/readings/062327.cfm']) assert.ok(html.includes(ref),ref);
 assert.doesNotMatch(html,/Genesis 12:1-9|Matthew 7:1-5|Mark 4:35-41/);
});

test('June 25 Ordinary Time weekday keeps exact citations offline',async()=>{
 const date='2027-06-25';
 const {reading,requests}=await exercise(null,{date,reject:true});
 assert.equal(requests,0);
 const html=render(reading,date,false);
 for(const ref of ['Genesis 17:1, 9-10, 15-22','Psalm 128:1-2, 3, 4-5','Matthew 8:17','Matthew 8:1-4','U.S. Lectionary 375','/readings/062527.cfm']) assert.ok(html.includes(ref),ref);
 assert.doesNotMatch(html,/Genesis 15:1-12|Matthew 7:15-20|Matthew 7:1-5/);
});

test('July 1 Ordinary Time weekday keeps exact citations offline',async()=>{
 const date='2027-07-01';
 const {reading,requests}=await exercise(null,{date,reject:true});
 assert.equal(requests,0);
 const html=render(reading,date,false);
 for(const ref of ['Genesis 22:1b-19','Psalm 115:1-2, 3-4, 5-6, 8-9','2 Corinthians 5:19','Matthew 9:1-8','U.S. Lectionary 380','/readings/070127.cfm']) assert.ok(html.includes(ref),ref);
 assert.doesNotMatch(html,/Genesis 18:16-33|Matthew 8:18-22|Matthew 8:1-4/);
});

test('July 2 Ordinary Time weekday keeps exact cross-chapter citations offline',async()=>{
 const date='2027-07-02';
 const {reading,requests}=await exercise(null,{date,reject:true});
 assert.equal(requests,0);
 const html=render(reading,date,false);
 for(const ref of ['Genesis 23:1-4, 19; 24:1-8, 62-67','Psalm 106:1b-2, 3-4a, 4b-5','Matthew 11:28','Matthew 9:9-13','U.S. Lectionary 381','/readings/070227.cfm']) assert.ok(html.includes(ref),ref);
 assert.doesNotMatch(html,/Genesis 22:1b-19|Matthew 9:1-8|John 20:24-29/);
});

test('July 6 Ordinary Time weekday keeps exact citations offline',async()=>{
 const date='2027-07-06';
 const {reading,requests}=await exercise(null,{date,reject:true});
 assert.equal(requests,0);
 const html=render(reading,date,false);
 for(const ref of ['Genesis 32:23-33','Psalm 17:1b, 2-3, 6-7ab, 8b and 15','John 10:14','Matthew 9:32-38','U.S. Lectionary 384','/readings/070627.cfm']) assert.ok(html.includes(ref),ref);
 assert.doesNotMatch(html,/Genesis 22:1b-19|Matthew 9:1-8|Matthew 9:9-13/);
});

test('July 8 Ordinary Time weekday keeps exact cross-chapter citations offline',async()=>{
 const date='2027-07-08';
 const {reading,requests}=await exercise(null,{date,reject:true});
 assert.equal(requests,0);
 const html=render(reading,date,false);
 for(const ref of ['Genesis 44:18-21, 23b-29; 45:1-5','Psalm 105:16-17, 18-19, 20-21','Mark 1:15','Matthew 10:7-15','U.S. Lectionary 386','/readings/070827.cfm']) assert.ok(html.includes(ref),ref);
 assert.doesNotMatch(html,/Genesis 32:23-33|Matthew 9:32-38|Matthew 9:9-13/);
});

test('July 9 Ordinary Time weekday keeps exact cross-chapter citations offline',async()=>{
 const date='2027-07-09';
 const {reading,requests}=await exercise(null,{date,reject:true});
 assert.equal(requests,0);
 const html=render(reading,date,false);
 for(const ref of ['Genesis 46:1-7, 28-30','Psalm 37:3-4, 18-19, 27-28, 39-40','John 16:13a, 14:26d','Matthew 10:16-23','U.S. Lectionary 387','/readings/070927.cfm']) assert.ok(html.includes(ref),ref);
 assert.doesNotMatch(html,/Genesis 44:18-21|Matthew 10:7-15|Matthew 9:32-38/);
});

test('July 12 Ordinary Time weekday keeps exact cross-chapter Gospel offline',async()=>{
 const date='2027-07-12';
 const {reading,requests}=await exercise(null,{date,reject:true});
 assert.equal(requests,0);
 const html=render(reading,date,false);
 for(const ref of ['Exodus 1:8-14, 22','Psalm 124:1b-3, 4-6, 7-8','Matthew 5:10','Matthew 10:34—11:1','U.S. Lectionary 389','/readings/071227.cfm']) assert.ok(html.includes(ref),ref);
 assert.doesNotMatch(html,/Genesis 46:1-7|Matthew 10:16-23|Mark 6:7-13/);
});

test('July 14 Saint Kateri memorial keeps exact weekday appointments offline',async()=>{
 const date='2027-07-14';
 const {reading,requests}=await exercise(null,{date,reject:true});
 assert.equal(requests,0);
 const html=render(reading,date,false);
 for(const ref of ['Exodus 3:1-6, 9-12','Psalm 103:1b-2, 3-4, 6-7','See Matthew 11:25','Matthew 11:25-27','U.S. Lectionary 391','/readings/071427.cfm']) assert.ok(html.includes(ref),ref);
 assert.doesNotMatch(html,/Exodus 1:8-14|Matthew 10:34—11:1|Matthew 10:16-23/);
});

test('July 16 Ordinary Time weekday keeps exact cross-chapter first reading offline',async()=>{
 const date='2027-07-16';
 const {reading,requests}=await exercise(null,{date,reject:true});
 assert.equal(requests,0);
 const html=render(reading,date,false);
 for(const ref of ['Exodus 11:10—12:14','Psalm 116:12-13, 15 and 16bc, 17-18','John 10:27','Matthew 12:1-8','U.S. Lectionary 393','/readings/071627.cfm']) assert.ok(html.includes(ref),ref);
 assert.doesNotMatch(html,/Exodus 3:1-6|Matthew 11:25-27|Matthew 10:34—11:1/);
});

test('July 18 Ordinary Time Sunday keeps all five citations offline',async()=>{
 const date='2027-07-18';
 const {reading,requests}=await exercise(null,{date,reject:true});
 assert.equal(requests,0);
 const html=render(reading,date,false);
 for(const ref of ['Jeremiah 23:1-6','Psalm 23:1-3, 3-4, 5, 6','Ephesians 2:13-18','John 10:27','Mark 6:30-34','U.S. Lectionary 107','/readings/071827.cfm']) assert.ok(html.includes(ref),ref);
 assert.doesNotMatch(html,/Exodus 11:10|Matthew 12:1-8|Matthew 11:25-27/);
});

test('July 20 Ordinary Time weekday keeps its Exodus canticle citations offline',async()=>{
 const date='2027-07-20';
 const {reading,requests}=await exercise(null,{date,reject:true});
 assert.equal(requests,0);
 const html=render(reading,date,false);
 for(const ref of ['Exodus 14:21—15:1','Exodus 15:8-9, 10 and 12, 17','John 14:23','Matthew 12:46-50','U.S. Lectionary 396','/readings/072027.cfm']) assert.ok(html.includes(ref),ref);
 assert.doesNotMatch(html,/Jeremiah 23:1-6|Mark 6:30-34|Matthew 12:1-8/);
});

test('July 23 Ordinary Time keeps the appointed weekday citations offline',async()=>{
 const date='2027-07-23';
 const {reading,requests}=await exercise(null,{date,reject:true});
 assert.equal(requests,0);
 const html=render(reading,date,false);
 for(const ref of ['Exodus 20:1-17','Psalm 19:8, 9, 10, 11','See Luke 8:15','Matthew 13:18-23','U.S. Lectionary 399','/readings/072327.cfm']) assert.ok(html.includes(ref),ref);
 assert.doesNotMatch(html,/Exodus 14:21|Matthew 12:46-50|Mark 6:30-34/);
});

test('July 25 Ordinary Time Sunday keeps all five citations offline',async()=>{
 const date='2027-07-25';
 const {reading,requests}=await exercise(null,{date,reject:true});
 assert.equal(requests,0);
 const html=render(reading,date,false);
 for(const ref of ['2 Kings 4:42-44','Psalm 145:10-11, 15-16, 17-18','Ephesians 4:1-6','Luke 7:16','John 6:1-15','U.S. Lectionary 110','/readings/072527.cfm']) assert.ok(html.includes(ref),ref);
 assert.doesNotMatch(html,/Exodus 20:1-17|Matthew 13:18-23|Mark 6:30-34/);
});

test('July 27 Ordinary Time preserves both Exodus ranges and uncited Alleluia offline',async()=>{
 const date='2027-07-27';
 const {reading,requests}=await exercise(null,{date,reject:true});
 assert.equal(requests,0);
 const html=render(reading,date,false);
 for(const ref of ['Exodus 33:7-11; 34:5b-9, 28','Psalm 103:6-7, 8-9, 10-11, 12-13','Matthew 13:36-43','U.S. Lectionary 402','/readings/072727.cfm','no separate Alleluia citation is printed']) assert.ok(html.includes(ref),ref);
 assert.doesNotMatch(html,/Exodus 20:1-17|Matthew 13:18-23|Luke 7:16/);
});

test('July 30 Ordinary Time preserves the full Leviticus appointment offline',async()=>{
 const date='2027-07-30';
 const {reading,requests}=await exercise(null,{date,reject:true});
 assert.equal(requests,0);
 const html=render(reading,date,false);
 for(const ref of ["Leviticus 23:1, 4-11, 15-16, 27, 34b-37", "Psalm 81:3-4, 5-6, 10-11ab", "1 Peter 1:25", "Matthew 13:54-58", "U.S. Lectionary 405", "/readings/073027.cfm"]) assert.ok(html.includes(ref),ref);
 assert.doesNotMatch(html,/Exodus 33:7-11|Matthew 13:36-43|Matthew 13:18-23/);
});

test('August 1 Ordinary Time Sunday keeps all five citations offline',async()=>{
 const date='2027-08-01';
 const {reading,requests}=await exercise(null,{date,reject:true});
 assert.equal(requests,0);
 const html=render(reading,date,false);
 for(const ref of ["Exodus 16:2-4, 12-15", "Psalm 78:3-4, 23-24, 25, 54", "Ephesians 4:17, 20-24", "Matthew 4:4b", "John 6:24-35", "U.S. Lectionary 113", "/readings/080127.cfm"]) assert.ok(html.includes(ref),ref);
 assert.doesNotMatch(html,/Leviticus 23:1|Matthew 13:54-58|John 6:1-15/);
});

test('August 3 Ordinary Time preserves the complete weekday appointments offline',async()=>{
 const date='2027-08-03';
 const {reading,requests}=await exercise(null,{date,reject:true});
 assert.equal(requests,0);
 const html=render(reading,date,false);
 for(const ref of ["Numbers 12:1-13", "Psalm 51:3-4, 5-6ab, 6cd-7, 12-13", "John 1:49b", "Matthew 14:22-36", "U.S. Lectionary 408", "/readings/080327.cfm"]) assert.ok(html.includes(ref),ref);
 assert.doesNotMatch(html,/Leviticus 23:1|Matthew 13:54-58|John 6:24-35/);
});

test('August 5 Ordinary Time preserves the weekday appointments offline',async()=>{
 const date='2027-08-05';
 const {reading,requests}=await exercise(null,{date,reject:true});
 assert.equal(requests,0);
 const html=render(reading,date,false);
 for(const ref of ["Numbers 20:1-13", "Psalm 95:1-2, 6-7, 8-9", "Matthew 16:18", "Matthew 16:13-23", "U.S. Lectionary 410", "/readings/080527.cfm"]) assert.ok(html.includes(ref),ref);
 assert.doesNotMatch(html,/Numbers 12:1-13|Matthew 14:22-36|John 6:24-35/);
});

test('August 7 Ordinary Time preserves the Saturday appointments offline',async()=>{
 const date='2027-08-07';
 const {reading,requests}=await exercise(null,{date,reject:true});
 assert.equal(requests,0);
 const html=render(reading,date,false);
 for(const ref of ["Deuteronomy 6:4-13", "Psalm 18:2-3a, 3bc-4, 47 and 51", "See 2 Timothy 1:10", "Matthew 17:14-20", "U.S. Lectionary 412", "/readings/080727.cfm"]) assert.ok(html.includes(ref),ref);
 assert.doesNotMatch(html,/Numbers 20:1-13|Matthew 16:13-23|John 6:24-35/);
});

test('August 9 Ordinary Time preserves the Monday appointments offline',async()=>{
 const date='2027-08-09';
 const {reading,requests}=await exercise(null,{date,reject:true});
 assert.equal(requests,0);
 const html=render(reading,date,false);
 for(const ref of ["Deuteronomy 10:12-22", "Psalm 147:12-13, 14-15, 19-20", "See 2 Thessalonians 2:14", "Matthew 17:22-27", "U.S. Lectionary 413", "/readings/080927.cfm"]) assert.ok(html.includes(ref),ref);
 assert.doesNotMatch(html,/Deuteronomy 6:4-13|Matthew 17:14-20|John 6:24-35/);
});

test('August 11 Saint Clare preserves the weekday appointments offline',async()=>{
 const date='2027-08-11';
 const {reading,requests}=await exercise(null,{date,reject:true});
 assert.equal(requests,0);
 const html=render(reading,date,false);
 for(const ref of ["Deuteronomy 34:1-12", "Psalm 66:1-3a, 5 and 8, 16-17", "2 Corinthians 5:19", "Matthew 18:15-20", "U.S. Lectionary 415", "/readings/081127.cfm"]) assert.ok(html.includes(ref),ref);
 assert.doesNotMatch(html,/Deuteronomy 10:12-22|Matthew 17:22-27|John 6:24-35/);
});

test('August 13 Ordinary Time preserves the weekday appointments offline',async()=>{
 const date='2027-08-13';
 const {reading,requests}=await exercise(null,{date,reject:true});
 assert.equal(requests,0);
 const html=render(reading,date,false);
 for(const ref of ["Joshua 24:1-13", "Psalm 136:1-3, 16-18, 21-22 and 24", "See 1 Thessalonians 2:13", "Matthew 19:3-12", "U.S. Lectionary 417", "/readings/081327.cfm"]) assert.ok(html.includes(ref),ref);
 assert.doesNotMatch(html,/Deuteronomy 34:1-12|Matthew 18:15-20|John 6:24-35/);
});

test('August 16 Ordinary Time preserves the weekday appointments offline',async()=>{
 const date='2027-08-16';
 const {reading,requests}=await exercise(null,{date,reject:true});
 assert.equal(requests,0);
 const html=render(reading,date,false);
 for(const ref of ["Judges 2:11-19", "Psalm 106:34-35, 36-37, 39-40, 43ab and 44", "Matthew 5:3", "Matthew 19:16-22", "U.S. Lectionary 419", "/readings/081627.cfm"]) assert.ok(html.includes(ref),ref);
 assert.doesNotMatch(html,/Joshua 24:1-13|Matthew 19:3-12|John 6:24-35/);
});

test('August 18 Ordinary Time preserves the weekday appointments offline',async()=>{
 const date='2027-08-18';
 const {reading,requests}=await exercise(null,{date,reject:true});
 assert.equal(requests,0);
 const html=render(reading,date,false);
 for(const ref of ["Judges 9:6-15", "Psalm 21:2-3, 4-5, 6-7", "Hebrews 4:12", "Matthew 20:1-16", "U.S. Lectionary 421", "/readings/081827.cfm"]) assert.ok(html.includes(ref),ref);
 assert.doesNotMatch(html,/Judges 2:11-19|Matthew 19:16-22|John 6:24-35/);
});

test('August 20 Saint Bernard preserves the memorial appointments offline',async()=>{
 const date='2027-08-20';
 const {reading,requests}=await exercise(null,{date,reject:true});
 assert.equal(requests,0);
 const html=render(reading,date,false);
 for(const ref of ["Ruth 1:1, 3-6, 14b-16, 22", "Psalm 146:5-6ab, 6c-7, 8-9a, 9bc-10", "Psalm 25:4b, 5a", "Matthew 22:34-40", "U.S. Lectionary 423", "/readings/082027.cfm"]) assert.ok(html.includes(ref),ref);
 assert.doesNotMatch(html,/Judges 9:6-15|Matthew 20:1-16|John 6:24-35/);
});

test('August 24 Saint Bartholomew preserves the feast appointments offline',async()=>{
 const date='2027-08-24';
 const {reading,requests}=await exercise(null,{date,reject:true});
 assert.equal(requests,0);
 const html=render(reading,date,false);
 for(const ref of ["Revelation 21:9b-14", "Psalm 145:10-11, 12-13, 17-18", "John 1:49b", "John 1:45-51", "U.S. Lectionary 629", "/readings/082427.cfm"]) assert.ok(html.includes(ref),ref);
 assert.doesNotMatch(html,/Ruth 1:1|Matthew 22:34-40|John 6:24-35/);
});

test('August 26 Ordinary Time preserves the weekday appointments offline',async()=>{
 const date='2027-08-26';
 const {reading,requests}=await exercise(null,{date,reject:true});
 assert.equal(requests,0);
 const html=render(reading,date,false);
 for(const ref of ["1 Thessalonians 3:7-13", "Psalm 90:3-5a, 12-13, 14 and 17", "Matthew 24:42a, 44", "Matthew 24:42-51", "U.S. Lectionary 428", "/readings/082627.cfm"]) assert.ok(html.includes(ref),ref);
 assert.doesNotMatch(html,/Revelation 21:9b-14|John 1:45-51|John 6:24-35/);
});

test('August 28 Saint Augustine preserves the memorial appointments offline',async()=>{
 const date='2027-08-28';
 const {reading,requests}=await exercise(null,{date,reject:true});
 assert.equal(requests,0);
 const html=render(reading,date,false);
 for(const ref of ["1 Thessalonians 4:9-11", "Psalm 98:1, 7-8, 9", "John 13:34", "Matthew 25:14-30", "U.S. Lectionary 430", "/readings/082827.cfm"]) assert.ok(html.includes(ref),ref);
 assert.doesNotMatch(html,/1 Thessalonians 3:7-13|Matthew 24:42-51|John 6:24-35/);
});

test('August 30 Ordinary Time preserves the weekday appointments offline',async()=>{
 const date='2027-08-30';
 const {reading,requests}=await exercise(null,{date,reject:true});
 assert.equal(requests,0);
 const html=render(reading,date,false);
 for(const ref of ["1 Thessalonians 4:13-18", "Psalm 96:1 and 3, 4-5, 11-12, 13", "See Luke 4:18", "Luke 4:16-30", "U.S. Lectionary 431", "/readings/083027.cfm"]) assert.ok(html.includes(ref),ref);
 assert.doesNotMatch(html,/1 Thessalonians 4:9-11|Matthew 25:14-30|John 6:24-35/);
});

test('September 1 Ordinary Time preserves the weekday appointments offline',async()=>{
 const date='2027-09-01';
 const {reading,requests}=await exercise(null,{date,reject:true});
 assert.equal(requests,0);
 const html=render(reading,date,false);
 for(const ref of ["Colossians 1:1-8", "Psalm 52:10, 11", "Luke 4:18", "Luke 4:38-44", "U.S. Lectionary 433", "/readings/090127.cfm"]) assert.ok(html.includes(ref),ref);
 assert.doesNotMatch(html,/1 Thessalonians 4:13-18|Luke 4:16-30|John 6:24-35/);
});

test('September 3 Saint Gregory the Great preserves the memorial appointments offline',async()=>{
 const date='2027-09-03';
 const {reading,requests}=await exercise(null,{date,reject:true});
 assert.equal(requests,0);
 const html=render(reading,date,false);
 for(const ref of ["Colossians 1:15-20", "Psalm 100:1b-2, 3, 4, 5", "John 8:12", "Luke 5:33-39", "U.S. Lectionary 435", "/readings/090327.cfm"]) assert.ok(html.includes(ref),ref);
 assert.doesNotMatch(html,/Colossians 1:1-8|Luke 4:38-44|John 6:24-35/);
});

test('September 5 Ordinary Time Sunday keeps all five citations offline',async()=>{
 const date='2027-09-05';
 const {reading,requests}=await exercise(null,{date,reject:true});
 assert.equal(requests,0);
 const html=render(reading,date,false);
 for(const ref of ['Isaiah 35:4-7a','Psalm 146:6-7, 8-9, 9-10','James 2:1-5','Cf. Matthew 4:23','Mark 7:31-37','U.S. Lectionary 128','/readings/090527.cfm']) assert.ok(html.includes(ref),ref);
 assert.doesNotMatch(html,/Colossians 1:15-20|Luke 5:33-39|John 6:24-35/);
});

test('September 7 Ordinary Time preserves the weekday appointments offline',async()=>{
 const date='2027-09-07';
 const {reading,requests}=await exercise(null,{date,reject:true});
 assert.equal(requests,0);
 const html=render(reading,date,false);
 for(const ref of ["Colossians 2:6-15", "Psalm 145:1b-2, 8-9, 10-11", "See John 15:16", "Luke 6:12-19", "U.S. Lectionary 438", "/readings/090727.cfm"]) assert.ok(html.includes(ref),ref);
 assert.doesNotMatch(html,/Isaiah 35:4-7a|Mark 7:31-37|John 6:24-35/);
});

test('September 9 Saint Peter Claver preserves the memorial appointments offline',async()=>{
 const date='2027-09-09';
 const {reading,requests}=await exercise(null,{date,reject:true});
 assert.equal(requests,0);
 const html=render(reading,date,false);
 for(const ref of ['Colossians 3:12-17','Psalm 150:1b-2, 3-4, 5-6','1 John 4:12','Luke 6:27-38','U.S. Lectionary 440','/readings/090927.cfm']) assert.ok(html.includes(ref),ref);
 assert.doesNotMatch(html,/Colossians 2:6-15|Luke 6:12-19|John 6:24-35/);
});

test('September 11 Ordinary Time preserves the weekday appointments offline',async()=>{
 const date='2027-09-11';
 const {reading,requests}=await exercise(null,{date,reject:true});
 assert.equal(requests,0);
 const html=render(reading,date,false);
 for(const ref of ['1 Timothy 1:15-17','Psalm 113:1b-2, 3-4, 5 and 6-7','John 14:23','Luke 6:43-49','U.S. Lectionary 442','/readings/091127.cfm']) assert.ok(html.includes(ref),ref);
 assert.doesNotMatch(html,/Colossians 3:12-17|Luke 6:27-38|John 6:24-35/);
});

test('September 13 Saint John Chrysostom preserves the memorial appointments offline',async()=>{
 const date='2027-09-13';
 const {reading,requests}=await exercise(null,{date,reject:true});
 assert.equal(requests,0);
 const html=render(reading,date,false);
 for(const ref of ['1 Timothy 2:1-8','Psalm 28:2, 7, 8-9','John 3:16','Luke 7:1-10','U.S. Lectionary 443','/readings/091327.cfm']) assert.ok(html.includes(ref),ref);
 assert.doesNotMatch(html,/1 Timothy 1:15-17|Luke 6:43-49|John 6:24-35/);
});

test('September 17 Ordinary Time preserves the weekday appointments offline',async()=>{
 const date='2027-09-17';
 const {reading,requests}=await exercise(null,{date,reject:true});
 assert.equal(requests,0);
 const html=render(reading,date,false);
 for(const ref of ['1 Timothy 6:2c-12','Psalm 49:6-7, 8-10, 17-18, 19-20','See Matthew 11:25','Luke 8:1-3','U.S. Lectionary 447','/readings/091727.cfm']) assert.ok(html.includes(ref),ref);
 assert.doesNotMatch(html,/1 Timothy 2:1-8|Luke 7:1-10|John 6:24-35/);
});

test('September 19 Ordinary Time Sunday keeps all five citations offline',async()=>{
 const date='2027-09-19';
 const {reading,requests}=await exercise(null,{date,reject:true});
 assert.equal(requests,0);
 const html=render(reading,date,false);
 for(const ref of ['Wisdom 2:12, 17-20','Psalm 54:3-4, 5, 6 and 8','James 3:16—4:3','Cf. 2 Thessalonians 2:14','Mark 9:30-37','U.S. Lectionary 134','/readings/091927.cfm']) assert.ok(html.includes(ref),ref);
 assert.doesNotMatch(html,/1 Timothy 6:2c-12|Luke 8:1-3|John 6:24-35/);
});

test('September 21 Saint Matthew preserves the feast appointments and uncited Alleluia offline',async()=>{
 const date='2027-09-21';
 const {reading,requests}=await exercise(null,{date,reject:true});
 assert.equal(requests,0);
 const html=render(reading,date,false);
 for(const ref of ['Ephesians 4:1-7, 11-13','Psalm 19:2-3, 4-5','Matthew 9:9-13','U.S. Lectionary 643','/readings/092127.cfm','no separate Alleluia citation is printed']) assert.ok(html.includes(ref),ref);
 assert.doesNotMatch(html,/Wisdom 2:12|Mark 9:30-37|2 Thessalonians 2:14/);
});

test('September 23 Saint Pius preserves memorial appointments offline',async()=>{
 const date='2027-09-23';
 const {reading,requests}=await exercise(null,{date,reject:true});
 assert.equal(requests,0);
 const html=render(reading,date,false);
 for(const ref of ['Haggai 1:1-8','Psalm 149:1b-2, 3-4, 5-6a and 9b','John 14:6','Luke 9:7-9','U.S. Lectionary 452','/readings/092327.cfm']) assert.ok(html.includes(ref),ref);
 assert.doesNotMatch(html,/Ephesians 4:1-7, 11-13|Matthew 9:9-13|Mark 9:30-37/);
});

test('September 25 Ordinary Time preserves weekday appointments offline',async()=>{
 const date='2027-09-25';
 const {reading,requests}=await exercise(null,{date,reject:true});
 assert.equal(requests,0);
 const html=render(reading,date,false);
 for(const ref of ['Zechariah 2:5-9, 14-15a','Jeremiah 31:10, 11-12ab, 13','See 2 Timothy 1:10','Luke 9:43b-45','U.S. Lectionary 454','/readings/092527.cfm']) assert.ok(html.includes(ref),ref);
 assert.doesNotMatch(html,/Haggai 1:1-8|Luke 9:7-9|Mark 9:30-37/);
});

test('September 27 Saint Vincent de Paul preserves memorial appointments offline',async()=>{
 const date='2027-09-27';
 const {reading,requests}=await exercise(null,{date,reject:true});
 assert.equal(requests,0);
 const html=render(reading,date,false);
 for(const ref of ['Zechariah 8:1-8','Psalm 102:16-18, 19-21, 29 and 22-23','Mark 10:45','Luke 9:46-50','U.S. Lectionary 455','/readings/092727.cfm']) assert.ok(html.includes(ref),ref);
 assert.doesNotMatch(html,/Zechariah 2:5-9|Luke 9:43b-45|Mark 9:30-37/);
});

test('October 1 Saint Therese preserves memorial appointments offline',async()=>{
 const date='2027-10-01';
 const {reading,requests}=await exercise(null,{date,reject:true});
 assert.equal(requests,0);
 const html=render(reading,date,false);
 for(const ref of ['Baruch 1:15-22','Psalm 79:1b-2, 3-5, 8, 9','Psalm 95:8','Luke 10:13-16','U.S. Lectionary 459','/readings/100127.cfm']) assert.ok(html.includes(ref),ref);
 assert.doesNotMatch(html,/Zechariah 8:1-8|Luke 9:46-50|John 1:47-51/);
});

test('October 5 Ordinary Time preserves weekday appointments offline',async()=>{
 const date='2027-10-05';
 const {reading,requests}=await exercise(null,{date,reject:true});
 assert.equal(requests,0);
 const html=render(reading,date,false);
 for(const ref of ['Jonah 3:1-10','Psalm 130:1b-2, 3-4ab, 7-8','Luke 11:28','Luke 10:38-42','U.S. Lectionary 462','/readings/100527.cfm']) assert.ok(html.includes(ref),ref);
 assert.doesNotMatch(html,/Baruch 1:15-22|Luke 10:13-16|Mark 10:2-16/);
});

test('October 7 Our Lady of the Rosary preserves memorial appointments offline',async()=>{
 const date='2027-10-07';
 const {reading,requests}=await exercise(null,{date,reject:true});
 assert.equal(requests,0);
 const html=render(reading,date,false);
 for(const ref of ['Malachi 3:13-20b','Psalm 1:1-2, 3, 4 and 6','See Acts 16:14b','Luke 11:5-13','U.S. Lectionary 464','/readings/100727.cfm']) assert.ok(html.includes(ref),ref);
 assert.doesNotMatch(html,/Jonah 3:1-10|Luke 10:38-42|Mark 10:2-16/);
});

test('October 9 Ordinary Time preserves weekday appointments offline',async()=>{
 const date='2027-10-09';
 const {reading,requests}=await exercise(null,{date,reject:true});
 assert.equal(requests,0);
 const html=render(reading,date,false);
 for(const ref of ['Joel 4:12-21','Psalm 97:1-2, 5-6, 11-12','Luke 11:28','Luke 11:27-28','U.S. Lectionary 466','/readings/100927.cfm']) assert.ok(html.includes(ref),ref);
 assert.doesNotMatch(html,/Malachi 3:13-20b|Luke 11:5-13|Mark 10:2-16/);
});

test('October 11 Ordinary Time preserves weekday appointments offline',async()=>{
 const date='2027-10-11';
 const {reading,requests}=await exercise(null,{date,reject:true});
 assert.equal(requests,0);
 const html=render(reading,date,false);
 for(const ref of ['Romans 1:1-7','Psalm 98:1bcde, 2-3ab, 3cd-4','Psalm 95:8','Luke 11:29-32','U.S. Lectionary 467','/readings/101127.cfm']) assert.ok(html.includes(ref),ref);
 assert.doesNotMatch(html,/Joel 4:12-21|Luke 11:27-28|Mark 10:2-16/);
});

test('October 13 Ordinary Time preserves weekday appointments offline',async()=>{
 const date='2027-10-13';
 const {reading,requests}=await exercise(null,{date,reject:true});
 assert.equal(requests,0);
 const html=render(reading,date,false);
 for(const ref of ['Romans 2:1-11','Psalm 62:2-3, 6-7, 9','John 10:27','Luke 11:42-46','U.S. Lectionary 469','/readings/101327.cfm']) assert.ok(html.includes(ref),ref);
 assert.doesNotMatch(html,/Romans 1:1-7|Luke 11:29-32|Mark 10:2-16/);
});

test('October 15 Saint Teresa preserves memorial appointments offline',async()=>{
 const date='2027-10-15';
 const {reading,requests}=await exercise(null,{date,reject:true});
 assert.equal(requests,0);
 const html=render(reading,date,false);
 for(const ref of ['Romans 4:1-8','Psalm 32:1b-2, 5, 11','Psalm 33:22','Luke 12:1-7','U.S. Lectionary 471','/readings/101527.cfm']) assert.ok(html.includes(ref),ref);
 assert.doesNotMatch(html,/Romans 2:1-11|Luke 11:42-46|Mark 10:2-16/);
});

test('October 20 Ordinary Time preserves weekday appointments offline',async()=>{
 const date='2027-10-20';
 const {reading,requests}=await exercise(null,{date,reject:true});
 assert.equal(requests,0);
 const html=render(reading,date,false);
 for(const ref of ['Romans 6:12-18','Psalm 124:1b-3, 4-6, 7-8','Matthew 24:42a, 44','Luke 12:39-48','U.S. Lectionary 475','/readings/102027.cfm']) assert.ok(html.includes(ref),ref);
 assert.doesNotMatch(html,/Romans 4:1-8|Luke 12:1-7|Mark 10:2-16/);
});

test('October 23 Ordinary Time preserves weekday appointments offline',async()=>{
 const date='2027-10-23';
 const {reading,requests}=await exercise(null,{date,reject:true});
 assert.equal(requests,0);
 const html=render(reading,date,false);
 for(const ref of ['Romans 8:1-11','Psalm 24:1b-2, 3-4ab, 5-6','Ezekiel 33:11','Luke 13:1-9','U.S. Lectionary 478','/readings/102327.cfm']) assert.ok(html.includes(ref),ref);
 assert.doesNotMatch(html,/Romans 6:12-18|Luke 12:39-48|Mark 10:2-16/);
});

test('October 25 Ordinary Time preserves weekday appointments offline',async()=>{
 const date='2027-10-25';
 const {reading,requests}=await exercise(null,{date,reject:true});
 assert.equal(requests,0);
 const html=render(reading,date,false);
 for(const ref of ['Romans 8:12-17','Psalm 68:2 and 4, 6-7ab, 20-21','John 17:17b, 17a','Luke 13:10-17','U.S. Lectionary 479','/readings/102527.cfm']) assert.ok(html.includes(ref),ref);
 assert.doesNotMatch(html,/Romans 8:1-11|Luke 13:1-9|Mark 10:2-16/);
});

test('October 27 Ordinary Time preserves weekday appointments offline',async()=>{
 const date='2027-10-27';
 const {reading,requests}=await exercise(null,{date,reject:true});
 assert.equal(requests,0);
 const html=render(reading,date,false);
 for(const ref of ['Romans 8:26-30','Psalm 13:4-5, 6','See 2 Thessalonians 2:14','Luke 13:22-30','U.S. Lectionary 481','/readings/102727.cfm']) assert.ok(html.includes(ref),ref);
 assert.doesNotMatch(html,/Romans 8:12-17|Luke 13:10-17|Mark 10:2-16/);
 // This formerly unpinned neighbor now has offline citations; complete official feed still wins.
 const full={audio:'111111',sections:[
  ['Reading I','Romans 8:26-30'],['Responsorial Psalm','Psalm 13:4-5, 6'],
  ['Alleluia','See 2 Thessalonians 2:14'],['Gospel','Luke 13:22-30']
 ].map(([label,cite])=>({label,cite,text:'Local fixture.'}))};
 const loaded=await exercise(null,{date,feed:{[date]:full}});
 assert.equal(loaded.reading.full,full);
 assert.match(render(loaded.reading,date),/tracks%2F111111/);
});

test('October 29 Ordinary Time preserves weekday appointments offline',async()=>{
 const date='2027-10-29';
 const {reading,requests}=await exercise(null,{date,reject:true});
 assert.equal(requests,0);
 const html=render(reading,date,false);
 for(const ref of ['Romans 9:1-5','Psalm 147:12-13, 14-15, 19-20','John 10:27','Luke 14:1-6','U.S. Lectionary 483','/readings/102927.cfm']) assert.ok(html.includes(ref),ref);
 assert.doesNotMatch(html,/Romans 8:26-30|Luke 13:22-30|Luke 6:12-16/);
});

test('October 31 Ordinary Time Sunday keeps all five citations offline',async()=>{
 const date='2027-10-31';
 const {reading,requests}=await exercise(null,{date,reject:true});
 assert.equal(requests,0);
 const html=render(reading,date,false);
 for(const ref of ['Deuteronomy 6:2-6','Psalm 18:2-3, 3-4, 47, 51','Hebrews 7:23-28','John 14:23','Mark 12:28b-34','U.S. Lectionary 152','/readings/103127.cfm']) assert.ok(html.includes(ref),ref);
 assert.doesNotMatch(html,/Romans 9:1-5|Luke 14:1-6|Mark 9:30-37/);
});

test('November 5 Ordinary Time preserves weekday appointments offline',async()=>{
 const date='2027-11-05';
 const {reading,requests}=await exercise(null,{date,reject:true});
 assert.equal(requests,0);
 const html=render(reading,date,false);
 for(const ref of ['Romans 15:14-21','Psalm 98:1, 2-3ab, 3cd-4','1 John 2:5','Luke 16:1-8','U.S. Lectionary 489','/readings/110527.cfm']) assert.ok(html.includes(ref),ref);
 assert.doesNotMatch(html,/Romans 9:1-5|Luke 14:1-6|Luke 12:28b-34/);
});

test('November 9 Lateran dedication keeps all five citations offline',async()=>{
 const date='2027-11-09';
 const {reading,requests}=await exercise(null,{date,reject:true});
 assert.equal(requests,0);
 const html=render(reading,date,false);
 for(const ref of ['Ezekiel 47:1-2, 8-9, 12','Psalm 46:2-3, 5-6, 8-9','1 Corinthians 3:9c-11, 16-17','2 Chronicles 7:16','John 2:13-22','U.S. Lectionary 671','/readings/110927.cfm']) assert.ok(html.includes(ref),ref);
 assert.doesNotMatch(html,/Romans 15:14-21|Luke 16:1-8|Mark 12:28b-34/);
});

test('November 11 Saint Martin preserves memorial appointments offline',async()=>{
 const date='2027-11-11';
 const {reading,requests}=await exercise(null,{date,reject:true});
 assert.equal(requests,0);
 const html=render(reading,date,false);
 for(const ref of ['Wisdom 7:22b–8:1','Psalm 119:89, 90, 91, 130, 135, 175','John 15:5','Luke 17:20-25','U.S. Lectionary 494','/readings/111127.cfm']) assert.ok(html.includes(ref),ref);
 assert.doesNotMatch(html,/Ezekiel 47:1-2|John 2:13-22|Luke 16:1-8/);
});

test('November 13 Saint Frances Cabrini retains memorial appointments offline',async()=>{
 const date='2027-11-13';
 const {reading,requests}=await exercise(null,{date,reject:true});
 assert.equal(requests,0);
 const html=render(reading,date,false);
 for(const ref of ['Wisdom 18:14-16; 19:6-9','Psalm 105:2-3, 36-37, 42-43','See 2 Thessalonians 2:14','Luke 18:1-8','U.S. Lectionary 496','/readings/111327.cfm']) assert.ok(html.includes(ref),ref);
 assert.doesNotMatch(html,/Wisdom 7:22b|Luke 17:20-25|John 2:13-22/);
});

test('November 15 Ordinary Time preserves weekday appointments offline',async()=>{
 const date='2027-11-15';
 const {reading,requests}=await exercise(null,{date,reject:true});
 assert.equal(requests,0);
 const html=render(reading,date,false);
 for(const ref of ['1 Maccabees 1:10-15, 41-43, 54-57, 62-63','Psalm 119:53, 61, 134, 150, 155, 158','John 8:12','Luke 18:35-43','U.S. Lectionary 497','/readings/111527.cfm']) assert.ok(html.includes(ref),ref);
 assert.doesNotMatch(html,/Wisdom 18:14-16|Luke 18:1-8|Luke 17:20-25/);
});

test('November 17 Saint Elizabeth retains memorial appointments offline',async()=>{
 const date='2027-11-17';
 const {reading,requests}=await exercise(null,{date,reject:true});
 assert.equal(requests,0);
 const html=render(reading,date,false);
 for(const ref of ['2 Maccabees 7:1, 20-31','Psalm 17:1bcd, 5-6, 8b and 15','See John 15:16','Luke 19:11-28','U.S. Lectionary 499','/readings/111727.cfm']) assert.ok(html.includes(ref),ref);
 assert.doesNotMatch(html,/1 Maccabees 1:10-15|Luke 18:35-43|Luke 17:20-25/);
});

test('November 19 Ordinary Time retains Chronicles psalmody offline',async()=>{
 const date='2027-11-19';
 const {reading,requests}=await exercise(null,{date,reject:true});
 assert.equal(requests,0);
 const html=render(reading,date,false);
 for(const ref of ['1 Maccabees 4:36-37, 52-59','1 Chronicles 29:10bcd, 11abc, 11d-12a, 12bcd','John 10:27','Luke 19:45-48','U.S. Lectionary 501','/readings/111927.cfm']) assert.ok(html.includes(ref),ref);
 assert.doesNotMatch(html,/2 Maccabees 7:1|Luke 19:11-28|Luke 18:35-43/);
});

test('November 21 Christ the King retains all five appointments offline',async()=>{
 const date='2027-11-21';
 const {reading,requests}=await exercise(null,{date,reject:true});
 assert.equal(requests,0);
 const html=render(reading,date,false);
 for(const ref of ['Daniel 7:13-14','Psalm 93:1, 1-2, 5','Revelation 1:5-8','Mark 11:9, 10','John 18:33b-37','U.S. Lectionary 161','/readings/112127.cfm']) assert.ok(html.includes(ref),ref);
 assert.doesNotMatch(html,/1 Maccabees 4:36-37|Luke 19:45-48|Mark 12:28b-34/);
});

test('November 23 Ordinary Time retains Daniel psalmody offline',async()=>{
 const date='2027-11-23';
 const {reading,requests}=await exercise(null,{date,reject:true});
 assert.equal(requests,0);
 const html=render(reading,date,false);
 for(const ref of ['Daniel 2:31-45','Daniel 3:57, 58, 59, 60, 61','Revelation 2:10c','Luke 21:5-11','U.S. Lectionary 504','/readings/112327.cfm']) assert.ok(html.includes(ref),ref);
 assert.doesNotMatch(html,/1 Maccabees 4:36-37|John 18:33b-37|Luke 19:45-48/);
});

test('November 27 Ordinary Time retains Daniel appointments offline',async()=>{
 const date='2027-11-27';
 const {reading,requests}=await exercise(null,{date,reject:true});
 assert.equal(requests,0);
 const html=render(reading,date,false);
 for(const ref of ['Daniel 7:15-27','Daniel 3:82, 83, 84, 85, 86, 87','Luke 21:36','Luke 21:34-36','U.S. Lectionary 508','/readings/112727.cfm']) assert.ok(html.includes(ref),ref);
 assert.doesNotMatch(html,/Daniel 2:31-45|John 18:33b-37|Luke 21:5-11/);
});

test('December 1 Advent weekday preserves the appointments and uncited Alleluia offline',async()=>{
 const date='2027-12-01';
 const {reading,requests}=await exercise(null,{date,reject:true});
 assert.equal(requests,0);
 const html=render(reading,date,false);
 for(const ref of ['Isaiah 25:6-10a','Psalm 23:1-3a, 3b-4, 5, 6','Matthew 15:29-37','U.S. Lectionary 177','/readings/120127.cfm','no separate Alleluia citation is printed']) assert.ok(html.includes(ref),ref);
 assert.doesNotMatch(html,/Isaiah 2:1-5|Matthew 8:5-11|Luke 21:34-36/);
});

test('December 3 Saint Francis Xavier preserves Advent appointments and uncited Alleluia offline',async()=>{
 const date='2027-12-03';
 const {reading,requests}=await exercise(null,{date,reject:true});
 assert.equal(requests,0);
 const html=render(reading,date,false);
 for(const ref of ['Isaiah 29:17-24','Psalm 27:1, 4, 13-14','Matthew 9:27-31','U.S. Lectionary 179','/readings/120327.cfm','no separate Alleluia citation is printed']) assert.ok(html.includes(ref),ref);
 assert.doesNotMatch(html,/Isaiah 25:6-10a|Matthew 15:29-37|Matthew 8:5-11/);
});

test('December 5 Second Sunday of Advent keeps all five Year C citations offline',async()=>{
 const date='2027-12-05';
 const {reading,requests}=await exercise(null,{date,reject:true});
 assert.equal(requests,0);
 const html=render(reading,date,false);
 for(const ref of ['Baruch 5:1-9','Psalm 126:1-2, 2-3, 4-5, 6.','Philippians 1:4-6, 8-11','Luke 3:4, 6','Luke 3:1-6','U.S. Lectionary 6','/readings/120527.cfm']) assert.ok(html.includes(ref),ref);
 assert.doesNotMatch(html,/Isaiah 29:17-24|Matthew 9:27-31|Jeremiah 33:14-16/);
});

test('December 7 Saint Ambrose preserves Advent appointments and uncited Alleluia offline',async()=>{
 const date='2027-12-07';
 const {reading,requests}=await exercise(null,{date,reject:true});
 assert.equal(requests,0);
 const html=render(reading,date,false);
 for(const ref of ['Isaiah 40:1-11','Psalm 96:1-2, 3 and 10ac, 11-12, 13','Matthew 18:12-14','U.S. Lectionary 182','/readings/120727.cfm','no separate Alleluia citation is printed']) assert.ok(html.includes(ref),ref);
 assert.doesNotMatch(html,/Isaiah 25:6-10a|Matthew 15:29-37|Matthew 8:5-11/);
});

test('December 9 Advent weekday keeps all four citations offline',async()=>{
 const date='2027-12-09';
 const {reading,requests}=await exercise(null,{date,reject:true});
 assert.equal(requests,0);
 const html=render(reading,date,false);
 for(const ref of ['Isaiah 41:13-20','Psalm 145:1 and 9, 10-11, 12-13ab','See Isaiah 45:8','Matthew 11:11-15','U.S. Lectionary 184','/readings/120927.cfm']) assert.ok(html.includes(ref),ref);
 assert.doesNotMatch(html,/Isaiah 40:1-11|Matthew 18:12-14|Luke 1:26-38/);
});


test('December 11 Advent weekday keeps all four citations offline',async()=>{
 const date='2027-12-11';
 const {reading,requests}=await exercise(null,{date,reject:true});
 assert.equal(requests,0);
 const html=render(reading,date,false);
 for(const ref of ['Sirach 48:1-4, 9-11','Psalm 80:2ac and 3b, 15-16, 18-19','Luke 3:4, 6','Matthew 17:9a, 10-13','U.S. Lectionary 186','/readings/121127.cfm']) assert.ok(html.includes(ref),ref);
 assert.doesNotMatch(html,/Isaiah 41:13-20|Matthew 11:11-15|Luke 3:10-18/);
});


test('December 13 Saint Lucy memorial keeps exact dated citations offline',async()=>{
 const date='2027-12-13';
 const {reading,requests}=await exercise(null,{date,reject:true});
 assert.equal(requests,0);
 const html=render(reading,date,false);
 for(const ref of ['Numbers 24:2-7, 15-17a','Psalm 25:4-5ab, 6 and 7bc, 8-9','Psalm 85:8','Matthew 21:23-27','U.S. Lectionary 187','/readings/121327.cfm']) assert.ok(html.includes(ref),ref);
 assert.doesNotMatch(html,/Sirach 48:1-4|Matthew 17:9a|Isaiah 45:6c-8/);
});

test('December 17 late Advent weekday keeps exact citations and no invented Alleluia citation offline',async()=>{
 const date='2027-12-17';
 const {reading,requests}=await exercise(null,{date,reject:true});
 assert.equal(requests,0);
 const html=render(reading,date,false);
 for(const ref of ['Genesis 49:2, 8-10','Psalm 72:1-2, 3-4ab, 7-8, 17','Matthew 1:1-17','U.S. Lectionary 193','/readings/121727.cfm','no separate Alleluia citation is printed']) assert.ok(html.includes(ref),ref);
 assert.doesNotMatch(html,/Jeremiah 23:5-8|Matthew 1:18-25|Isaiah 45:6c-8/);
});

test('December 19 Fourth Sunday of Advent keeps all five Year C citations offline',async()=>{
 const date='2027-12-19';
 const {reading,requests}=await exercise(null,{date,reject:true});
 assert.equal(requests,0);
 const html=render(reading,date,false);
 for(const ref of ['Micah 5:1-4a','Psalm 80:2-3, 15-16, 18-19','Hebrews 10:5-10','Luke 1:38','Luke 1:39-45','U.S. Lectionary 12','/readings/121927.cfm']) assert.ok(html.includes(ref),ref);
 assert.doesNotMatch(html,/Genesis 49:2, 8-10|Matthew 1:1-17|Luke 1:26-38/);
});

test('December 21 late Advent lists both verified first-reading options without fetching',async()=>{
 const date='2027-12-21';
 const {reading,requests}=await exercise(null,{date,reject:true});
 assert.equal(requests,0);
 const html=render(reading,date,false);
 for(const ref of ['Song of Songs 2:8-14 or Zephaniah 3:14-18a','Psalm 33:2-3, 11-12, 20-21','Luke 1:39-45','U.S. Lectionary 197','/readings/122127.cfm','no separate Alleluia citation is printed']) assert.ok(html.includes(ref),ref);
 assert.doesNotMatch(html,/Isaiah 7:10-14|Luke 1:26-38|Luke 1:46-56/);
});

test('December 23 late Advent weekday keeps exact citations and no invented Alleluia citation offline',async()=>{
 const date='2027-12-23';
 const {reading,requests}=await exercise(null,{date,reject:true});
 assert.equal(requests,0);
 const html=render(reading,date,false);
 for(const ref of ['Malachi 3:1-4, 23-24','Psalm 25:4-5ab, 8-9, 10 and 14','Luke 1:57-66','U.S. Lectionary 199','/readings/122327.cfm','no separate Alleluia citation is printed']) assert.ok(html.includes(ref),ref);
 assert.doesNotMatch(html,/Luke 1:46-56|Luke 1:67-79|2439184740/);
});

test('December 26 Holy Family Year C preserves all witnessed citations without borrowing 2026 alternatives',async()=>{
 const date='2027-12-26';
 const {reading,requests}=await exercise(null,{date,reject:true});
 assert.equal(requests,0);
 const html=render(reading,date,false);
 for(const ref of ['Sirach 3:2-6, 12-14 or 1 Samuel 1:20-22, 24-28','Psalm 128:1-2, 3, 4-5. or Psalm 84:2-3, 5-6, 9-10.','Colossians 3:12-21 or Colossians 3:12-17 or 1 John 3:1-2, 21-24','Colossians 3:15a, 16a or Cf. Acts 16:14b','Luke 2:41-52','U.S. Lectionary 17','/readings/122627.cfm']) assert.ok(html.includes(ref),ref);
 assert.doesNotMatch(html,/Genesis 15:1-6|Psalm 105:1-2|Luke 2:22-40|2439186168/);
 const old=await exercise(null,{date:'2026-12-27',reject:true});
 const oldHtml=render(old.reading,'2026-12-27',false);
 assert.ok(oldHtml.includes('Genesis 15:1-6'));
 assert.doesNotMatch(oldHtml,/Luke 2:41-52|1 Samuel 1:20-22/);
});

test('December 28 Holy Innocents 2027 keeps exact feast citations offline without borrowing audio',async()=>{
 const date='2027-12-28';
 const {reading,requests}=await exercise(null,{date,reject:true});
 assert.equal(requests,0);
 const html=render(reading,date,false);
 for(const ref of ['1 John 1:5—2:2','Psalm 124:2-3, 4-5, 7cd-8','Matthew 2:13-18','U.S. Lectionary 698','/readings/122827.cfm','no separate Alleluia citation is printed']) assert.ok(html.includes(ref),ref);
 assert.doesNotMatch(html,/Luke 2:22-35|2439186576/);
});

test('December 30 2027 Christmas octave keeps exact weekday citations without borrowing audio',async()=>{
 const date='2027-12-30';
 const {reading,requests}=await exercise(null,{date,reject:true});
 assert.equal(requests,0);
 const html=render(reading,date,false);
 for(const ref of ['1 John 2:12-17','Psalm 96:7-8a, 8b-9, 10','Luke 2:36-40','U.S. Lectionary 203','/readings/123027.cfm','no separate Alleluia citation is printed']) assert.ok(html.includes(ref),ref);
 assert.doesNotMatch(html,/Luke 2:22-35|2439187818/);
});

test('February 15 2027 first Monday of Lent has exact offline citations',async()=>{
 const date='2027-02-15';
 const {reading,requests}=await exercise(null,{date,reject:true});
 assert.equal(requests,0);
 const html=render(reading,date,false);
 for(const ref of ['Leviticus 19:1-2, 11-18','Psalm 19:8, 9, 10, 15','2 Corinthians 6:2b','Matthew 25:31-46','U.S. Lectionary 224','/readings/021527.cfm']) assert.ok(html.includes(ref),ref);
 assert.doesNotMatch(html,/Matthew 6:7-15|Luke 5:27-32/);
});

test('Mary Magdalene 2027 offline citations preserve both first readings and official audio/text',async()=>{
 const date='2027-07-22',first='Song of Songs 3:1-4b',alternate='2 Corinthians 5:14-17';
 const psalm='Psalm 63:2, 3-4, 5-6, 8-9',gospel='John 20:1-2, 11-18';
 const offline=await exercise(null,{date,reject:true});
 assert.equal(offline.requests,0);
 assert.equal(offline.reading.first,first+' or '+alternate);
 assert.equal(offline.reading.psalm,psalm);
 assert.equal(offline.reading.gospel,gospel);
 assert.ok(!offline.reading.acclamation);
 const html=render(offline.reading,date,false);
 for(const ref of [first,alternate,psalm,gospel,'U.S. Lectionary 603','072227.cfm']) assert.ok(html.includes(ref),ref);
 const full={audio:'12345678',sections:[
  {label:'Reading 1',cite:first,text:'Synthetic main passage',alternatives:[{cite:alternate,text:'Synthetic distinct alternative'}]},
  {label:'Responsorial Psalm',cite:psalm,text:'Synthetic psalm'},
  {label:'Alleluia',cite:'',text:'Synthetic acclamation'},
  {label:'Gospel',cite:gospel,text:'Synthetic gospel'}
 ]};
 const online=await exercise(null,{date,feed:{[date]:full},reject:true});
 assert.equal(online.reading.full,full);
 assert.equal(online.requests,0);
 assert.match(render(online.reading,date,true),/12345678/);
});

test('November 3, 2027 has verified offline citations and preserves four response pairs',async()=>{
 const date='2027-11-03';
 const refs=['Romans 13:8-10','Psalm 112:1b-2, 4-5, 9','1 Peter 4:14','Luke 14:25-33'];
 const offline=await exercise(null,{date,reject:true});
 assert.equal(offline.requests,0);
 const html=render(offline.reading,date,false);
 for(const ref of [...refs,'U.S. Lectionary 487','110327.cfm'])assert.ok(html.includes(ref),ref);
 const pair='\nOr\nR. Synthetic alternate.';
 const psalm='R. ( 5a) Synthetic primary.'+pair+('\nSynthetic verse.\nR. Synthetic primary.'+pair).repeat(3);
 const full={audio:'12345678',sections:refs.map((cite,i)=>({label:['Reading 1','Responsorial Psalm','Alleluia','Gospel'][i],cite,text:i===1?psalm:'Synthetic text'}))};
 const online=await exercise(null,{date,feed:{[date]:full},reject:true});
 assert.equal(online.reading.full,full);
 assert.equal(online.requests,0);
 assert.match(render(online.reading,date,true),/12345678/);
});

test('October 17 Ordinary Time Sunday keeps all five citations offline',async()=>{
 const date='2027-10-17';
 const {reading,requests}=await exercise(null,{date,reject:true});
 assert.equal(requests,0);
 const html=render(reading,date,false);
 for(const ref of ['Isaiah 53:10-11','Psalm 33:4-5, 18-19, 20, 22','Hebrews 4:14-16','Mark 10:45','Mark 10:35-45 or Mark 10:42-45','U.S. Lectionary 146','/readings/101727.cfm']) assert.ok(html.includes(ref),ref);
 assert.doesNotMatch(html,/Romans 4:1-8|Luke 12:1-7|Mark 10:2-16/);
 const refs=['Isaiah 53:10-11','Psalm 33:4-5, 18-19, 20, 22','Hebrews 4:14-16','Mark 10:45','Mark 10:35-45'];
 const full={audio:'12345678',sections:refs.map((cite,i)=>({label:['Reading 1','Responsorial Psalm','Reading 2','Alleluia','Gospel'][i],cite,text:i===4?'Synthetic longer Gospel.':'Synthetic text'}))};
 full.sections[4].alternatives=[{cite:'Mark 10:42-45',text:'Synthetic shorter Gospel.'}];
 const online=await exercise(null,{date,feed:{[date]:full},reject:true});
 assert.equal(online.reading.full,full);
 assert.equal(online.requests,0);
 const rendered=render(online.reading,date,true);
 assert.match(rendered,/Synthetic longer Gospel\.[\s\S]*Mark 10:42-45[\s\S]*Synthetic shorter Gospel\./);
 assert.match(rendered,/12345678/);
});

test('November 7 Sunday preserves both Gospel options and four recurring Psalm response pairs',async()=>{
 const date='2027-11-07';
 const {reading,requests}=await exercise(null,{date,reject:true});
 assert.equal(requests,0);
 const refs=['1 Kings 17:10-16','Psalm 146:7, 8-9, 9-10','Hebrews 9:24-28','Matthew 5:3','Mark 12:38-44'];
 const html=render(reading,date,false);
 for(const ref of [...refs,'Mark 12:41-44','U.S. Lectionary 155','110727.cfm'])assert.ok(html.includes(ref),ref);
 const pair='\nOr\nR. Synthetic alternate.';
 const psalm='R. (1b) Synthetic primary.'+pair+('\nSynthetic stanza.\nR. Synthetic primary.'+pair).repeat(3);
 const full={audio:'12345678',sections:refs.map((cite,i)=>({label:['Reading 1','Responsorial Psalm','Reading 2','Alleluia','Gospel'][i],cite,text:i===1?psalm:i===4?'Synthetic longer Gospel.':'Synthetic text'}))};
 full.sections[4].alternatives=[{cite:'Mark 12:41-44',text:'Synthetic shorter Gospel.'}];
 const online=await exercise(null,{date,feed:{[date]:full},reject:true});
 assert.equal(online.reading.full,full);
 assert.equal(online.requests,0);
 const rendered=render(online.reading,date,true);
 assert.match(rendered,/Synthetic longer Gospel\.[\s\S]*Mark 12:41-44[\s\S]*Synthetic shorter Gospel\./);
 assert.equal((rendered.match(/Synthetic alternate\./g)||[]).length,4);
 assert.match(rendered,/12345678/);
});

test('October 3 Sunday preserves distinct long and short Gospel choices',async()=>{
 const date='2027-10-03';
 const {reading,requests}=await exercise(null,{date,reject:true});
 assert.equal(requests,0);
 const refs=['Genesis 2:18-24','Psalm 128:1-2, 3, 4-5, 6','Hebrews 2:9-11','1 John 4:12','Mark 10:2-16'];
 const html=render(reading,date,false);
 for(const ref of [...refs,'Mark 10:2-12','U.S. Lectionary 140','100327.cfm'])assert.ok(html.includes(ref),ref);
 const full={audio:'12345678',sections:refs.map((cite,i)=>({label:['Reading 1','Responsorial Psalm','Reading 2','Alleluia','Gospel'][i],cite,text:i===4?'Synthetic longer Gospel.':'Synthetic text'}))};
 full.sections[4].alternatives=[{cite:'Mark 10:2-12',text:'Synthetic shorter Gospel.'}];
 const online=await exercise(null,{date,feed:{[date]:full},reject:true});
 assert.equal(online.reading.full,full);
 assert.equal(online.requests,0);
 const rendered=render(online.reading,date,true);
 assert.match(rendered,/Synthetic longer Gospel\.[\s\S]*Mark 10:2-12[\s\S]*Synthetic shorter Gospel\./);
 assert.match(rendered,/12345678/);
});

test('July 11 Sunday preserves distinct long and short second readings',async()=>{
 const date='2027-07-11';
 const {reading,requests}=await exercise(null,{date,reject:true});
 assert.equal(requests,0);
 const refs=['Amos 7:12-15','Psalm 85:9-10, 11-12, 13-14','Ephesians 1:3-14','Cf. Ephesians 1:17-18','Mark 6:7-13'];
 const html=render(reading,date,false);
 for(const ref of [...refs,'Ephesians 1:3-10','U.S. Lectionary 104','071127.cfm'])assert.ok(html.includes(ref),ref);
 const full={audio:'12345678',sections:refs.map((cite,i)=>({label:['Reading 1','Responsorial Psalm','Reading 2','Alleluia','Gospel'][i],cite,text:i===2?'Synthetic longer second reading.':'Synthetic text'}))};
 full.sections[2].alternatives=[{cite:'Ephesians 1:3-10',text:'Synthetic shorter second reading.'}];
 const online=await exercise(null,{date,feed:{[date]:full},reject:true});
 assert.equal(online.reading.full,full);
 assert.equal(online.requests,0);
 const rendered=render(online.reading,date,true);
 assert.match(rendered,/Synthetic longer second reading\.[\s\S]*Ephesians 1:3-10[\s\S]*Synthetic shorter second reading\./);
 assert.match(rendered,/12345678/);
});
