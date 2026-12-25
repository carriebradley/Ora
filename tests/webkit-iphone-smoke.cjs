'use strict';
const openSavedOfficeInMore=require('./open-saved-office.cjs');
const {holdPreviewOnReload,openWhilePreviewFinishes,openReadingsWhilePreviewFinishes}=require('./saved-book-preview-press.cjs');
// WebKit on Linux, with iPhone viewport/touch emulation. This is NOT iOS Safari
// and cannot certify installed-PWA storage retention across OS updates.
// Playwright WebKit ephemeral contexts cannot persist File/Blob in IndexedDB:
// https://github.com/microsoft/playwright/issues/42795
// Use a persistent context to match a regular Safari session.
const {webkit,devices}=require('playwright');
const assert=require('node:assert/strict');
const path=require('node:path');
const fs=require('node:fs');
const os=require('node:os');
const {spawn}=require('node:child_process');
const {once}=require('node:events');
const {createInterface}=require('node:readline');
const {epub}=require('./epub-reader-browser.cjs');
const {waitForAsyncBrowserState}=require('./wait-for-async-browser-state.cjs');
const out=process.env.ORA_WEBKIT_ARTIFACT_DIR||'/tmp/ora-webkit-audit';
fs.mkdirSync(out,{recursive:true});

async function checkBlockedMassPlayer(browser,base){
 const context=await browser.newContext({...devices['iPhone 13'],serviceWorkers:'block'});
 const date='2030-02-03';
 const track='987654321';
 const official='https://bible.usccb.org/podcasts/audio/daily-mass-reading-podcast-february-3-2030';
 try{
  await context.route('**/*',route=>{
   const url=route.request().url();
   if(url===base+'readings.json')return route.fulfill({json:{
    [date]:{title:'Synthetic Mass',audio:track,sections:[
     {label:'Gospel',cite:'Fixture 3:1',text:'Synthetic passage stays available.'}
    ]}
   }});
   if(url===official)return route.fulfill({contentType:'text/html',body:'<p>Synthetic official recording page</p>'});
   return url.startsWith(base)?route.continue():route.abort();
  });
  const page=await context.newPage();
  const playerFailed=page.waitForEvent('requestfailed',{
   predicate:request=>request.url().startsWith('https://w.soundcloud.com/player/')&&
    request.url().includes('tracks%2F'+track)
  });
  await page.goto(base+'index.html?tab=readings&rite=roman&date='+date);
  await playerFailed;
  const passage=page.getByText('Synthetic passage stays available.',{exact:true});
  await passage.waitFor();
  const fallback=page.getByRole('link',{name:'Open official recording',exact:true});
  assert.equal(await fallback.getAttribute('href'),official);
  const [popup]=await Promise.all([page.waitForEvent('popup'),fallback.click()]);
  await popup.getByText('Synthetic official recording page',{exact:true}).waitFor();
  await popup.close();
  assert.equal(await passage.isVisible(),true,'closing the fallback leaves the original readings usable');
  assert.equal(await page.getByText('Loading readings…',{exact:true}).count(),0);
 }finally{
  await context.close();
 }
}

function pdf(){
 const objects=['<< /Type /Catalog /Pages 2 0 R >>',
  '<< /Type /Pages /Kids [3 0 R 4 0 R] /Count 2 >>',
  '<< /Type /Page /Parent 2 0 R /MediaBox [0 0 300 400] /Resources << /Font << /F1 5 0 R >> >> /Contents 6 0 R >>',
  '<< /Type /Page /Parent 2 0 R /MediaBox [0 0 300 400] /Resources << /Font << /F1 5 0 R >> >> /Contents 7 0 R >>',
  '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>'];
 for(const phrase of ['Ora WebKit fixture page one','Ora WebKit fixture page two']){
  const stream='BT /F1 14 Tf 20 350 Td ('+phrase+') Tj ET';
  objects.push('<< /Length '+stream.length+' >>\nstream\n'+stream+'\nendstream');
 }
 let data='%PDF-1.4\n';const offsets=[0];
 for(const [i,object] of objects.entries()){
  offsets.push(Buffer.byteLength(data));
  data+=(i+1)+' 0 obj\n'+object+'\nendobj\n';
 }
 const start=Buffer.byteLength(data);
 data+='xref\n0 8\n0000000000 65535 f \n'+
   offsets.slice(1).map(i=>String(i).padStart(10,'0')+' 00000 n \n').join('')+
   'trailer\n<< /Size 8 /Root 1 0 R >>\nstartxref\n'+start+'\n%%EOF\n';
 return Buffer.from(data);
}

