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
   if(unavailable===file)return r.abort();
   if(file==='readings.json')return r.fulfill({json:{
    '2026-12-26':{sections:[{label:'Gospel',cite:'Matthew 10:17-22',text:'Synthetic dated reading.'}],audio:'123456789'}
   }});
   return r.continue();
  });
  await page.goto(url);
  await page.getByText('Synthetic dated reading.',{exact:true}).waitFor();
  await page.evaluate(()=>localStorage.setItem('ora.startup-test-sentinel','keep'));
  for(const file of ['calendar.js','sarum.js','app.js']){
   unavailable=file;
   await page.goto(url);
   assert.ok(failed.includes(file),'actual script request interrupted: '+file);
   assert.match(await page.locator('#app').innerText(),/Ora could not open/);
   assert.match(await page.locator('#app').innerText(),/saved books and bookmarks/);
   assert.equal(await page.locator('#nav').isVisible(),false,'do not offer controls that cannot work');
   assert.equal(await page.locator('.reading-group .tx').count(),0,'never display an invented or wrong date');
   assert.equal(await page.evaluate(()=>localStorage.getItem('ora.startup-test-sentinel')),'keep');
   assert.deepEqual(errors,[],'missing dependency must not throw an uncaught exception');
  }
  unavailable=null;
  await page.getByRole('link',{name:'Try again'}).click();
  await page.getByText('Synthetic dated reading.',{exact:true}).waitFor();
  assert.equal(await page.locator('#dp').inputValue(),'2026-12-26');
  assert.equal(await page.locator('#nav').isVisible(),true);
  assert.equal(await page.locator('.ora-startup-retry').count(),0);
  assert.deepEqual(errors,[]);
  console.log('Missing core startup library: retry preserves selected date and saved data; no false prayer or dead navigation.');
 }finally{await context.close();}
};
