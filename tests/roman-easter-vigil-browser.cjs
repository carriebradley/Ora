'use strict';
const assert=require('node:assert/strict');

module.exports=async function(browser,base){
 const context=await browser.newContext({viewport:{width:390,height:844},timezoneId:'America/New_York',hasTouch:true,isMobile:true,serviceWorkers:'block'});
 const saturday='2027-03-27', sunday='2027-03-28';
 const headings=[
  ['Reading I','Genesis 1:1—2:2'],['Responsorial Psalm','Psalm 104:1-2, 5-6'],
  ['Reading III','Exodus 14:15—15:1'],['Responsorial Psalm','Exodus 15:1-2, 3-4, 5-6, 17-18'],
  ['Epistle','Romans 6:3-11'],['Responsorial Psalm','Psalm 118:1-2, 16-17, 22-23'],
  ['Gospel','Mark 16:1-7']
 ];
 const feed={
  [saturday]:{audio:'12345',sections:[]},
  [sunday]:{audio:'67890',sections:[{label:'Gospel',cite:'John 20:1-9',text:'Easter Day fixture.'}]}
 };
 const watch='**/readings.json';
 let feedRequests=0,citationRequests=0;
 try{
  await context.route('**/*',route=>{
   const url=route.request().url();
   if(url.startsWith(base) && new URL(url).pathname.endsWith('/readings.json')){
    feedRequests++; return route.fulfill({json:feed});
   }
   if(url.includes('catholic-readings-api')){
    citationRequests++;
    return route.fulfill({json:{readings:{firstReading:'Genesis 1:1—2:2',psalm:'Psalm 118:1-2, 16-17, 22-23',gospel:'Mark 16:1-7'}}});
   }
   return url.startsWith(base)?route.continue():route.abort();
  });
  const page=await context.newPage();
  const open=async tab=>page.goto(base+'index.html?tab='+tab+'&rite=roman&date='+saturday);
  const assertFallback=async area=>{
   await area.getByText('No Mass is celebrated during the day.',{exact:true}).waitFor({timeout:5000});
   const link=area.getByRole('link',{name:'Read the Easter Vigil in order on USCCB',exact:true});
   assert.equal(await link.getAttribute('href'),'https://bible.usccb.org/bible/readings/032727.cfm');
   assert.equal(await area.locator('.readings-audio-player,.cite,.reading-group').count(),0);
  };
  await open('readings');
  await assertFallback(page.locator('[data-roman-readings-date]'));
  await open('liturgy');
  await page.getByRole('button',{name:'Roman Mass',exact:true}).click();
  const inline=page.locator('[data-inline-mass-readings]');
  await inline.locator('summary').click();
  await assertFallback(inline);
  assert.equal(citationRequests,0);

  const oldCount=feedRequests;
  feed[saturday].sections=headings.map(([label,cite],i)=>({label,cite,text:'Vigil fixture '+i+'.'}));
  feed[saturday].title='Holy Saturday At the Easter Vigil';
  const refreshed=page.waitForResponse(watch,{timeout:6000});
  await page.evaluate(()=>document.dispatchEvent(new Event('visibilitychange')));
  await refreshed;
  assert.ok(feedRequests>oldCount);
  await inline.getByText('Vigil fixture 6.',{exact:true}).waitFor({timeout:6000});
  assert.equal(await inline.getAttribute('open'),'');
  assert.deepEqual(await inline.locator('.reading-reference').allTextContents(),headings.map(h=>h[1]));
  assert.equal(await inline.locator('iframe,a[href*="podcasts/audio"]').count(),0);
  await page.getByRole('button',{name:'Open the day’s readings',exact:true}).click();
  const panel=page.locator('[data-roman-readings-date]');
  await panel.getByText('Vigil fixture 6.',{exact:true}).waitFor({timeout:6000});
  assert.deepEqual(await panel.locator('.reading-reference').allTextContents(),headings.map(h=>h[1]));
  assert.equal(await panel.locator('.readings-audio-player').count(),0);
  await page.getByRole('button',{name:'Next day',exact:true}).click();
  await panel.getByText('Easter Day fixture.',{exact:true}).waitFor({timeout:6000});
  assert.equal(await page.locator('#dp').inputValue(),sunday);
  assert.match(await panel.locator('.readings-audio-player').getAttribute('src'),/tracks%2F67890/);
  assert.equal(await panel.getByText(/Easter Vigil|Vigil fixture/).count(),0);
  await page.getByRole('button',{name:'Previous day',exact:true}).click();
  await panel.getByText('Vigil fixture 6.',{exact:true}).waitFor({timeout:6000});
  assert.equal(await page.locator('#dp').inputValue(),saturday);
  assert.equal(citationRequests,0);
  console.log('Easter Vigil: fallback in both screens, inline refresh, ordered text, Easter Day round trip and no generic Vigil audio.');
 }finally{await context.close();}
};
