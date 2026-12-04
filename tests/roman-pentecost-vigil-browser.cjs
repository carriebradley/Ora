'use strict';
const assert=require('node:assert/strict');

module.exports=async function(browser,base){
 const context=await browser.newContext({viewport:{width:390,height:844},serviceWorkers:'block'});
 const saturday='2027-05-15', sunday='2027-05-16';
 const feed={
  [saturday]:{audio:'1515',sections:[
   {label:'Reading I',cite:'Acts 28:16-20, 30-31',text:'Saturday morning fixture.'},
   {label:'Gospel',cite:'John 21:20-25',text:'Saturday morning Gospel.'}
  ]},
  [sunday]:{audio:'1616',audio_suffix:'day',sections:[
   {label:'Reading 1',cite:'Acts 2:1-11',text:'Pentecost Day fixture.'},
   {label:'Sequence',text:'Fictional sequence for the test.'},
   {label:'Gospel',cite:'John 20:19-23',text:'Sunday Gospel fixture.'}
  ]}
 };
 try{
  await context.route('**/*',route=>{
   const url=route.request().url();
   return url===base+'readings.json'?route.fulfill({json:feed}):url.startsWith(base)?route.continue():route.abort();
  });
  const page=await context.newPage();
  await page.goto(base+'index.html?tab=readings&rite=roman&date='+saturday);
  await page.getByText('Saturday morning fixture.',{exact:true}).waitFor();
  const player=page.locator('.readings-audio-player');
  assert.match(await player.getAttribute('src'),/tracks%2F1515/);
  await player.evaluate(el=>el.dataset.playbackCheck='morning');
  const vigil=page.locator('.roman-pentecost-vigil');
  assert.equal(await vigil.getAttribute('open'),null);
  await vigil.locator('summary').click();
  await vigil.getByText(/Both forms: Romans 8:22–27 and John 7:37–39/).waitFor();
  assert.equal(await vigil.getByRole('link',{name:'Read the Vigil Mass on USCCB'}).getAttribute('href'),
   'https://bible.usccb.org/bible/readings/051627-Vigil.cfm');
  assert.equal(await vigil.getByRole('link',{name:'Read the Extended Vigil on USCCB'}).getAttribute('href'),
   'https://bible.usccb.org/bible/readings/051627-Extended.cfm');
  assert.equal(await vigil.locator('ol > li').count(),4);
  assert.equal(await vigil.locator('iframe, audio').count(),0);
  assert.equal(await player.getAttribute('data-playback-check'),'morning','Vigil disclosure must not replace the existing player');
  assert.equal(await page.locator('#dp').inputValue(),saturday);
  assert.ok(await page.getByText('Saturday morning fixture.',{exact:true}).isVisible());

  await page.goto(base+'index.html?tab=liturgy&rite=roman&date='+saturday);
  await page.getByRole('button',{name:'Roman Mass',exact:true}).click();
  await page.getByRole('heading',{name:'Saturday of the 7th Week of Easter',exact:true}).waitFor();
  assert.equal(await vigil.count(),1);

  await page.goto(base+'index.html?tab=readings&rite=roman&date='+sunday);
  await page.getByText('Pentecost Day fixture.',{exact:true}).waitFor();
  await page.getByText('Fictional sequence for the test.',{exact:true}).waitFor();
  assert.match(await player.getAttribute('src'),/tracks%2F1616/);
  assert.equal(await vigil.count(),0);
  assert.equal(await page.getByRole('link',{name:'USCCB page',exact:true}).getAttribute('href'),
   'https://bible.usccb.org/bible/readings/051627-Day.cfm');
  console.log('Pentecost Vigil stays separate from Saturday morning and Sunday readings and players.');
 }finally{await context.close();}
};
