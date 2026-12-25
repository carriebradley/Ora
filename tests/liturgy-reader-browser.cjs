const assert=require('node:assert/strict'),path=require('node:path');
const {holdPreviewOnReload,openWhilePreviewFinishes,openReadingsWhilePreviewFinishes}=require('./saved-book-preview-press.cjs');
function pdf(){
 const objects=['<< /Type /Catalog /Pages 2 0 R >>','<< /Type /Pages /Kids [3 0 R 4 0 R] /Count 2 >>','<< /Type /Page /Parent 2 0 R /MediaBox [0 0 300 400] /Resources << /Font << /F1 5 0 R >> >> /Contents 6 0 R >>','<< /Type /Page /Parent 2 0 R /MediaBox [0 0 300 400] /Resources << /Font << /F1 5 0 R >> >> /Contents 7 0 R >>','<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>'];
 for(const s of ['Ora private reader test page one','Ora private reader test page two']){const stream=`BT /F1 14 Tf 20 350 Td (${s}) Tj ET`;objects.push(`<< /Length ${stream.length} >>\nstream\n${stream}\nendstream`);}
 let text='%PDF-1.4\n',offsets=[0];objects.forEach((o,i)=>{offsets.push(Buffer.byteLength(text));text+=`${i+1} 0 obj\n${o}\nendobj\n`});const xref=Buffer.byteLength(text);text+=`xref\n0 8\n0000000000 65535 f \n`+offsets.slice(1).map(n=>String(n).padStart(10,'0')+' 00000 n \n').join('')+`trailer\n<< /Size 8 /Root 1 0 R >>\nstartxref\n${xref}\n%%EOF\n`;return Buffer.from(text);
}
module.exports=async(page,context,base,artifacts,violations)=>{
 const requests=[];const watch=r=>{if(['POST','PUT','PATCH'].includes(r.method()))requests.push(r.url());};page.on('request',watch);
 await page.goto(`${base}index.html?tab=liturgy&date=2026-11-11`);
 await page.locator('[data-act="liturgyview"][data-v="byz"]').click();
 // The storage warning belongs to the collapsed "Manage saved book"
 // disclosure; verify what a user actually sees once that panel is opened.
 const manage=page.locator('.reader-offline');
 assert.equal(await manage.evaluate(el=>el.open),false);
 await manage.locator('summary').click();
 const storageNote=page.locator('#reader-storage-note');
 assert.equal(await storageNote.isVisible(),true,'storage warning visible inside the open manager');
 assert.match(await storageNote.innerText(),/Keep the original PDF or EPUB elsewhere/);
 assert.equal(await page.locator('#liturgical-file').getAttribute('aria-describedby'),'reader-storage-note');
 assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth),false,'storage warning fits phone');
 const ensureOffline=async()=>{if(!await page.locator('.reader-offline').evaluate(el=>el.open))await page.locator('.reader-offline > summary').click();};
 const choose=async(name)=>{await ensureOffline();await page.locator('#liturgical-file').setInputFiles({name,mimeType:'application/pdf',buffer:pdf()});await page.waitForFunction(()=>!document.querySelector('[data-reader="open"]').disabled);};
 await choose('<reader-test>.pdf');
 assert.equal(await page.locator('.reader-status img').count(),0);
 await ensureOffline();await page.locator('[data-reader="open"]').click();
 await page.waitForFunction(()=>document.querySelector('#reader-status')?.textContent==='Page 1 of 2');
 assert.equal(await page.locator('#reader-page').isVisible(),true);
 await page.locator('[data-reader="next"]').click();await page.waitForFunction(()=>document.querySelector('#reader-status')?.textContent==='Page 2 of 2');
 await page.locator('[data-reader="mode"]').click();await page.waitForFunction(()=>document.querySelector('#reader-text')?.textContent.includes('page two'));
 assert.equal(await page.locator('#reader-page').isVisible(),false);
 await page.addScriptTag({path:require.resolve('axe-core/axe.min.js')});
 const audit=await page.evaluate(()=>axe.run(document,{runOnly:{type:'tag',values:['wcag2a','wcag2aa','wcag21aa']}}));
 violations.push(...audit.violations.map(v=>({tab:'private-reader',id:v.id,examples:v.nodes.map(n=>({html:n.html,summary:n.failureSummary}))})));
 await page.screenshot({path:path.join(artifacts,'liturgical-text-reader.png'),fullPage:true});
 await page.locator('[data-reader="close"]').click();
 // An invalid replacement leaves the original and its bookmark intact.
 page.once('dialog',d=>d.accept());
 await page.locator('#liturgical-file').setInputFiles({name:'invalid.pdf',mimeType:'application/pdf',buffer:Buffer.from('not a PDF')});
 await page.waitForFunction(()=>document.querySelector('.reader-status')?.textContent.includes('previous text is unchanged'));
 await holdPreviewOnReload(page);await page.reload();
 await openWhilePreviewFinishes(page);
 await page.keyboard.press('Escape');await page.waitForFunction(()=>!document.querySelector('#liturgical-reader').open);
 // A plausible opening prayer is NOT evidence of a verified source edition.
 // The unknown PDF remains readable, but no dated hymns are auto-inserted.
 const unverified=await page.evaluate(async()=>{
  const originals={get:LiturgyReader.get,load:LiturgyReader.load};
  const content={
   1:['The Divine Liturgy of St. John Chrysostom','PRIEST: Blessed is the Kingdom.',
      'Great Litany','ALL: Lord, have mercy.','Little Entrance','Trisagion','Epistle','Gospel'],
   2:['Holy Communion','ALL: Amen.','Dismissal']
  };
  LiturgyReader.get=async id=>id==='chrysostom'?
   {id,name:'unverified-opening-words.pdf',format:'pdf',pages:2,page:1,
    updated:'unverified-source-fixture',blob:new Blob()}:originals.get(id);
  LiturgyReader.load=async()=>({
   numPages:2,
   getPage:async number=>({getTextContent:async()=>({
    items:(content[number]||[]).map((str,index)=>({
      str,width:210,height:12,transform:[1,0,0,12,20,360-index*28]
    }))
   })}),
   destroy:async()=>{}
  });
  try{
   await LiturgicalText.hydrate();
   const element=document.querySelector('.liturgical-text');
   return {
    status:element.querySelector('.reader-status').textContent,
    text:element.querySelector('.reader-inline-text').textContent,
    placed:element.dataset.placedDaily||'',
    originalFileStillSaved:!!(await originals.get('chrysostom'))
   };
  }finally{
   LiturgyReader.get=originals.get;
   LiturgyReader.load=originals.load;
  }
 });
 assert.match(unverified.status,/unverified edition/i,
  'a PDF with familiar liturgy headings must not claim official edition identity');
 assert.match(unverified.text,/Blessed is the Kingdom/,
  'unverified private PDFs must remain readable');
 assert.equal(unverified.placed,'',
  'date-specific hymns cannot be inserted into an unverified private translation');
 assert.equal(unverified.originalFileStillSaved,true,'the original saved book remains intact');
 await page.reload();
 await page.waitForFunction(()=>!document.querySelector('[data-reader="open"]').disabled);
 // Date selection chooses a different slot, rather than relabelling Chrysostom's PDF.
 await page.goto(`${base}index.html?tab=liturgy&date=2026-04-02`);
 assert.match(await page.locator('.service-summary').innerText(),/Basil the Great/);
 await page.waitForFunction(()=>document.querySelector('.reader-status')?.textContent.includes('No text saved'));
 await choose('Basil-test.pdf');
 assert.deepEqual(await page.evaluate(async()=>{const records=await LiturgyReader.all();return records.map(r=>r.id).sort();}),['basil','chrysostom']);
 await page.evaluate(async bytes=>{
  for(const id of ['melkite-basil','melkite-presanctified'])await LiturgyReader.save(id,new File([new Uint8Array(bytes)],id+'.pdf',{type:'application/pdf'}));
 },Array.from(pdf()));
 assert.equal(await page.evaluate(async()=>!!await LiturgyReader.get('basil')&&!!await LiturgyReader.get('melkite-basil')&&!!await LiturgyReader.get('melkite-presanctified')),true,'Melkite slots preserve Ukrainian books');
 await page.evaluate(()=>{const s=JSON.parse(localStorage.getItem('ora.settings'));s.byzChurch='melkite';localStorage.setItem('ora.settings',JSON.stringify(s));});
 for(const [date,id] of [['2026-04-02','melkite-basil'],['2026-04-01','melkite-presanctified']]){
  await page.goto(`${base}index.html?tab=liturgy&date=${date}`);
  assert.equal(await page.locator('.liturgical-text').getAttribute('data-text-id'),id,'calendar selects the matching church’s book');
  await page.waitForFunction(()=>!document.querySelector('[data-reader="open"]').disabled);
  // Unrecognized private PDFs must remain readable without Next/Previous
  // pagination, but must not be mistaken for verified appointed prayers.
  await page.waitForFunction(()=>document.querySelector('.reader-inline-text')?.textContent.includes('page one')&&
    document.querySelector('.reader-inline-text')?.textContent.includes('page two'));
  assert.equal(await page.locator('.reader-inline-controls').isVisible(),false,'private Melkite PDF uses a continuous scroll');
  // The source-status text is inside the intentionally collapsed book manager.
  assert.match(await page.locator('.reader-status').textContent(),/unverified edition/i);
 }
 await page.evaluate(()=>{const s=JSON.parse(localStorage.getItem('ora.settings'));s.byzChurch='ukrainian';localStorage.setItem('ora.settings',JSON.stringify(s));});
 await page.goto(`${base}index.html?tab=liturgy&date=2026-04-03`);
 assert.match(await page.locator('.service-summary').innerText(),/No Divine Liturgy/);assert.equal(await page.locator('[data-reader="open"]').count(),0);
 await page.goto(`${base}index.html?tab=liturgy&date=2026-04-01`);
 assert.match(await page.locator('.service-summary').innerText(),/Presanctified/);
 await page.evaluate(async()=>{await navigator.serviceWorker.ready;if(!navigator.serviceWorker.controller)await new Promise(r=>navigator.serviceWorker.addEventListener('controllerchange',r,{once:true}));});
 await context.setOffline(true);
 await page.goto(`${base}index.html?tab=liturgy&date=2026-11-11`);
 await page.waitForFunction(()=>!document.querySelector('[data-reader="open"]').disabled);
 await ensureOffline();await page.locator('[data-reader="open"]').click();await page.waitForFunction(()=>document.querySelector('#reader-status')?.textContent==='Page 2 of 2');
 await page.locator('[data-reader="mode"]').click();await page.waitForFunction(()=>document.querySelector('#reader-text')?.textContent.includes('page two'));
  await page.locator('[data-reader="close"]').click();
  // In an unverified year, opening a private book is an explicit choice,
  // not an automatically appointed service or a source of dated hymns.
  await page.goto(`${base}index.html?tab=liturgy&rite=byz&date=2027-01-09`);
  assert.match(await page.locator('.service-summary').innerText(),/calendar unavailable/i);
  assert.equal(await page.locator('.liturgical-text').count(),0,'no book is automatically selected');
  const picker=page.locator('.manual-service-books');
  await picker.locator('summary').click();
  assert.match(await picker.innerText(),/does not identify the appointed service/);
  await picker.locator('[data-act="manualBook"][data-v="chrysostom"]').click();
  assert.equal(await page.locator('.liturgical-text').getAttribute('data-text-id'),'chrysostom');
  assert.equal(await page.locator('.liturgical-text').getAttribute('data-manual-book'),'true');
  assert.equal(await page.locator('.byz-daily-propers').count(),0);
  await page.waitForFunction(()=>!document.querySelector('[data-reader="open"]').disabled);
  await ensureOffline();await page.locator('[data-reader="open"]').click();
  await page.waitForFunction(()=>document.querySelector('#reader-status')?.textContent==='Page 2 of 2');
  await page.locator('[data-reader="close"]').click();
  await page.locator('[data-act="next"]').click();
  assert.equal(await page.locator('.liturgical-text').count(),0,'manual choice cannot appoint the next date');
  await page.evaluate(()=>{const s=JSON.parse(localStorage.getItem('ora.settings'));s.byzChurch='melkite';localStorage.setItem('ora.settings',JSON.stringify(s));});
  await page.goto(`${base}index.html?tab=liturgy&rite=byz&date=2027-01-09`);
  await page.locator('.manual-service-books summary').click();
  await page.locator('.manual-service-books [data-v="basil"]').click();
  assert.equal(await page.locator('.liturgical-text').getAttribute('data-text-id'),'melkite-basil','manual selection stays in the chosen church');
  await page.waitForFunction(()=>!document.querySelector('[data-reader="open"]').disabled);
  assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth),false,'manual book choices fit phone');
  await context.setOffline(false);
  await page.evaluate(()=>{const s=JSON.parse(localStorage.getItem('ora.settings'));s.byzChurch='ukrainian';localStorage.setItem('ora.settings',JSON.stringify(s));});
  await page.goto(`${base}index.html?tab=liturgy&rite=byz&date=2026-11-11`);
  await page.waitForFunction(()=>!document.querySelector('[data-reader="open"]').disabled);
 await ensureOffline();page.once('dialog',d=>d.accept());await page.locator('[data-reader="remove"]').click();
 await page.waitForFunction(()=>document.querySelector('[data-reader="open"]').disabled);
 assert.equal(await page.evaluate(async()=>!!await LiturgyReader.get('basil')),true,'removal leaves the other service book intact');
 // The Roman readings disclosure follows the same async private preview.
 // Use a synthetic two-page Missal, then clean up only that fixture.
 await page.goto(`${base}index.html?tab=liturgy&rite=roman&date=2026-12-25`);
 await page.getByRole('button',{name:'Roman Mass',exact:true}).click();
 await ensureOffline();
 await page.locator('#liturgical-file').setInputFiles({name:'inline-press-test.pdf',mimeType:'application/pdf',buffer:pdf()});
 await page.waitForFunction(()=>document.querySelector('.reader-inline-text')?.textContent.includes('page one'));
 await page.evaluate(()=>LiturgyReader.bookmark('roman',2));
 await holdPreviewOnReload(page);await page.reload();
 await page.waitForFunction(()=>window.oraTestPreviewBlocked===true);
 await ensureOffline();
 const before=await page.evaluate(async()=>{const r=await LiturgyReader.get('roman');return {page:r.page,bytes:Array.from(new Uint8Array(r.bytes))}});
 await openReadingsWhilePreviewFinishes(page);
 const inline=page.locator('[data-inline-mass-readings="2026-12-25"]');
 await inline.getByRole('button',{name:'Mass at Dawn',exact:true}).click();
 await inline.getByText('Luke 2:15-20',{exact:true}).waitFor();
 assert.deepEqual(await page.evaluate(async()=>{const r=await LiturgyReader.get('roman');return {page:r.page,bytes:Array.from(new Uint8Array(r.bytes))}}),before);
 await ensureOffline();page.once('dialog',d=>d.accept());await page.locator('[data-reader="remove"]').click();
 await page.waitForFunction(async()=>!(await LiturgyReader.get('roman')));
 assert.deepEqual(requests,[],'private documents generate no upload requests');page.off('request',watch);
 console.log('Private PDF: validation, canvas, text, bookmarks, slots, deletion, offline and no uploads passed.');
};
