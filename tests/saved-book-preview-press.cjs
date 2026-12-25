'use strict';
const assert=require('node:assert/strict');
// Hold the first asynchronous preview load on precisely the next reload.
// This models a slow PDF worker without altering the actual reader or book.
async function holdPreviewOnReload(page){
 await page.evaluate(()=>sessionStorage.setItem('ora.test.holdPreview','1'));
 await page.addInitScript(()=>{
  if(window.top!==window)return;
  if(sessionStorage.getItem('ora.test.holdPreview')!=='1')return;
  sessionStorage.removeItem('ora.test.holdPreview');
  Object.defineProperty(window,'LiturgyReader',{configurable:true,set(value){
   Object.defineProperty(window,'LiturgyReader',{value,writable:true,configurable:true});
   const load=value.load;let first=true;
   value.load=async function(...args){
    if(first){first=false;window.oraTestPreviewBlocked=true;
     await new Promise(resolve=>{window.oraTestReleasePreview=resolve;});
    }
    return load.apply(this,args);
   };
  }});
 });
}
async function openWhilePreviewFinishes(page){
 await page.waitForFunction(()=>window.oraTestPreviewBlocked===true);
 const manager=page.locator('.reader-offline');
 if(!await manager.evaluate(el=>el.open))await manager.locator('summary').click();
 const button=manager.getByRole('button',{name:'Open original book',exact:true});
 await button.scrollIntoViewIfNeeded();
 await page.waitForFunction(()=>document.querySelector('.reader-offline [data-reader="open"]')?.disabled===false);
 const box=await button.boundingBox();assert.ok(box,'saved book button has a press target');
 const x=box.x+box.width/2,y=box.y+box.height/2;
 await page.mouse.move(x,y);await page.mouse.down();
 let previewDuringPress=false,after,hit;
 try{
  await page.evaluate(()=>window.oraTestReleasePreview());
  // A ready local two-page fixture would normally be rendered within this
  // window. Its layout must stay stable until the native mouseup/click.
  try{
   await page.waitForFunction(()=>document.querySelector('.reader-inline-text')?.textContent.includes('page two'),null,{timeout:3500});
   previewDuringPress=true;
  }catch(e){if(e.name!=='TimeoutError')throw e;}
  after=await button.boundingBox();
  hit=await page.evaluate(([x,y])=>document.elementFromPoint(x,y)?.closest('[data-reader]')?.dataset.reader??null,[x,y]);
 }finally{await page.mouse.up();}
 assert.equal(previewDuringPress,false,'preview must not move management controls during a press');
 assert.ok(after&&Math.abs(after.y-box.y)<1,'Open must hold position until click');
 assert.equal(hit,'open','original press still targets Open');
 await page.waitForFunction(()=>document.querySelector('#reader-status')?.textContent==='Page 2 of 2');
 await page.waitForFunction(()=>document.querySelector('.reader-inline-text')?.textContent.includes('page two'));
}
// Exercise the same native press with the Roman readings disclosure,
// which is a sibling below the private Missal rather than a manager child.
async function openReadingsWhilePreviewFinishes(page){
 await page.waitForFunction(()=>window.oraTestPreviewBlocked===true);
 const inline=page.locator('[data-inline-mass-readings="2026-12-25"]');
 const summary=inline.locator(':scope > summary');
 assert.equal(await inline.evaluate(el=>el.open),false);
 await summary.evaluate(el=>el.scrollIntoView({block:'center'}));
 const box=await summary.boundingBox();assert.ok(box);
 const x=box.x+box.width/2,y=box.y+box.height/2;
 const hit=()=>page.evaluate(([x,y])=>!!document.elementFromPoint(x,y)?.closest('[data-inline-mass-readings] > summary'),[x,y]);
 assert.equal(await hit(),true,'initial press hits the actual disclosure, not fixed navigation');
 await page.mouse.move(x,y);await page.mouse.down();
 let early=false,after,stillHits;
 try{
  await page.evaluate(()=>window.oraTestReleasePreview());
  try{
   await page.waitForFunction(()=>document.querySelector('.reader-inline-text')?.textContent.includes('page two'),null,{timeout:3500});
   early=true;
  }catch(e){if(e.name!=='TimeoutError')throw e;}
  after=await summary.boundingBox();stillHits=await hit();
 }finally{await page.mouse.up();}
 assert.equal(early,false,'preview must not move the date-specific disclosure during a press');
 assert.ok(after&&Math.abs(after.y-box.y)<1,'disclosure holds position until click');
 assert.equal(stillHits,true,'native release still targets the disclosure');
 await page.waitForFunction(()=>document.querySelector('[data-inline-mass-readings="2026-12-25"]')?.open);
 await page.waitForFunction(()=>document.querySelector('.reader-inline-text')?.textContent.includes('page two'));
}
module.exports={holdPreviewOnReload,openWhilePreviewFinishes,openReadingsWhilePreviewFinishes};
