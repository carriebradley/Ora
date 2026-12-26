'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const {waitForAsyncBrowserState,withBrowserDeadline}=require('./wait-for-async-browser-state.cjs');

test('an unresolved async predicate cannot count as a passing state',async()=>{
 let attempts=0;
 const page={evaluate:async predicate=>predicate()};
 await waitForAsyncBrowserState(page,async()=>++attempts>=3,undefined,{timeoutMs:1000,intervalMs:1});
 assert.equal(attempts,3);
});

test('an always-false Promise times out instead of passing immediately',async()=>{
 let attempts=0;
 const page={evaluate:async()=>{attempts++;return Promise.resolve(false);}};
 await assert.rejects(waitForAsyncBrowserState(page,async()=>false,undefined,{
  timeoutMs:25,intervalMs:2,description:'bookmark commit'
 }),/Timed out waiting for bookmark commit/);
 assert.ok(attempts>=2,'the false state must be polled');
});

test('a rejected browser evaluation fails rather than hiding the error',async()=>{
 await assert.rejects(waitForAsyncBrowserState({evaluate:async()=>{throw Error('Storage is closed');}},
  async()=>true,undefined,{timeoutMs:25}),/Storage is closed/);
});

test('the helper forwards the selected slot and requires a true result',async()=>{
 let attempts=0;
 const page={evaluate:async(fn,arg)=>{assert.equal(arg,'roman-office');attempts++;return attempts===1?'pending':true;}};
 await waitForAsyncBrowserState(page,async slot=>slot==='roman-office','roman-office',{
  timeoutMs:1000,intervalMs:1
 });
 assert.equal(attempts,2);
});

test('a browser evaluation that never resolves must reject at the overall timeout',{timeout:500},async()=>{
 const page={evaluate:()=>new Promise(()=>{})};
 await assert.rejects(waitForAsyncBrowserState(page,async()=>false,undefined,{
  timeoutMs:40,intervalMs:5,description:'service worker activation'
 }),/Timed out waiting for service worker activation/);
});

test('bounded operations preserve values and original failures',async()=>{
 assert.equal(await withBrowserDeadline(()=>Promise.resolve(7),'cache body',100),7);
 await assert.rejects(withBrowserDeadline(()=>Promise.reject(Error('cache failed')),'cache body',100),/cache failed/);
 await assert.rejects(withBrowserDeadline(()=>new Promise(()=>{}),'offline JSON fetch',25),/Timed out waiting for offline JSON fetch/);
});
