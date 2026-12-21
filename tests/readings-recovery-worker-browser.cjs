'use strict';
const assert=require('node:assert/strict');
const fs=require('node:fs/promises');
const http=require('node:http');
const path=require('node:path');
const {once}=require('node:events');

// The daily import can reach Pages after someone has already opened Ora.
// The other late-readings checks block the service worker; this one runs the
// installed app, so a worker that kept serving its stored readings.json would
// leave the fallback citations on screen until the next app update.
module.exports=async function(browser){
 const root=path.resolve(__dirname,'..');
 const iso='2030-02-04';
 const fixture={title:'Fixture Monday',sections:[{label:'Reading 1',cite:'Test 1:1',text:'Fixture reading.'}]};
 const pending={'2030-02-03':fixture,[iso]:{audio:'111111111',sections:[]}};
 const published={...pending,[iso]:{...fixture,audio:'111111111'}};
 let feed=pending;
 const types={'.html':'text/html','.js':'text/javascript','.mjs':'text/javascript',
  '.json':'application/json','.webmanifest':'application/manifest+json',
  '.svg':'image/svg+xml','.png':'image/png','.css':'text/css'};
 const server=http.createServer(async(req,res)=>{
  const name=new URL(req.url,'http://localhost').pathname.slice(1)||'index.html';
  if(name==='readings.json')return res.writeHead(200,{'Content-Type':'application/json','Cache-Control':'no-store'}).end(JSON.stringify(feed));
  const file=path.resolve(root,name);
  const mime=types[path.extname(file)];
  if(!file.startsWith(root+path.sep)||!mime)return res.writeHead(404).end();
  try{res.writeHead(200,{'Content-Type':mime,'Cache-Control':'no-store'}).end(await fs.readFile(file));}
  catch{res.writeHead(404).end();}
 });
 server.listen(0,'127.0.0.1');
 await once(server,'listening');
 const base='http://127.0.0.1:'+server.address().port+'/';
 const url=base+'index.html?tab=readings&rite=roman';
 try{
  for(const trigger of ['timer','foreground','reconnect']){
   feed=pending;
   const context=await browser.newContext({viewport:{width:390,height:844},serviceWorkers:'allow',timezoneId:'America/New_York'});
   try{
    await context.route(address=>!address.href.startsWith(base),route=>{
     const request=route.request().url();
     if(request.startsWith('https://cpbjr.github.io/catholic-readings-api/'))
      return route.fulfill({headers:{'access-control-allow-origin':'*'},json:{readings:{gospel:'Fallback 2:1'}}});
     if(request.startsWith('https://w.soundcloud.com/player/'))
      return route.fulfill({contentType:'text/html',body:'<p>Recording fixture</p>'});
     return route.abort();
    });
    const page=await context.newPage();
    await page.clock.install({time:new Date(iso+'T09:00:00-05:00')});
    await page.goto(url);
    await page.evaluate(()=>navigator.serviceWorker.ready);
    await page.goto(url);
    assert.ok(await page.evaluate(()=>!!navigator.serviceWorker.controller),'the installed worker controls the page');
    const fallback=page.getByText('Fallback 2:1',{exact:true});
    const reading=page.getByText('Fixture reading.',{exact:true});
    await fallback.waitFor();
    assert.equal(await reading.count(),0,'the unpublished day starts with fallback citations');
    const opened=await page.evaluate(()=>performance.timeOrigin);

    if(trigger==='reconnect'){
     await context.setOffline(true);
     await page.waitForFunction(()=>!navigator.onLine);
     feed=published;
     await context.setOffline(false);
    }else{
     feed=published;
     if(trigger==='foreground')await page.evaluate(()=>document.dispatchEvent(new Event('visibilitychange')));
     else await page.clock.fastForward(5*60*1000);
    }
    await reading.waitFor({timeout:5000}).catch(()=>assert.fail(`${trigger}: published readings replace the fallback citations`));
    assert.equal(await fallback.count(),0,`${trigger}: published readings replace the fallback citations`);
    assert.equal(await page.evaluate(()=>performance.timeOrigin),opened,`${trigger}: the readings arrive without reloading Ora`);

    await context.setOffline(true);
    await page.goto(url);
    await reading.waitFor({timeout:5000}).catch(()=>assert.fail(`${trigger}: the recovered readings stay available offline`));
    assert.equal(await fallback.count(),0,`${trigger}: the recovered readings stay available offline`);
   }finally{
    await context.close();
   }
  }
  console.log('Installed Ora replaces fallback citations with readings published later, and keeps them offline.');
 }finally{
  await new Promise(resolve=>server.close(resolve));
 }
};
