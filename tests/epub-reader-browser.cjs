const openSavedOfficeInMore=require('./open-saved-office.cjs');
const assert=require('node:assert/strict'),{deflateRawSync}=require('node:zlib');
function crc32(data){let c=0xffffffff;for(const b of data){c^=b;for(let i=0;i<8;i++)c=(c>>>1)^((c&1)?0xedb88320:0);}return(c^0xffffffff)>>>0;}
function epub(encrypted=false,missal=false,{office=false}={}){
 const files={mimetype:'application/epub+zip','META-INF/container.xml':'<container xmlns="urn:oasis:names:tc:opendocument:xmlns:container"><rootfiles><rootfile full-path="book/content.opf"/></rootfiles></container>',
 'book/content.opf':'<package xmlns="http://www.idpf.org/2007/opf"><manifest><item id="a" href="one.xhtml" media-type="application/xhtml+xml"/><item id="b" href="two.xhtml" media-type="application/xhtml+xml"/></manifest><spine><itemref idref="a"/><itemref idref="b"/></spine></package>',
 'book/one.xhtml':'<!DOCTYPE html><html xmlns="http://www.w3.org/1999/xhtml"><head><title>Book</title></head><body><h1>Opening prayers</h1><p>Original wording&nbsp;and responses.</p><script>window.epubExecuted=true;fetch("https://epub-invalid.example/attack")</script><img src="https://epub-invalid.example/image" alt="Book illustration"/></body></html>',
 'book/two.xhtml':'<html xmlns="http://www.w3.org/1999/xhtml"><head><title>Second</title></head><body><h1>Thanksgiving</h1><p>Searchable prayer after communion.</p></body></html>'};
 if(missal){
  files['book/content.opf']=files['book/content.opf'].replace('<manifest>','<metadata xmlns:dc="http://purl.org/dc/elements/1.1/"><dc:title>Test Roman Missal</dc:title><dc:publisher>Test fixture</dc:publisher><dc:date>2000-01-01</dc:date><dc:description>Fictional test edition for the conclave.</dc:description></metadata><manifest>');
  files['book/one.xhtml']='<html xmlns="http://www.w3.org/1999/xhtml"><head><title>Fixture</title></head><body><h2>November 12 Saint Josaphat, Bishop and Martyr Memorial</h2><p>Fixture biography excluded from prayers.</p><h3>Entrance Antiphon</h3><p>Fixture entrance.</p><h3>Collect</h3><p class="rubric">Fixture hidden direction.</p><p>Fixture collect for private reading.</p><p>A reading from the fixture book</p><p>Fixture Scripture excluded from prayers.</p><h3>Prayer over the Offerings</h3><p>Fixture offerings.</p><h3>Communion Antiphon</h3><p>Fixture communion.</p><h3>Prayer after Communion</h3><p>Fixture after communion.</p><h2>THIRTY-THIRD SUNDAY IN ORDINARY TIME</h2><h3>Collect</h3><p>Fixture Sunday prayer.</p></body></html>';
  files['book/one.xhtml']=files['book/one.xhtml'].replace('</body>',`
    <h2>FIRST WEEK IN ORDINARY TIME</h2>
    <h3>Entrance Antiphon</h3><p>Fixture first-week entrance.</p>
    <h3>Collect</h3><p>Fixture first-week collect.</p>
    <h3>Prayer over the Offerings</h3><p>Fixture first-week offerings.</p>
    <h3>Communion Antiphon Ps 36: 10</h3><p>Fixture first-week communion.</p>
    <p class="rubric">Or: Jn 10: 10</p><p>Fixture first-week communion alternative.</p>
    <h3>Prayer after Communion</h3><p>Fixture first-week after communion.</p>
    </body>`);
  files['book/one.xhtml']=files['book/one.xhtml'].replace('</body>',`
    <h2>Pentecost Sunday</h2>
    <h3>At the Vigil Mass</h3><h4>Extended form</h4>
    <h3>Collect</h3><p>Fixture Pentecost vigil collect.</p>
    <h3>At the Mass during the Day</h3>
    <h3>Entrance Antiphon</h3><p>Fixture Pentecost day entrance.</p>
    <h3>Collect</h3><p>Fixture Pentecost day collect.</p>
    <h3>Prayer after Communion</h3><p>Fixture Pentecost day prayer after communion.</p>
    </body>`);
  files['book/one.xhtml']=files['book/one.xhtml'].replace('</body>',`
    <h2>Nativity of the Lord (Christmas)</h2>
    <h3>At the Vigil Mass</h3><h3>Collect</h3><p>Fixture Christmas vigil collect.</p>
    <h2>Nativity of the Lord (Christmas)</h2>
    <h3>At the Mass during the Day</h3><h3>Collect</h3><p>Fixture Christmas day collect.</p>
    </body>`);
  files['book/two.xhtml']='<html xmlns="http://www.w3.org/1999/xhtml"><head><title>Fixture</title></head><body><h2 id="TIR">The Introductory Rites</h2><p>Fixture fixed Mass responses.</p><h2>Gloria</h2><p class="rubric">Fixture Gloria instruction.</p><p class="all">Fixture Gloria response.</p><h2>Apostles’ Creed</h2><p class="all">Fixture Apostles response.</p><h2>Nicene Creed</h2><p>Fixture Nicene response.</p><h2>EUCHARISTIC PRAYER I (Christmas Octave)</h2><p>Fixture Christmas variant.</p><h2>EUCHARISTIC PRAYER I (THE ROMAN CANON)</h2><p class="rubric">Fixture Eucharistic direction.</p><p>Fixture general Eucharistic prayer one.</p><h2>EUCHARISTIC PRAYER II</h2><p>Fixture Eucharistic prayer two.</p><h2>EUCHARISTIC PRAYER III</h2><p>Fixture Eucharistic prayer three.</p><h2>EUCHARISTIC PRAYER IV</h2><p>Fixture Eucharistic prayer four.</p></body></html>';
 }
 if(office){
  files['book/one.xhtml']='<html xmlns="http://www.w3.org/1999/xhtml"><body><h1>Office of Readings</h1><p>Fixture office reading.</p></body></html>';
  files['book/two.xhtml']='<html xmlns="http://www.w3.org/1999/xhtml"><body><h1>Monday Week I · Midday Prayer</h1>'+
   ['Opening','Hymn','Psalmody','Short Reading','Response','Concluding Prayer','Acclamation']
    .map(part=>'<h3>'+part+'</h3><p>Fictional '+part.toLowerCase()+'.</p>').join('')+'</body></html>';
 }
 if(encrypted)files['META-INF/encryption.xml']='<encryption/>';
 const chunks=[],central=[];let offset=0;
 for(const [name,text] of Object.entries(files)){
  const n=Buffer.from(name),data=Buffer.from(text),zip=deflateRawSync(data),crc=crc32(data);
  const h=Buffer.alloc(30);h.writeUInt32LE(0x04034b50);h.writeUInt16LE(20,4);h.writeUInt16LE(8,8);h.writeUInt32LE(crc,14);h.writeUInt32LE(zip.length,18);h.writeUInt32LE(data.length,22);h.writeUInt16LE(n.length,26);
  chunks.push(h,n,zip);const c=Buffer.alloc(46);c.writeUInt32LE(0x02014b50);c.writeUInt16LE(20,4);c.writeUInt16LE(20,6);c.writeUInt16LE(8,10);c.writeUInt32LE(crc,16);c.writeUInt32LE(zip.length,20);c.writeUInt32LE(data.length,24);c.writeUInt16LE(n.length,28);c.writeUInt32LE(offset,42);central.push(c,n);offset+=h.length+n.length+zip.length;
 }
 const directory=Buffer.concat(central),end=Buffer.alloc(22);end.writeUInt32LE(0x06054b50);end.writeUInt16LE(Object.keys(files).length,8);end.writeUInt16LE(Object.keys(files).length,10);end.writeUInt32LE(directory.length,12);end.writeUInt32LE(offset,16);
 return Buffer.concat([...chunks,directory,end]);
}
// Verify the real setting, and ensure the shared reader still leaves the Missal alone.
async function checkSavedOfficeTextSize(browser,base){
 const context=await browser.newContext({viewport:{width:390,height:844},serviceWorkers:'block'});
 try{
  await context.route(url=>!url.href.startsWith(base),route=>route.abort());
  const page=await context.newPage();
  const reader=page.locator('#liturgical-reader');
  const text=reader.locator('#reader-text');
  const size=()=>text.evaluate(node=>parseFloat(getComputedStyle(node).fontSize));
  const close=()=>reader.getByRole('button',{name:'Close',exact:true}).click();
  const openBook=async(slot,fixture)=>{
   const panel=page.locator(`[data-text-id="${slot}"] .reader-offline`);
   await panel.locator('summary').click();
   if(fixture)await panel.locator('input[type=file]').setInputFiles(fixture);
   await panel.locator('[data-reader="open"]').click();
   await text.waitFor({state:'visible'});
  };
  const officeURL=base+'index.html?tab=pray&kind=readings&rite=roman&date=2027-01-11';
  const missalURL=base+'index.html?tab=liturgy&rite=roman&date=2027-01-11';
  const office={name:'fixture-hours.epub',mimeType:'application/epub+zip',buffer:epub(false,false,{office:true})};
  const missal={name:'fixture-missal.epub',mimeType:'application/epub+zip',buffer:epub(false,true)};

  await page.goto(officeURL);
  await openSavedOfficeInMore(page);
  await openBook('roman-office',office);
  const officeNormal=await size();
  await close();
  await page.goto(missalURL);
  await page.locator('[data-act="liturgyview"][data-v="mass"]').click();
  await openBook('roman',missal);
  const missalNormal=await size();
  await close();

  await page.locator('#nav [data-tab="more"]').click();
  await page.getByRole('button',{name:'Open settings',exact:true}).click();
  await page.selectOption('#s_reading','large');
  await page.locator('[data-act="savesettings"]').click();
  await page.goto(officeURL);
  await openSavedOfficeInMore(page);
  await openBook('roman-office');
  assert.ok(Math.abs(await size()-officeNormal*1.18)<0.5,'saved Office text grows with Large');
  await close();
  // Switch within the same document: the shared dialog must reset its book scope.
  await page.locator('#nav [data-tab="more"]').click();
  await page.locator('.more-liturgy > summary').click();
  await page.locator('[data-act="liturgyview"][data-v="mass"]').click();
  if(!await page.locator('.more-liturgy[open]').count())await page.locator('.more-liturgy > summary').click();
  await openBook('roman');
  assert.equal(await size(),missalNormal,'saved Missal text size is unchanged');
 }finally{await context.close();}
}

