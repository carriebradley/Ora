const assert=require('node:assert/strict'),path=require('node:path');
module.exports=async(page,base,artifacts)=>{
 for(const church of ['melkite','ukrainian']){
  await page.evaluate(church=>{const s=JSON.parse(localStorage.getItem('ora.settings')||'{}');s.byzChurch=church;s.byzLiturgyChurch=church;localStorage.setItem('ora.settings',JSON.stringify(s));},church);
  for(const kind of ['morning','evening','night']){
   await page.goto(`${base}index.html?tab=pray&rite=byz&date=2026-11-13&kind=${kind}`);
   assert.match(await page.locator('.byz-office-guide').innerText(),/Prayer companion/);
   assert.equal(await page.locator('.byz-unverified-pascha').count(),0,'verified 2026 basis should not be labeled unverified');
   assert.equal(await page.locator('.step .t').first().innerText(),'Sign of the Cross');
   assert.equal(await page.locator('.step .tx').first().innerText(),await page.evaluate(()=>CONTENT.TEXTS.cross));
   const summary=page.locator('.byz-fixed-psalms > summary').first();
   if(church==='ukrainian'&&kind==='morning')assert.equal(await summary.count(),0);
   else await summary.click();
   assert.equal(await page.locator('.byz-fixed-psalms .tx').first().isVisible(),true);
   assert.ok((await page.locator('.byz-fixed-psalms .tx').first().innerText()).length>100);
   if(kind==='night'){assert.match(await page.locator('.divine-office-card').innerText(),/Small Doxology/);assert.match(await page.locator('.divine-office-card').innerText(),/who proceedeth from the Father/);assert.match(await page.locator('.divine-office-card').innerText(),/Sanctify our souls/);}
   if(kind==='night')assert.doesNotMatch(await page.locator('.divine-office-card').innerText(),/Song of Simeon/);
   for(const width of [320,390]){
    await page.setViewportSize({width,height:844});
    assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth),false);
   }
  }
  for(const [date,paschal,heavenly]of [['2026-04-06',true,false],['2026-05-14',false,false],['2026-05-24',false,true]]){
   await page.goto(`${base}index.html?tab=pray&rite=byz&date=${date}&kind=morning`);
   if(date==='2026-04-06'){assert.equal(await page.locator('.byz-fixed-psalms').count(),0);assert.match(await page.locator('.byz-office-guide').innerText(),/Bright Week: use the Paschal order/);}
   const titles=await page.locator('.step .t').allTextContents();
   if(date==='2026-04-06')assert.equal(titles.includes('Trisagion Prayers'),false);
   assert.equal(titles.includes('O Heavenly King'),heavenly);
   assert.equal(titles.includes('Paschal opening · three times'),paschal);
  }
  // A future seasonal prayer order is calculated, not a diocesan appointment.
  await page.goto(`${base}index.html?tab=pray&rite=byz&date=2027-03-28&kind=morning`);
  assert.match(await page.locator('.byz-unverified-pascha').innerText(),/calculated Gregorian Pascha.*not yet been verified/);
  assert.equal(await page.locator('.step .t').first().innerText(),'Sign of the Cross');
  for(const width of [320,390]){
   await page.setViewportSize({width,height:844});
   assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth),false,'unverified calendar note fits phone');
  }
  await page.goto(`${base}index.html?tab=calendar&rite=byz&date=2027-03-28`);
  const calendarCard=page.locator('.calendar-byz-saints').locator('..');
  assert.match(await calendarCard.innerText(),/Pascha.*calculated; not yet verified for this church/);
  await page.goto(`${base}index.html?tab=calendar&rite=byz&date=2026-04-05`);
  assert.doesNotMatch(await page.locator('.calendar-byz-saints').locator('..').innerText(),/calculated; not yet verified for this church/);
 }
 const matinsUrl=`${base}index.html?tab=pray&rite=byz&date=2026-12-06&kind=morning`;
 const readingSize=await page.evaluate(()=>{
  const s=JSON.parse(localStorage.getItem('ora.settings')||'{}');
  localStorage.setItem('ora.settings',JSON.stringify({...s,readingSize:'large'}));
  return s.readingSize;
 });
 await page.goto(matinsUrl);
 const card=page.locator('.divine-office-card');
 assert.match(await card.innerText(),/Great Matins · Reader’s selections/);
 assert.equal(await card.locator('.byz-fixed-psalms').count(),6);
 assert.equal(await card.locator('.byz-fixed-psalms > summary').count(),0);
 assert.equal(await card.locator('.byz-repeated-verses').count(),6);
 assert.equal(await card.locator('.byz-repeated-verses').last().isVisible(),true);
 const gospel=card.locator('.step').filter({hasText:'Matins Gospel · Luke 24:36–53'});
 assert.equal(await gospel.locator('.tx').isVisible(),true);
 assert.match(await gospel.innerText(),/1582/);
 const gospelText=await gospel.locator('.tx').innerText();
 assert.match(gospelText,/^A reading of the holy Gospel according to Luke\.\s+Glory be to You, O Lord, glory be to You!/);
 assert.match(gospelText,/praising and blessing God[\s\S]*Glory be to You, O Lord, glory be to You!$/);
 assert.equal(await card.locator('.byz-propers-source').count(),0);
 assert.match(await card.locator('.byz-office-guide a').getAttribute('href'),/royaldoors\.net/);
 const titles=await card.locator('.step > .t').allTextContents();
 assert.deepEqual(titles.slice(titles.indexOf('Opening verses')+1,titles.indexOf('God the Lord · Tone 3')),
  ['The Six Psalms · First group','Between the two groups of psalms','The Six Psalms · Second group',
   'Conclusion of the Six Psalms','Great Litany · reader’s responses']);
 assert.deepEqual(titles.slice(titles.indexOf('Ode 8'),titles.indexOf('The Praises')+1),
  ['Ode 8','Magnificat','Ode 9','Small Litany · after Ode 9','Holy is the Lord','Hymn of Light','The Praises']);
 for(const [title,count] of [['Small Litany · after the Evlogitaria',3],['Lytia Litany · reader’s responses',12],['Small Litany · after Ode 9',3]]){
  const responses=card.locator('.step').filter({has:page.getByText(title,{exact:true})}).locator('.tx');
  assert.equal(await responses.isVisible(),true);
  assert.equal(((await responses.innerText()).match(/Lord, have mercy\./g)||[]).length,count);
 }
 assert.deepEqual(titles.slice(-7),['Great Doxology','Trisagion Hymn','Closing troparion · Tone 2','Lord, have mercy · 40 times',
  'More honourable than the Cherubim','Glory and now · final prayers','Reader’s dismissal']);
 for(const title of ['Reader’s opening','Reader’s dismissal']){
  const formula=card.locator('.step').filter({has:page.getByText(title,{exact:true})}).locator('.tx');
  assert.equal(await formula.isVisible(),true);
  assert.match(await formula.innerText(),/have mercy on us\. Amen\./);
 }
 assert.equal(await card.locator('.byz-matins-gap').count(),0);
 const doxology=card.locator('.step').filter({has:page.getByText('Great Doxology',{exact:true})}).locator('.tx');
 assert.equal(await doxology.isVisible(),true);
 assert.match(await doxology.innerText(),/in Your light we see light/);
 const ode4=card.locator('.step').filter({has:page.getByText('Ode 4',{exact:true})}).locator('.tx');
 assert.equal(await ode4.isVisible(),true);
 assert.match(await ode4.innerText(),/conversed with death for the sake of/);
 const light=card.locator('.step').filter({has:page.getByText('Hymn of Light',{exact:true})}).locator('.tx');
 assert.equal(await light.isVisible(),true);
 assert.match(await light.innerText(),/Nicholas/);
 assert.equal(await page.evaluate(()=>document.documentElement.style.getPropertyValue('--reading-scale')),'1.18');
 for(const width of [320,390]){
  await page.setViewportSize({width,height:844});
  assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth),false);
 }
 await page.goto(`${base}index.html?tab=pray&rite=byz&date=2026-12-03&kind=morning`);
 assert.match(await card.innerText(),/Daily Matins · Reader’s selections/);
 assert.match(await card.innerText(),/Magnificat/);
 assert.match(await card.innerText(),/Small Doxology/);
 const weekdayTitles=await card.locator('.step > .t').allTextContents();
 assert.deepEqual(weekdayTitles.slice(weekdayTitles.indexOf('Opening verses')+1,weekdayTitles.indexOf('Psalm of repentance')),[
  'The Six Psalms · First group','Between the two groups of psalms','The Six Psalms · Second group',
  'Conclusion of the Six Psalms','Great Litany · reader’s responses','God the Lord','Troparion of Prophet Zephaniah · Tone 2','Glory and now','Appointed Theotokion · Tone 2',
  'First psalter reading and sessional hymn','Second psalter reading and sessional hymn'
 ]);
 const midpoint=card.locator('.step').filter({has:page.getByText('Between the two groups of psalms',{exact:true})}).locator('.tx');
 assert.equal(await midpoint.isVisible(),true);
 assert.equal(((await midpoint.innerText()).match(/Lord, have mercy\./g)||[]).length,3);
 const repeated=card.locator('.byz-repeated-verses');
 assert.equal(await repeated.count(),6);
 for(const verse of await repeated.all())assert.equal(await verse.isVisible(),true);
 assert.deepEqual(await repeated.evaluateAll(nodes=>nodes.map(node=>node.parentElement.previousElementSibling.textContent)),
  ['Psalm 3','Psalm 37','Psalm 62','Psalm 87','Psalm 102','Psalm 142']);
 assert.equal(((await repeated.last().innerText()).match(/Hear, O Lord, my prayer/g)||[]).length,2);
 const zephaniah=card.locator('.step').filter({has:page.getByText('Troparion of Prophet Zephaniah · Tone 2',{exact:true})});
 assert.equal(await zephaniah.locator('.tx').isVisible(),true);
 assert.equal(((await zephaniah.locator('.tx').innerText()).match(/prophet, Zephaniah/g)||[]).length,2);
 assert.match(await zephaniah.innerText(),/Edmonton.*Divine Liturgy.*Daily Matins/);
 const weekdayMagnificat=card.locator('.step').filter({has:page.getByText('Magnificat',{exact:true})}).locator('.tx');
 assert.equal(await weekdayMagnificat.isVisible(),true);
 assert.equal(((await weekdayMagnificat.innerText()).match(/The more honourable than the Cherubim/g)||[]).length,6);
 assert.deepEqual(weekdayTitles.slice(weekdayTitles.indexOf('Magnificat'),weekdayTitles.indexOf('The Praises')+1),[
  'Magnificat','Ode 9','It is Truly Right','Small Litany · reader’s responses','Hymn of Light · Thursday','The Praises'
 ]);
 const weekdayLight=card.locator('.step').filter({has:page.getByText('Hymn of Light · Thursday',{exact:true})});
 assert.equal(await weekdayLight.locator('.tx').isVisible(),true);
 assert.match(await weekdayLight.locator('.tx').innerText(),/Apostles of the Savior[\s\S]*All-pure Virgin/);
 assert.match(await weekdayLight.innerText(),/Ora English rendering/);
 assert.deepEqual(weekdayTitles.slice(weekdayTitles.indexOf('Small Doxology')),[
  'Small Doxology','Vouchsafe, O Lord','Lord, have mercy · 12 times',
  'Appointed aposticha · first hymn','Aposticha verses · Psalm 89:14–16','Appointed aposticha · second hymn',
  'Aposticha verse · Psalm 89:17','Appointed aposticha · third hymn','Aposticha · Glory and now','Appointed aposticha · final hymn','Psalm 91:2–3',
  'Trisagion Prayers','Our Father','Appointed closing troparia','Lord, have mercy · 40 times',
  'More honourable than the Cherubim','Glory and now · final prayers','Reader’s dismissal'
 ]);
 assert.match(await card.innerText(),/this day without sin/);
 for(const title of ['Aposticha verses · Psalm 89:14–16','Aposticha verse · Psalm 89:17']){
  const section=card.locator('.step').filter({has:page.getByText(title,{exact:true})});
  assert.equal(await section.locator('.byz-fixed-psalms .tx').isVisible(),true);
  assert.ok((await section.locator('.byz-fixed-psalms .tx').innerText()).trim().length>20);
  assert.equal(await section.locator('summary').count(),0);
 }
 assert.equal(weekdayTitles.filter(t=>t.startsWith('Appointed aposticha')).length,4);
 assert.match(await card.innerText(),/Appointed closing troparia/);
 const weekdayDismissal=card.locator('.step').filter({has:page.getByText('Reader’s dismissal',{exact:true})}).locator('.tx');
 assert.equal(await weekdayDismissal.isVisible(),true);
 assert.match(await weekdayDismissal.innerText(),/have mercy on us\. Amen\./);
 assert.doesNotMatch(await weekdayDismissal.innerText(),/and save us/);
 const finalResponses=card.locator('.step').filter({has:page.getByText('Glory and now · final prayers',{exact:true})}).locator('.tx');
 assert.equal(((await finalResponses.innerText()).match(/Lord, have mercy\./g)||[]).length,3);
 assert.doesNotMatch(await card.innerText(),/Luke 24:36–53|First appointed psalter reading|Resurrection Canon/);
 for(const [date,saint,weekday] of [['2026-12-07','Ambrose','Monday'],['2026-12-08','Patapius','Tuesday']]){
  await page.goto(`${base}index.html?tab=pray&rite=byz&date=${date}&kind=morning`);
  assert.match(await card.innerText(),/Daily Matins · Reader’s selections/);
  assert.equal(await card.getByText(new RegExp(`^Troparion of St\\. ${saint} · Tone`)).isVisible(),true);
  assert.equal(await card.getByText(`Hymn of Light · ${weekday}`,{exact:true}).isVisible(),true);
  assert.equal(await card.locator('.byz-fixed-psalms > summary').count(),0);
  assert.ok(await card.locator('.byz-matins-gap').count()>0);
 }
 await page.goto(`${base}index.html?tab=pray&rite=byz&date=2026-12-09&kind=morning`);
 assert.doesNotMatch(await card.innerText(),/Great Matins|Matins Gospel · Luke|Hymn of Light · Thursday/);
 await page.evaluate(()=>{
  const s=JSON.parse(localStorage.getItem('ora.settings')||'{}');
  localStorage.setItem('ora.settings',JSON.stringify({...s,byzChurch:'melkite'}));
 });
 await page.goto(matinsUrl);
 assert.doesNotMatch(await card.innerText(),/Great Matins|Matins Gospel · Luke/);
 await page.goto(`${base}index.html?tab=pray&rite=byz&date=2026-12-03&kind=morning`);
 assert.doesNotMatch(await card.innerText(),/Hymn of Light · Thursday/);
 await page.evaluate(readingSize=>{
  const s=JSON.parse(localStorage.getItem('ora.settings')||'{}');
  localStorage.setItem('ora.settings',JSON.stringify({...s,byzChurch:'ukrainian',readingSize}));
 },readingSize);
 await page.goto(`${base}index.html?tab=pray&rite=byz&date=2026-11-15&kind=morning`);
 assert.match(await page.locator('.divine-office-card').innerText(),/Resurrection troparion · Tone 8/);
 assert.match(await page.locator('.divine-office-card').innerText(),/Thou didst descend from on high/);
 await page.goto(`${base}index.html?tab=pray&rite=byz&date=2026-11-14&kind=evening`);
 assert.match(await page.locator('.divine-office-card').innerText(),/Resurrection troparion · Tone 8/);
 await page.goto(`${base}index.html?tab=pray&rite=byz&date=2026-11-15&kind=evening`);
 assert.doesNotMatch(await page.locator('.divine-office-card').innerText(),/Resurrection troparion/);
 for(const [date,kind,pattern]of [['2026-11-20','evening',/Entrance of the Mother of God · Troparion/],['2026-11-21','morning',/Entrance of the Mother of God · Troparion/],['2026-12-24','evening',/Nativity of our Lord · Troparion/]]){
  await page.goto(`${base}index.html?tab=pray&rite=byz&date=${date}&kind=${kind}`);
  assert.match(await page.locator('.divine-office-card').innerText(),pattern);
 }
 await page.goto(`${base}index.html?tab=pray&rite=byz&date=2026-11-13&kind=night`);
 for(const colorScheme of ['light','dark']){
  await page.emulateMedia({colorScheme});await page.setViewportSize({width:390,height:844});
  await page.evaluate(()=>{const h=[...document.querySelectorAll('.step>.t')].find(el=>el.textContent==='Prayer to the Mother of God');if(!h)throw Error('Compline heading missing');scrollTo(0,h.getBoundingClientRect().top+scrollY-document.querySelector('header').getBoundingClientRect().height-16);});
  assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth),false);
  await page.screenshot({path:path.join(artifacts,`byzantine-expanded-preview-${colorScheme}.jpg`),type:'jpeg',quality:30});
 }
 await page.emulateMedia({colorScheme:'light'});
 await page.setViewportSize({width:390,height:844});
 console.log('Byzantine companions: both churches, all three hours, Psalm text, phone widths and seasonal opening boundaries passed.');
};
