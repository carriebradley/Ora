'use strict';
const assert=require('node:assert/strict');

module.exports=async function checkRomanReadingsKeyboard(browser,base){
 const context=await browser.newContext({serviceWorkers:'block',viewport:{width:390,height:844}});
 try{
  const first='2030-02-06',next='2030-02-07';
  const fixture={sections:[{label:'Gospel',cite:'Fixture 6:1',text:'Keyboard fixture passage'}],audio:'987654321'};
  await context.route('**/*',route=>{
   const url=route.request().url();
   if(url===base+'readings.json')return route.fulfill({json:{[first]:fixture,[next]:fixture}});
   if(url.startsWith('https://w.soundcloud.com/player/'))
    return route.fulfill({contentType:'text/html',body:'<button>Play fixture audio</button>'});
   return url.startsWith(base)?route.continue():route.abort();
  });
  const page=await context.newPage();
  await page.goto(base+'index.html?tab=readings&rite=roman&date='+first);
  await page.getByText('Keyboard fixture passage',{exact:true}).waitFor();

  async function assertVisibleFocus(locator){
   assert.ok(await locator.evaluate(el=>{
    const style=getComputedStyle(el);
    return el===document.activeElement&&style.opacity!=='0'&&el.matches(':focus-visible')&&
     style.outlineStyle!=='none'&&parseFloat(style.outlineWidth)>0;
   }),'keyboard focus is visible');
  }

  const dateButton=page.locator('[data-act="datepick"]');
  await page.getByRole('button',{name:'Previous day',exact:true}).focus();
  await page.keyboard.press('Tab');
  await assertVisibleFocus(dateButton);
  await page.keyboard.press('Tab');
  await assertVisibleFocus(page.getByRole('button',{name:'Next day',exact:true}));
  await page.keyboard.press('Shift+Tab');
  assert.equal(await page.getByRole('button',{
   name:'Choose date, '+await dateButton.locator('b').innerText(),exact:true
  }).count(),1,'the accessible name includes the exact visible date');
  await page.keyboard.press('Enter');
  const dialog=page.getByRole('dialog',{name:'Choose date',exact:true});
  const field=dialog.getByLabel('Date',{exact:true});
  await field.waitFor();
  await assertVisibleFocus(field);
  assert.equal(await dialog.evaluate(el=>el.scrollWidth>el.clientWidth),false,'date dialog fits a phone-width viewport');
  await page.keyboard.press('Escape');
  await dialog.waitFor({state:'hidden'});
  await page.waitForFunction(()=>document.activeElement?.matches('[data-act="datepick"]'));
  await assertVisibleFocus(dateButton);
  assert.equal(await page.locator('#dp').inputValue(),first);

  await page.keyboard.press('Enter');
  await field.fill(next);
  await dialog.getByRole('button',{name:'Cancel',exact:true}).focus();
  await page.keyboard.press('Enter');
  await dialog.waitFor({state:'hidden'});
  await page.waitForFunction(()=>document.activeElement?.matches('[data-act="datepick"]'));
  assert.equal(await page.locator('#dp').inputValue(),first,'Cancel discards the draft date');

  await page.keyboard.press('Enter');
  await field.fill(next);
  await dialog.getByRole('button',{name:'Go to date'}).focus();
  await page.keyboard.press('Enter');
  await dialog.waitFor({state:'hidden'});
  await page.locator('[data-roman-readings-date="'+next+'"]').getByText('Keyboard fixture passage').waitFor();
  await page.waitForFunction(()=>document.activeElement?.matches('[data-act="datepick"]'));
  await assertVisibleFocus(dateButton);
  assert.equal(await page.getByRole('button',{
   name:'Choose date, '+await dateButton.locator('b').innerText(),exact:true
  }).count(),1,'the accessible name includes the exact visible date');

  // An earlier close event can be queued until after a quick reopen.
  const reopened = await page.evaluate(async()=>{
   const picker=document.querySelector('#date-picker'), input=document.querySelector('#dp');
   const trigger=document.querySelector('[data-act="datepick"]');
   trigger.click();
   const previousClose=new Promise(resolve=>picker.addEventListener('close',resolve,{once:true}));
   picker.close();
   trigger.click();
   input.value='2030-02-08';
   input.focus();
   await previousClose;
   return {open:picker.open,date:input.value,focusStillInside:picker.contains(document.activeElement)};
  });
  assert.deepEqual(reopened,{open:true,date:'2030-02-08',focusStillInside:true},
   'a close event from the previous opening does not touch a reopened picker');
  await page.keyboard.press('Escape');
  await dialog.waitFor({state:'hidden'});
  await page.waitForFunction(()=>document.activeElement?.matches('[data-act="datepick"]'));
  assert.equal(await page.locator('#dp').inputValue(),next);
  // A background refresh renders the app while a press on the header is active.
  // Use the delegated action to trigger the same render without a network race.
  const bounds=await dateButton.boundingBox();
  assert.ok(bounds,'date button has clickable bounds');
  await page.mouse.move(bounds.x+bounds.width/2,bounds.y+bounds.height/2);
  await page.mouse.down();
  await page.evaluate(()=>{
   const refresh=document.createElement('button');
   refresh.dataset.act='qnext';
   document.body.append(refresh);
   refresh.click();
   refresh.remove();
  });
  await page.mouse.up();
  assert.equal(await dialog.isVisible(),true,'refresh during a press does not lose the date picker click');
  await page.keyboard.press('Escape');
  await dialog.waitFor({state:'hidden'});
  const player=page.getByTitle('USCCB audio of the readings',{exact:true});
  await player.contentFrame().getByRole('button',{name:'Play fixture audio',exact:true}).waitFor();
  const official=page.getByRole('link',{name:'Open official recording',exact:true});
  await page.frameLocator('iframe.readings-audio-player').getByRole('button',{name:'Play fixture audio'}).focus();
  await page.keyboard.press('Tab');
  await assertVisibleFocus(official);
  assert.match(await official.getAttribute('href'),/february-7-2030$/);
 }finally{
  await context.close();
 }
};
