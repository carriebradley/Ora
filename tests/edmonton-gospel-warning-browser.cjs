'use strict';
const assert=require('node:assert/strict');

module.exports=async(browser,base)=>{
 const context=await browser.newContext({viewport:{width:390,height:844},serviceWorkers:'block'});
 try{
  await context.route('**/*',route=>route.request().url().startsWith(base)?route.continue():route.abort());
  const page=await context.newPage();
  const date='2026-12-06';
  const go=(tab,iso=date)=>page.goto(base+'index.html?tab='+tab+'&rite=byz&date='+iso);
  const setChurch=church=>page.evaluate(church=>{
   const settings=JSON.parse(localStorage.getItem('ora.settings')||'{}');
   settings.byzChurch=church;
   settings.byzLiturgyChurch=church;
   localStorage.setItem('ora.settings',JSON.stringify(settings));
  },church);
  const warning=page.locator('.byz-reading-note').filter({hasText:'Edmonton source discrepancy'});
  const refs=['Colossians 1:12-18','Hebrews 13:17-21','Luke 17:12-19','Luke 6:17-23'];
  const assertNotice=async()=>{
   await warning.waitFor({state:'visible'});
   assert.equal(await warning.count(),1);
   assert.match(await warning.innerText(),/Luke 17:12–19.*Luke 14:16–24/);
  };
  const assertRefs=async(container)=>{
   const shown=await container.locator('.reading-reference').allTextContents();
   for(const ref of refs)assert.ok(shown.includes(ref),ref+' missing');
   assert.ok(!shown.includes('Luke 14:16-24'),'conflicting passage must not silently replace a citation');
  };
  await go('readings');
  await setChurch('ukrainian');
  await go('readings');
  await assertNotice();
  await assertRefs(page.locator('body'));
  await go('liturgy');
  await page.locator('[data-act="liturgyview"][data-v="byz"]').click();
  const panel=page.locator('.byz-liturgy-variations');
  await panel.locator('summary').click();
  await assertNotice();
  await assertRefs(panel);
  assert.equal(await page.locator('.liturgical-text').getAttribute('data-text-id'),'chrysostom');
  assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth),false);
  await go('readings','2026-12-07');
  assert.equal(await warning.count(),0,'warning must not leak into neighboring days');
  await setChurch('melkite');
  await go('readings');
  assert.equal(await warning.count(),0,'warning must not leak into the Melkite calendar');
  await go('liturgy');
  await page.locator('[data-act="liturgyview"][data-v="byz"]').click();
  assert.equal(await warning.count(),0,'warning must not leak into the Melkite service');
 }finally{
  await context.close();
 }
};
