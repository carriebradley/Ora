'use strict';
// End-to-end, read-only/source-local verification. The PDF is downloaded to
// this ephemeral runner and selected as a browser-local file: never uploaded
// by Ora or copied to the repository/artifacts.
const assert=require('node:assert/strict');
const {spawn}=require('node:child_process');
const fs=require('node:fs');
const {createHash}=require('node:crypto');
const {readVerifiedSource}=require('../tools/cathedral-source.cjs');
const {chromium}=require('playwright');
const base='http://127.0.0.1:8765/';
const sleep=ms=>new Promise(resolve=>setTimeout(resolve,ms));
(async()=>{
 let server,instance;
 try{
  const buffer=await readVerifiedSource();
  server=spawn('python3',['-m','http.server','8765'],{stdio:'ignore'});
  let online=false;
  for(let i=0;i<40;i++){
   try{const r=await fetch(base,{signal:AbortSignal.timeout(1000)});if(r.ok){online=true;break;}}catch(_){}
   await sleep(250);
  }
  assert.ok(online,'Local Ora HTTP server did not start');
  instance=await chromium.launch({headless:true,
   ...(process.env.ORA_CHROMIUM?{executablePath:process.env.ORA_CHROMIUM}:{}),
   args:['--no-sandbox']});
  const context=await instance.newContext({viewport:{width:390,height:844},serviceWorkers:'block'});
  const page=await context.newPage();
  await page.goto(base+'index.html?tab=liturgy&date=2026-11-11');
  await page.locator('[data-act="liturgyview"][data-v="byz"]').click();
  assert.equal(await page.locator('.liturgical-text').getAttribute('data-text-id'),'chrysostom');
  await page.locator('.reader-offline > summary').click();
  await page.locator('#liturgical-file').setInputFiles({
   name:'cathedral-source.pdf',mimeType:'application/pdf',buffer
  });
  await page.waitForFunction(()=>{
   const r=document.querySelector('.reader-inline-text');
   return r&&r.querySelectorAll('details.byz-antiphon-option').length>=9;
  },null,{timeout:90000});
  const report=await page.evaluate(()=>{
   const root=document.querySelector('.reader-inline-text');
   const choices=[...root.querySelectorAll('details.byz-antiphon-option')];
   const shared=[...root.children].filter(el=>!el.matches('details'))
     .map(el=>el.textContent||'').join(' ');
   return {
    status:'ok',
    choiceCount:choices.filter(el=>!/(?:Baptismal Hymn|Exaltation of the Cross)/i.test(el.querySelector('summary')?.textContent||'')).length,
    seasonalChoices:choices.filter(el=>/(?:Baptismal Hymn|Exaltation of the Cross)/i.test(el.querySelector('summary')?.textContent||'')).map(el=>({label:el.querySelector('summary').textContent,closed:!el.open,hasPrayer:/(?:all you who have been baptized|to your cross)/i.test(el.textContent||'')})),
    hymnCounts:(()=>{
     const ordinary=shared.match(/Holy God,\s*Holy and Mighty,\s*Holy and Immortal/gi)||[];
     const baptism=choices.find(el=>/Baptismal Hymn/i.test(el.querySelector('summary')?.textContent||''));
     const cross=choices.find(el=>/Exaltation of the Cross/i.test(el.querySelector('summary')?.textContent||''));
     return {ordinary:ordinary.length,baptismal:(baptism?.textContent.match(/All you who have been baptized/gi)||[]).length,cross:(cross?.textContent.match(/To Your cross,\s*O Master/gi)||[]).length};
    })(),
    seasonalLeaks:/(?:all you who have been baptized|to your cross)/i.test(shared),
    choicesClosed:choices.every(el=>!el.open),
    sharedSmallLitany:shared.includes('Small Litany'),
    sharedHymn:shared.includes('Only-Begotten Son'),
    sharedEntrance:/Entrance of Christ|Small Entrance/i.test(shared),
    closingResponses:(()=>{
     // The speaker and prayer are separate adjacent spans; textContent on
     // their parent concatenates them (e.g. AllAmen.) without whitespace.
     // Count spoken words, not the decorative speaker label.
     const responses=[...root.querySelectorAll('.byz-prayer-line')].map(el=>el.querySelector('.byz-prayer-words')?.textContent||el.textContent||'');
     const ambo=responses.filter(t=>/Blessed be the name of the Lord,\s*now and for ever\./i.test(t));
     const dismissal=responses.filter(t=>/Give the blessing\./i.test(t)&&/Lord,\s*have mercy\./i.test(t));
     const count=(s,re)=>(s.match(re)||[]).length;
     return {ambo:ambo.length===1?count(ambo[0],/Blessed be the name of the Lord,\s*now and for ever\./gi):0,
      amboAmen:ambo.length===1?count(ambo[0],/\bAmen\./gi):0,
      dismissal:dismissal.length===1?count(dismissal[0],/Lord,\s*have mercy\./gi):0,
      blessing:dismissal.length===1?count(dismissal[0],/Give the blessing\./gi):0};
    })(),
    pageOverflow:document.documentElement.scrollWidth>innerWidth
   };
  });
  // The authenticated p. 27 comparison passed in #247. Require it in CI
  // rather than silently skipping missing source evidence.
  const sourceReportPath='cathedral-pdfjs-audit.json';
  if(fs.existsSync(sourceReportPath)){
   const sourceReport=JSON.parse(fs.readFileSync(sourceReportPath,'utf8'));
   const expected=sourceReport.fixedPrayerPages?.find(p=>p.pdfPage===27)?.communionDiagnostic;
   if(expected){
    const actual=await page.evaluate(()=>{
     const root=document.querySelector('.reader-inline-text');
     const nodes=[...root.children];
     const plain=el=>el?.querySelector('.byz-prayer-words')?.textContent??el?.textContent??'';
     const role=el=>['all','deacon','priest','clergy','other'].find(r=>el?.classList.contains('byz-role-'+r))||null;
     const compact=text=>text.replace(/[^a-z]/gi,'').toLowerCase();
     const prep=nodes.findIndex(el=>/^(?:prayers?before(?:holy)?communion|preparationfor(?:holy)?communion)$/.test(compact(plain(el))));
     const faithful=nodes.findIndex((el,i)=>i>prep&&compact(plain(el))==='communionofthefaithful');
     const prayers=(start,end)=>nodes.slice(start,end).filter(el=>el.matches('.byz-prayer-line'));
     const pack=lines=>({role:role(lines[0]),lineCount:lines.length,words:lines.map(plain).join(' ')});
     const between=prep>=0&&faithful>prep?prayers(prep+1,faithful):[];
     const following=faithful>=0?prayers(faithful+1,nodes.length):[];
     return {preparationHeading:prep>=0,preparationSemanticHeading:prep>=0&&nodes[prep].matches('h3,h4'),
      faithfulHeading:faithful>=0,faithfulSemanticHeading:faithful>=0&&nodes[faithful].matches('h3,h4'),
      preparation:pack(between),invitation:pack(following.slice(0,1)),response:pack(following.slice(1,2))};
    });
    const compare=(name)=>{
     const {words,role,lineCount}=actual[name],letters=words.replace(/[^a-z]/gi,'').toLowerCase();
     return {sourceRole:expected[name].role,displayRole:role,roleMatches:role===expected[name].role,
      sourceLetters:expected[name].letters,displayLetters:letters.length,lineCount,
      lettersMatch:createHash('sha256').update(letters).digest('hex')===expected[name].sha256};
    };
    report.communion={preparationHeading:actual.preparationHeading,preparationSemanticHeading:actual.preparationSemanticHeading,
     faithfulHeading:actual.faithfulHeading,faithfulSemanticHeading:actual.faithfulSemanticHeading,
     preparation:compare('preparation'),invitation:compare('invitation'),response:compare('response')};
   }
  }
  // Diagnostic only until each candidate boundary is independently reviewed.
  // Compare ordered lines after the heading, never search the entire service
  // for a repeated mercy response. Only normalized lengths/digests leave
  // the browser; the prayer bodies do not enter the audit report.
  if(fs.existsSync(sourceReportPath)){
   const sourceReport=JSON.parse(fs.readFileSync(sourceReportPath,'utf8'));
   const groups=[{name:'thanksgiving',page:28,heading:'thanksgivinglitany',count:6},{name:'ambo',page:29,heading:'amboprayer',count:5}];
   const actual=await page.evaluate(groups=>{
    const nodes=[...document.querySelector('.reader-inline-text').children];
    const compact=s=>String(s).replace(/[^a-z]/gi,'').toLowerCase();
    const plain=el=>el?.querySelector('.byz-prayer-words')?.textContent??el?.textContent??'';
    const role=el=>['all','deacon','priest','clergy','other'].find(r=>el?.classList.contains('byz-role-'+r))||null;
    return groups.map(g=>{
     const headings=nodes.flatMap((el,i)=>compact(plain(el))===g.heading?[i]:[]);
     if(headings.length!==1)return {name:g.name,headingCount:headings.length,semanticHeading:false,lines:[]};
     const index=headings[0];
     const lines=[];
     for(let i=index+1;i<nodes.length&&lines.length<g.count;i++){
      const el=nodes[i];
      if(el.matches('h3,h4,details'))break;
      if(el.matches('.byz-prayer-line'))lines.push({role:role(el),letters:compact(plain(el))});
     }
     return {name:g.name,headingCount:1,semanticHeading:nodes[index].matches('h3,h4'),lines};
    });
   },groups);
   report.thanksgivingAmbo=groups.map((g,i)=>{
    const source=sourceReport.fixedPrayerPages?.find(p=>p.pdfPage===g.page)?.thanksgivingAmboDiagnostic;
    const display=actual[i];
    return {name:g.name,sourceHeadingMatches:source?.headingMatches??false,
     displayHeadingCount:display.headingCount,semanticHeading:display.semanticHeading,
     displayLineCount:display.lines.length,
     spans:(source?.spans||[]).map((span,index)=>{
      const line=display.lines[index];
      return {first:span.first,last:span.last,sourceRole:span.role,expectedRole:span.expectedRole,
       nestedRoles:span.nestedRoles,displayRole:line?.role??null,sourceLetters:span.letters,
       displayLetters:line?.letters.length??0,
       roleMatches:!!line&&span.role===span.expectedRole&&span.role===line.role,
       lettersMatch:!!line&&createHash('sha256').update(line.letters).digest('hex')===span.sha256};
     })};
   });
  }
  if(process.env.ORA_CATHEDRAL_PDF||fs.existsSync(sourceReportPath)){
   const t=report.thanksgivingAmbo?.find(g=>g.name==='thanksgiving');
   assert.ok(t,'Missing authenticated Thanksgiving Litany comparison');
   assert.ok(t.sourceHeadingMatches&&t.displayHeadingCount===1&&t.semanticHeading,'Thanksgiving Litany heading must remain semantic and unique');
   assert.equal(t.spans.length,6,'Six Thanksgiving petitions and responses');
   assert.equal(t.displayLineCount,6);
   const expectedThanksgiving=[['deacon',132],['all',13],['deacon',47],['all',13],['deacon',124],['all',10]];
   for(const [i,[role,letters]] of expectedThanksgiving.entries()){
    const part=t.spans[i];
    assert.equal(part.sourceRole,role,'Thanksgiving source role '+(i+1));
    assert.equal(part.sourceLetters,letters,'Thanksgiving source length '+(i+1));
    assert.equal(part.nestedRoles,0,'Unexpected nested source role '+(i+1));
    assert.equal(part.roleMatches,true,'Thanksgiving display role '+(i+1));
    assert.equal(part.lettersMatch,true,'Thanksgiving text parity '+(i+1));
   }
   const ambo=report.thanksgivingAmbo?.find(g=>g.name==='ambo');
   assert.ok(ambo,'Missing authenticated Ambo Prayer comparison');
   assert.ok(ambo.sourceHeadingMatches&&ambo.displayHeadingCount===1&&ambo.semanticHeading,'Ambo Prayer heading must remain semantic and unique');
   assert.equal(ambo.spans.length,5,'Five Ambo Prayer passages');
   assert.equal(ambo.displayLineCount,5);
   for(const [i,[role,letters]] of [['deacon',19],['all',18],['deacon',18],['all',58],['priest',478]].entries()){
    const part=ambo.spans[i];
    assert.equal(part.sourceRole,role,'Ambo source role '+(i+1));
    assert.equal(part.sourceLetters,letters,'Ambo source length '+(i+1));
    assert.equal(part.nestedRoles,0,'Unexpected nested Ambo source role '+(i+1));
    assert.equal(part.roleMatches,true,'Ambo display role '+(i+1));
    assert.equal(part.lettersMatch,true,'Ambo text parity '+(i+1));
   }
   const c=report.communion;
   assert.ok(c,'Missing authenticated Communion source comparison');
   assert.ok(c.preparationHeading&&c.preparationSemanticHeading&&c.faithfulHeading&&c.faithfulSemanticHeading,'Communion headings must remain semantic and present');
   for(const [name,role,letters] of [['preparation','all',589],['invitation','deacon',36],['response','all',62]]){
    const part=c[name];
    assert.equal(part.sourceRole,role,name+' source speaker');
    assert.equal(part.sourceLetters,letters,name+' verified source length');
    assert.equal(part.roleMatches,true,name+' displayed speaker');
    assert.equal(part.lettersMatch,true,name+' source/display letter parity');
   }
  }
  assert.equal(report.choiceCount,9,'Three independent antiphon sets must yield nine choices');
  assert.equal(report.choicesClosed,true,'Do not appoint parish alternatives automatically');
  assert.deepEqual(report.seasonalChoices,[{label:'Baptismal Hymn (appointed feasts only)',closed:true,hasPrayer:true},{label:'Exaltation of the Cross (appointed feasts only)',closed:true,hasPrayer:true}]);
  assert.equal(report.seasonalLeaks,false,'Feast-only hymns must not appear in the ordinary prayer flow');
  assert.deepEqual(report.hymnCounts,{ordinary:4,baptismal:4,cross:4},'Each opening stanza is sung three times; the final stanza occurs once');
  assert.equal(report.sharedSmallLitany,true,'The shared Small Litany must remain available');
  assert.equal(report.sharedHymn,true,'Only-Begotten Son must stay outside optional choices');
  assert.equal(report.sharedEntrance,true,'Entrance must follow the optional Beatitudes');
  assert.equal(report.pageOverflow,false,'The private prayer display must fit a phone');
  assert.deepEqual(report.closingResponses,{ambo:3,amboAmen:1,dismissal:3,blessing:1},'Both closing responses must preserve the printed repetition boundaries');
  fs.writeFileSync('cathedral-browser-audit.json',JSON.stringify(report,null,2)+'\n');
  console.log(JSON.stringify(report));
 }catch(e){const report={status:'error',error:String(e?.message||e)};
  fs.writeFileSync('cathedral-browser-audit.json',JSON.stringify(report,null,2)+'\n');
  console.error(JSON.stringify(report));process.exitCode=1;
 }finally{if(instance)await instance.close();if(server)server.kill('SIGTERM');}
})();
