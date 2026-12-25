const assert=require('node:assert/strict');
module.exports=async function checkBostonHolyDays(browser,base){
 const context=await browser.newContext({timezoneId:'America/New_York',viewport:{width:390,height:844},serviceWorkers:'block'});
 try{
  const page=await context.newPage(),errors=[];
  page.on('pageerror',e=>errors.push(e.message));
  await context.route('**/*',r=>r.request().url().startsWith(base)?r.continue():r.abort());
  for(const [iso,want] of [['2027-01-01',true],['2026-12-25',true],['2026-12-24',false],['2027-01-02',false],['2027-05-06',true],['2027-05-09',false],['2027-11-01',false],['2028-11-01',true],['2029-01-01',false]]){
   await page.goto(`${base}index.html?tab=today&rite=roman&date=${iso}`);
   assert.equal(await page.locator('#dp').inputValue(),iso);
   for(const tab of ['today','calendar']){
    if(tab==='calendar')await page.locator('#nav [data-tab="calendar"]').click();
    const n=page.locator('.boston-obligation');
    assert.equal(await n.count(),want?1:0,iso+' '+tab);
    if(want){
     assert.match(await n.innerText(),/Roman Catholic · Boston: Holy day of obligation/);
     assert.equal(await n.locator('a').getAttribute('href'),'https://www.evangelizeboston.com/resources/divine-worship/');
    }
    assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth),false,iso+' narrow view');
    if(tab==='calendar'){
     const cell=page.locator('.cell[data-d="'+iso+'"]');
     assert.equal(/Holy day of obligation/.test(await cell.getAttribute('aria-label')),want,iso+' calendar aria label');
     if(want){
      await page.locator('button[data-act="layer"][data-v="roman"]').click();assert.equal(await n.count(),0);
      assert.doesNotMatch(await cell.getAttribute('aria-label'),/Holy day of obligation/);
      await page.locator('button[data-act="layer"][data-v="roman"]').click();assert.equal(await n.count(),1);
     }
    }
   }
  }
  // Model a cached pre-notice calendar script with a current app.js. The
  // app must still show the day and keep navigation working until it updates.
  await context.route(base+'calendar.js',async route=>{
   const response=await route.fetch();
   const body=(await response.text()).replace(/return \{ day, roman, (?:romanOffice, )?bostonHolyDay, oorKey,/, 'return { day, roman, oorKey,');
   await route.fulfill({response,body});
  });
  await page.goto(`${base}index.html?tab=today&rite=roman&date=2027-01-01`);
  assert.equal(await page.locator('#dp').inputValue(),'2027-01-01');
  assert.match(await page.locator('.glance').innerText(),/Mary, the Holy Mother of God/);
  assert.equal(await page.locator('.boston-obligation').count(),0);
  await page.locator('#nav [data-tab="calendar"]').click();
  assert.equal(await page.locator('.calendar-overview').count(),1);
  assert.equal(await page.locator('.boston-obligation').count(),0);
  // A pre-resolver calendar paired with the new app must also keep
  // the Hours usable; it may not claim the corrected Sunday appointment.
  await page.goto(`${base}index.html?tab=pray&date=2027-01-01&rite=roman&kind=morning`);
  assert.ok(await page.locator('#st0 .roman-office-heading').isVisible());
  await page.goto(`${base}index.html?tab=pray&date=2031-11-02&rite=roman&kind=morning`);
  assert.match(await page.locator('#st0').innerText(),/Update Ora to confirm the individual Sunday Office/);
  assert.doesNotMatch(await page.locator('#st0').innerText(),/Individual recitation: 31st Sunday/);
  assert.deepEqual(errors,[]);
 }finally{await context.close()}
};
