#!/usr/bin/env node
'use strict';
// Read-only source audit. The same bytes are inspected by
// vendored PDF.js and imported into the isolated browser's private slot.
// Never write prayer text or the PDF into the repository or report.
const fs=require('node:fs');
const {createHash}=require('node:crypto');
const {spawn}=require('node:child_process');
const {pathToFileURL}=require('node:url');
const path=require('node:path');
const os=require('node:os');
const assert=require('node:assert/strict');
const F=require('../liturgical-format.js');
const {chromium}=require('playwright');
const SOURCE='https://melkite.org/wp-content/uploads/2012/02/LITURGY2009.pdf';
// Match Ora's existing saved-book limit. Never bypass it for this audit.
const MAX_BYTES=100*1024*1024;
// Candidate fingerprint recorded from the first successful download and
// imprint check. Pin the audit input for reproducibility, not runtime trust.
const EXPECTED_SHA='1b1378688df94b28eb22b8095fbbe4d73c2c10422f6b9b51d972bd6600689a51';
const compact=s=>String(s||'').replace(/[^a-z]/gi,'').toLowerCase();
const digest=s=>createHash('sha256').update(s).digest('hex');
const sleep=ms=>new Promise(resolve=>setTimeout(resolve,ms));
// The opening and final stanzas are separate on the printed pages (44–46).
const hymns=[
 {name:'ordinary',prefix:'Holy God, Holy Mighty One',opening:[52,23,24],final:[53,7,8]},
 {name:'baptismal',prefix:'All of you who have been baptized',opening:[53,14,15],final:[53,24,25],label:'Baptismal Hymn (only on appointed feasts)'},
 {name:'cross',prefix:'We bow in worship before Your Cross',opening:[54,4,5],final:[54,14,15],label:'Cross Hymn (only on appointed feasts)'}
];
const report={status:'error',source:SOURCE,identity:'candidate: fingerprint requires review',downloadAttempts:[]};
async function download(){
 const retryDelays=[3000,12000,30000];
 for(let i=0;i<=retryDelays.length;i++){
  let response,reader,size=0;
  try{
   response=await fetch(SOURCE,{headers:{Accept:'application/pdf','Cache-Control':'no-cache'},cache:'no-store',signal:AbortSignal.timeout(90000)});
   if(response.status!==200)throw Error('HTTP '+response.status);
   if(Number(response.headers.get('content-length'))>MAX_BYTES)throw Error('PDF exceeds size limit');
   if(!response.body)throw Error('Missing response body');
   reader=response.body.getReader();
   const chunks=[];
   while(true){
    const {done,value}=await reader.read();if(done)break;
    size+=value.byteLength;if(size>MAX_BYTES)throw Error('PDF exceeds size limit');
    chunks.push(Buffer.from(value));
   }
   const bytes=Buffer.concat(chunks,size),sha256=digest(bytes);
   if(size<10000||bytes.subarray(0,5).toString('ascii')!=='%PDF-')throw Error('Not a complete PDF response');
   report.downloadAttempts.push({attempt:i+1,status:'ok',bytes:size,sha256,contentType:response.headers.get('content-type')});
   return bytes;
  }catch(e){
   report.downloadAttempts.push({attempt:i+1,status:'error',httpStatus:response?.status??null,bytes:size,declaredBytes:Number(response?.headers.get('content-length'))||null,error:String(e.message)});
   if(i===retryDelays.length)throw Error('Unable to obtain source PDF: '+e.message);
  }finally{
   if(reader){await reader.cancel().catch(()=>{});reader.releaseLock();}
   else if(response?.body)await response.body.cancel().catch(()=>{});
  }
  await sleep(retryDelays[i]);
 }
}

