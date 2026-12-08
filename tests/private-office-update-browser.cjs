'use strict';
const openSavedOfficeInMore=require('./open-saved-office.cjs');
const assert=require('node:assert/strict');
const fs=require('node:fs/promises');
const http=require('node:http');
const path=require('node:path');
const {once}=require('node:events');
const {epub}=require('./epub-reader-browser.cjs');
const {waitForAsyncBrowserState}=require('./wait-for-async-browser-state.cjs');

// Silent, looped PCM audio lets the embedded fixture advance a real playhead.
function podcastWav(){
 const sampleRate=8000, bytes=Buffer.alloc(44+sampleRate*10,128);
 bytes.write('RIFF',0);
 bytes.writeUInt32LE(bytes.length-8,4);
 bytes.write('WAVEfmt ',8);
 bytes.writeUInt32LE(16,16);
 bytes.writeUInt16LE(1,20);
 bytes.writeUInt16LE(1,22);
 bytes.writeUInt32LE(sampleRate,24);
 bytes.writeUInt32LE(sampleRate,28);
 bytes.writeUInt16LE(1,32);
 bytes.writeUInt16LE(8,34);
 bytes.write('data',36);
 bytes.writeUInt32LE(bytes.length-44,40);
 return 'data:audio/wav;base64,'+bytes.toString('base64');
}