module.exports=async(page,context,base,artifacts,violations)=>{
 await checkSavedOfficeTextSize(context.browser(),base);
 const uploads=[],remote=[];const watch=r=>{if(['POST','PUT','PATCH'].includes(r.method()))uploads.push(r.url());if(r.url().includes('epub-invalid.example'))remote.push(r.url());};page.on('request',watch);
 await page.goto(`${base}index.html?tab=liturgy&date=2026-11-12&rite=byz`);
 await page.locator('[data-act="liturgyview"][data-v="byz"]').click();
 await page.locator('.reader-offline > summary').click();
 await page.locator('#liturgical-file').setInputFiles({name:'private-test.epub',mimeType:'application/epub+zip',buffer:epub()});
 await page.waitForFunction(()=>document.querySelector('.reader-status')?.textContent.includes('2 sections'));
 await page.locator('[data-reader="open"]').click();
 await page.waitForFunction(()=>document.querySelector('#reader-status')?.textContent==='Section 1 of 2');
 assert.match(await page.locator('#reader-text').innerText(),/Original wording\s+and responses/);
 assert.equal(await page.evaluate(()=>!!window.epubExecuted),false);
 assert.equal(await page.locator('#reader-text script, #reader-text img').count(),0);
 await page.locator('#reader-search').fill('communion');
 assert.equal(await page.locator('#reader-section option').count(),1);
 await page.selectOption('#reader-section','2');
 await page.waitForFunction(()=>document.querySelector('#reader-status')?.textContent==='Section 2 of 2');
 assert.match(await page.locator('#reader-text').innerText(),/Thanksgiving/);
 await page.addScriptTag({path:require.resolve('axe-core/axe.min.js')});
 const audit=await page.evaluate(()=>axe.run(document,{runOnly:{type:'tag',values:['wcag2a','wcag2aa','wcag21aa']}}));
 violations.push(...audit.violations.map(v=>({tab:'private-epub',id:v.id,examples:v.nodes.map(n=>({html:n.html,summary:n.failureSummary}))})));
 await page.locator('[data-reader="close"]').click();
 page.once('dialog',d=>d.accept());
 await page.locator('#liturgical-file').setInputFiles({name:'encrypted.epub',mimeType:'application/epub+zip',buffer:epub(true)});
 await page.waitForFunction(()=>document.querySelector('.reader-status')?.textContent.includes('previous text is unchanged'));
 const corrupt=epub();corrupt[40]^=255;
 const rejected=await page.evaluate(async bytes=>{try{await EpubReader.load(new Blob([new Uint8Array(bytes)]));return false;}catch(_){return true;}},Array.from(corrupt));assert.equal(rejected,true);
 await page.evaluate(async()=>{await navigator.serviceWorker.ready;});await context.setOffline(true);
 await page.reload();await page.waitForFunction(()=>!document.querySelector('[data-reader="open"]').disabled);
 await page.locator('.reader-offline > summary').click();await page.locator('[data-reader="open"]').click();
 await page.waitForFunction(()=>document.querySelector('#reader-status')?.textContent==='Section 2 of 2');
 assert.match(await page.locator('#reader-text').innerText(),/communion/);
 await page.locator('[data-reader="close"]').click();await context.setOffline(false);
 assert.deepEqual(uploads,[]);assert.deepEqual(remote,[]);page.off('request',watch);
 console.log('Private EPUB: compressed XHTML, search, bookmarks, offline, inert markup, invalid replacement and no uploads passed.');
};

module.exports.epub=epub;

module.exports.checkSavedOfficeTextSize=checkSavedOfficeTextSize;
