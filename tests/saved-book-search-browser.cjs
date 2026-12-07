'use strict';
const openSavedOfficeInMore=require('./open-saved-office.cjs');
const assert=require('node:assert/strict'),{deflateRawSync}=require('node:zlib');
function crc32(data){let c=0xffffffff;for(const b of data){c^=b;for(let i=0;i<8;i++)c=(c>>>1)^((c&1)?0xedb88320:0);}return(c^0xffffffff)>>>0;}
function accentedEpub(){
 const page=s=>'<html xmlns="http://www.w3.org/1999/xhtml"><body>'+s+'</body></html>';
 const files={mimetype:'application/epub+zip',
  'META-INF/container.xml':'<container xmlns="urn:oasis:names:tc:opendocument:xmlns:container"><rootfiles><rootfile full-path="book/content.opf"/></rootfiles></container>',
  'book/content.opf':'<package xmlns="http://www.idpf.org/2007/opf"><manifest><item id="a" href="a.xhtml" media-type="application/xhtml+xml"/><item id="b" href="b.xhtml" media-type="application/xhtml+xml"/><item id="c" href="c.xhtml" media-type="application/xhtml+xml"/></manifest><spine><itemref idref="a"/><itemref idref="b"/><itemref idref="c"/></spine></package>',
  'book/a.xhtml':page('<h1>Opening</h1><p>Fictional opening.</p>'),
  'book/b.xhtml':page('<h1>Night Prayer</h1><p>Fictional Cantique de Sime\u0301on.</p>'),
  'book/c.xhtml':page('<h1>Morning Prayer</h1><p>Fictional B\u00e9n\u00e9dicit\u00e9.</p>')};
 const chunks=[],central=[];let offset=0;
 for(const [name,text] of Object.entries(files)){
  const n=Buffer.from(name),data=Buffer.from(text),zip=deflateRawSync(data),crc=crc32(data);
  const h=Buffer.alloc(30);h.writeUInt32LE(0x04034b50);h.writeUInt16LE(20,4);h.writeUInt16LE(8,8);h.writeUInt32LE(crc,14);h.writeUInt32LE(zip.length,18);h.writeUInt32LE(data.length,22);h.writeUInt16LE(n.length,26);
  chunks.push(h,n,zip);const c=Buffer.alloc(46);c.writeUInt32LE(0x02014b50);c.writeUInt16LE(20,4);c.writeUInt16LE(20,6);c.writeUInt16LE(8,10);c.writeUInt32LE(crc,16);c.writeUInt32LE(zip.length,20);c.writeUInt32LE(data.length,24);c.writeUInt16LE(n.length,28);c.writeUInt32LE(offset,42);
  central.push(c,n);offset+=30+n.length+zip.length;
 }
 const directory=Buffer.concat(central),end=Buffer.alloc(22);end.writeUInt32LE(0x06054b50);end.writeUInt16LE(Object.keys(files).length,8);end.writeUInt16LE(Object.keys(files).length,10);end.writeUInt32LE(directory.length,12);end.writeUInt32LE(offset,16);
 return Buffer.concat([...chunks,directory,end]);
}
module.exports=async(browser,base)=>{
 const context=await browser.newContext({viewport:{width:390,height:844},serviceWorkers:'block'});
 try{
  await context.route(url=>!url.href.startsWith(base),route=>route.abort());
  const page=await context.newPage();
  await page.goto(base+'index.html?tab=pray&kind=morning&rite=roman&date=2027-01-11');
  await openSavedOfficeInMore(page);
  const panel=page.locator('[data-text-id="roman-office"] .reader-offline');
  await panel.locator('summary').click();
  await panel.locator('input[type=file]').setInputFiles({name:'fictional-accents.epub',mimeType:'application/epub+zip',buffer:accentedEpub()});
  await panel.locator('[data-reader="open"]:not([disabled])').waitFor();
  await panel.locator('[data-reader="open"]').click();
  await page.locator('#reader-text').waitFor({state:'visible'});
  const results=async term=>{await page.locator('#reader-search').fill(term);return page.locator('#reader-section option').allTextContents();};
  assert.deepEqual(await results('Sim\u00e9on'),['2. Night Prayer']);
  assert.deepEqual(await results('Simeon'),['2. Night Prayer']);
  assert.deepEqual(await results('BENEDICITE'),['3. Morning Prayer']);
  assert.deepEqual(await results('B\u00e9n\u00e9dicit\u00e9'),['3. Morning Prayer']);
  assert.deepEqual(await results('Benedictus'),[]);
  await page.locator('#reader-search').fill('');
  assert.equal(await page.locator('#reader-section option').count(),3);
 }finally{await context.close();}
};