module.exports=async function(browser){
 const root=path.resolve(__dirname,'..');
 const files=Object.fromEntries(await Promise.all(['app.js','sw.js'].map(async name=>
  [name,await fs.readFile(path.join(root,name),'utf8')])));
 const build=files['sw.js'].match(/const V = '(ora-v\d+)'/)?.[1];
 assert.ok(build);
 assert.ok(files['app.js'].includes(`const APP_BUILD = '${build}'`));
 const older='ora-v'+(Number(build.slice(5))-1);
 let published=older;
 const linkedDate='2030-02-07', chosenDate='2030-02-08', track='921008';
 const passage='Synthetic update-test reading';
 const readings=JSON.stringify({
  [chosenDate]:{audio:track,sections:[{label:'Gospel',cite:'Fixture 8:1',text:passage}]}
 });
 // This isolated origin serves the same checkout at two sequential build
 // numbers, exercising the real worker, update button and IndexedDB.
 const types={'.html':'text/html','.js':'text/javascript','.mjs':'text/javascript',
  '.json':'application/json','.webmanifest':'application/manifest+json',
  '.svg':'image/svg+xml','.png':'image/png','.css':'text/css'};
 const server=http.createServer(async(req,res)=>{
  const name=new URL(req.url,'http://localhost').pathname.slice(1)||'index.html';
  const file=path.resolve(root,name);
  const mime=types[path.extname(file)];
  if(!file.startsWith(root+path.sep)||!mime)return res.writeHead(404).end();
  try{
   const body=name==='readings.json'?readings:Object.hasOwn(files,name)?files[name].replace(build,published):await fs.readFile(file);
   res.writeHead(200,{'Content-Type':mime,'Cache-Control':'no-store'}).end(body);
  }catch{res.writeHead(404).end();}
 });
 server.listen(0,'127.0.0.1');
 await once(server,'listening');
 const base='http://127.0.0.1:'+server.address().port+'/';
 let context;
 try{
  context=await browser.newContext({viewport:{width:390,height:844},serviceWorkers:'allow'});
  const audioSource=podcastWav();
  await context.route(url=>!url.href.startsWith(base),route=>{
   const url=new URL(route.request().url());
   if(url.hostname==='w.soundcloud.com'&&url.pathname==='/player/'&&url.searchParams.get('url')?.endsWith('/tracks/'+track)){
    return route.fulfill({contentType:'text/html',body:
     `<audio id="fixture-audio" loop src="${audioSource}"></audio><button onclick="document.getElementById('fixture-audio').play()">Play fixture podcast</button>`});
   }
   return route.abort();
  });
  const page=await context.newPage();
  const saved=page.locator('[data-text-id="roman-office"]');
  const openSaved=async()=>{await openSavedOfficeInMore(page);await saved.locator('.reader-offline > summary').click();};
  const workerBuild=async expected=>{
   const controller=navigator.serviceWorker.controller;
   if(!controller)return false;
   return new Promise(resolve=>{
    const channel=new MessageChannel();
    const timeout=setTimeout(()=>{channel.port1.close();resolve(false);},500);
    channel.port1.onmessage=event=>{
     clearTimeout(timeout);channel.port1.close();
     resolve(event.data?.type==='ORA_VERSION'&&event.data.version===expected);
    };
    controller.postMessage({type:'ORA_VERSION_QUERY'},[channel.port2]);
   });
  };
  const originalUrl=base+'index.html?tab=readings&rite=roman&kind=morning&date='+linkedDate;
  await page.goto(originalUrl);
  await waitForAsyncBrowserState(page,workerBuild,older,{description:'old installed worker'});
  await openSaved();
  const fixture=epub(false,false,{office:true});
  await saved.getByLabel('Choose a PDF or EPUB').setInputFiles({
   name:'ora-update-test.epub',mimeType:'application/epub+zip',buffer:fixture
  });
  const open=saved.getByRole('button',{name:'Resume saved Office book'});
  await open.click();
  const reader=page.locator('#liturgical-reader');
  const section=reader.locator('#reader-section');
  await section.selectOption('2');
  const midday=reader.getByText('Fictional concluding prayer.',{exact:true});
  await midday.waitFor();
  await waitForAsyncBrowserState(page,async()=> (await LiturgyReader.get('roman-office'))?.page===2,undefined,{description:'saved Office bookmark'});
  await reader.getByRole('button',{name:'Close'}).click();

  const companionDate='2027-01-12';
  const companion=await context.newPage();
  await companion.goto(base+'index.html?tab=pray&rite=roman&kind=morning&date='+companionDate);
  await waitForAsyncBrowserState(companion,workerBuild,older,{description:'old companion worker'});
  const office=companion.locator('#st0 .roman-office-heading');
  await office.waitFor();
  const before=await office.innerText();
  assert.ok(before.trim().length>0,'the other tab starts with readable content');
  const originalDocument=await companion.evaluate(()=>performance.timeOrigin);
  const originalLink=companion.url();
  await page.bringToFront();
  const tab=name=>page.locator('#nav [data-tab="'+name+'"]');
  await tab('readings').click();
  await page.getByRole('button',{name:'Next day',exact:true}).click();
  const chosen=page.locator('[data-roman-readings-date="'+chosenDate+'"]');
  await chosen.getByText(passage,{exact:true}).waitFor();
  assert.equal(page.url(),originalUrl,'ordinary navigation does not rewrite links');
  const player=chosen.locator('iframe.readings-audio-player');
  await player.contentFrame().getByRole('button',{name:'Play fixture podcast'}).click();
  const frame=await (await player.elementHandle()).contentFrame();
  const playhead=await frame.locator('#fixture-audio').evaluate(audio=>audio.currentTime);
  const doc=await page.evaluate(()=>performance.timeOrigin);

  published=build;
  await page.evaluate(()=>document.dispatchEvent(new Event('visibilitychange')));
  const update=page.getByRole('button',{name:'Update now',exact:true});
  await update.waitFor();
  await frame.waitForFunction(previous=>{
   const audio=document.getElementById('fixture-audio');
   return !audio.paused&&audio.currentTime>previous+0.15;
  },playhead);
  assert.equal(await page.evaluate(()=>performance.timeOrigin),doc,'offering an update does not reload');
  assert.equal(await (await player.elementHandle()).contentFrame(),frame,'offering an update does not interrupt the player');
  await tab('pray').click();
  await page.locator('[data-act="kind"][data-v="evening"]').click();
  const vespers=page.locator('#st0 .roman-office-heading');
  assert.match(await vespers.innerText(),/Evening Prayer/);

  const [newScript]=await Promise.all([
   page.waitForResponse(response=>response.url()===base+'app.js'&&response.ok()),
   page.waitForEvent('load'),
   update.click()
  ]);
  assert.ok((await newScript.text()).includes(`const APP_BUILD = '${build}'`),'updated page loaded the new app script');
  await waitForAsyncBrowserState(page,workerBuild,build,{description:'new installed worker'});
  assert.equal(await page.locator('#dp').inputValue(),chosenDate,'the accepted update keeps the selected date');
  assert.match(await vespers.innerText(),/Evening Prayer/,'the accepted update keeps the active prayer');
  assert.equal(page.url(),originalUrl,'the original deep link is not rewritten');
  assert.equal(await page.evaluate(()=>history.state?.oraUpdateResume),undefined,'the handoff is consumed');
  // Both tabs can acquire the new worker. Only the accepting tab should reload.
  await waitForAsyncBrowserState(companion,workerBuild,build,{description:'new companion worker'});
  assert.equal(await companion.evaluate(()=>performance.timeOrigin),originalDocument);
  assert.equal(companion.url(),originalLink);
  assert.equal(await companion.locator('#dp').inputValue(),companionDate);
  assert.equal(await office.innerText(),before);
  assert.ok(await office.isVisible());
  const cacheNames=await page.evaluate(()=>caches.keys());
  assert.ok(cacheNames.includes(build));
  assert.ok(!cacheNames.includes(older),'the previous app shell was retired');

  await page.reload();
  assert.equal(await page.locator('#dp').inputValue(),linkedDate,'an ordinary reload still honors the explicit link');
  assert.equal(await vespers.count(),0,'ordinary reload reopens Readings rather than Prayer');
  await context.setOffline(true);
  await page.goto(base+'index.html?tab=pray&rite=roman&kind=morning&date=2027-01-11');
  await openSaved();
  await open.click();
  await midday.waitFor();
  const restored=await page.evaluate(async()=>{
   const record=await LiturgyReader.get('roman-office');
   return {page:record?.page,name:record?.name,bytes:Array.from(new Uint8Array(record?.bytes))};
  });
  assert.deepEqual(restored,{page:2,name:'ora-update-test.epub',bytes:Array.from(fixture)});
  console.log('Private Office book and bookmark survive an actual service-worker update and cold offline navigation.');
 }finally{
  try{await context?.close();}
  finally{await new Promise(resolve=>server.close(resolve));}
 }
};
