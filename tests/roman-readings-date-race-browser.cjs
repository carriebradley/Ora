'use strict';
const assert=require('node:assert/strict');

module.exports=async function checkRomanReadingsDateRace(browser,base){
 const context=await browser.newContext({serviceWorkers:'block'});
 const dates=['2030-02-06','2030-02-07','2030-02-08'];
 const finalDate=dates.at(-1);
 const feedUrl=base+'readings.json';
 const citationsUrl='https://cpbjr.github.io/catholic-readings-api/readings/2030/';
 const initialFeed=Object.fromEntries(dates.map((date,i)=>[date,{sections:[],audio:String(97816+i)}]));
 initialFeed['2030-02-05']={sections:[{label:'Gospel',cite:'Fixture 5:1'}]};
 const finalPassage='Final date fixture passage';
 const record={...initialFeed[finalDate],title:'Final date fixture',
  sections:[{label:'Gospel',cite:'Fixture 8:1',text:finalPassage}]};
 const lookups=new Map(dates.map(date=>[date,Promise.withResolvers()]));
 let feed=initialFeed;
 try{
  await context.route('**/*',route=>{
   const url=route.request().url();
   if(url===feedUrl)return route.fulfill({json:feed});
   if(url.startsWith(citationsUrl)){
    const date='2030-'+url.slice(citationsUrl.length,-5);
    const lookup=lookups.get(date);
    if(lookup)return lookup.promise.then(()=>route.fulfill({
     headers:{'access-control-allow-origin':'*'},json:{readings:{gospel:'Citation fixture '+date}}
    }));
   }
   if(url.startsWith('https://w.soundcloud.com/player/'))
    return route.fulfill({contentType:'text/html',body:'<p>Synthetic player</p>'});
   return url.startsWith(base)?route.continue():route.abort();
  });
  const page=await context.newPage();
  const lookupStarted=date=>page.waitForRequest(citationsUrl+date.slice(5)+'.json');
  await Promise.all([
   lookupStarted(dates[0]),page.goto(base+'index.html?tab=readings&rite=roman&date='+dates[0])
  ]);
  for(const date of dates.slice(1))
   await Promise.all([lookupStarted(date),page.getByRole('button',{name:'Next day',exact:true}).click()]);

  const finalPanel=page.locator('[data-roman-readings-date="'+finalDate+'"]');
  await finalPanel.getByText('Loading readings…',{exact:true}).waitFor();
  await page.evaluate(date=>{
   window.fixtureDateLeak=[];
   new MutationObserver(()=>{
    const panel=document.querySelector('[data-roman-readings-date]');
    if(!panel)return;
    const src=panel.querySelector('iframe')?.src||'';
    const audio=panel.querySelector('a[href*="/podcasts/audio/"]')?.href||'';
    if(panel.dataset.romanReadingsDate!==date || /2030-02-0[67]/.test(panel.textContent) ||
       (src&&!src.includes('tracks%2F97818')) || (audio&&!audio.endsWith('february-8-2030')))
     window.fixtureDateLeak.push({date:panel.dataset.romanReadingsDate,text:panel.textContent,src,audio});
   }).observe(document.querySelector('#app'),{childList:true,subtree:true,attributes:true});
  },finalDate);

  // The latest date's full readings arrive first, with all citation lookups pending.
  feed={...initialFeed,[finalDate]:record};
  await page.evaluate(()=>document.dispatchEvent(new Event('visibilitychange')));
  await finalPanel.getByText(finalPassage,{exact:true}).waitFor();
  const player=finalPanel.locator('iframe.readings-audio-player');
  const finalFrame=await (await player.elementHandle()).contentFrame();
  assert.ok(finalFrame);

  // Release C, B, A. Each cache write proves its response was processed.
  for(const date of [...dates].reverse()){
   lookups.get(date).resolve();
   await page.waitForFunction(date=>JSON.parse(localStorage.getItem('ora.readings.'+date)||'null')?.gospel===
    'Citation fixture '+date,date);
   assert.equal(await page.locator('#dp').inputValue(),finalDate);
   assert.equal(await finalPanel.getByText(finalPassage,{exact:true}).count(),1);
   assert.doesNotMatch(await finalPanel.innerText(),/Citation fixture/);
   assert.match(await player.getAttribute('src'),/tracks%2F97818/);
   assert.equal(await (await player.elementHandle()).contentFrame(),finalFrame,'late responses keep the final player attached');
   assert.match(await finalPanel.getByRole('link',{name:'Open official recording'}).getAttribute('href'),/february-8-2030$/);
  }
  assert.deepEqual(await page.evaluate(()=>window.fixtureDateLeak),[]);
 }finally{
  for(const lookup of lookups.values())lookup.resolve();
  await context.close();
 }
};
