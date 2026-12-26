'use strict';
const assert=require('node:assert/strict');
const {withBrowserDeadline,waitForAsyncBrowserState}=require('./wait-for-async-browser-state.cjs');
module.exports=async(browser,base)=>{
 const context=await browser.newContext({serviceWorkers:'block'});
 try{
  const page=await context.newPage();
  // A clean same-origin page without a registered worker reproduces the
  // indefinitely pending ready Promise without contacting any publisher.
  await context.route(base+'deadline-fixture',r=>r.fulfill({contentType:'text/html',body:'<!doctype html><title>Deadline test</title>'}));
  await page.goto(base+'deadline-fixture');
  assert.equal(await page.evaluate(()=>!!navigator.serviceWorker.controller),false);
  await assert.rejects(withBrowserDeadline(()=>page.evaluate(()=>navigator.serviceWorker.ready),'never-ready worker',250),/Timed out waiting for never-ready worker/);
  await assert.rejects(waitForAsyncBrowserState(page,()=>!!navigator.serviceWorker.controller,undefined,{timeoutMs:250,intervalMs:25,description:'missing worker controller'}),/Timed out waiting for missing worker controller/);
  assert.equal(await withBrowserDeadline(()=>page.evaluate(()=>document.title),'healthy evaluation',1000),'Deadline test');
  console.log('Browser audit: never-ready worker fails at the named deadline; healthy evaluations remain usable.');
 }finally{await context.close();}
};
