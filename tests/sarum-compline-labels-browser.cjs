'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),os=require('node:os'),path=require('node:path');

// Traditional Compline at phone width, light and dark: the "Glory be" after each psalm and the Nunc dimittis
// uses the same bold red V. and R. labels as the opening, in the same colour the stylesheet gives the opening's
// own labels, with the doxology text intact. A Holy Week control (Maundy Thursday) has no doxology and keeps its
// ordinary labels. Bundled Ora text only; no book is used.
const DOXOLOGY='V. Glory be to the Father, and to the Son, * and to the Holy Ghost.\nR. As it was in the beginning, is now, * and ever shall be, world without end. Amen.';
const rgb=value=>value.match(/\d+(\.\d+)?/g).slice(0,3).map(Number);
const luminance=color=>{const [r,g,b]=rgb(color).map(v=>{v/=255;return v<=0.03928?v/12.92:((v+0.055)/1.055)**2.4;});return 0.2126*r+0.7152*g+0.0722*b;};
const contrast=(a,b)=>{const [x,y]=[luminance(a),luminance(b)].sort((p,q)=>q-p);return (x+0.05)/(y+0.05);};

module.exports=async function(browser,base){
 const artifacts=process.env.ORA_ARTIFACT_DIR||path.join(os.tmpdir(),'ora-browser-audit');
 fs.mkdirSync(artifacts,{recursive:true});
 const seen={};
 for(const scheme of ['light','dark'])for(const width of [390,320]){
  const context=await browser.newContext({viewport:{width,height:844},colorScheme:scheme,deviceScaleFactor:2,timezoneId:'America/New_York',serviceWorkers:'block'});
  try{
   await context.route(url=>!url.href.startsWith(base),route=>route.abort());
   const page=await context.newPage();
   const open=async (date,ready='Opening')=>{
    await page.goto(`${base}index.html?tab=pray&rite=sarum&date=${date}`);
    await page.locator('[data-act="shour"][data-v="C"]').click();
    await page.locator('.step .sec',{hasText:ready}).first().waitFor();
   };
   const note=`${scheme} ${width}px`;
   // ---- December 7: an Advent weekday ----
   await open('2026-12-07');
   assert.equal(await page.evaluate(()=>document.documentElement.dataset.theme),scheme==='dark'?'dark':'light',note+': theme');
   const step=page.locator('.step').filter({has:page.locator('.sec')}).first();
   const opening=page.locator('.sec',{has:page.locator(':scope > b',{hasText:/^Opening$/})}).first();
   const model=opening.locator(':scope > div > b').first();
   assert.equal(await model.innerText(),'V.');
   const style=el=>el.evaluate(node=>{const s=getComputedStyle(node);const card=node.closest('.card')||document.body;return {color:s.color,weight:Number(s.fontWeight),style:s.fontStyle,background:getComputedStyle(card).backgroundColor,text:getComputedStyle(node.parentElement).color};});
   const reference=await style(model);
   assert.ok(reference.weight>=700,note+': the opening label is bold');
   assert.notEqual(reference.color,reference.text,note+': the opening label is coloured apart from the text');
   assert.ok(contrast(reference.color,reference.background)>=4.5,`${note}: label contrast ${contrast(reference.color,reference.background).toFixed(2)}`);
   seen[note]=reference.color;
   // Every doxology: four psalms and the Nunc dimittis.
   const blocks=page.locator('.sec div.muted').filter({hasText:/^V\. Glory be/});
   assert.equal(await blocks.count(),5,note+': four psalms and the Nunc dimittis');
   const psalms=page.locator('.sec',{has:page.locator(':scope > b',{hasText:/^Psalms$/})}).first();
   assert.equal(await psalms.locator('.psalm').count(),4);
   assert.equal(await psalms.locator('div.muted').filter({hasText:/^V\. Glory be/}).count(),4,note+': one after each psalm');
   for(let i=0;i<5;i++){
    const block=blocks.nth(i),labels=block.locator(':scope > div > b');
    assert.deepEqual(await labels.allInnerTexts(),['V.','R.'],note+': doxology '+i);
    assert.equal(await block.evaluate(n=>n.innerText.replace(/\n+/g,'\n').trim()),DOXOLOGY,note+': doxology '+i+' text, asterisks and lines');
    for(let j=0;j<2;j++){
     const label=await style(labels.nth(j));
     assert.equal(label.color,reference.color,`${note}: doxology ${i} label ${j} has the opening's colour`);
     assert.ok(label.weight>=700,`${note}: doxology ${i} label ${j} is bold`);
     assert.equal(label.style,reference.style);
    }
    // The text beside the label is not coloured or bolded as a label.
    const body=await blocks.nth(i).locator(':scope > div').first().evaluate(n=>{const clone=n.cloneNode(true);clone.querySelector('b').remove();return clone.textContent.trim();});
    assert.equal(body,'Glory be to the Father, and to the Son, * and to the Holy Ghost.',note+': doxology '+i+' text beside its label');
   }
   assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth),false,note+': Compline fits without sideways scrolling');
   assert.equal(await step.evaluate(n=>n.scrollWidth>n.clientWidth+1),false,note+': the prayer card does not overflow');
   await psalms.scrollIntoViewIfNeeded();
   await page.screenshot({path:path.join(artifacts,`sarum-compline-psalms-${scheme}-${width}.png`)});
   await opening.screenshot({path:path.join(artifacts,`sarum-compline-opening-${scheme}-${width}.png`)});
   // ---- Maundy Thursday: the doxology is omitted, nothing is invented ----
   await open('2027-03-25','Psalms and Nunc dimittis');
   const holy=await page.locator('.step').filter({has:page.locator('.sec')}).first().innerText();
   assert.ok(!/Glory be to the Father/.test(holy),note+': no doxology on Maundy Thursday');
   assert.ok(/the psalms are said without "Glory be"/.test(holy),note+': the omission is stated');
   assert.equal(await page.locator('.sec div.muted').filter({hasText:/^V\. Glory be/}).count(),0);
   const collect=page.locator('.sec',{has:page.locator(':scope > b',{hasText:/^Collect$/})}).first();
   const collectLabel=collect.locator(':scope > div > b').first();
   assert.equal(await collectLabel.innerText(),'V.');
   assert.equal((await style(collectLabel)).color,reference.color,note+': ordinary labels are unchanged');
   assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth),false,note+': Holy Week fits');
  }finally{
   await context.close();
  }
 }
 assert.notEqual(seen['light 390px'],seen['dark 390px'],'light and dark use different label colours');
 assert.equal(seen['light 390px'],seen['light 320px']);assert.equal(seen['dark 390px'],seen['dark 320px']);
 console.log('Traditional Compline labels its doxologies like the opening, in light and dark at 390 and 320 px, and Maundy Thursday omits them.');
};