function localPdf(filePath){
 const {size}=fs.statSync(filePath);
 if(size>MAX_BYTES)throw Error('PDF exceeds size limit');
 report.sourceInput='local copy';
 return fs.readFileSync(filePath);
}
async function inspect(buffer){
 const canvas=require('@napi-rs/canvas');
 for(const key of ['DOMMatrix','ImageData','Path2D'])if(canvas[key])globalThis[key]=canvas[key];
 const pdfjs=await import(pathToFileURL(path.resolve(__dirname,'../vendor/pdfjs/pdf.mjs')).href);
 pdfjs.GlobalWorkerOptions.workerSrc=pathToFileURL(path.resolve(__dirname,'../vendor/pdfjs/pdf.worker.mjs')).href;
 const book=await pdfjs.getDocument({data:new Uint8Array(buffer),isEvalSupported:false,enableXfa:false,useWasm:false,useSystemFonts:true}).promise;
 try{
  const imprint=(await (await book.getPage(2)).getTextContent()).items.map(i=>i.str).join(' ').replace(/\s+/g,' ');
  report.edition={pageCount:book.numPages,finalDraft:/FINAL\s+DRAFT\s+EDITION/i.test(imprint),commonEnglish:/COMMON\s+ENGLISH\s+TRANSLATION/i.test(imprint)};
  assert.equal(report.edition.pageCount,159,'Unexpected Newton page count');
  assert.ok(report.edition.finalDraft&&report.edition.commonEnglish,'Newton page-two imprint mismatch');
  const pages=[30,31,32,33,34,52,53,54,58,59,64,67,68,78,79,80,93,94,95,96];
  const sourceRows=[];
  report.pages=[];
  for(const number of pages){
   const items=(await (await book.getPage(number)).getTextContent()).items;
   const rows=F.pdfRows(items,number);
   sourceRows.push(...rows.map((r,i)=>({...r,sourcePage:number,sourceRow:i+1})));
   const events=[];
   for(const [i,row] of rows.entries()){
    const t=String(row.text).trim(),role=F.role(t)||F.speakerInstruction(t);
    const boundary=F.melkiteReferenceBoundary(t);
    const markers=[];
    if(F.heading(t))markers.push('heading');
    if(/\boptional\s*:/i.test(t))markers.push('optional');
    if(/\b(?:twice|three times|thrice|once|to be repeated after each petition)\b/i.test(t))markers.push('repetition');
    if(/blessed is the kingdom/i.test(t))markers.push('opening-blessing');
    if(/in peace let us pray to the lord/i.test(t))markers.push('peace-petition');
    if(/\blord,\s*have mercy\b/i.test(t))markers.push('mercy');
    if(role||boundary||markers.length)events.push({row:i+1,role:role?.kind??null,markers,boundary:boundary||null});
   }
   report.pages.push({pdfPage:number,rows:rows.length,events});
  }
  // Candidate opening line anchors, with continuation rows retained until
  // the next role, heading or rubric. No expansion of repetitions here.
  const first=sourceRows.filter(r=>r.sourcePage<=34);
  const targets=[
   ['blessing','priest',/^blessed is the kingdom/i],
   ['peace','deacon',/^in peace let us pray to the lord/i]
  ];
  const anchors={};
  for(const [name,kind,re] of targets){
   const matches=first.flatMap((r,i)=>{
    const role=F.role(r.text);
    return role?.kind===kind&&re.test(role.words)?[i]:[];
   });
   if(matches.length!==1){anchors[name]={candidateCount:matches.length};continue;}
   const index=matches[0],start=first[index],words=[F.role(start.text).words];
   let end=index;
   for(let i=index+1;i<Math.min(first.length,index+8);i++){
    const row=first[i];
    if(row.sourcePage!==start.sourcePage||F.role(row.text)||F.heading(row.text)||F.instruction(row.text)||!String(row.text).trim())break;
    words.push(row.text);end=i;
   }
   const letters=compact(words.join(' '));
   anchors[name]={candidateCount:1,role:kind,page:start.sourcePage,firstRow:start.sourceRow,lastRow:first[end].sourceRow,letters:letters.length,sha256:digest(letters)};
  }
  report.openingSource=anchors;
  const repetition=/\s*\(\s*three times\s*\)$/i;
  function sourceStanza([page,first,last]){
   const selected=sourceRows.filter(row=>row.sourcePage===page&&row.sourceRow>=first&&row.sourceRow<=last);
   assert.equal(selected.length,last-first+1,'Missing printed stanza rows');
   return selected.map(row=>row.text).join(' ');
  }
  report.hymnSource={};
  for(const hymn of hymns){
   const opening=sourceStanza(hymn.opening);
   assert.match(opening,repetition,hymn.name+' printed opening repetition');
   const ending=F.role(sourceStanza(hymn.final));
   assert.equal(ending?.kind,'all',hymn.name+' printed final stanza role');
   const firstWords=compact(opening.replace(repetition,''));
   const finalWords=compact(ending.words);
   assert.ok(firstWords.startsWith(compact(hymn.prefix)),hymn.name+' printed opening stanza');
   assert.equal(firstWords,finalWords,hymn.name+' printed opening and final wording');
   report.hymnSource[hymn.name]={
    opening:hymn.opening,final:hymn.final,openingLetters:firstWords.length,
    openingHash:digest(firstWords.repeat(3)),finalHash:digest(finalWords),finalRole:ending.kind
   };
  }
 }finally{await book.destroy();}
}
async function browser(filePath){
 let server,instance;
 const base='http://127.0.0.1:8765/';
 try{
  server=spawn('python3',['-m','http.server','8765','--bind','127.0.0.1'],{stdio:'ignore'});
  let online=false;
  for(let i=0;i<40;i++){
   try{if((await fetch(base,{signal:AbortSignal.timeout(1000)})).ok){online=true;break;}}catch(_){}
   await sleep(250);
  }
  assert.ok(online,'Local reader server unavailable');
  instance=await chromium.launch({headless:true,...(process.env.ORA_CHROMIUM?{executablePath:process.env.ORA_CHROMIUM}:{}),args:['--no-sandbox']});
  const context=await instance.newContext({viewport:{width:390,height:844},serviceWorkers:'block'});
  // A fresh browser defaults to Ukrainian. Choose Melkite in the
  // isolated context before the application's real settings load.
  await context.addInitScript(()=>{
   localStorage.setItem('ora.settings',JSON.stringify({rite:'byz',byzChurch:'melkite'}));
  });
  const page=await context.newPage();
  await page.goto(base+'index.html?tab=liturgy&rite=byz&date=2026-11-15');
  await page.locator('[data-act="liturgyview"][data-v="byz"]').click();
  assert.equal(await page.locator('.liturgical-text').getAttribute('data-text-id'),'melkite-chrysostom','Wrong church selected');
  await page.locator('.reader-offline > summary').click();
  // Playwright's in-memory file payload limit is lower than Ora's limit.
  // Use a temporary local path outside the served checkout instead.
  await page.locator('#liturgical-file').setInputFiles(filePath);
  await page.waitForFunction(()=>{
   const r=document.querySelector('.reader-inline-text');
   return r&&r.querySelectorAll('.byz-prayer-line').length>30&&/Antidoron/i.test(r.textContent||'');
  },null,{timeout:120000});
  const actual=await page.evaluate(hymns=>{
   const root=document.querySelector('.reader-inline-text');
   const nodes=[...root.querySelectorAll('.byz-prayer-line')];
   const plain=el=>el.querySelector('.byz-prayer-words')?.textContent??el.textContent??'';
   const role=el=>['all','priest','deacon','clergy','other'].find(r=>el.classList.contains('byz-role-'+r))||null;
   const compact=s=>String(s||'').replace(/[^a-z]/gi,'').toLowerCase();
   const find=(kind,re)=>{
    const hits=nodes.filter(el=>role(el)===kind&&re.test(plain(el)));
    return {count:hits.length,role:hits.length===1?role(hits[0]):null,letters:hits.length===1?compact(plain(hits[0])):''};
   };
   const choices=[...root.querySelectorAll('details.byz-optional-litany')];
   const seasonalGroups=[...root.querySelectorAll('details.byz-newton-seasonal-hymn')];
   const stanzas={};
   for(const {name,prefix,label} of hymns){
    const group=label?seasonalGroups.find(el=>el.querySelector('summary')?.textContent===label):root;
    const matches=nodes.filter(el=>compact(plain(el)).startsWith(compact(prefix)));
    const scoped=matches.filter(el=>el.parentElement===group);
    stanzas[name]={
     total:matches.length,closed:!!group&&!group.open,
     verses:scoped.map(el=>({letters:compact(plain(el)),role:role(el)}))
    };
   }
   return {
    opening:{blessing:find('priest',/^Blessed is the Kingdom/i),peace:find('deacon',/^In peace let us pray to the Lord/i)},
    prayerLines:nodes.length,
    optionalGroups:choices.map(el=>({closed:!el.open,prayerLines:el.querySelectorAll('.byz-prayer-line').length})),
    seasonalGroupCount:seasonalGroups.length,
    crossDirectionInPrayer:nodes.some(el=>/^For the sake of liturgical enhancement/i.test(plain(el))),
    stanzas,
    referenceHeadingLeaks:/Table of (?:Kontakia|Hirmoi) for the Year/i.test(root.textContent||''),
    antidoronVisible:[...root.querySelectorAll('h3,h4')].some(el=>/Distribution of the Antidoron/i.test(el.textContent||'')),
    pageOverflow:document.documentElement.scrollWidth>innerWidth
   };
  },hymns);
  const opening={};
  for(const [name,line] of Object.entries(actual.opening)){
   const src=report.openingSource[name];
   opening[name]={sourceCandidates:src?.candidateCount??0,displayCandidates:line.count,sourceLetters:src?.letters??0,displayLetters:line.letters.length,roleMatches:src?.role===line.role,lettersMatch:!!src?.sha256&&src.sha256===digest(line.letters)};
  }
  const {stanzas,...browserFindings}=actual;
  const displayedHymns={};
  for(const [name,stanza] of Object.entries(stanzas)){
   const [first,last]=stanza.verses;
   const source=report.hymnSource[name];
   displayedHymns[name]={
    total:stanza.total,count:stanza.verses.length,closed:stanza.closed,
    openingMatches:!!first&&digest(first.letters)===source.openingHash,
    finalMatches:!!last&&digest(last.letters)===source.finalHash,
    finalRoleMatches:last?.role===source.finalRole
   };
  }
  report.browser={...browserFindings,opening,hymns:displayedHymns};
  assert.ok(actual.prayerLines>30,'Saved book did not render');
  assert.equal(actual.pageOverflow,false,'Reader overflows mobile viewport');
  for(const [name,line] of Object.entries(opening)){
   assert.equal(line.sourceCandidates,1,name+' source candidate count');
   assert.equal(line.displayCandidates,1,name+' display candidate count');
   assert.ok(line.roleMatches&&line.lettersMatch,name+' opening text and minister');
  }
  assert.equal(actual.seasonalGroupCount,2,'Expected two separate seasonal hymns');
  assert.equal(actual.crossDirectionInPrayer,false,'Cross hymn direction rendered as prayer');
  for(const [name,hymn] of Object.entries(displayedHymns)){
   assert.equal(hymn.total,2,name+' has two stanzas across the service');
   assert.equal(hymn.count,2,name+' stanzas belong to the correct section');
   if(name!=='ordinary')assert.equal(hymn.closed,true,name+' must start closed');
   assert.ok(hymn.openingMatches&&hymn.finalMatches&&hymn.finalRoleMatches,name+' repetitions, final text and minister');
  }
 }finally{if(instance)await instance.close();if(server)server.kill('SIGTERM');}
}
(async()=>{
 let tempDir;
 try{
   const bytes=process.env.ORA_NEWTON_PDF?localPdf(process.env.ORA_NEWTON_PDF):await download();
  report.sha256=digest(bytes);
  assert.equal(report.sha256,EXPECTED_SHA,'Candidate Newton PDF changed; review source before continuing');
  tempDir=fs.mkdtempSync(path.join(os.tmpdir(),'ora-newton-'));
  const filePath=path.join(tempDir,'newton-source.pdf');
  fs.writeFileSync(filePath,bytes,{mode:0o600});
  await inspect(bytes);
  await browser(filePath);
   report.status='ok';
 }catch(error){report.error=String(error.message).slice(0,500);process.exitCode=1;}
 finally{if(tempDir)fs.rmSync(tempDir,{recursive:true,force:true});}
 fs.writeFileSync('newton-pdfjs-audit.json',JSON.stringify(report,null,2)+'\n');
 console.log(JSON.stringify({status:report.status,sha256:report.sha256,edition:report.edition,openingSource:report.openingSource,browser:report.browser,error:report.error}));
})();