(async()=>{
 const profile=fs.mkdtempSync(path.join(os.tmpdir(),'ora-webkit-profile-'));
 let context,page,origin,originClosed,offlineBrowser;
 try{
  let base=process.env.ORA_BASE_URL;
  if(!base){
   origin=spawn('python3',['-u','-m','http.server','0','--bind','127.0.0.1'],{
    cwd:path.resolve(__dirname,'..'),stdio:['ignore','pipe','ignore']
   });
   originClosed=new Promise(resolve=>origin.once('close',resolve));
   await once(origin,'spawn');
   const output=createInterface({input:origin.stdout});
   try{
    const [line]=await once(output,'line',{signal:AbortSignal.timeout(8000)});
    const port=line.match(/\bport (\d+)\b/)?.[1];
    assert.ok(port,`Cannot determine the local Ora port from ${line}`);
    base=`http://127.0.0.1:${port}/`;
   }finally{
    output.close();
   }
  }
  context=await webkit.launchPersistentContext(profile,{...devices['iPhone 13'],viewport:{width:390,height:844},serviceWorkers:'allow',headless:true});
  page=context.pages()[0]||await context.newPage();
  const pageErrors=[];
  page.on('pageerror',error=>{
   // The smoke deliberately aborts all external requests and navigates while
   // local fetches are pending. WebKit reports these cancellations as page
   // errors, unlike a true exception from Ora's JavaScript.
   if(/due to access control checks\.$/.test(error.message))return;
   pageErrors.push(error.message);
  });
  page.on('console',message=>{if(message.type()==='error')console.error('WEBKIT_CONSOLE_ERROR',message.text());});
  // No external requests should be needed to operate local saved books.
  await context.route(url=>!url.href.startsWith(base),route=>route.abort());
  for(const tab of ['today','pray','readings','liturgy','calendar','more']){
   await page.goto(base+'index.html?tab='+tab+'&rite=byz&date=2026-11-21',{waitUntil:'domcontentloaded'});
   await page.locator('#app .tab-heading h1').waitFor();
   assert.ok((await page.locator('#app').innerText()).length>50,'WebKit '+tab+' must not be blank');
   assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth),false,
     'iPhone-size WebKit '+tab+' must not scroll horizontally');
  }
  await page.evaluate(()=>{
   const s=JSON.parse(localStorage.getItem('ora.settings')||'{}');
   s.theme='dark';s.readingSize='large';s.byzChurch='ukrainian';
   localStorage.setItem('ora.settings',JSON.stringify(s));
  });
  await page.setViewportSize({width:320,height:700});
  await page.reload();
  assert.equal(await page.evaluate(()=>document.documentElement.style.getPropertyValue('--reading-scale').trim()),'1.18');
  assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth),false,
   '320px, large text and dark mode must not overflow');
  await page.setViewportSize({width:390,height:844});
  await page.goto(base+'index.html?tab=today&date=2026-11-21');
  {
   const trigger=page.locator('#hdr [data-act="datepick"]');
   const picker=page.getByRole('dialog',{name:'Choose date',exact:true});
   const input=picker.getByLabel('Date',{exact:true});
   assert.equal(await trigger.getAttribute('aria-label'),'Choose date, '+await trigger.locator('b').innerText());
   await trigger.click();
   await input.fill('2026-11-23');
   await picker.getByRole('button',{name:'Cancel',exact:true}).click();
   await picker.waitFor({state:'hidden'});
   await page.waitForFunction(()=>document.activeElement?.matches('#hdr [data-act="datepick"]'));
   assert.equal(await page.locator('#dp').inputValue(),'2026-11-21');
   await trigger.click();
   await input.fill('2026-11-22');
   await picker.getByRole('button',{name:'Go to date',exact:true}).click();
   await picker.waitFor({state:'hidden'});
   await page.waitForFunction(()=>document.activeElement?.matches('#hdr [data-act="datepick"]'));
   assert.equal(await page.locator('#dp').inputValue(),'2026-11-22');
   assert.equal(await trigger.getAttribute('aria-label'),'Choose date, '+await trigger.locator('b').innerText());
  }
  const kateriFormulary='https://www.usccb.org/resources/st-kateri-tekakwitha-expanded-formulary-ENG.pdf';
  const kateriCitations=new Map([
   ['07-14.json',{firstReading:'Exodus 3:1-6, 9-12',psalm:'Psalm 103:1b-2, 3-4, 6-7',gospel:'Matthew 11:25-27'}],
   ['07-15.json',{firstReading:'Exodus 3:13-20',psalm:'Psalm 105:1 and 5, 8-9, 24-25, 26-27',gospel:'Matthew 11:28-30'}]
  ]);
  const citationRoute=/^https:\/\/cpbjr\.github\.io\/catholic-readings-api\/readings\/2027\/07-1[45]\.json$/;
  await page.route(citationRoute,route=>route.fulfill({
   json:{readings:kateriCitations.get(route.request().url().split('/').at(-1))},headers:{'access-control-allow-origin':'*'}
  }));
  try{
   await page.goto(base+'index.html?tab=liturgy&rite=roman&date=2027-07-14');
   await page.getByRole('button',{name:'Roman Mass',exact:true}).click();
   const propers=page.getByRole('link',{name:'Official Mass propers (USCCB PDF)',exact:true});
   assert.equal(await propers.getAttribute('href'),kateriFormulary);
   assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth),false);
   const inline=page.locator('.mass-inline-readings');
   await inline.locator('summary').click();
   await inline.getByText('Exodus 3:1-6, 9-12',{exact:true}).waitFor();
   assert.equal(await inline.getByRole('link',{name:'USCCB page',exact:true}).getAttribute('href'),'https://bible.usccb.org/bible/readings/071427.cfm');
   await page.getByRole('button',{name:'Open the Ordinary of Mass',exact:true}).click();
   await page.getByText(/No Missal is saved here/).waitFor();
   assert.equal(await propers.isVisible(),true);
   await page.getByRole('button',{name:'Next day'}).click();
   assert.equal(await propers.count(),0,'Bonaventure does not inherit the Kateri formulary');
   await inline.locator('summary').click();
   await inline.getByText('Exodus 3:13-20',{exact:true}).waitFor();
   assert.equal(await inline.getByRole('link',{name:'USCCB page',exact:true}).getAttribute('href'),'https://bible.usccb.org/bible/readings/071527.cfm');
   await page.getByRole('button',{name:'Previous day'}).click();
   assert.equal(await propers.isVisible(),true);
   await page.getByRole('button',{name:'Divine Liturgy',exact:true}).click();
   assert.equal(await propers.count(),0,'the Roman formulary does not appear on Divine Liturgy');
  }finally{await page.unroute(citationRoute);}
  await page.goto(base+'index.html?tab=liturgy&rite=byz&date=2026-11-11');
  const saved=page.locator('.liturgical-text[data-text-id="chrysostom"]');
  await saved.waitFor();
  await saved.locator('.reader-offline summary').click();
  await page.locator('#liturgical-file').setInputFiles({
   name:'webkit-private-test.pdf',mimeType:'application/pdf',buffer:pdf()
  });
  await page.waitForFunction(()=>document.querySelector('[data-reader="open"]')?.disabled===false,
   null,{timeout:12000}).catch(async error=>{
    const detail=await page.evaluate(async()=>{
     const element=document.querySelector('.liturgical-text');
     let saved=null;
     try{
      const record=await LiturgyReader.get('chrysostom');
      saved=record?{name:record.name,size:record.size,page:record.page}:null;
     }catch(e){saved={error:e.message};}
     return {status:element?.querySelector('.reader-status')?.textContent,
      fileValue:element?.querySelector('#liturgical-file')?.value,
      fileDisabled:element?.querySelector('#liturgical-file')?.disabled,
      buttonDisabled:element?.querySelector('[data-reader="open"]')?.disabled,
      storage:saved};
    });
    console.error('WEBKIT_PDF_SAVE_DIAGNOSTICS',JSON.stringify(detail));
    throw error;
   });
  await page.evaluate(async()=>LiturgyReader.bookmark('chrysostom',2));
  await holdPreviewOnReload(page);
  await page.reload();
  await page.waitForFunction(()=>document.querySelector('[data-reader="open"]')?.disabled===false);
  let first=await page.evaluate(async()=>{
   const book=await LiturgyReader.get('chrysostom');
   return {page:book?.page,pages:book?.pages,name:book?.name,bytes:book?.blob?.size};
  });
  assert.equal(first.page,2,'WebKit must persist the PDF bookmark after reload');
  assert.equal(first.pages,2);
  assert.ok(first.bytes>100);
  // Capture the exact PDF.js text-extraction failure without changing Ora.
  await page.evaluate(()=>{
   const previous=LiturgyReader.load;
   LiturgyReader.load=async function(...args){
    const doc=await previous.apply(this,args);
    const original=doc.getPage.bind(doc);
    doc.getPage=async function(...params){
     const pdfPage=await original(...params);
     const text=pdfPage.getTextContent.bind(pdfPage);
     pdfPage.getTextContent=async function(...params2){
      try{return await text(...params2);}
      catch(e){console.error('ORA_WEBKIT_GET_TEXT_CONTENT_ERROR',String(e?.name),String(e?.message),String(e?.stack));throw e;}
     };
     return pdfPage;
    };
    return doc;
   };
  });
  await openWhilePreviewFinishes(page);
  await page.locator('[data-reader="mode"]').click();
  await page.waitForFunction(()=>document.querySelector('#reader-text')?.textContent.includes('page two'),
   null,{timeout:9000}).catch(async error=>{
    const detail=await page.evaluate(()=>({
     status:document.querySelector('#reader-status')?.textContent,
     text:document.querySelector('#reader-text')?.textContent?.slice(0,600),
     textHidden:document.querySelector('#reader-text')?.hidden,
     canvasHidden:document.querySelector('#reader-page')?.hidden,
     modeText:document.querySelector('[data-reader="mode"]')?.textContent,
     currentPage:document.querySelector('#reader-number')?.value
    }));
    console.error('WEBKIT_PDF_TEXTVIEW_DIAGNOSTICS',JSON.stringify(detail));
    throw error;
   });
  // Turning a PDF page through the reader must update the bookmark offline.
  const pdfReader=page.locator('#liturgical-reader');
  await context.setOffline(true);
  try{
   await pdfReader.getByRole('button',{name:'Previous page'}).click();
   await pdfReader.locator('#reader-text').filter({hasText:'Ora WebKit fixture page one'}).waitFor();
   await waitForAsyncBrowserState(page,async()=> (await LiturgyReader.get('chrysostom'))?.page===1,undefined,{description:'WebKit PDF bookmark'});
   await pdfReader.getByRole('button',{name:'Close'}).click();
  }finally{
   await context.setOffline(false);
  }
  // A second book must not overwrite the first book's IndexedDB record.
  await page.evaluate(async data=>{
   const bytes=Uint8Array.from(data);
   const file=new File([bytes],'webkit-private-test.epub',{type:'application/epub+zip'});
   await LiturgyReader.save('basil',file);
   await LiturgyReader.bookmark('basil',2);
  },Array.from(epub()));
  await context.setOffline(true);
  const offline=await page.evaluate(async()=>{
   const pdf=await LiturgyReader.get('chrysostom');
   const epub=await LiturgyReader.get('basil');
   return {pdf:pdf&&{page:pdf.page,bytes:pdf.blob.size},epub:epub&&{
    page:epub.page,bytes:epub.blob.size,format:epub.format}};
  });
  assert.equal(offline.pdf.page,1,'WebKit offline PDF bookmark survives closing the reader');
  assert.equal(offline.epub.page,2,'WebKit offline EPUB bookmark');
  assert.equal(offline.epub.format,'epub');
  await context.setOffline(false);
  await page.reload();
  const restored=await page.evaluate(async()=>{
   const rec=await LiturgyReader.get('basil');
   const book=await LiturgyReader.load(rec.blob,rec.format);
   const text=book.sections.map(s=>s.blocks.map(b=>b.text).join(' ')).join(' ');
   const n=book.numPages;
   await book.destroy();
   return {page:rec.page,n,hasPrayer:/Thanksgiving|communion/i.test(text),
    stillHasPdf:!!await LiturgyReader.get('chrysostom')};
  });
  assert.equal(restored.page,2,'WebKit EPUB bookmark persists across reload');
  assert.ok(restored.n>=2,'WebKit EPUB sections parse');
  assert.equal(restored.hasPrayer,true,'WebKit EPUB text remains readable');
  assert.equal(restored.stillHasPdf,true,'WebKit book slots are isolated');
  const officeUrl=base+'index.html?tab=pray&rite=roman&kind=morning&date=2027-01-11';
  await page.goto(officeUrl);
  const office=page.getByRole('region',{name:'Private Office book'});
  const officeSummary=office.locator('summary').filter({hasText:'Saved Liturgy of the Hours book'});
  assert.equal(await page.locator('.roman-daytime-access, .office-readings-text').count(),0);
  assert.equal(await office.count(),0,'Lauds has no saved book controls');
  await openSavedOfficeInMore(page);
  assert.equal(await officeSummary.isVisible(),true,'More exposes the saved Office book');
  assert.equal(await page.locator('[data-text-id="roman-office"]').count(),1);
  await officeSummary.click();
  assert.match(await office.innerText(),/opens at your last saved place/);
  const openOffice=office.getByRole('button',{name:'Resume saved Office book'});
  assert.equal(await openOffice.isDisabled(),true);
  const bookWrites=[];
  const watchBookWrites=request=>{if(['POST','PUT','PATCH','DELETE'].includes(request.method()))bookWrites.push(request.url());};
  page.on('request',watchBookWrites);
  await office.getByLabel('Choose a PDF or EPUB').setInputFiles({
   name:'webkit-office-test.epub',mimeType:'application/epub+zip',buffer:epub(false,false,{office:true})
  });
  await office.getByRole('status').filter({hasText:'webkit-office-test.epub'}).waitFor();
  await openOffice.click();
  const reader=page.locator('#liturgical-reader');
  const section=reader.locator('#reader-section');
  await section.locator('option').last().waitFor({state:'attached'});
  await reader.getByLabel('Find a prayer or section').fill('Midday Prayer');
  await reader.getByText('1 matching sections',{exact:true}).waitFor();
  assert.match(await section.locator('option').innerText(),/Monday Week I · Midday Prayer/);
  await section.selectOption('2');
  const middayText=reader.getByText('Fictional concluding prayer.',{exact:true});
  await middayText.waitFor();
  await waitForAsyncBrowserState(page,async()=> (await LiturgyReader.get('roman-office'))?.page===2,undefined,{description:'WebKit Office bookmark'});
  await reader.getByRole('button',{name:'Close'}).click();
  await page.reload();
  await openSavedOfficeInMore(page);
  await officeSummary.click();
  await office.getByRole('status').filter({hasText:'webkit-office-test.epub'}).waitFor();
  await context.setOffline(true);
  try{
   await openOffice.click();
   await middayText.waitFor({timeout:8000}).catch(async error=>{
    const detail=await page.evaluate(async()=>{
     const saved=await LiturgyReader.get('roman-office');
     return {bookmark:saved?.page,bytes:saved?.bytes?.byteLength,title:document.querySelector('#reader-title')?.textContent,
      status:document.querySelector('#reader-status')?.textContent,
      readerPage:document.querySelector('#reader-number')?.value};
    });
    console.error('WEBKIT_OFFICE_OFFLINE_DIAGNOSTICS',JSON.stringify(detail));
    throw error;
   });
   assert.match(await reader.getByRole('heading',{level:2}).innerText(),/Liturgy of the Hours/);
   assert.deepEqual(await reader.locator('#reader-text :is(h3,h4)').allTextContents(),[
    'Monday Week I · Midday Prayer','Opening','Hymn','Psalmody','Short Reading','Response','Concluding Prayer','Acclamation'
   ]);
   for(const [width,height] of [[390,844],[820,1180]]){
    await page.setViewportSize({width,height});
    assert.equal(await reader.evaluate(el=>el.scrollWidth>el.clientWidth),false,`Saved Office book fits ${width}px`);
   }
   await reader.getByRole('button',{name:'Close'}).click();
   await page.waitForFunction(()=>document.activeElement?.matches('[data-text-id="roman-office"] [data-reader="open"]'));
   await page.setViewportSize({width:390,height:844});
   for(const kind of ['evening','night']){
    await page.locator('#nav [data-tab="pray"]').click();
    await page.locator(`[data-act="kind"][data-v="${kind}"]`).click();
    assert.equal(await page.locator('.roman-daytime-access, .office-readings-text').count(),0);
    assert.equal(await office.count(),0,kind+' has no saved Office controls in Pray');
    await openSavedOfficeInMore(page);
    assert.equal(await page.locator('[data-text-id="roman-office"]').count(),1,'More has one saved Office book entry');
    await officeSummary.click();
    await openOffice.click();
    await middayText.waitFor({timeout:8000});
    assert.equal(await section.inputValue(),'2',kind+' resumes the shared bookmark');
    await reader.getByRole('button',{name:'Close'}).click();
   }
   const otherBooks=await page.evaluate(async()=>[
    (await LiturgyReader.get('chrysostom'))?.name,
    (await LiturgyReader.get('basil'))?.name
   ]);
   assert.deepEqual(otherBooks,['webkit-private-test.pdf','webkit-private-test.epub']);
  }finally{
   await context.setOffline(false);
   page.off('request',watchBookWrites);
  }
  // Force the replacement transaction to abort after the browser stages its put.
  const beforeQuota=await page.evaluate(async()=>{
   const book=await LiturgyReader.get('roman-office');
   const put=IDBObjectStore.prototype.put;
   IDBObjectStore.prototype.put=function(record,...args){
    const request=put.call(this,record,...args);
    if(record?.id==='roman-office'&&record.name==='quota-replacement.epub'){
     const tx=this.transaction;
     request.addEventListener('success',()=>{
      Object.defineProperty(tx,'error',{value:new DOMException('Injected quota failure','QuotaExceededError')});
      tx.abort();
     },{once:true});
    }
    return request;
   };
   return {name:book.name,page:book.page,bytes:Array.from(new Uint8Array(book.bytes))};
  });
  const quotaOffice=page.getByRole('region',{name:'Private Office book'});
  if(!await quotaOffice.locator('details').first().evaluate(element=>element.open))
   await quotaOffice.locator('summary').click();
  page.once('dialog',dialog=>dialog.accept());
  await quotaOffice.getByLabel('Choose a PDF or EPUB').setInputFiles({
   name:'quota-replacement.epub',mimeType:'application/epub+zip',buffer:epub(false,false,{office:true})
  });
  await quotaOffice.getByRole('status').filter({hasText:'Device storage is full. Your previous text is unchanged.'}).waitFor();
  const afterQuota=await page.evaluate(async()=>{
   const book=await LiturgyReader.get('roman-office');
   return {name:book.name,page:book.page,bytes:Array.from(new Uint8Array(book.bytes))};
  });
  assert.equal(beforeQuota.page,2);
  assert.deepEqual(afterQuota,beforeQuota,'quota abort preserves the previous book bytes and bookmark');
  assert.deepEqual(bookWrites,[],'saving and reading the private Office EPUB makes no write requests');
  await page.goto(base+'index.html?tab=liturgy&rite=roman&date=2027-01-11');
  await page.getByRole('button',{name:'Roman Mass',exact:true}).click();
  const roman=page.locator('[data-text-id="roman"]'), romanManage=roman.locator('.reader-offline > summary');
  await romanManage.click();
  await roman.getByLabel('Choose a PDF or EPUB').setInputFiles({
   name:'webkit-roman-missal-fixture.pdf',mimeType:'application/pdf',buffer:pdf()
  });
  await roman.getByText(/webkit-roman-missal-fixture.pdf/).waitFor();
  await roman.getByRole('button',{name:'Open original book'}).click();
  const romanReader=page.locator('#liturgical-reader');
  await romanReader.getByRole('button',{name:'Next page'}).click();
  await waitForAsyncBrowserState(page,async()=> (await LiturgyReader.get('roman'))?.page===2,undefined,{description:'WebKit saved Roman Missal PDF bookmark'});
  await romanReader.getByRole('button',{name:'Close'}).click();
  await page.reload();
  await romanManage.click();
  await context.setOffline(true);
  try{
   const record=await page.evaluate(async()=>{const r=await LiturgyReader.get('roman');return {page:r?.page,size:r?.bytes?.byteLength};});
   assert.deepEqual(record,{page:2,size:pdf().length});
   await roman.getByRole('button',{name:'Open original book'}).click();
   const originalRomanPDF=romanReader.getByRole('link',{name:'Open original PDF'});
   await originalRomanPDF.waitFor();
   assert.match(await originalRomanPDF.getAttribute('href'),/^blob:/,'the original is offered without a rendering worker');
   await romanReader.getByRole('button',{name:'Close'}).click();
  }finally{await context.setOffline(false);}
  await holdPreviewOnReload(page);
  await page.goto(base+'index.html?tab=liturgy&rite=roman&date=2026-12-25');
  await page.getByRole('button',{name:'Roman Mass',exact:true}).click();
  await romanManage.click();
  await roman.getByText(/webkit-roman-missal-fixture.pdf/).waitFor();
  const savedMissal=()=>page.evaluate(async()=>{
   const book=await LiturgyReader.get('roman');
   return {name:book.name,page:book.page,bytes:Array.from(new Uint8Array(book.bytes))};
  });
  const beforeDawn=await savedMissal();
  await roman.evaluate(el=>{el.dataset.formSwitchCheck='saved-missal';});
  const inlineChristmas=page.locator('[data-inline-mass-readings="2026-12-25"]');
  await openReadingsWhilePreviewFinishes(page);
  await inlineChristmas.getByRole('button',{name:'Mass at Dawn',exact:true}).click();
  await inlineChristmas.getByText('Luke 2:15-20',{exact:true}).waitFor();
  assert.equal(await roman.getAttribute('data-form-switch-check'),'saved-missal');
  assert.deepEqual(await savedMissal(),beforeDawn,'Dawn leaves the synthetic Missal and its page bookmark intact');
  await page.getByRole('button',{name:'Divine Liturgy',exact:true}).click();
  assert.equal(await page.getByRole('group',{name:'Christmas Mass form'}).count(),0);
  assert.deepEqual(pageErrors,[],'no uncaught app errors in WebKit');
  const playerBrowser=await webkit.launch();
  try{
   await checkBlockedMassPlayer(playerBrowser,base);
   console.log('Blocked Mass player leaves the dated official link and reading text usable');
  }finally{
   await playerBrowser.close();
  }
  if(origin){
   // A persistent Playwright WebKit context can lose Cache Storage entries.
   // Keep that context for the book tests and use a fresh one for the shell.
   // https://github.com/microsoft/playwright/issues/41618
   offlineBrowser=await webkit.launch();
   const offlineContext=await offlineBrowser.newContext(devices['iPhone 13']);
   await offlineContext.route(url=>!url.href.startsWith(base),route=>route.abort());
   page=await offlineContext.newPage();
   await page.goto(base);
   await page.waitForFunction(()=>Boolean(navigator.serviceWorker?.controller));
   assert.equal(await page.evaluate(async()=>Boolean(await caches.match('index.html'))),true,'Ora must cache its shell');
   await page.evaluate(async()=>{
    const data=await caches.open('ora-data-v1');
    await data.put('readings.json',new Response(JSON.stringify({
     '2026-12-25':{sections:[
      {label:'Reading I',cite:'Isaiah 52:7-10',text:'Cached Day reading fixture.'},
      {label:'Gospel',cite:'John 1:1-18',text:'Cached Day Gospel fixture.'}
     ]}
    }),{headers:{'content-type':'application/json'}}));
   });
   // Stop the fixture instead of using Playwright's offline flag, which can
   // reject WebKit navigation before the worker can serve the cached shell.
   // https://github.com/microsoft/playwright/issues/42775
   origin.kill();
   await originClosed;
   await assert.rejects(fetch(base,{cache:'no-store'}));
   const christmas=await page.goto(`${base}index.html?tab=readings&rite=roman&date=2026-12-25`);
   assert.equal(christmas?.status(),200,'Christmas opens from the installed shell with the origin stopped');
   await page.getByText('Cached Day reading fixture.',{exact:true}).waitFor();
   const christmasForms=page.getByRole('group',{name:'Christmas Mass form'});
   const day=christmasForms.getByRole('button',{name:'Mass during the Day'});
   const night=christmasForms.getByRole('button',{name:'Mass during the Night'});
   const dawn=christmasForms.getByRole('button',{name:'Mass at Dawn'});
   const source=page.getByRole('link',{name:'USCCB page',exact:true});
   assert.equal(await day.getAttribute('aria-pressed'),'true');
   assert.match(await source.getAttribute('href'),/122526-Day\.cfm$/);
   assert.equal(await page.locator('.readings-audio-player').count(),0,'cached Day citations do not borrow the Night player');
   await night.click();
   await page.getByText('Luke 2:1-14',{exact:true}).waitFor();
   assert.equal(await night.getAttribute('aria-pressed'),'true');
   assert.match(await source.getAttribute('href'),/122526-Night\.cfm$/);
   assert.match(await page.getByRole('link',{name:'Christmas Mass during the Night recording'}).getAttribute('href'),/december-25-2026-night$/);
   assert.equal(await page.getByText('Cached Day reading fixture.',{exact:true}).count(),0);
   await dawn.click();
   await page.getByText('Luke 2:15-20',{exact:true}).waitFor();
   assert.equal(await dawn.getAttribute('aria-pressed'),'true');
   assert.match(await source.getAttribute('href'),/122526-Dawn\.cfm$/);
   assert.match(await page.getByRole('link',{name:'Christmas Mass at Dawn recording'}).getAttribute('href'),/december-25-2026-dawn$/);
   assert.equal(await page.getByText('Luke 2:1-14',{exact:true}).count(),0);
   assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth),false,'Dawn readings and all three choices fit iPhone-width WebKit offline');
   await day.click();
   await page.getByText('Cached Day Gospel fixture.',{exact:true}).waitFor();
   assert.match(await source.getAttribute('href'),/122526-Day\.cfm$/);
   await page.getByRole('button',{name:'Previous day',exact:true}).click();
   await page.getByText('Luke 1:67-79',{exact:true}).waitFor();
   assert.match(await source.getAttribute('href'),/122426\.cfm$/);
   const eveForms=page.getByRole('group',{name:'December 24 Mass form'});
   await eveForms.getByRole('button',{name:'Christmas Vigil Mass'}).click();
   await page.getByText('Matthew 1:1-25 or Matthew 1:18-25',{exact:true}).waitFor();
   assert.match(await source.getAttribute('href'),/122526-Vigil\.cfm$/);
   await eveForms.getByRole('button',{name:'Mass in the Morning'}).click();
   await page.getByText('Luke 1:67-79',{exact:true}).waitFor();
   assert.match(await source.getAttribute('href'),/122426\.cfm$/);
   console.log('Dawn, Night, Day, and both December 24 forms switch independently at 390px with the origin stopped');
   // Sarum Mass of St. John the Evangelist: the Ecclus. xv Lesson is bundled, so a first visit with the origin stopped still shows it.
   const johnRequests=[];
   page.on('request',request=>{
    const url=new URL(request.url());
    if(url.hostname==='bible-api.com')johnRequests.push(decodeURIComponent(url.pathname));
   });
   const johnResponse=await page.goto(`${base}index.html?tab=readings&rite=sarum&date=2026-12-27`);
   assert.equal(johnResponse?.status(),200,'December 27 Sarum Mass opens from the cached shell');
   const johnLesson=page.locator('.sarum-bundled-scripture');
   await johnLesson.waitFor();
   assert.equal(await johnLesson.count(),1);
   const johnText=await johnLesson.innerText();
   assert.match(johnText,/^1\s*He that feareth God, will do good/);
   assert.match(johnText,/2a\s*And she will meet him as an honourable mother\.\s*3\s*With the bread of life/);
   assert.match(johnText,/6\s*She shall heap upon him a treasure of joy and gladness, and shall cause him to inherit an everlasting name\.$/);
   assert.doesNotMatch(johnText,/married of a virgin|Dominus Deus noster/);
   assert.equal(await johnLesson.locator('sup').count(),6);
   assert.equal(await page.getByText('Ecclus. xv. 1–6',{exact:true}).count(),1,'Warren’s citation is kept');
   assert.match(await page.getByText(/^Alternative text: Douay–Rheims, 1899 American Edition \(pinned\)/).innerText(),/2a, 3–6/);
   assert.equal(await page.locator('.asv[data-ref^="sirach"]').count(),0);
   assert.equal(await page.locator('.asv[data-ref="john 21:19-24"]').count(),1,'the Gospel is still its own lookup');
   await page.getByText('About this text',{exact:true}).click();
   assert.match(await page.locator('.srcd p').innerText(),/omits verse 2b[\s\S]*Dominus Deus noster[\s\S]*not Bible text/);
   assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth),false,'December 27 Lesson fits iPhone-width WebKit');
   assert.deepEqual(johnRequests.filter(p=>/^\/sirach/i.test(p)),[],'December 27 requests no Sirach text from the Scripture service');
   // Controls: the Latin Gate Mass keeps its live lookup, Ascension keeps May 6, and the neighbouring feast is unchanged.
   for(const [date,selector] of [['2026-05-06','.asv[data-ref="sirach 15:1-6"]'],['2026-12-26','.asv[data-ref="acts 6:8-10|acts 7:54-60"]']]){
    const response=await page.goto(`${base}index.html?tab=readings&rite=sarum&date=${date}`);
    assert.equal(response?.status(),200,`${date} Sarum Mass opens from the cached shell`);
    await page.locator(selector).waitFor({state:'attached'});
    assert.equal(await page.locator('.sarum-bundled-scripture[data-bundled-ref="sirach 15:1-6"]').count(),0,`${date} has no bundled Lesson`);
   }
   await page.goto(`${base}index.html?tab=readings&rite=sarum&date=2027-05-06`);
   await page.getByText('Mass: Ascension Day',{exact:true}).waitFor();
   assert.equal(await page.locator('.sarum-bundled-scripture').count(),0,'Ascension keeps May 6 in 2027');
   console.log('Sarum December 27 shows the bundled Ecclus. xv Lesson offline on first visit; May 6, Ascension and the St. Stephen Lesson are unchanged');
   // Sarum Masses of St. Stephen: the Matthew xxiii. 34–39 Gospel is bundled, so a first visit with the origin stopped still shows it.
   const stephenRequests=[];
   page.on('request',request=>{
    const url=new URL(request.url());
    if(url.hostname==='bible-api.com')stephenRequests.push(decodeURIComponent(url.pathname));
   });
   for(const date of ['2026-12-26','2027-08-03']){
    const response=await page.goto(`${base}index.html?tab=readings&rite=sarum&date=${date}`);
    assert.equal(response?.status(),200,`${date} Sarum Mass opens from the cached shell`);
    const gospel=page.locator('.sarum-bundled-scripture[data-bundled-ref="matthew 23:34-39"]');
    await gospel.waitFor();
    assert.equal(await gospel.count(),1);
    const text=await gospel.innerText();
    assert.match(text,/^34\s*Therefore behold I send to you prophets/);
    assert.match(text,/38\s*Behold, your house shall be left to you, desolate\./);
    assert.doesNotMatch(text,/you house/);
    assert.match(text,/39\s*For I say to you, you shall not see me henceforth till you say: Blessed is he that cometh in the name of the Lord\.$/);
    assert.equal(await gospel.locator('sup').count(),6);
    assert.equal(await page.getByText('Douay-Rheims (1899 American Edition), public domain. Bundled with Ora; no connection needed.',{exact:true}).count(),1);
    assert.equal(await page.locator('.asv[data-ref^="matthew"]').count(),0);
    assert.equal(await page.locator('.asv[data-ref="acts 6:8-10|acts 7:54-60"]').count(),1,'the Acts reading is still its own lookup');
    await page.getByText('About this text',{exact:true}).click();
    assert.match(await page.locator('.srcd p').innerText(),/Ecce ego mitto[\s\S]*Benedictus qui venit in nomine Domini/);
    assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth),false,`${date} Gospel fits iPhone-width WebKit`);
   }
   // Adjacent controls keep their live Douay lookups instead of borrowing the bundle.
   for(const [date,ref] of [['2026-12-27','john 21:19-24'],['2027-08-02','luke 19:12-28']]){
    const response=await page.goto(`${base}index.html?tab=readings&rite=sarum&date=${date}`);
    assert.equal(response?.status(),200,`${date} Sarum Mass opens from the cached shell`);
    await page.locator(`.asv[data-ref="${ref}"]`).waitFor({state:'attached'});
    assert.equal(await page.locator('.sarum-bundled-scripture[data-bundled-ref="matthew 23:34-39"]').count(),0,`${date} has no bundled Stephen Gospel`);
   }
   assert.equal(stephenRequests.some(p=>/matthew 23/i.test(p)),false,'neither Stephen date requests Matthew 23 from the Scripture service');
   console.log('Sarum Masses of St. Stephen show the bundled Matthew 23:34–39 Gospel offline on first visit; adjacent days keep their live lookups');
   const redemptionRequests=[];
   page.on('request',request=>{
    const url=new URL(request.url());
    if(url.hostname==='bible-api.com' && /^\/Revelation [45]:/i.test(decodeURIComponent(url.pathname)))
     redemptionRequests.push(request.url());
   });
   const redemption=page.locator('#st0 .psalm').filter({has:page.getByText('Canticle · Revelation 4:11; 5:9–10, 12',{exact:true})});
   for(const date of ['2026-12-22','2027-01-05','2027-01-12','2027-04-20']){
    const response=await page.goto(`${base}index.html?tab=pray&rite=roman&date=${date}&kind=evening`);
    assert.equal(response?.status(),200,`${date} Vespers opens from the cached shell`);
    await redemption.getByText('Douay–Rheims (1899 American Edition)',{exact:true}).waitFor();
    const stanzas=await redemption.locator(':scope > p').allTextContents();
    assert.equal(stanzas.length,6);
    assert.match(stanzas[0],/^Thou art worthy, O Lord our God/);
    assert.match(stanzas[2],/^Thou art worthy, O Lord, to take the book/);
    assert.match(stanzas[4],/we shall reign on the earth\.$/);
    assert.match(stanzas[5],/^The Lamb that was slain.*glory, and benediction\.$/);
    assert.equal(await redemption.locator('[data-ref]').count(),0);
   }
   await page.getByRole('button',{name:'Lauds',exact:true}).click();
   assert.equal(await page.locator('#dp').inputValue(),'2027-04-20');
   assert.equal(await redemption.count(),0);
   const azariah=page.locator('#st0 .psalm').filter({has:page.getByText('Canticle · Daniel 3:26–27, 29, 34–41',{exact:true})});
   await azariah.getByText('Douay–Rheims (1899 American Edition)',{exact:true}).waitFor();
   assert.equal(await azariah.locator(':scope > p').count(),11);
   assert.equal(await azariah.locator('[data-ref]').count(),0);
   assert.deepEqual(redemptionRequests,[],'Vespers does not request Revelation 4–5 from the Scripture service');
   console.log('December 22, January 5, January 12, and April 20 Tuesday Vespers render the complete Redemption hymn from the cached shell without fetching it');
   const jeremiahRequests=[];
   const judithRequests=[];
   page.on('request',request=>{
    const url=new URL(request.url());
    if(url.hostname==='bible-api.com' && /^\/(?:Jeremias|Jeremiah) 31:/i.test(decodeURIComponent(url.pathname)))
     jeremiahRequests.push(request.url());
    if(url.hostname==='bible-api.com' && /^\/Judith 16:/i.test(decodeURIComponent(url.pathname)))
     judithRequests.push(request.url());
   });
   const jeremiahLaudsResponse=await page.goto(`${base}index.html?tab=pray&rite=roman&date=2027-01-14&kind=morning`);
   assert.equal(jeremiahLaudsResponse?.status(),200,'January 14 Lauds opens from the cached shell');
   const jeremiahCanticle=page.locator('#st0 .psalm').filter({has:page.getByText('Canticle · Jeremiah 31:10–14',{exact:true})});
   await jeremiahCanticle.getByText('Douay–Rheims (1899 American Edition)',{exact:true}).waitFor();
   const verses=await jeremiahCanticle.locator(':scope > p').allTextContents();
   assert.equal(verses.length,5);
   assert.match(verses[0],/^Hear the word of the Lord, O ye nations/);
   assert.match(verses.at(-1),/my people shall be filled with my good things, saith the Lord\.$/);
   assert.equal(await jeremiahCanticle.locator('[data-ref]').count(),0);
   await page.getByRole('button',{name:'Previous day'}).click();
   assert.equal(await page.locator('#dp').inputValue(),'2027-01-13');
   assert.equal(await jeremiahCanticle.count(),0);
   const judith=page.locator('#st0 .psalm').filter({has:page.getByText('Canticle · Judith 16:2–3a, 13–15',{exact:true})});
   await judith.getByText('Douay–Rheims (1899 American Edition) · Judith 16:2, 15–19',{exact:true}).waitFor();
   const judithVerses=await judith.locator(':scope > p').allTextContents();
   assert.equal(judithVerses.length,6);
   assert.match(judithVerses[0],/^Begin ye to the Lord with timbrels/);
   assert.match(judithVerses[1],/^Let us sing a hymn/);
   assert.match(judithVerses.at(-1),/^But they that fear thee/);
   assert.equal(await judith.locator('[data-ref]').count(),0);
   assert.deepEqual(judithRequests,[],'Lauds does not request either Judith 16 segment from the Scripture service');
   assert.deepEqual(jeremiahRequests,[],'Lauds does not request Jeremiah 31 from the Scripture service');
   console.log('January 14 Roman Lauds renders all five Jeremiah verses from the cached shell without fetching them');
   const tobitRequests=[];
   page.on('request',request=>{
    const url=new URL(request.url());
    if(url.hostname==='bible-api.com' && /^\/(?:Tobit|Tobias) 13:/i.test(decodeURIComponent(url.pathname)))
     tobitRequests.push(request.url());
   });
   for (const [iso,officeRef,ref,count] of [
    ['2027-01-12','Tobit 13:1–8','Tobit 13:1b–8',8],
    ['2027-02-05','Tobit 13:8–11, 13–15','Tobit 13:8–11, 13–15',7]
   ]){
    const response=await page.goto(`${base}index.html?tab=pray&rite=roman&date=${iso}&kind=morning`);
    assert.equal(response?.status(),200,iso);
    const tobit=page.locator('#st0 .psalm').filter({has:page.getByText('Canticle · '+officeRef,{exact:true})});
    await tobit.getByText('D. C. Simpson (1913 historical translation) · '+ref,{exact:true}).waitFor();
    assert.equal(await tobit.locator(':scope > p').count(),count,iso);
    assert.equal(await tobit.locator('[data-ref]').count(),0,iso);
    assert.equal(await page.locator('#st0 .roman-psalmody-credit').textContent(),'Psalms · Douay–Rheims');
   }
   assert.deepEqual(tobitRequests,[],'Lauds does not request Tobit from the Scripture service');
   const isaiah26Requests=[];
   page.on('request',request=>{
    const url=new URL(request.url());
    if(url.hostname==='bible-api.com' && /^\/Isaiah 26:/i.test(decodeURIComponent(url.pathname)))
     isaiah26Requests.push(request.url());
   });
   const isaiah26Response=await page.goto(`${base}index.html?tab=pray&rite=roman&date=2027-01-26&kind=morning`);
   assert.equal(isaiah26Response?.status(),200,'January 26 Lauds opens from the cached shell');
   const isaiah26=page.locator('#st0 .psalm').filter({has:page.getByText('Canticle · Isaiah 26:1–4, 7–9, 12',{exact:true})});
   await isaiah26.getByText('Douay–Rheims (1899 American Edition) · Isaiah 26:1b–4, 7–9, 12',{exact:true}).waitFor();
   const isaiah26Verses=await isaiah26.locator(':scope > p').allTextContents();
   assert.equal(isaiah26Verses.length,8);
   assert.match(isaiah26Verses[0],/^Sion the city of our strength/);
   assert.match(isaiah26Verses.at(-1),/^Lord, thou wilt give us peace/);
   assert.equal(await isaiah26.locator('[data-ref]').count(),0);
   assert.deepEqual(isaiah26Requests,[],'Lauds does not request Isaiah 26');
   const lamentRequests=[];
   page.on('request',request=>{
    const url=new URL(request.url());
    if(url.hostname==='bible-api.com' && /^\/(?:Jeremias|Jeremiah) 14:/i.test(decodeURIComponent(url.pathname)))
     lamentRequests.push(request.url());
   });
   const lamentResponse=await page.goto(`${base}index.html?tab=pray&rite=roman&date=2027-01-29&kind=morning`);
   assert.equal(lamentResponse?.status(),200,'Friday Week III Lauds opens from the cached shell');
   const lament=page.locator('#st0 .psalm').filter({has:page.getByText('Canticle · Jeremiah 14:17–21',{exact:true})});
   await lament.getByText('Douay–Rheims (1899 American Edition)',{exact:true}).waitFor();
   const lamentVerses=await lament.locator(':scope > p').allTextContents();
   assert.equal(lamentVerses.length,5);
   assert.match(lamentVerses[0],/^Let my eyes shed down tears night and day/);
   assert.match(lamentVerses.at(-1),/remember, break not thy covenant with us\.$/);
   assert.equal(await lament.locator('[data-ref]').count(),0);
   const matthiasResponse=await page.goto(`${base}index.html?tab=pray&rite=roman&date=2027-05-14&kind=morning`);
   assert.equal(matthiasResponse?.status(),200,'the feast also opens from the cached shell');
   await page.locator('#st0').getByText(/All ye works of the Lord/).first().waitFor();
   assert.equal(await lament.count(),0,'Matthias retains the proper psalmody');
   assert.deepEqual(lamentRequests,[],'neither date requests Jeremiah 14');
   console.log('Friday Week III Lauds opens the bounded Jeremiah lament offline and Matthias keeps the proper canticle');
   const isaiahRequests=[];
   page.on('request',request=>{
    const url=new URL(request.url());
    if(url.hostname==='bible-api.com' && /^\/Isaiah (40|45|66):/.test(decodeURIComponent(url.pathname)))
     isaiahRequests.push(request.url());
   });
   const laudsResponse=await page.goto(`${base}index.html?tab=pray&rite=roman&date=2027-01-15&kind=morning`);
   assert.equal(laudsResponse?.status(),200,'January 15 Lauds opens from the cached shell');
   const isaiah=page.locator('#st0 .psalm').filter({has:page.getByText('Canticle · Isaiah 45:15–25',{exact:true})});
   await isaiah.getByText('Douay–Rheims (Roman Breviary) · Isaiah 45:15–26',{exact:true}).waitFor();
   const isaiahLines=await isaiah.locator(':scope > p').allTextContents();
   assert.equal(isaiahLines.length,16);
   assert.equal(isaiahLines[0],'Verily thou art a hidden God, the God of Israel the saviour.');
   assert.equal(isaiahLines.at(-1),'In the Lord shall all the seed of Israel be justified and praised.');
   assert.equal(await isaiah.locator('[data-ref]').count(),0);
   await page.getByRole('button',{name:'Next day'}).click();
   assert.equal(await page.locator('#dp').inputValue(),'2027-01-16');
   assert.equal(await isaiah.count(),0);
   const exodus=page.locator('#st0 .psalm').filter({has:page.getByText('Canticle · Exodus 15:1–4a, 8–13, 17–18',{exact:true})});
   await exodus.getByText('The Lord shall reign for ever and ever.',{exact:true}).waitFor();
   assert.equal(await exodus.locator(':scope > p').count(),12);
   assert.equal(await exodus.locator('[data-ref]').count(),0);
   assert.deepEqual(isaiahRequests,[],'Lauds does not request Isaiah 45 from the Scripture service');
   console.log('January 15 Roman Lauds renders the complete Isaiah 45 canticle from the cached shell without fetching it');
   for(const [date,citation,count,last] of [
    ['2026-12-17','Isaiah 40:10–17',8,/nothing, and vanity\.$/],
    ['2026-12-19','Wisdom 9:1–6, 9–11',9,/preserve me by her power\.$/],
    ['2026-12-21','Isaiah 42:10–16',7,/and crooked things straight\.$/],
    ['2026-12-22','Daniel 3:26–27, 29, 34–41',11,/and seek thy face\.$/],
    ['2026-12-23','Isaiah 61:10–62:5',7,/thy God shall rejoice over thee\.$/],
    ['2026-12-24','Isaiah 66:10–14a',5,/your bones shall flourish like an herb\.$/],
    ['2027-01-04','Sirach 36:1–5, 10–13',11,/thy people with thy glory\.$/],
    ['2027-01-06','1 Samuel 2:1–10',10,/exalt the horn of his Christ\.$/],
    ['2027-01-07','Isaiah 12:1–6',6,/the Holy One of Israel\.$/],
    ['2027-01-08','Habakkuk 3:2–4, 13a, 15–19',9,/lead me upon my high places\.$/],
    ['2027-01-09','Deuteronomy 32:1–12',12,/there was no strange god with him\.$/]
   ]){
    const response=await page.goto(`${base}index.html?tab=pray&rite=roman&date=${date}&kind=morning`);
    assert.equal(response?.status(),200,`${date} Lauds opens offline`);
    const canticle=page.locator('#st0 .psalm').filter({has:page.getByText('Canticle · '+citation,{exact:true})});
    await canticle.getByText('Douay–Rheims (1899 American Edition)',{exact:true}).waitFor();
    const verses=await canticle.locator(':scope > p').allTextContents();
    assert.equal(verses.length,count,date);
    assert.match(verses.at(-1),last,date);
    assert.equal(await canticle.locator('[data-ref]').count(),0,date);
   }
   assert.deepEqual(isaiahRequests,[],'Lauds uses all three bundled Isaiah canticles without network requests');
   const vespersCases=[
    ['2027-01-11','Ephesians 1',8,/^Blessed be the God and Father.*spiritual blessings in heavenly places, in Christ:$/,/to re-establish all things in Christ, that are in heaven and on earth, in him\.$/],
    ['2027-01-13','Colossians 1',9,/^Giving thanks to God the Father/,/making peace through the blood of his cross, both as to the things that are on earth, and the things that are in heaven\.$/],
    ['2027-01-15','Revelation 15',2,/^Great and wonderful are thy works/,/because thy judgments are manifest\.$/],
    ['2027-01-16','Philippians 2',6,/^Who being in the form of God/,/the Lord Jesus Christ is in the glory of God the Father\.$/]
   ];
   for(const [date,title,count,opening,ending] of vespersCases){
    const vespersResponse=await page.goto(`${base}index.html?tab=pray&rite=roman&date=${date}&kind=evening`);
    assert.equal(vespersResponse?.status(),200,`${date} loads from the cached shell`);
    const canticle=page.locator('#st0 .psalm').filter({has:page.getByText(`Canticle · ${title}`,{exact:true})});
    const verses=await canticle.locator(':scope > p').allTextContents();
    assert.equal(verses.length,count,title);
    assert.match(verses[0],opening,title);
    assert.match(verses.at(-1),ending,title);
    assert.equal(await canticle.locator('[data-ref]').count(),0,`${title} has no remote Scripture placeholder`);
    assert.equal(await page.locator('#st0 .roman-psalmody-credit').textContent(),'Psalms and biblical canticles · Douay–Rheims');
    console.log(`Roman Vespers ${title} canticle is available on the first offline visit for ${date}`);
   }
   const legacyResponse=await page.goto(`${base}index.html?tab=pray&rite=roman&date=2027-01-17&kind=readings`);
   assert.equal(legacyResponse?.status(),200,'A retired Hour link opens from the cached shell');
   assert.equal(await page.locator('[data-act="kind"][data-v="morning"].on').count(),1);
   assert.equal(await page.locator('.roman-daytime-access, .office-readings-text').count(),0);
   assert.equal(await page.locator('#dp').inputValue(),'2027-01-17','the old link keeps its date');
   const response=await page.goto(base+'index.html?tab=pray&rite=byz&date=2026-12-27&kind=morning');
   assert.equal(response?.status(),200,'The offline shell must serve the date link');
   const matins=page.locator('.divine-office-card');
   const kathisma=matins.locator('.step').filter({has:page.getByText('Second Psalter reading · Kathisma 3',{exact:true})});
   await kathisma.getByText('Psalm 23',{exact:true}).waitFor({timeout:8000});
   assert.equal(await kathisma.locator('details').count(),0);
   assert.match(await kathisma.innerText(),/I will love thee[\s\S]*the Lord of hosts/);
   assert.equal(await matins.getByText('Magnificat',{exact:true}).isVisible(),true);
   const odeNine=matins.locator('.step').filter({has:page.getByText('Canon of the relatives of the Lord · Ode 9',{exact:true})});
   assert.match(await odeNine.innerText(),/Heaven offered a star[\s\S]*you joined earth to heaven/);
   assert.equal(await matins.getByText('Nativity sticheron 4 · Tone 4',{exact:true}).isVisible(),true);
   for(const viewport of [{width:390,height:844},{width:820,height:1180}]){
    await page.setViewportSize(viewport);
    const canon=matins.locator('.step').filter({has:page.getByText('Tone 6 Resurrection canon · Ode 1',{exact:true})});
    assert.match(await canon.innerText(),/Shann \(1891\).*Lviv Octoechos[\s\S]*Israel, passing[\s\S]*stretch forth thine hands[\s\S]*Death, as a bidden servant/);
    assert.doesNotMatch(await canon.innerText(),/Pilate/);
    const trinity=matins.locator('.step').filter({has:page.getByText('Trinity hymn of the Resurrection canon · Ode 8',{exact:true})});
    assert.match(await trinity.innerText(),/Ora English rendering.*Lviv Octoechos[\s\S]*Most holy Trinity, our God, glory to you[\s\S]*one nature of the Trinity/);
    const sections=matins.locator('.step > .t');
    const ordered=await sections.allTextContents();
    const first=ordered.indexOf('First Psalter reading · Kathisma 2');
    assert.ok(first>=0);
    assert.deepEqual(ordered.slice(first,first+4),[
     'First Psalter reading · Kathisma 2','Sessional hymn 1 · Tone 6',
     'Second Psalter reading · Kathisma 3','Sessional hymn 2 · Tone 6'
    ]);
    for(const [ordinal,number,start,end] of [['First',2,9,16],['Second',3,17,23]]){
     const reading=matins.locator('.step').filter({has:page.getByText(ordinal+' Psalter reading · Kathisma '+number,{exact:true})});
     assert.deepEqual(await reading.locator('.byz-fixed-psalms .t').allTextContents(),
      Array.from({length:end-start+1},(_,i)=>'Psalm '+(start+i)));
     assert.match(await reading.locator('.roman-reading-credit').innerText(),/Douay–Rheims/);
    }
    for(const ode of [1,3,4,5,6,7,8,9]){
     const index=ordered.indexOf('Tone 6 Resurrection canon · Ode '+ode);
     assert.ok(index>=0);
     assert.deepEqual(ordered.slice(index+1,index+4),[
      (ode<7?'Theotokion':'Trinity hymn')+' of the Resurrection canon · Ode '+ode,
      'Canon of the relatives of the Lord · Ode '+ode,'Nativity katavasia · Ode '+ode
     ]);
     const relatives=matins.locator('.step').filter({has:page.getByText(ordered[index+2],{exact:true})});
     assert.match(await relatives.locator('.roman-reading-credit').innerText(),/Pochaiv December Menaion/);
    }
    for(const [ode,hymns] of [
     [3,['Kontakion of the Nativity · Tone 3','Ikos of the Nativity','Sessional hymns · after Ode 3']],
     [6,['Kontakion of the relatives of the Lord · Tone 3','Ikos of the relatives of the Lord']]
    ]){
     const index=ordered.indexOf('Nativity katavasia · Ode '+ode);
     assert.deepEqual(ordered.slice(index+1,index+2+hymns.length),['Small Litany · after Ode '+ode,...hymns]);
    }
    assert.deepEqual(ordered.filter(title=>/^(Resurrection|Nativity) sticheron /.test(title)),[
     ...[1,2,3,4].map(n=>'Resurrection sticheron '+n+' · Tone 6'),
     ...[1,2,3,4].map(n=>'Nativity sticheron '+n+' · Tone 4')
    ]);
    const scope=matins.locator('.byz-office-guide details');
    if(!await scope.evaluate(node=>node.open))await scope.locator('summary').click();
    assert.match(await scope.innerText(),/Edmonton’s Tone 6 and ninth Resurrection Gospel/);
    assert.match(await scope.innerText(),/separate Theotokos canon and the appointed Nativity troparia are pending verification/);
    const titles=ordered;
    const magnificat=titles.indexOf('Magnificat');
    assert.ok(magnificat>=0);
    assert.deepEqual(titles.slice(magnificat+1,magnificat+5),[
     'Tone 6 Resurrection canon · Ode 9','Trinity hymn of the Resurrection canon · Ode 9',
     'Canon of the relatives of the Lord · Ode 9','Nativity katavasia · Ode 9'
    ]);
    assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth),false,
     `Offline Matins must fit a ${viewport.width}px viewport`);
   }
   console.log('Edmonton Matins opens offline from its date link and fits phone and tablet widths');
  }
  console.log('Private Roman Office EPUB resumes its shared Midday bookmark offline across Roman Hours and fits phone and tablet widths');
  console.log('WebKit iPhone-emulation: tabs, 320px large text, PDF, EPUB, offline IndexedDB reads, bookmarks and reload passed');
 }catch(error){
  if(page)await page.screenshot({path:path.join(out,'webkit-failure.png'),fullPage:true}).catch(()=>{});
  throw error;
 }finally{
  if(offlineBrowser)await offlineBrowser.close();
  if(context)await context.close();
  if(origin){origin.kill();await originClosed;}
  fs.rmSync(profile,{recursive:true,force:true});
 }
})().catch(err=>{console.error(err);process.exitCode=1;});
