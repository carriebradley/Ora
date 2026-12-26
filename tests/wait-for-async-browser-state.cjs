'use strict';
const {setTimeout: sleep}=require('node:timers/promises');

// Some Playwright operations (notably evaluate of a pending Promise) do not
// have an operation timeout. A Node-side deadline must fail the audit even
// when the browser or its service worker stops responding.
async function withBrowserDeadline(operation,description,timeoutMs=30000){
 if(!Number.isFinite(timeoutMs)||timeoutMs<=0)throw new RangeError('Positive browser deadline is required');
 let timer;
 try{
  return await Promise.race([
   Promise.resolve().then(operation),
   new Promise((_,reject)=>{timer=setTimeout(()=>reject(new Error('Timed out waiting for '+description+' ('+timeoutMs+'ms)')),timeoutMs);})
  ]);
 }finally{clearTimeout(timer);}
}

// Playwright waitForFunction can treat a Promise returned by an async predicate
// as truthy before the IndexedDB or service-worker check resolves. Evaluate
// on the Node side, awaiting the browser result on every attempt instead.
async function waitForAsyncBrowserState(page,predicate,arg,options={}){
 const {timeoutMs=15000,intervalMs=75,description='asynchronous browser state'}=options;
 if(!Number.isFinite(timeoutMs)||timeoutMs<=0||!Number.isFinite(intervalMs)||intervalMs<=0)
  throw new RangeError('Positive polling interval and timeout are required');
 const deadline=Date.now()+timeoutMs;
 while(true){
  // page.evaluate waits for the async predicate's Promise to settle.
  // Strict equality guards against a non-boolean truthy result.
  const budget=deadline-Date.now();
  if(budget<=0)throw new Error('Timed out waiting for '+description+' ('+timeoutMs+'ms)');
  if((await withBrowserDeadline(()=>page.evaluate(predicate,arg),description,budget))===true)return;
  const remaining=deadline-Date.now();
  if(remaining<=0)throw new Error('Timed out waiting for '+description+' ('+timeoutMs+'ms)');
  await sleep(Math.min(intervalMs,remaining));
 }
}
module.exports={waitForAsyncBrowserState,withBrowserDeadline};
