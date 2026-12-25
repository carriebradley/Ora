'use strict';
const openSavedOfficeInMore=require('./open-saved-office.cjs');
const assert=require('node:assert/strict'),{deflateRawSync}=require('node:zlib');

// "Open this date's Hour" in a saved Office EPUB, with a synthetic book: two dates, each with the
// same Morning Prayer and Evening Prayer headings. An unambiguous match opens that section without
// moving the saved bookmark; a missing or ambiguous one opens nothing. Resume and a saved PDF work
// as before. Also offline, and across midnight. No real book is used.
function crc32(data){let c=0xffffffff;for(const b of data){c^=b;for(let i=0;i<8;i++)c=(c>>>1)^((c&1)?0xedb88320:0);}return(c^0xffffffff)>>>0;}
function zip(files){
 const chunks=[],central=[];let offset=0;
 for(const [name,text] of Object.entries(files)){
  const n=Buffer.from(name),data=Buffer.from(text),body=deflateRawSync(data),crc=crc32(data);
  const h=Buffer.alloc(30);h.writeUInt32LE(0x04034b50);h.writeUInt16LE(20,4);h.writeUInt16LE(8,8);h.writeUInt32LE(crc,14);h.writeUInt32LE(body.length,18);h.writeUInt32LE(data.length,22);h.writeUInt16LE(n.length,26);
  chunks.push(h,n,body);const c=Buffer.alloc(46);c.writeUInt32LE(0x02014b50);c.writeUInt16LE(20,4);c.writeUInt16LE(20,6);c.writeUInt16LE(8,10);c.writeUInt32LE(crc,16);c.writeUInt32LE(body.length,20);c.writeUInt32LE(data.length,24);c.writeUInt16LE(n.length,28);c.writeUInt32LE(offset,42);central.push(c,n);offset+=h.length+n.length+body.length;
 }
 const directory=Buffer.concat(central),end=Buffer.alloc(22);end.writeUInt32LE(0x06054b50);end.writeUInt16LE(Object.keys(files).length,8);end.writeUInt16LE(Object.keys(files).length,10);end.writeUInt32LE(directory.length,12);end.writeUInt32LE(offset,16);
 return Buffer.concat([...chunks,directory,end]);
}
function officeBook({ambiguous=false,vespers=false,duplicateFirst=false}={}){
 const day=(date,hours)=>`<html xmlns="http://www.w3.org/1999/xhtml"><body><h1>${date}</h1><p>Fictional notes for ${date}.</p>`+
  hours.map(([heading,text])=>`<h2>${heading}</h2><p>${text}</p>`).join('')+'</body></html>';
 return zip({
  mimetype:'application/epub+zip',
  'META-INF/container.xml':'<container xmlns="urn:oasis:names:tc:opendocument:xmlns:container"><rootfiles><rootfile full-path="book/content.opf"/></rootfiles></container>',
  'book/content.opf':'<package xmlns="http://www.idpf.org/2007/opf"><manifest><item id="a" href="one.xhtml" media-type="application/xhtml+xml"/><item id="b" href="two.xhtml" media-type="application/xhtml+xml"/></manifest><spine><itemref idref="a"/><itemref idref="b"/></spine></package>',
  'book/one.xhtml':vespers?day('Saturday, December 26, 2026',[[duplicateFirst?'Evening Prayer I':'Evening Prayer','Fictional Saturday civil evening text.']]):day('Wednesday, December 9',[['Morning Prayer','Fictional Wednesday morning text.'],['Evening Prayer','Fictional Wednesday evening text.']]),
  'book/two.xhtml':vespers?day('Sunday, December 27, 2026',[['Evening Prayer I','Fictional Sunday First Vespers text.'],['Morning Prayer','Fictional Sunday morning text.'],['Evening Prayer II','Fictional Sunday Second Vespers text.']]):day('Thursday 10 December 2026',[['Morning Prayer','Fictional Thursday morning text.'],
   ...(ambiguous?[['Morning Prayer','Fictional second Thursday morning text.']]:[]),['Evening Prayer','Fictional Thursday evening text.']])
 });
}
function pdf(){
 const objects=['<< /Type /Catalog /Pages 2 0 R >>','<< /Type /Pages /Kids [3 0 R 4 0 R] /Count 2 >>','<< /Type /Page /Parent 2 0 R /MediaBox [0 0 300 400] /Resources << /Font << /F1 5 0 R >> >> /Contents 6 0 R >>','<< /Type /Page /Parent 2 0 R /MediaBox [0 0 300 400] /Resources << /Font << /F1 5 0 R >> >> /Contents 7 0 R >>','<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>'];
 for(const s of ['Ora private reader test page one','Ora private reader test page two']){const stream=`BT /F1 14 Tf 20 350 Td (${s}) Tj ET`;objects.push(`<< /Length ${stream.length} >>\nstream\n${stream}\nendstream`);}
 let text='%PDF-1.4\n',offsets=[0];objects.forEach((o,i)=>{offsets.push(Buffer.byteLength(text));text+=`${i+1} 0 obj\n${o}\nendobj\n`});const xref=Buffer.byteLength(text);text+=`xref\n0 8\n0000000000 65535 f \n`+offsets.slice(1).map(n=>String(n).padStart(10,'0')+' 00000 n \n').join('')+`trailer\n<< /Size 8 /Root 1 0 R >>\nstartxref\n${xref}\n%%EOF\n`;return Buffer.from(text);
}

