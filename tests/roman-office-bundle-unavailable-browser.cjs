const assert=require('node:assert/strict');
module.exports=async(browser,base)=>{
 const context=await browser.newContext({viewport:{width:390,height:844},serviceWorkers:'block'});
 try {
  const page=await context.newPage(),errors=[],failed=[];
  page.on('pageerror',e=>errors.push(e.message));
  page.on('requestfailed',r=>{if(r.url().startsWith(base))failed.push(r.url().split('/').pop());});
  let unavailable=true;
  await context.route('**/*',r=>{
   const url=r.request().url();
   if(!url.startsWith(base))return r.abort();
   if(new URL(url).pathname.endsWith('/readings.json'))return r.fulfill({json:{
    '2026-12-26':{sections:[{label:'Gospel',cite:'Matthew 10:17-22',text:'Synthetic reading remains available.'}],audio:'123456789'}
   }});
   if(unavailable&&new URL(url).pathname.endsWith('/roman-office-texts-data.js'))return r.abort();
   return r.continue();
  });
  await page.goto(base+'index.html?tab=today&rite=roman&date=2026-12-26');
  assert.match(await page.locator('#app').innerText(),/Stephen/);
  assert.deepEqual(errors,[],'a failed Office dependency must not crash unrelated screens');
  assert.ok(failed.includes('roman-office-texts-data.js'),'the intended resource interruption was observed');
  for(const kind of ['morning','evening','night']){
   await page.goto(base+'index.html?tab=pray&rite=roman&date=2026-12-26&kind='+kind);
   assert.equal(await page.locator('.roman-office-unavailable').count(),1);
   assert.match(await page.locator('.roman-office-unavailable').innerText(),/Reconnect and reopen Ora/);
   assert.equal(await page.locator('.roman-office-coverage,.roman-psalmody-credit').count(),0,'no incomplete prayer is represented as appointed text');
  }
  await page.goto(base+'index.html?tab=readings&rite=roman&date=2026-12-26');
  await page.getByText('Synthetic reading remains available.',{exact:true}).waitFor();
  assert.equal(await page.locator('#dp').inputValue(),'2026-12-26');
  for(const rite of ['byz','sarum']){
   await page.goto(base+'index.html?tab=pray&rite='+rite+'&date=2026-12-26&kind=morning');
   assert.equal(await page.locator('.roman-office-unavailable').count(),0);
   assert.ok((await page.locator('#app').innerText()).length>100,'other traditions remain accessible');
  }
  assert.deepEqual(errors,[]);
  unavailable=false;
  await page.goto(base+'index.html?tab=pray&rite=roman&date=2026-12-26&kind=morning');
  assert.equal(await page.locator('.roman-office-unavailable').count(),0);
  assert.equal(await page.locator('.roman-psalmody-credit').count(),1);
  assert.deepEqual(errors,[]);
  console.log('Missing Roman Office bundle: explicit unavailable state; Today, Mass readings and recovery intact.');
 }finally{await context.close();}
};
