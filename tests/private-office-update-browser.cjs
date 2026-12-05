'use strict';
const assert=require('node:assert/strict');
const fs=require('node:fs/promises');
const http=require('node:http');
const path=require('node:path');
const {once}=require('node:events');
const {epub}=require('./epub-reader-browser.cjs');

// A short silent PCM clip gives the fixture an actual browser media playhead.
function podcastWav(){
 const sampleRate=8000;
 const bytes=Buffer.alloc(44+sampleRate*10,128);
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
 const linkedDate='2030-02-07', chosenDate='2030-02-08', podcastTrack='921008';
 const passage='Synthetic update-test reading';
 const readings=JSON.stringify({
  [chosenDate]:{audio:podcastTrack,sections:[{label:'Gospel',cite:'Fixture 8:1',text:passage}]}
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
   const body=name==='readings.json'?readings:
    Object.hasOwn(files,name)?files[name].replace(build,published):await fs.readFile(file);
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
   const url=route.request().url();
   if(url.startsWith('https://w.soundcloud.com/player/')&&url.includes('tracks%2F'+podcastTrack)){
    return route.fulfill({contentType:'text/html',body:
     `<audio id="fixture-audio" loop src="${audioSource}"></audio><button onclick="document.getElementById('fixture-audio').play()">Play fixture podcast</button>`
    });
   }
   return route.abort();
  });
  const page=await context.newPage();
  const saved=page.locator('[data-text-id="roman-office"]');
  const openSaved=async(kind)=>{
   if(kind==='morning')await page.locator('.roman-daytime-access > summary').click();
   await saved.locator('.reader-offline > summary').click();
  };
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
  await page.goto(base+'index.html?tab=pray&rite=roman&kind=readings&date=2027-01-11');
  await page.waitForFunction(workerBuild,older);
  await openSaved('readings');
  const fixture=epub(false,false,{office:true});
  await saved.getByLabel('Choose a PDF or EPUB').setInputFiles({
   name:'ora-update-test.epub',mimeType:'application/epub+zip',buffer:fixture
  });
  const open=saved.getByRole('button',{name:'Open saved Office book'});
  await open.click();
  const reader=page.locator('#liturgical-reader');
  const section=reader.locator('#reader-section');
  await section.selectOption('2');
  const midday=reader.getByText('Fictional concluding prayer.',{exact:true});
  await midday.waitFor();
  await page.waitForFunction(async()=> (await LiturgyReader.get('roman-office'))?.page===2);
  await reader.getByRole('button',{name:'Close'}).click();

  // Navigate inside the app so the selected date differs from the original URL.
  await page.goto(base+'index.html?tab=readings&rite=roman&date='+linkedDate);
  await page.waitForFunction(workerBuild,older);
  await page.getByRole('button',{name:'Next day',exact:true}).click();
  const chosen=page.locator('[data-roman-readings-date="'+chosenDate+'"]');
  await chosen.getByText(passage,{exact:true}).waitFor();
  assert.equal(new URL(page.url()).searchParams.get('date'),linkedDate);
  const player=chosen.locator('iframe.readings-audio-player');
  await player.contentFrame().getByRole('button',{name:'Play fixture podcast'}).click();
  const frame=await (await player.elementHandle()).contentFrame();
  const playing=await frame.waitForFunction(()=> {
   const audio=document.querySelector('audio');
   return !audio.paused&&audio.currentTime>0 ? audio.currentTime : false;
  });
  const playhead=await playing.jsonValue();
  const started=await page.evaluate(()=>performance.timeOrigin);

  published=build;
  await page.evaluate(()=>document.dispatchEvent(new Event('visibilitychange')));
  const update=page.getByRole('button',{name:'Update now',exact:true});
  await update.waitFor();
  await frame.waitForFunction(previous=>{
   const audio=document.querySelector('audio');
   return !audio.paused&&audio.currentTime>previous+0.2;
  },playhead);
  assert.equal(await page.evaluate(()=>performance.timeOrigin),started,'the notice does not reload the page');
  assert.equal(await (await player.elementHandle()).contentFrame(),frame,'the notice keeps the playing iframe attached');
  await page.waitForFunction(workerBuild,older);

  const [newScript]=await Promise.all([
   page.waitForResponse(response=>response.url()===base+'app.js'&&response.ok()),
   page.waitForEvent('load'),
   update.click()
  ]);
  assert.ok((await newScript.text()).includes(`const APP_BUILD = '${build}'`),'updated page loaded the new app script');
  await page.waitForFunction(workerBuild,build);
  assert.equal(await page.locator('#dp').inputValue(),chosenDate,'the accepted update retains the selected date');
  assert.equal(new URL(page.url()).searchParams.get('date'),chosenDate);
  await chosen.getByText(passage,{exact:true}).waitFor();
  const cacheNames=await page.evaluate(()=>caches.keys());
  assert.ok(cacheNames.includes(build));
  assert.ok(!cacheNames.includes(older),'the previous app shell was retired');

  await context.setOffline(true);
  await page.goto(base+'index.html?tab=pray&rite=roman&kind=morning&date=2027-01-11');
  await openSaved('morning');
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
