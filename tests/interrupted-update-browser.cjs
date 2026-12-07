'use strict';
const openSavedOfficeInMore=require('./open-saved-office.cjs');
const assert=require('node:assert/strict');
const fs=require('node:fs/promises');
const http=require('node:http');
const path=require('node:path');
const {once}=require('node:events');
const {epub}=require('./epub-reader-browser.cjs');
const {waitForAsyncBrowserState}=require('./wait-for-async-browser-state.cjs');

module.exports=async function(browser){
 const root=path.resolve(__dirname,'..');
 const files=Object.fromEntries(await Promise.all(['app.js','sw.js'].map(async file=>
  [file,await fs.readFile(path.join(root,file),'utf8')])));
 const build=files['sw.js'].match(/const V = '(ora-v\d+)'/)?.[1];
 assert.ok(build&&files['app.js'].includes(`const APP_BUILD = '${build}'`));
 const oldBuild='ora-v'+(Number(build.slice(5))-1);
 let published=oldBuild,failing=null;
 const newMarker='/* fixture new build */',newHtml='<!-- fixture new build -->';
 const mime={'.html':'text/html','.js':'text/javascript','.mjs':'text/javascript',
  '.json':'application/json','.webmanifest':'application/manifest+json',
  '.svg':'image/svg+xml','.png':'image/png','.css':'text/css'};
 const server=http.createServer(async(req,res)=>{
  const file=new URL(req.url,'http://localhost').pathname.slice(1)||'index.html';
  if(file===failing)return res.writeHead(500,{'Cache-Control':'no-store'}).end('failed asset');
  const full=path.resolve(root,file),type=mime[path.extname(file)];
  if(!full.startsWith(root+path.sep)||!type)return res.writeHead(404).end();
  try{
   let body=Object.hasOwn(files,file)?files[file].replace(build,published):await fs.readFile(full);
   if(published===build&&/\.(m?js|html)$/.test(file)&&file!=='sw.js')
    body=body+'\n'+(file.endsWith('.html')?newHtml:newMarker)+'\n';
   res.writeHead(200,{'Content-Type':type,'Cache-Control':'no-store'}).end(body);
  }catch{return res.writeHead(404).end();}
 });
 server.listen(0,'127.0.0.1');await once(server,'listening');
 const origin='http://127.0.0.1:'+server.address().port+'/';
 const url=origin+'index.html?tab=pray&rite=roman&kind=morning&date=2027-01-11';
 let context;
 try{
  context=await browser.newContext({viewport:{width:390,height:844},serviceWorkers:'allow'});
  await context.route(u=>!u.href.startsWith(origin),route=>route.abort());
  const page=await context.newPage();
  const resourceChecks=[];
  let fileVersions={};
  page.on('response',response=>{
   const href=response.url();
   if(!href.startsWith(origin)||href.endsWith('/sw.js')||!/\.(m?js|html)$/.test(new URL(href).pathname))return;
   resourceChecks.push((async()=>{
    try{
     const body=await response.text();
     fileVersions[new URL(href).pathname]=body.includes(newMarker)||body.includes(newHtml)?'new':'old';
    }catch{fileVersions[new URL(href).pathname]='unreadable';}
   })());
  });
  const reopen=async()=>{
   fileVersions={};resourceChecks.length=0;
   await page.goto(url);await page.locator('.roman-office-heading').first().waitFor();
   await Promise.all(resourceChecks);
  };
  const assertOneBuild=(expected,label)=>{
   const all=Object.values(fileVersions);
   assert.ok(all.length>=20,label+': fixture must observe shell scripts');
   assert.deepEqual([...new Set(all)],[expected],label+': mixed files '+JSON.stringify(fileVersions));
  };
  const workerIs=async expected=>{
   const ctrl=navigator.serviceWorker.controller;if(!ctrl)return false;
   return await new Promise(resolve=>{
    const ch=new MessageChannel(),timeout=setTimeout(()=>{ch.port1.close();resolve(false);},700);
    ch.port1.onmessage=event=>{clearTimeout(timeout);ch.port1.close();
     resolve(event.data?.type==='ORA_VERSION'&&event.data.version===expected);};
    ctrl.postMessage({type:'ORA_VERSION_QUERY'},[ch.port2]);
   });
  };
  const waitForWorker=expected=>waitForAsyncBrowserState(page,workerIs,expected,{
   timeoutMs:15000,description:'installed '+expected+' worker'});
  const saved=page.locator('[data-text-id="roman-office"]');
  const reader=page.locator('#liturgical-reader');
  const open=saved.getByRole('button',{name:'Resume saved Office book'});
  const assertBook=async label=>{
   await openSavedOfficeInMore(page);
   await saved.locator('.reader-offline > summary').click();
   await open.click();
   await reader.getByText('Fictional concluding prayer.',{exact:true}).waitFor();
   assert.equal(await reader.locator('#reader-section').inputValue(),'2',label);
   await reader.getByRole('button',{name:'Close'}).click();
  };
  await reopen();await waitForWorker(oldBuild);
  await openSavedOfficeInMore(page);
  await saved.locator('.reader-offline > summary').click();
  await saved.getByLabel('Choose a PDF or EPUB').setInputFiles({
   name:'fictional-interrupted.epub',mimeType:'application/epub+zip',
   buffer:epub(false,false,{office:true})
  });
  await open.click();
  await reader.locator('#reader-section').selectOption('2');
  await waitForAsyncBrowserState(page,async()=> (await LiturgyReader.get('roman-office'))?.page===2,
   undefined,{description:'saved Office bookmark'});
  await reader.getByRole('button',{name:'Close'}).click();
  await reopen();assertOneBuild('old','baseline');

  published=build;failing='hours.js';
  await page.evaluate(()=>document.dispatchEvent(new Event('visibilitychange')));
  await page.getByRole('button',{name:'Update now',exact:true}).click();
  await page.getByText('Update not ready. Check your connection and retry.').waitFor();
  assert.equal(await page.evaluate(workerIs,oldBuild),true,'failed update keeps old worker active');
  await reopen();assertOneBuild('old','failed update online');
  await context.setOffline(true);
  await reopen();assertOneBuild('old','failed update offline');
  await assertBook('saved private book during failed update');
  await context.setOffline(false);
  failing=null;
  await reopen();
  // Background retry timing is browser-dependent. Trigger the actual update
  // check once availability returns, as the in-app Update button does.
  await page.evaluate(async()=>{
   const registration=await navigator.serviceWorker.getRegistration();
   if(!registration)throw new Error('No installed Ora registration');
   await registration.update();
  });
  await waitForWorker(build);
  await reopen();assertOneBuild('new','recovered update online');
  await context.setOffline(true);
  await reopen();assertOneBuild('new','recovered update offline');
  await assertBook('private book still at section 2 after update');
  const names=await page.evaluate(()=>caches.keys());
  assert.ok(names.includes(build)&&!names.includes(oldBuild),'obsolete shell was retired');
  console.log('Interrupted update: single-build online/offline shell and private EPUB bookmark retained.');
 }finally{
  try{await context?.close();}
  finally{await new Promise(resolve=>server.close(resolve));}
 }
};