module.exports=async function(browser,base){
 const context=await browser.newContext({viewport:{width:390,height:844},timezoneId:'America/New_York',serviceWorkers:'allow'});
 try{
  await context.route(url=>!url.href.startsWith(base),route=>route.abort());
  const page=await context.newPage();
  page.on('dialog',dialog=>dialog.accept());   // "Replace the saved book?"
  // 23:58 on Wednesday 9 December 2026 in New York; the clock keeps running.
  await page.clock.install({time:new Date('2026-12-10T04:58:00Z')});
  const card=page.locator('.liturgical-text[data-text-id="roman-office"]');
  const dateHour=card.locator('[data-reader="date-hour"]'),hourStatus=card.locator('.reader-hour-status');
  const reader=page.locator('#liturgical-reader'),readerText=reader.locator('#reader-text'),readerStatus=reader.locator('#reader-status');
  const until=async(check,message,timeout=8000)=>{
   for(const end=Date.now()+timeout;;await new Promise(resolve=>setTimeout(resolve,100))){
    if(await check())return;
    if(Date.now()>end)assert.fail(message);
   }
  };
  const bookmark=()=>page.evaluate(()=>LiturgyReader.get('roman-office').then(r=>r&&r.page));
  const show=async kind=>{
   if(kind){
    await page.locator('#nav [data-tab="pray"]').click();
    await page.locator(`[data-act="kind"][data-v="${kind}"]`).click();
    assert.equal(await card.count(),0,'no saved book link inside Pray');
   }
   await openSavedOfficeInMore(page);
   if(!await card.locator('details.reader-offline').evaluate(d=>d.open))await card.locator('summary').click();
  };
  const save=async(name,buffer,parts)=>{
   await card.locator('#liturgical-file').setInputFiles({name,mimeType:name.endsWith('.pdf')?'application/pdf':'application/epub+zip',buffer});
   await until(async()=>(await card.locator('.reader-status').textContent()).includes(parts),'the book is saved: '+name);
  };
  const openedAt=async(section,text)=>{
   await until(async()=>await reader.evaluate(d=>d.open)&&await readerStatus.textContent()===`Section ${section} of 6`,'the reader opens at section '+section);
   assert.match(await readerText.innerText(),new RegExp(text));
  };
  const close=async()=>{await reader.getByRole('button',{name:'Close',exact:true}).click();await until(()=>reader.evaluate(d=>!d.open),'the reader closes');};

  await page.goto(base+'index.html?tab=pray&rite=roman&kind=morning');
  await page.evaluate(()=>navigator.serviceWorker.ready);
  await show();
  assert.equal(await dateHour.isHidden(),true,'no button before a book is saved');
  await save('synthetic-office.epub',officeBook(),'6 sections');
  assert.equal(await dateHour.innerText(),'Open Morning Prayer for Wednesday, December 9');

  // Save a place in the book with Resume: Thursday Evening Prayer (section 6).
  await card.locator('[data-reader="open"]').click();
  await until(async()=>await readerStatus.textContent()==='Section 1 of 6','Resume opens the start of a new book');
  await reader.locator('#reader-number').fill('6');await reader.locator('#reader-number').dispatchEvent('change');
  await until(async()=>await bookmark()===6,'the bookmark is saved at section 6');
  await close();

  // The date's Hour opens directly, without moving the bookmark.
  await dateHour.click();
  await openedAt(2,'Fictional Wednesday morning text');
  await page.waitForTimeout(300);
  assert.equal(await bookmark(),6,'opening the date’s Hour keeps the saved place');
  await close();
  assert.equal(await dateHour.evaluate(b=>document.activeElement===b),true,'focus returns to the button');
  await card.locator('[data-reader="open"]').click();
  await openedAt(6,'Fictional Thursday evening text');
  await close();

  await show('evening');
  assert.equal(await dateHour.innerText(),'Open Evening Prayer for Wednesday, December 9');
  await dateHour.click();
  await openedAt(3,'Fictional Wednesday evening text');
  await close();

  // A missing Hour opens nothing.
  await show('night');
  await dateHour.click();
  await until(async()=>/wasn’t found/.test(await hourStatus.textContent()),'a missing Hour is reported');
  assert.equal(await hourStatus.textContent(),'Night Prayer for Wednesday, December 9 wasn’t found in your saved book, so Ora didn’t open another day. Use Resume and the book’s sections to find it.');
  assert.equal(await reader.evaluate(d=>d.open),false,'nothing opens for a missing Hour');
  assert.equal(await dateHour.evaluate(b=>document.activeElement===b),true,'focus stays on the button');
  assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth),false,'nothing scrolls sideways');

  // Offline: reopen Ora and open the date's Hour from the saved book.
  await show('morning');
  await context.setOffline(true);
  await page.reload();
  await show();
  await until(async()=>await dateHour.isVisible(),'the button returns offline');
  await dateHour.click();
  await openedAt(2,'Fictional Wednesday morning text');
  await close();
  await context.setOffline(false);

  // Past midnight the Pray tab keeps the date it shows; on returning to Ora it moves to Thursday.
  await page.clock.fastForward('05:00');
  assert.equal(await page.evaluate(()=>new Date().getDate()),10);
  assert.equal(await dateHour.innerText(),'Open Morning Prayer for Wednesday, December 9','the button follows the date on screen');
  await page.evaluate(()=>document.dispatchEvent(new Event('visibilitychange')));
  await show();
  await until(async()=>await dateHour.innerText()==='Open Morning Prayer for Thursday, December 10','the new day’s Hour is offered');
  await until(async()=>await dateHour.isVisible(),'the button is shown for the new day');
  await dateHour.click();
  await openedAt(5,'Fictional Thursday morning text');
  await close();
  assert.equal(await bookmark(),6,'the saved place is still section 6');

  // Two Morning Prayer headings under one date: ambiguous, so nothing opens.
  await save('synthetic-office-ambiguous.epub',officeBook({ambiguous:true}),'7 sections');
  await dateHour.click();
  await until(async()=>/possible sections/.test(await hourStatus.textContent()),'an ambiguous match is reported');
  assert.equal(await hourStatus.textContent(),'Your book has 2 possible sections for Morning Prayer for Thursday, December 10, so Ora didn’t choose one. Use Resume and the book’s sections to pick it.');
  assert.equal(await reader.evaluate(d=>d.open),false,'nothing opens for an ambiguous match');

  // Late Christmas octave: explicit First Vespers under Sunday outranks
  // the unlabelled Saturday evening. A duplicate explicit heading is ambiguous.
  await page.goto(base+'index.html?tab=pray&rite=roman&kind=evening&date=2026-12-26');
  await show();
  await save('synthetic-vespers.epub',officeBook({vespers:true}),'6 sections');
  assert.equal(await dateHour.innerText(),'Open Evening Prayer I for Saturday, December 26');
  const prior=await bookmark();
  await dateHour.click();
  await openedAt(4,'Fictional Sunday First Vespers text');
  await close();
  assert.equal(await bookmark(),prior,'explicit First Vespers preserves bookmark');
  await context.setOffline(true);
  await page.reload();
  await show();
  await until(async()=>await dateHour.isVisible(),'First Vespers button returns offline');
  await dateHour.click();
  await openedAt(4,'Fictional Sunday First Vespers text');
  await close();
  await context.setOffline(false);
  await save('synthetic-vespers-duplicate.epub',officeBook({vespers:true,duplicateFirst:true}),'6 sections');
  await dateHour.click();
  await until(async()=>/2 possible sections/.test(await hourStatus.textContent()),'duplicate First Vespers is ambiguous');
  assert.equal(await reader.evaluate(d=>d.open),false,'no guessed First Vespers');

  // A saved PDF keeps Resume alone.
  await save('synthetic-office.pdf',pdf(),'2 pages');
  assert.equal(await dateHour.isHidden(),true,'no date button for a PDF');
  await card.locator('[data-reader="open"]').click();
  await until(async()=>await readerStatus.textContent()==='Page 1 of 2','Resume opens the PDF');
  await close();
  console.log('Saved Office EPUB opens the selected date’s Hour, offline and after midnight, and opens nothing when the match is missing or ambiguous.');
 }finally{
  await context.close();
 }
};
