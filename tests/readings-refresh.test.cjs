'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const app=fs.readFileSync(path.join(__dirname,'..','app.js'),'utf8');
const start=app.indexOf('  const MONTHS =');
const end=app.indexOf('  const readingsSpeech =',start);
const execute=new Function('fetch','store','st','render','document','updateRomanReadingsView','READINGS_API',
 app.slice(start,end)+'\nreturn {initial: feedP, loadReadings, refreshReadingsFeed};');
const date='2026-11-25';
const full={sections:[{label:'Gospel',cite:'Luke 21:12-19',text:'Fixture Gospel passage.'}]};
const fresh={...full,audio:'2418304674'};
async function setup({tab='readings',readRite='roman',previous={full},responses=[{[date]:fresh}],visible=true,initialMode}={}){
 const st={date,tab,readRite,readings:{[date]:previous}};
 let requests=0,renders=0,saved={};
 const payloads=[{[date]:full,_publication_mode:initialMode},...responses];
 const document={visibilityState:visible?'visible':'hidden'};
 const render=()=>{renders++;};
 const {initial,refreshReadingsFeed}=execute(async()=>{
  const payload=payloads[requests++];
  if(payload instanceof Error)throw payload;
  return {ok:true,json:async()=>payload};
 },{get:()=>saved,set:(_,v)=>{saved=v;}},st,render,document,render);
 await initial;
 return {st,document,refresh:refreshReadingsFeed,counts:()=>({requests,renders})};
}
test('late official recording replaces fallback on Roman Readings without a page reload',async()=>{
 const h=await setup();
 assert.equal(await h.refresh(),true);
 assert.equal(h.st.readings[date].recording.audio,'2418304674');
 assert.deepEqual(h.counts(),{requests:2,renders:1});
 assert.equal(await h.refresh(),false);
 assert.deepEqual(h.counts(),{requests:2,renders:1});
});
test('official readings replace third-party citations before the audio arrives',async()=>{
 const initialCitations={gospel:'Luke 21:12-19'};
 const withText={sections:[{label:'Gospel',cite:'Luke 21:12-19',text:'Official feed fixture.'}]};
 const withAudio={...withText,audio:fresh.audio};
 const h=await setup({previous:initialCitations,responses:[{[date]:withText},{[date]:withText},{[date]:withAudio}]});
 assert.equal(await h.refresh(),true);
 assert.equal(h.st.readings[date].full,withText);
 assert.equal(await h.refresh(),false);
 assert.deepEqual(h.counts(),{requests:3,renders:1});
 assert.equal(await h.refresh(),true);
 assert.equal(h.st.readings[date].full,withText);
 assert.equal(h.st.readings[date].recording,withAudio);
 assert.deepEqual(h.counts(),{requests:4,renders:2});
});
test('an audio-only publisher entry adds the player while keeping available references',async()=>{
 const citations={gospel:'Luke 21:12-19'};
 const recording={sections:[],audio:fresh.audio};
 const h=await setup({previous:citations,responses:[{[date]:recording,'2026-11-24':full}]});
 assert.equal(await h.refresh(),true);
 assert.deepEqual(h.st.readings[date],{...citations,recording});
 assert.equal(await h.refresh(),false);
 assert.deepEqual(h.counts(),{requests:3,renders:1});
});
test('late official reading sections keep an already loaded recording if the update omits it',async()=>{
 const recording={sections:[],audio:fresh.audio,audio_suffix:'vigil'};
 const h=await setup({previous:{recording},responses:[{[date]:full}]});
 assert.equal(await h.refresh(),true);
 assert.deepEqual(h.st.readings[date],{full,copyright:undefined,recording});
 assert.equal(await h.refresh(),false);
 assert.deepEqual(h.counts(),{requests:2,renders:1});
});
test('an initial recording renders during the fallback lookup and late official text wins',async()=>{
 const recording={sections:[],audio:fresh.audio};
 const st={date,tab:'readings',readRite:'roman',readings:{}};
 const states=[];
 const {promise:lookup,resolve:finishLookup}=Promise.withResolvers();
 const {promise:requested,resolve:markRequested}=Promise.withResolvers();
 const feeds=[{'2026-11-24':full,[date]:recording},{[date]:full}];
 const {loadReadings,refreshReadingsFeed}=execute(async url=>{
  if(url==='readings.json') return {ok:true,json:async()=>feeds.shift()};
  markRequested();
  return lookup;
 },{get:()=>null,set:()=>{}},st,()=>{}, {visibilityState:'visible'},
 () => states.push(st.readings[date]), 'https://example.test');
 const loaded=loadReadings(date);
 await requested;
 assert.deepEqual(states,[{citationsPending:true,recording}]);
 assert.equal(await refreshReadingsFeed(),true);
 finishLookup({ok:true,json:async()=>({readings:{gospel:'Fallback 1:1'}})});
 await loaded;
 assert.deepEqual(states,[{citationsPending:true,recording},{full,copyright:undefined,recording}]);
 assert.equal(st.readings[date].full,full);
});
test('failed or empty refresh preserves the current readings and can be retried',async()=>{
 const h=await setup({responses:[new Error('offline'),{}, {[date]:fresh}]});
 assert.equal(await h.refresh(),false);
 assert.equal(await h.refresh(),false);
 assert.deepEqual(h.st.readings[date],{full});
 assert.equal(await h.refresh(),true);
 assert.equal(h.st.readings[date].recording.audio,'2418304674');
 assert.deepEqual(h.counts(),{requests:4,renders:1});
});
test('hidden tabs, complete readings with recordings, other rites and prayer do not trigger a request',async()=>{
 for(const options of [{visible:false},{tab:'pray'},{readRite:'byz'},{readRite:'sarum'},{previous:{full:fresh}},{previous:'loading'}]){
  const h=await setup(options);
  assert.equal(await h.refresh(),false);
  assert.deepEqual(h.counts(),{requests:1,renders:0});
 }
});
test('overlapping requests are suppressed and switching dates cannot rebuild a different screen',async()=>{
 const h=await setup();
 const pending=h.refresh();
 assert.equal(await h.refresh(),false);
 h.st.date='2026-11-26';
 assert.equal(await pending,true);
 assert.equal(h.st.readings[date].recording.audio,'2418304674');
 assert.deepEqual(h.counts(),{requests:2,renders:0});
});
test('switching to prayer while fetch is pending preserves that screen',async()=>{
 const h=await setup();
 const pending=h.refresh();
 h.st.tab='pray';
 assert.equal(await pending,true);
 assert.deepEqual(h.counts(),{requests:2,renders:0});
});
test('published references and audio refresh to partial then complete text without resetting audio',async()=>{
 const psalm={label:'Psalm',cite:'Ps 27:1'};
 const gospel={label:'Gospel',cite:'Luke 21:12-19'};
 const references={sections:[psalm,gospel],audio:fresh.audio};
 const partial={sections:[psalm,full.sections[0]]};
 const complete={sections:[{...psalm,text:'Fixture psalm passage.'},full.sections[0]]};
 const h=await setup({previous:{full:references},responses:[{[date]:partial},{[date]:complete}]});
 assert.equal(await h.refresh(),true);
 assert.equal(h.st.readings[date].full,partial);
 assert.equal(h.st.readings[date].recording,references);
 assert.equal(await h.refresh(),true);
 assert.equal(h.st.readings[date].full,complete);
 assert.equal(h.st.readings[date].recording,references);
 assert.equal(await h.refresh(),false);
 assert.deepEqual(h.counts(),{requests:3,renders:2});
});
test('references-only publication mode does not poll just for unpublished text',async()=>{
 const references={sections:[{label:'Gospel',cite:'Luke 21:12-19'}],audio:fresh.audio};
 const h=await setup({previous:{full:references},initialMode:'references-only'});
 assert.equal(await h.refresh(),false);
 assert.equal(h.st.readings[date].full,references);
 assert.deepEqual(h.counts(),{requests:1,renders:0});
});
test('late audio and an incomplete response do not remove displayed passages',async()=>{
 const refs={sections:[{label:'Gospel',cite:'Luke 21:12-19'}],audio:fresh.audio};
 const h=await setup({responses:[{[date]:refs}]});
 assert.equal(await h.refresh(),true);
 assert.equal(h.st.readings[date].full,full);
 assert.equal(h.st.readings[date].recording,refs);
});
test('visible retry and five-minute refresh are installed',()=>{
 assert.match(app,/visibilitychange', \(\) => \{ if \(document.visibilityState === 'visible'\) refreshReadingsFeed\(\); \}/);
 assert.match(app,/setInterval\(refreshReadingsFeed, 5 \* 60 \* 1000\)/);
});

test('Roman Mass inline readings refresh only on their own date and not in another liturgy',async()=>{
 const h=await setup({tab:'more',previous:{gospel:'Luke 21:12-19'}});
 h.document.querySelector=()=>({dataset:{inlineMassReadings:'2026-11-24'}});
 assert.equal(await h.refresh(),false,'a stale panel must not refresh the selected day');
 h.document.querySelector=()=>({dataset:{inlineMassReadings:date}});
 assert.equal(await h.refresh(),true,'the dated Roman Mass panel receives the official text');
 assert.equal(h.st.readings[date].full,fresh);
});


test('An interrupted or empty feed never puts a cached passage or podcast on a different date',async()=>{
 const savedDay='2027-01-12', otherDay='2027-01-13';
 const record={sections:[{label:'Gospel',cite:'Mark 1:21-28',text:'Saved dated fixture'}],audio:'111012'};
 for(const getJSON of [async()=>{throw new Error('Response body interrupted');},async()=>({})]){
  const records={[savedDay]:record};
  const writes=[];
  const st={date:savedDay,tab:'readings',readRite:'roman',readings:{}};
  const {initial,loadReadings}=execute(async url=>url==='readings.json'
   ? {ok:true,json:getJSON} : {ok:false},
   {get:k=>k==='ora.feed'?records:null,set:(k,value)=>writes.push([k,value])},
   st,()=>{}, {visibilityState:'visible'},()=>{},'https://example.test');
  assert.deepEqual(await initial,records);
  await loadReadings(savedDay);
  assert.equal(st.readings[savedDay].full,record);
  st.date=otherDay;
  await loadReadings(otherDay);
  assert.equal(st.readings[otherDay].gospel,'Mark 1:29-39');
  assert.equal(st.readings[otherDay].full,undefined);
  assert.equal(st.readings[otherDay].audio,undefined);
  assert.equal(st.readings[savedDay].full.audio,'111012');
  assert.deepEqual(writes,[]);
 }
});
