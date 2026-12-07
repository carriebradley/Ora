'use strict';
const assert=require('node:assert/strict');
const path=require('node:path');

// Roman opening and responsory use the Traditional V./R. layout at phone width, in light and
// dark: each V. and R. starts its own line in the accent (rubric) colour that Traditional uses,
// and the marks are exposed to assistive technology as "Verse" and "Response".
module.exports=async function(browser,base,artifacts){
 const context=await browser.newContext({viewport:{width:390,height:844},serviceWorkers:'block'});
 try{
  const page=await context.newPage();
  const hours=[
   ['lauds','morning','2026-12-09',/^Morning Prayer \(Lauds\)/],
   ['first-vespers','evening','2026-12-12',/^Evening Prayer I · Evening Prayer \(Vespers\)/],
   ['compline','night','2026-12-09',null]
  ];
  for(const colorScheme of ['light','dark']){
   await page.emulateMedia({colorScheme});
   // The Traditional label colour under the same scheme, from the Traditional (Sarum) Lauds.
   await page.goto(`${base}index.html?tab=pray&rite=sarum&kind=morning&date=2026-12-09`);
   // Sarum defaults to a different Hour depending on local time. Select Lauds explicitly.
   await page.getByRole('button',{name:'Lauds',exact:true}).click();
   await page.locator('.prayer-rite-title').filter({hasText:/^Lauds$/}).waitFor();
   const traditional=await page.locator('.sec > div > b').filter({hasText:/^V\.$/}).first().evaluate(b=>({
    text:b.textContent,color:getComputedStyle(b).color,weight:getComputedStyle(b).fontWeight,
    rubric:getComputedStyle(document.documentElement).getPropertyValue('--rubric').trim(),theme:document.documentElement.dataset.theme||''}));
   assert.equal(traditional.text,'V.');
   assert.equal(traditional.theme==='dark',colorScheme==='dark',colorScheme+' theme follows the system');

   for(const [name,kind,date,heading] of hours){
    await page.goto(`${base}index.html?tab=pray&rite=roman&kind=${kind}&date=${date}`);
    if(heading)assert.match(await page.locator('.roman-office-heading').innerText(),heading,name);
    const sections=page.locator('#st0 .sec').filter({has:page.locator(':scope > b',{hasText:/^(Opening|Invitatory verse \(psalm omitted\)|Responsory)$/})});
    assert.deepEqual(await sections.locator(':scope > b').allTextContents(),
      [kind==='morning'?'Invitatory verse (psalm omitted)':'Opening','Responsory'],
      name+' has its appointed opening and a responsory');
    for(let i=0;i<2;i++){
     const section=sections.nth(i),title=await section.locator(':scope > b').textContent();
     const rows=await section.evaluate(sec=>[...sec.querySelectorAll(':scope > div')].map(row=>{
      const label=row.querySelector(':scope > b.roman-vr'),mark=label?.querySelector('[aria-hidden="true"]'),spoken=label?.querySelector('.vh');
      const r=row.getBoundingClientRect(),m=mark?.getBoundingClientRect(),v=spoken?.getBoundingClientRect();
      return {mark:mark?.textContent,spoken:spoken?.textContent,color:label&&getComputedStyle(label).color,weight:label&&getComputedStyle(label).fontWeight,
       top:r.top,bottom:r.bottom,rowLeft:r.left,markLeft:m?.left,hidden:v?v.width<=1&&v.height<=1:false,
       text:row.textContent.replace(/\s+/g,' ').trim()};
     }));
     const where=`${name} ${title} (${colorScheme})`;
     assert.ok(rows.length>=2,where+' has V. and R. rows');
     assert.equal(rows[0].mark,'V.',where+' starts with V.');
     for(const [n,row] of rows.entries()){
      assert.ok(row.mark==='V.'||row.mark==='R.',`${where} row ${n} has a label: ${row.text}`);
      assert.equal(row.spoken,row.mark==='V.'?'Verse':'Response',where+' label is spoken in full');
      assert.ok(row.hidden,where+' spoken label is not shown');
      assert.equal(row.color,traditional.color,where+' label uses the Traditional accent colour');
      assert.equal(row.weight,traditional.weight,where+' label weight matches Traditional');
      assert.ok(Math.abs(row.markLeft-row.rowLeft)<1,where+' label starts the line');
      if(n)assert.ok(row.top>=rows[n-1].bottom-0.5,where+' each label starts a new line');
      if(n)assert.ok(row.top-rows[n-1].bottom<=6.5,where+' parts are separated by a small gap, not a blank line');
     }
     // The accessibility tree reads the spoken label, not the abbreviation.
     const tree=await section.ariaSnapshot();
     assert.match(tree,/Verse/,where);assert.match(tree,/Response/,where);
     assert.doesNotMatch(tree,/\b[VR]\./,where+' abbreviations are hidden from assistive technology');
     assert.doesNotMatch(await section.textContent(),/—/,where+' the dash is replaced by R.');
    }
    assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth),false,`${name} ${colorScheme} overflow`);
    if(name!=='compline'){
     const opening=sections.first(),responsory=sections.nth(1);
     await opening.scrollIntoViewIfNeeded();
     await opening.screenshot({path:path.join(artifacts,`roman-vr-${name}-opening-${colorScheme}.jpg`),type:'jpeg',quality:40});
     await responsory.scrollIntoViewIfNeeded();
     await responsory.screenshot({path:path.join(artifacts,`roman-vr-${name}-responsory-${colorScheme}.jpg`),type:'jpeg',quality:40});
    }
   }
  }
  console.log('Roman opening and responsory use the Traditional V./R. layout at phone width in light and dark, spoken as Verse and Response.');
 }finally{
  await context.close();
 }
};
