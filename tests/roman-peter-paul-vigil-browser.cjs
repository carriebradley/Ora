'use strict';
const assert=require('node:assert/strict');

module.exports=async function(browser,base){
 const context=await browser.newContext({serviceWorkers:'block'});
 const date='2027-06-28';
 const feed={[date]:{audio:'928',sections:[
  {label:'Reading I',cite:'Genesis 18:16-33',text:'Synthetic daytime reading'},
  {label:'Gospel',cite:'Matthew 8:18-22'}
 ]}};
 try{
  await context.route('**/*',route=>{
   const url=route.request().url();
   return url===base+'readings.json'?route.fulfill({json:feed}):url.startsWith(base)?route.continue():route.abort();
  });
  const page=await context.newPage();
  await page.goto(base+'index.html?tab=readings&rite=roman&date='+date);
  const passage=page.getByText('Synthetic daytime reading',{exact:true});
  await passage.waitFor();
  const player=page.locator('.readings-audio-player');
  const original=await player.elementHandle();
  const vigil=page.locator('.roman-peter-paul-vigil');
  await vigil.locator('summary').click();
  const link=vigil.getByRole('link',{name:'Read the Vigil Mass on USCCB'});
  assert.equal(await link.getAttribute('href'),'https://bible.usccb.org/bible/readings/062927-Vigil.cfm');
  assert.equal(await vigil.locator('audio,iframe,a[href*="/podcasts/"]').count(),0);
  assert.equal(await page.locator('#dp').inputValue(),date);
  assert.ok(await passage.isVisible());
  assert.ok(await original.evaluate(el=>el.isConnected));
  assert.match(await player.getAttribute('src'),/tracks%2F928/);
 }finally{await context.close();}
};
