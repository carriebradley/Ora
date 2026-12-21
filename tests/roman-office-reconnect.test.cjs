'use strict';
// Source-independent regression: synthetic readings only, no network or books.
const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const text=fs.readFileSync(require.resolve('../app.js'),'utf8');
const start=text.indexOf('  const asvCache = {};'),end=text.indexOf('  /* ---------- Divine Office recordings',start);
assert.ok(start>=0&&end>start);
const script=text.slice(start,end);
const esc=s=>String(s).replace(/[&<>]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;'}[c]));
const first='Sirach 36:1-5',second='Sirach 36:10-13';
const verseResponse=ref=>({verses:Array.from({length:ref===first?5:4},(_,i)=>({
 book_id:'SIR',chapter:36,verse:i+(ref===first?1:10),text:'Fictional verse '+(i+1)
}))});
function mock({online=true,failSecond=false,office=true}={}){
 const cache=new Map(),requests=[];let click=null,onOnline=null,hasFocus=false;
 const el={dataset:{ref:first+'|'+second,tr:'dra'},innerHTML:'',isConnected:true,
  set textContent(v){this.innerHTML=String(v)},get textContent(){return this.innerHTML},
  closest:s=>s==='.divine-office-card'?(office?{}:null):s==='.asv[data-ref]'?el:null,
  querySelector:()=>/data-asv-retry/.test(el.innerHTML)?{focus:()=>{hasFocus=true}}:null,
  setAttribute:()=>{},focus:()=>{hasFocus=true}};
 const document={querySelectorAll:s=>s.includes('data-asv-offline')?(el.dataset.asvOffline?[el]:[]):(el.dataset.done?[]:[el]),
  addEventListener:(type,fn)=>{if(type==='click')click=fn;}};
 const navigator={onLine:online},window={addEventListener:(type,fn)=>{if(type==='online')onOnline=fn;}};
 const store={get:(key,def)=>cache.has(key)?cache.get(key):def,set:(key,value)=>cache.set(key,value)};
 const fetch=async url=>{
  const ref=decodeURIComponent(url.split('bible-api.com/')[1].split('?')[0]);requests.push(ref);
  if(!navigator.onLine)throw Error('offline');
  if(ref===second&&failSecond)return {ok:false,status:503};
  return {ok:true,json:async()=>verseResponse(ref)};
 };
 const api=new Function('document','navigator','window','fetch','store','esc',script+'\nreturn {hydrateAsv};')(
  document,navigator,window,fetch,store,esc);
 const settle=async()=>{for(let i=0;i<12;i++)await new Promise(r=>setImmediate(r));};
 return {el,cache,requests,api,settle,
  retry:async()=>{click({target:{closest:s=>s==='[data-asv-retry]'?{closest:()=>el}:null}});await settle();},
  reconnect:async()=>{navigator.onLine=true;onOnline();await settle();},
  resolve:()=>{failSecond=false},focused:()=>hasFocus};
}
test('online Office failure is labelled correctly and Retry preserves completed parts',async()=>{
 const a=mock({failSecond:true});await a.api.hydrateAsv();
 assert.match(a.el.innerHTML,/could not be loaded/);
 assert.match(a.el.innerHTML,/data-asv-retry/);
 assert.doesNotMatch(a.el.innerHTML,/Fictional verse|unavailable offline/);
 assert.deepEqual(a.requests,[first,second]);
 assert.ok(a.cache.has('ora.dra.'+first));
 a.resolve();await a.retry();
 assert.deepEqual(a.requests,[first,second,second]);
 assert.match(a.el.innerHTML,/Fictional verse/);
 assert.equal(a.focused(),true,'focus returns to the newly loaded text');
});
test('offline failure retries once on reconnect and only fetches missing parts',async()=>{
 const a=mock({online:false});await a.api.hydrateAsv();
 assert.match(a.el.innerHTML,/unavailable offline/);
 assert.doesNotMatch(a.el.innerHTML,/data-asv-retry/);
 await a.reconnect();
 assert.deepEqual(a.requests,[first,first,second]);
 assert.match(a.el.innerHTML,/Fictional verse/);
});
test('a transient online failure does not retry on unrelated reconnect events',async()=>{
 const a=mock({failSecond:true});await a.api.hydrateAsv();
 await a.reconnect();
 assert.deepEqual(a.requests,[first,second]);
});
test('non-Office failures retain existing fallback and do not offer Office Retry',async()=>{
 const a=mock({failSecond:true,office:false});await a.api.hydrateAsv();
 assert.match(a.el.innerHTML,/Text unavailable offline/);
 assert.doesNotMatch(a.el.innerHTML,/data-asv-retry/);
});
