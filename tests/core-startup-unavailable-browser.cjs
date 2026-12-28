const assert=require('node:assert/strict');
module.exports=async(browser,base)=>{
 const context=await browser.newContext({viewport:{width:390,height:844},serviceWorkers:'block'});
 try {
  const page=await context.newPage(),errors=[],failed=[];
  page.on('pageerror',e=>errors.push(e.message));
  page.on('requestfailed',r=>{if(r.url().startsWith(base))failed.push(new URL(r.url()).pathname.split('/').pop());});
  let unavailable=null;
  const url=base+'index.html?tab=readings&rite=roman&date=2026-12-26';
  await context.route('**/*',r=>{
   if(!r.request().url().startsWith(base))return r.abort();
   const file=new URL(r.request().url()).pathname.split('/').pop();
   if(unavailable===file || (Array.isArray(unavailable) && unavailable.includes(file)))return r.abort();
   if(file==='readings.json')return r.fulfill({json:{
    '2026-12-26':{sections:[{label:'Gospel',cite:'Matthew 10:17-22',text:'Synthetic dated reading.'}],audio:'123456789'}
   }});
   return r.continue();
  });
  await page.goto(url);
  await page.getByText('Synthetic dated reading.',{exact:true}).waitFor();
  await page.evaluate(()=>localStorage.setItem('ora.startup-test-sentinel','keep'));
  for(const [file,church] of [['liturgical-colors.js','ukrainian'],['liturgical-format.js','ukrainian'],['calendar.js','ukrainian'],['sarum.js','ukrainian'],['app.js','ukrainian'],['edmonton.js','ukrainian'],['edmonton-2026.js','ukrainian'],['melkite.js','melkite'],['melkite-2026.js','melkite']]){
   await page.evaluate(church=>{const settings=JSON.parse(localStorage.getItem('ora.settings')||'{}');settings.byzChurch=church;settings.byzLiturgyChurch=church;localStorage.setItem('ora.settings',JSON.stringify(settings));},church);
   unavailable=file;
   await page.goto(url);
   assert.ok(failed.includes(file),'actual script request interrupted: '+file);
   assert.match(await page.locator('#app').innerText(),/Ora could not open/);
   assert.match(await page.locator('#app').innerText(),/saved books and bookmarks/);
   assert.equal(await page.locator('#nav').isVisible(),false,'do not offer controls that cannot work');
   assert.equal(await page.locator('.reading-group .tx').count(),0,'never display an invented or wrong date');
   assert.equal(await page.evaluate(()=>localStorage.getItem('ora.startup-test-sentinel')),'keep');
   assert.deepEqual(errors,[],'missing dependency must not throw an uncaught exception');
   assert.equal(await page.evaluate(()=>JSON.parse(localStorage.getItem('ora.settings')).byzChurch),church,'do not silently change tradition');
  }
  unavailable=null;
  await page.getByRole('link',{name:'Try again'}).click();
  await page.getByText('Synthetic dated reading.',{exact:true}).waitFor();
  assert.equal(await page.locator('#dp').inputValue(),'2026-12-26');
  assert.equal(await page.locator('#nav').isVisible(),true);
  assert.equal(await page.locator('.ora-startup-retry').count(),0);
  assert.equal(await page.evaluate(()=>JSON.parse(localStorage.getItem('ora.settings')).byzChurch),'melkite');
  // Reproduce the exact interrupted More navigation seen in CI.
  // A missing data/content pair must expose recovery, not a partially
  // initialized settings page, and Retry must preserve the church choice.
  const more=base+'index.html?tab=more';
  await page.goto(more);
  await page.locator('[data-act="byzchoice"][data-v="melkite"]').waitFor();
  failed.length=0;
  unavailable=['data.js','content.js'];
  await page.goto(more);
  for(const file of unavailable)assert.ok(failed.includes(file),'actual More script request interrupted: '+file);
  assert.match(await page.locator('#app').innerText(),/Ora could not open/);
  assert.equal(await page.locator('#nav').isVisible(),false);
  assert.equal(await page.locator('[data-act="byzchoice"]').count(),0);
  assert.equal(await page.evaluate(()=>localStorage.getItem('ora.startup-test-sentinel')),'keep');
  assert.equal(await page.evaluate(()=>JSON.parse(localStorage.getItem('ora.settings')).byzChurch),'melkite');
  assert.deepEqual(errors,[]);
  unavailable=null;
  await page.getByRole('link',{name:'Try again'}).click();
  await page.locator('[data-act="byzchoice"][data-v="melkite"].on').waitFor();
  assert.equal(await page.locator('#nav').isVisible(),true);
  assert.equal(await page.locator('.ora-startup-retry').count(),0);
  await page.locator('[data-act="byzchoice"][data-v="ukrainian"]').click();
  assert.equal(await page.evaluate(()=>JSON.parse(localStorage.getItem('ora.settings')).byzChurch),'ukrainian');
  await page.locator('[data-act="byzchoice"][data-v="melkite"]').click();
  assert.equal(await page.evaluate(()=>JSON.parse(localStorage.getItem('ora.settings')).byzChurch),'melkite');
  assert.equal(await page.evaluate(()=>localStorage.getItem('ora.startup-test-sentinel')),'keep');
  await page.goto(base+'index.html?tab=today&date=2026-11-15&rite=byz');
  assert.match(await page.locator('.gl[data-v="byz"]').innerText(),/Eighth Sunday after the Holy Cross/);
  assert.deepEqual(errors,[]);
  console.log('Missing core startup library: retry preserves selected date and saved data; no false prayer or dead navigation.');
 }finally{await context.close();}
};
