'use strict';
const openSavedOfficeInMore=require('./open-saved-office.cjs');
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
  await page.waitForFunction(()=>!document.querySelector('[data-reader="open"]')?.disabled,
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
  await page.reload();
  await page.waitForFunction(()=>!document.querySelector('[data-reader="open"]')?.disabled);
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
  await page.locator('.reader-offline summary').click();
  await page.locator('[data-reader="open"]').click();
  await page.waitForFunction(()=>document.querySelector('#reader-status')?.textContent==='Page 2 of 2');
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
  const daytime=page.locator('.roman-daytime-access');
  const officeSummary=office.locator('summary').filter({hasText:'Saved Liturgy of the Hours book'});
  assert.equal(await daytime.getAttribute('open'),null);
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
   for(const kind of ['evening','night','readings']){
    await page.locator('#nav [data-tab="pray"]').click();
    await page.locator(`[data-act="kind"][data-v="${kind}"]`).click();
    assert.equal(await daytime.getAttribute('open'),null);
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
  await inlineChristmas.locator(':scope > summary').click();
  await inlineChristmas.getByRole('button',{name:'Mass at Dawn',exact:true}).click();
  await inlineChristmas.getByText('Luke 2:15-20',{exact:true}).waitFor();
  assert.equal(await roman.getAttribute('data-form-switch-check'),'saved-missal');
  assert.deepEqual(await savedMissal(),beforeDawn,'Dawn leaves the synthetic Missal and its page bookmark intact');
  await page.getByRole('button',{name:'Divine Liturgy',exact:true}).click();
  assert.equal(await page.getByRole('group',{name:'Christmas Mass form'}).count(),0);
  assert.deepEqual(pageErrors,[],'no uncaught app errors in WebKit');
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
   const redemptionRequests=[];
   page.on('request',request=>{
    const url=new URL(request.url());
    if(url.hostname==='bible-api.com' && /^\/Revelation [45]:/i.test(decodeURIComponent(url.pathname)))
     redemptionRequests.push(request.url());
   });
   const redemption=page.locator('#st0 .psalm').filter({has:page.getByText('Canticle · Revelation 4:11; 5:9–10, 12',{exact:true})});
   for(const date of ['2027-01-12','2027-04-20']){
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
   assert.equal(await page.locator('#st0 [data-ref="Daniel 3:26-27|Daniel 3:29|Daniel 3:34-41"][data-tr="dra"]').count(),1);
   assert.deepEqual(redemptionRequests,[],'Vespers does not request Revelation 4–5 from the Scripture service');
   console.log('January 12 and April 20 Tuesday Vespers render the complete Redemption hymn from the cached shell without fetching it');
   const jeremiahRequests=[];
   page.on('request',request=>{
    const url=new URL(request.url());
    if(url.hostname==='bible-api.com' && /^\/(?:Jeremias|Jeremiah) 31:/i.test(decodeURIComponent(url.pathname)))
     jeremiahRequests.push(request.url());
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
   assert.equal(await page.locator('#st0 [data-ref="Judith 16:2|Judith 16:15-19"]').count(),1);
   assert.deepEqual(jeremiahRequests,[],'Lauds does not request Jeremiah 31 from the Scripture service');
   console.log('January 14 Roman Lauds renders all five Jeremiah verses from the cached shell without fetching them');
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
   const exodus=page.locator('#st0 .psalm').filter({has:page.getByText('Canticle · Exodus 15',{exact:true})});
   assert.equal(await exodus.locator('[data-ref="Exodus 15:1-4|Exodus 15:8-13|Exodus 15:17-18"][data-tr="dra"]').count(),1);
   assert.deepEqual(isaiahRequests,[],'Lauds does not request Isaiah 45 from the Scripture service');
   console.log('January 15 Roman Lauds renders the complete Isaiah 45 canticle from the cached shell without fetching it');
   for(const [date,citation,count,last] of [
    ['2026-12-17','Isaiah 40:10–17',8,/nothing, and vanity\.$/],
    ['2026-12-24','Isaiah 66:10–14a',5,/your bones shall flourish like an herb\.$/]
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
   const mondayRanges=['deuteronomy 4:1-8','deuteronomy 4:32-40'];
   await page.addInitScript(ranges=>{
    // Keep the remote fixture at the fetch boundary after the local origin shuts down.
    const fetchFromBrowser=window.fetch.bind(window);
    window.scriptureRequests=[];
    window.fetch=async (input,options)=>{
     const url=new URL(input instanceof Request?input.url:input,location.href);
     if(url.hostname!=='bible-api.com')return fetchFromBrowser(input,options);
     const ref=decodeURIComponent(url.pathname.slice(1));
     window.scriptureRequests.push(ref);
     const index=ranges.indexOf(ref);
     if(index===-1||url.searchParams.get('translation')!=='dra')return new Response('',{status:404});
     // Douay replies must hold every requested verse: Deuteronomy 4:1-8 and 4:32-40.
     const [from,to]=index===0?[1,8]:[32,40];
     return Response.json({verses:Array.from({length:to-from+1},(_,i)=>({book_id:'DEU',chapter:4,verse:from+i,
      text:i?'Fixture verse.':index===0?'Monday first range fixture.':'Monday second range fixture.'}))});
    };
   },mondayRanges);
   const jan17Response=await page.goto(`${base}index.html?tab=pray&rite=roman&date=2027-01-17&kind=readings`);
   assert.equal(jan17Response?.status(),200,'January 17 Office of Readings opens from the cached shell');
   const psalmPreview=page.locator('.office-psalmody-preview');
   await psalmPreview.getByText('Psalmody preview · Douay–Rheims',{exact:true}).click();
   assert.deepEqual(await psalmPreview.locator('h4').allTextContents(),[
    'Psalm 104, Part I · 104:1–12','Psalm 104, Part II · 104:13–23','Psalm 104, Part III · 104:24–35'
   ]);
   assert.equal(await psalmPreview.locator('h4').last().isVisible(),true);
   assert.deepEqual(await psalmPreview.locator('.office-preview-psalm').evaluateAll(parts=>
    parts.map(part=>part.querySelectorAll('[data-verse]').length)),[13,11,12]);
   assert.equal(await psalmPreview.locator('[data-ref], .asv').count(),0);
   const firstReading=page.locator('.office-first-reading-preview');
   assert.equal(await firstReading.locator('summary').textContent(),'First reading text · Douay–Rheims');
   await firstReading.getByText('1899 American Edition · Historical translation. The approved First Edition uses different wording.',{exact:true}).waitFor();
   assert.deepEqual(await firstReading.locator('h4').allTextContents(),['Deuteronomy 1:1','Deuteronomy 1:6–18']);
   assert.deepEqual(await firstReading.locator('section').evaluateAll(parts=>parts.map(part=>
    Array.from(part.querySelectorAll('sup'),verse=>Number(verse.textContent)))),[[1],[6,7,8,9,10,11,12,13,14,15,16,17,18]]);
   assert.match(await firstReading.locator('section .tx').first().innerText(),/very much gold:$/);
   assert.match(await firstReading.locator('section .tx').last().innerText(),/And I commanded you all things that you were to do\.$/);
   assert.equal(await page.locator('[data-ref="deuteronomy 1:1|deuteronomy 1:6-18"]').count(),0);
   assert.deepEqual(await page.evaluate(()=>window.scriptureRequests),[],'January 17 does not request the bundled reading');
   await page.locator('#hdr [data-act="next"]').click();
   assert.equal(await page.locator('#dp').inputValue(),'2027-01-18');
   assert.equal(await psalmPreview.count(),0,'January 17 psalmody does not carry into Monday');
   assert.equal(await firstReading.count(),0,'January 17 first reading does not carry into Monday');
   const mondayReading=page.locator('[data-ref="deuteronomy 4:1-8|deuteronomy 4:32-40"]');
   await mondayReading.filter({hasText:/Monday first range fixture\..*Monday second range fixture\./}).waitFor();
   assert.deepEqual(await page.evaluate(()=>window.scriptureRequests),mondayRanges,'Monday still hydrates both requested ranges');
   console.log('January 17 Office of Readings renders all three Psalm 104 parts on the first offline visit');
   console.log('January 17 Deuteronomy renders in two parts on the first offline visit without a Scripture request');
   const jeremiahResponse=await page.goto(`${base}index.html?tab=pray&rite=roman&date=2027-09-05&kind=readings`);
   assert.equal(jeremiahResponse?.status(),200,'Week 23 Sunday opens from the cached shell');
   const jeremiahPreview=page.locator('.office-first-reading-preview').filter({has:page.getByText('Jeremiah 37:20',{exact:true})});
   assert.equal(await page.getByRole('link',{name:'Jer 37:21; 38:14-28',exact:true}).isVisible(),true);
   assert.equal(await jeremiahPreview.getByText('First reading text · Douay–Rheims',{exact:true}).isVisible(),true);
   assert.equal(await jeremiahPreview.getByText(/1899 American Edition · Historical translation/).isVisible(),true);
   assert.deepEqual(await jeremiahPreview.locator('h4').allTextContents(),['Jeremiah 37:20','Jeremiah 38:14–28a']);
   assert.equal(await jeremiahPreview.locator('sup').count(),16);
   const scripture=await jeremiahPreview.locator('section p').last().textContent();
   assert.match(scripture,/But Jeremias remained in the entry of the prison, until the day that Jerusalem was taken\.$/);
   assert.doesNotMatch(scripture,/and it came to pass that Jerusalem was taken/);
   assert.equal(await jeremiahPreview.locator('[data-ref]').count(),0);
   assert.deepEqual(await page.evaluate(()=>window.scriptureRequests.filter(ref=>/^jeremiah (37|38):/i.test(ref))),[]);
   await page.getByRole('button',{name:'Next day'}).click();
   assert.equal(await page.locator('#dp').inputValue(),'2027-09-06');
   assert.equal(await jeremiahPreview.count(),0);
   assert.equal(await page.locator('[data-ref="jeremiah 42:1-46|jeremiah 43:4-7"]').count(),1);
   await page.getByRole('button',{name:'Previous day'}).click();
   assert.equal(await jeremiahPreview.isVisible(),true);
   await page.getByRole('button',{name:'Previous day'}).click();
   assert.equal(await page.locator('#dp').inputValue(),'2027-09-04');
   assert.equal(await jeremiahPreview.count(),0);
   assert.equal(await page.locator('[data-ref="jeremiah 31:15-22|jeremiah 31:27-34"]').count(),1);
   console.log('Week 23 Sunday Office of Readings shows the bounded Jeremiah passage on its first offline visit');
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
