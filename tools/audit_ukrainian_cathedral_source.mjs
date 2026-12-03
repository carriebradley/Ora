#!/usr/bin/env node
// Read-only audit: use Ora's own PDF.js and English prayer-row extraction.
// No source PDF or prayer bodies are copied to the public repository.
import {createRequire} from 'node:module';
import {createHash} from 'node:crypto';
import {writeFile} from 'node:fs/promises';
const require=createRequire(import.meta.url);
const F=require('../liturgical-format.js');
const {url:source,fingerprint,readVerifiedSource}=require('./cathedral-source.cjs');
const headings=[
 ['first-antiphon',/^FIRST ANTIPHON\b/i],
 ['second-antiphon',/^SECOND ANTIPHON\b/i],
 ['third-antiphon',/^THIRD ANTIPHON\b/i],
 ['sunday-antiphon',/^Sunday Antiphon\b/i],
 ['weekday-antiphon',/^Weekday Antiphon\b/i],
 ['typica',/^Typica\s*:\s*Psalm\b/i],
 ['beatitudes',/^(?:The\s+)?Beatitudes\b/i],
 ['small-litany',/^Small Litany\b/i],
 ['only-begotten-son',/^(?:Only[-\s]?Begotten Son|Hymn to Christ)\b/i],
 ['entrance',/^(?:The\s+)?(?:Small Entrance|Entrance of Christ|Little Entrance)\b/i]
];
// Report row coordinates and semantic categories, not the prayer bodies.
const fixedPrayerPages=[11,12,26,27,28,29,30];
const fixedMarkers=[
 ['trisagion',/^(?:The\s+)?Trisagion\b/i],
 ['baptismal-hymn',/^(?:The\s+)?Baptismal Hymn\b|instead of (?:the )?trisagion|all you who have been baptized/i],
 ['cross-hymn',/before your cross|before thy cross|venerate your cross/i],
 ['communion-preparation',/prayer(?:s)? before (?:holy )?communion|i believe,? o lord/i],
 ['communion-invitation',/approach with fear|with fear of god|with the fear of god/i],
 ['communion-of-clergy',/communion of (?:the )?clergy/i],
 ['communion-of-faithful',/communion of (?:the )?faithful/i],
 ['thanksgiving',/thanksgiving|having received/i],
 ['ambo-prayer',/prayer (?:behind|before|at) the ambo|ambo prayer/i],
 ['blessed-name',/blessed be the name of the lord/i],
 ['dismissal',/^(?:The\s+)?Dismissal\b/i],
 ['blessing-request',/give the blessing|give your blessing|give us your blessing/i],
 ['mercy',/lord,? have mercy/i]
];
function fixedPrayerMarkers(rows){
 return rows.flatMap((row,i)=>{
  const text=String(row.text).trim();
  const role=F.role(text)||F.speakerInstruction(text);
  const markers=fixedMarkers.filter(([,re])=>re.test(text)||re.test(role?.words||'')).map(([name])=>name);
  const repeats=[...text.matchAll(/\(\s*([23])\s*\)|\b(twice|thrice|three times|two times)\b/gi)].map(m=>m[1]?Number(m[1]):/twice|two times/i.test(m[2])?2:3);
  const bareCue=!!role&&!role.words;
  return markers.length||repeats.length||role?[{row:i+1,markers,repeats,
   ...(role?{speaker:role.kind,bareCue}: {})}]:[];
 });
}
async function inspect(){
 const bytes=new Uint8Array(await readVerifiedSource());
 const digest=fingerprint;
 const canvas=await import('@napi-rs/canvas');
 globalThis.DOMMatrix=canvas.DOMMatrix;
 globalThis.ImageData=canvas.ImageData;
 globalThis.Path2D=canvas.Path2D;
 const pdfjs=await import('../vendor/pdfjs/pdf.mjs');
 pdfjs.GlobalWorkerOptions.workerSrc=new URL('../vendor/pdfjs/pdf.worker.mjs',import.meta.url).href;
 const task=pdfjs.getDocument({data:bytes,isEvalSupported:false,enableXfa:false,useWasm:false,useSystemFonts:true});
 const book=await task.promise;
 const rowPages={};
 const result={status:'ok',source,sha256:digest,pageCount:book.numPages,pages:[],warnings:[],
  note:'Diagnostic only: heading locations, speaker categories, repetition markers and row counts; no prayer bodies stored. Fixed-prayer markers are candidates, not certified liturgical boundaries.'};
 if(book.numPages!==31)result.warnings.push('Page count changed (expected 31)');
 for(const number of [4,5,6,7,8,9,10]){
  if(number>book.numPages)break;
  const page=await book.getPage(number);
  const items=(await page.getTextContent()).items;
  const english=F.englishPdfItems(items);
  const rows=F.pdfRows(english,number);
  rowPages[number]=rows;
  const matches=[];
  for(let index=0;index<rows.length;index++){
   const t=rows[index].text.trim();
   for(const [name,re] of headings)if(re.test(t))matches.push({marker:name,row:index+1});
  }
  result.pages.push({pdfPage:number,items:items.length,englishItems:english.length,
   extractedRows:rows.length,cyrillicRows:rows.filter(r=>/[\u0400-\u052f]/u.test(r.text)).length,
   markers:matches});
 }
 // These pages are separate from the existing antiphon row map. A report
 // locates candidate boundaries but does not appoint or expand a prayer.
 result.fixedPrayerPages=[];
 for(const number of fixedPrayerPages){
  if(number>book.numPages)break;
  const page=await book.getPage(number);
  const items=(await page.getTextContent()).items;
  const rows=F.pdfRows(F.englishPdfItems(items),number);
  const corrected=F.cathedralClosingRows(rows,number,digest==='74cf0db74f1df45d74959969406b039102e5b11dff854a52942e6dea6be38c17');
  const closingDiagnostic=[29,30].includes(number)?{
   matched:corrected!==rows,
   rows:rows.slice(number===29?22:4,number===29?25:7).map(r=>({
    speaker:F.role(r.text)?.kind||null,
    amen:/\bAmen\b/i.test(r.text),
    mercy:/mercy/i.test(r.text),
    blessedName:/Blessed be the name/i.test(r.text),
    blessing:/Give the blessing/i.test(r.text),
    counts:(r.text.match(/\(\s*3\s*\)/g)||[]).length
   }))
  }:undefined;
  const seasonal=F.cathedralSeasonalRows(rows,number,digest==='74cf0db74f1df45d74959969406b039102e5b11dff854a52942e6dea6be38c17');
  const seasonalDiagnostic=number===11?{
   matched:seasonal!==rows,
   baptismalRows:seasonal.filter(r=>r.alternative==='baptismal').length,
   crossRows:seasonal.filter(r=>r.alternative==='cross').length
  }:undefined;
  const repeated=F.cathedralTrisagionRepeats(seasonal,number,digest===fingerprint);
  const trisagionDiagnostic=number===11?{
   matched:repeated!==seasonal,
   extractedRows:rows.slice(12).map((r,i)=>({
    row:i+13,alternative:seasonal[i+12]?.alternative||null,
    letters:r.text.replace(/[^A-Za-z]/g,'').length,
    counts:(r.text.match(/\(\s*3\s*\)/g)||[]).length,
    start:/Holy God|All you who have been baptized|To Your cross/i.test(r.text),
    ending:/mercy on us|Alleluia|resurrec|tion\./i.test(r.text),
    doxology:/Glory be to the Father/i.test(r.text),
    finalDot:/\.\s*$/.test(r.text),
    signCount:(r.text.match(/†/g)||[]).length
   }))
  }:undefined;
  // Source-only candidate boundaries; compare the original spoken letters
  // and first explicit English role without publishing the prayer words.
  let communionDiagnostic;
  if(number===27&&rows.length===37){
   const span=(first,last)=>{
    const selected=rows.slice(first-1,last);
    const firstRole=F.role(selected[0]?.text||'');
    const letters=selected.filter(r=>!F.pdfFolioLine(r.text))
     .map(r=>F.role(r.text)?.words??r.text).join(' ').replace(/[^a-z]/gi,'').toLowerCase();
    return {first,last,role:firstRole?.kind||null,letters:letters.length,
     sha256:createHash('sha256').update(letters).digest('hex')};
   };
   communionDiagnostic={preparationHeadingRow:11,faithfulHeadingRow:33,
    preparation:span(12,32),invitation:span(34,34),response:span(35,37)};
  }
  // Candidate spans from the authenticated extraction's speaker coordinates.
  // Do not include the Thanksgiving priest prayer which continues on p. 29,
  // or the separately tested counted Ambo acclamation.
  const prayerSpecs=number===28&&rows.length===34?{
   headingRow:15,heading:'Thanksgiving Litany',spans:[[16,19,'deacon'],[20,20,'all'],[21,22,'deacon'],[23,23,'all'],[24,26,'deacon'],[27,27,'all']]
  }:number===29&&rows.length===31?{
   headingRow:5,heading:'Ambo Prayer',spans:[[6,6,'deacon'],[7,7,'all'],[8,8,'deacon'],[9,10,'all'],[11,22,'priest']]
  }:null;
  let thanksgivingAmboDiagnostic;
  if(prayerSpecs){
   const compact=s=>String(s).replace(/[^a-z]/gi,'').toLowerCase();
   thanksgivingAmboDiagnostic={
    headingRow:prayerSpecs.headingRow,
    headingMatches:compact(rows[prayerSpecs.headingRow-1].text)===compact(prayerSpecs.heading),
    spans:prayerSpecs.spans.map(([first,last,expectedRole])=>{
     const selected=rows.slice(first-1,last);
     const role=F.role(selected[0].text)?.kind||null;
     const nestedRoles=selected.slice(1).filter(r=>F.role(r.text)).length;
     const letters=compact(selected.filter(r=>!F.pdfFolioLine(r.text)).map(r=>F.role(r.text)?.words??r.text).join(' '));
     return {first,last,expectedRole,role,nestedRoles,letters:letters.length,sha256:createHash('sha256').update(letters).digest('hex')};
    })
   };
  }
  result.fixedPrayerPages.push({pdfPage:number,closingDiagnostic,seasonalDiagnostic,trisagionDiagnostic,communionDiagnostic,thanksgivingAmboDiagnostic,extractedRows:rows.length,
   cyrillicRows:rows.filter(r=>/[\u0400-\u052f]/u.test(r.text)).length,
   markers:fixedPrayerMarkers(rows)});
 }
 const communion=result.fixedPrayerPages.find(p=>p.pdfPage===27)?.communionDiagnostic;
 if(!communion||communion.preparation.role!=='all'||communion.preparation.letters!==589||communion.invitation.role!=='deacon'||communion.invitation.letters!==36||communion.response.role!=='all'||communion.response.letters!==62)
  result.warnings.push('Verified Communion source boundaries changed');
 if(result.fixedPrayerPages.length!==fixedPrayerPages.length)
  result.warnings.push('Missing fixed-prayer audit pages');
 if(result.fixedPrayerPages.some(p=>p.cyrillicRows))
  result.warnings.push('Fixed-prayer English extraction retained Cyrillic rows');
 await book.destroy();
 const classified=F.cathedralAntiphonRows(rowPages);
 if(!classified)result.warnings.push('Source-specific alternative grouping rejected verified PDF.js rows');
 else{
  const counts={};for(const rows of Object.values(classified))for(const row of rows)
   if(row.alternative)counts[row.alternative]=(counts[row.alternative]||0)+1;
  result.alternativeRowCounts=counts;
  for(const [page,index] of [[5,30],[7,28],[8,1],[10,10]])
   if(classified[page][index-1].alternative)result.warnings.push('Shared prayer/entrance marked optional on page '+page);
 }
 if(result.pages.some(p=>p.cyrillicRows))result.warnings.push('English extraction retained Cyrillic rows');
 // Fail closed if an edition revision or an extraction update moves a
 // printed heading. This checks boundaries, never daily appointments.
 const expectedHash='74cf0db74f1df45d74959969406b039102e5b11dff854a52942e6dea6be38c17';
 if(result.sha256!==expectedHash)result.warnings.push('Cathedral booklet bytes changed; review source before classifying alternatives');
 const expected={
  4:['first-antiphon','sunday-antiphon'],
  5:['weekday-antiphon','typica','small-litany'],
  6:['second-antiphon','sunday-antiphon'],
  7:['weekday-antiphon','typica','only-begotten-son'],
  8:['small-litany','third-antiphon','sunday-antiphon'],
  9:['weekday-antiphon','beatitudes'],
  10:['entrance']
 };
 for(const [page,names] of Object.entries(expected)){
  const actual=result.pages.find(p=>p.pdfPage===Number(page))?.markers.map(m=>m.marker)||[];
  for(const marker of names)if(!actual.includes(marker))
   result.warnings.push('Missing '+marker+' on PDF page '+page);
 }
 result.status=result.warnings.length?'review':'ok';
 return result;
}
let result;
try{result=await inspect();}catch(e){result={status:'error',error:String(e?.message||e),
 note:'Read-only source diagnostic failed; Ora and local books unchanged.'};}
await writeFile('cathedral-pdfjs-audit.json',JSON.stringify(result,null,2)+'\n');
console.log(JSON.stringify(result,null,2));
if(result.status!=='ok')process.exitCode=1;
