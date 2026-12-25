const assert=require('node:assert/strict');
const path=require('node:path');
module.exports=async function(page,base,artifacts){
  await page.goto(`${base}index.html?tab=pray&rite=roman&date=2027-01-11&kind=morning`);
  for(const kind of ['morning','evening','night']){
    await page.goto(`${base}index.html?tab=pray&rite=roman&date=2027-01-11&kind=${kind}`);
    assert.equal(await page.locator('.prayer-opening').count(),1);
    assert.equal(await page.locator('.prayer-opening .tx').innerText(),await page.evaluate(()=>CONTENT.TEXTS.cross));
    assert.equal(await page.evaluate(()=>document.querySelector('.prayer-opening').compareDocumentPosition(document.querySelector('#st0'))&Node.DOCUMENT_POSITION_FOLLOWING),4);
    const psalmodyCredit=page.locator('#st0 .roman-psalmody-credit');
    if(kind==='morning'||kind==='evening'){
      assert.equal(await psalmodyCredit.count(),1,kind);
      assert.equal(await psalmodyCredit.textContent(),'Psalms and biblical canticles · Douay–Rheims');
      const section=await psalmodyCredit.evaluate(el=>({
        heading:el.previousElementSibling?.textContent,
        psalms:el.closest('.sec').querySelectorAll('.psalm').length
      }));
      assert.deepEqual(section,{heading:'Psalmody',psalms:3},kind);
    }else{
      assert.equal(await psalmodyCredit.count(),0,kind);
    }  }
  await page.goto(`${base}index.html?tab=pray&rite=roman&date=2027-01-11&kind=morning`);
  const assertInvitatory=async()=>{
    const intro=page.locator('#st0 .sec').first();
    assert.equal(await page.locator('[data-act="romaninvitatory"]').count(),0,'no optional button');
    assert.match(await intro.textContent(),/Invitatory verse.*Lord, open my lips.*mouth will proclaim your praise/s);
    assert.doesNotMatch(await intro.textContent(),/God, come to my assistance|Glory to the Father/);
  };
  await assertInvitatory();
  assert.match(await page.locator('#st0').innerText(),/I lift up my heart to you, O Lord/,'proper psalms unchanged');
  for(const other of ['evening','night']){
    await page.locator('[data-act="kind"][data-v="'+other+'"]').click();
    const intro=page.locator('#st0 .sec').first();
    assert.equal(await intro.locator(':scope > b').textContent(),'Opening',other+' opening unchanged');
    assert.doesNotMatch(await intro.textContent(),/Invitatory verse/);
  }
  await page.locator('[data-act="kind"][data-v="morning"]').click();
  await assertInvitatory();
  await page.locator('#hdr [data-act="next"]').click();
  assert.equal(await page.locator('#dp').inputValue(),'2027-01-12');
  await assertInvitatory();
  await page.locator('#hdr [data-act="prev"]').click();
  assert.equal(await page.locator('#dp').inputValue(),'2027-01-11');
  await assertInvitatory();
  await page.reload();
  await assertInvitatory();
  const official=page.locator('#st0');
  assert.match(await official.innerText(),/I lift up my heart to you, O Lord/);
  assert.match(await official.locator('.sec').filter({hasText:/Hymn · historical English/i}).first().textContent(),/historical English/);
  assert.match(await official.innerText(),/Concluding prayer/i);
  assert.match(await official.innerText(),/Give us your Spirit, Lord/);
  assert.match(await official.innerText(),/he has come to his people and set them free/);
  assert.doesNotMatch(await official.innerText(),/Intercessions \(devotional\)|Scriptural refrain:/);
  assert.equal(await official.locator('.roman-office-credit').count(),1);
  // The January 11 Monday Vespers source must survive actual browser rendering.
  await page.goto(`${base}index.html?tab=pray&rite=roman&date=2027-01-11&kind=evening`);
  const evening=page.locator('#st0');
  assert.match(await evening.innerText(),/Hymn · historical English/i);
  assert.match(await evening.innerText(),/Lord, bless your people/i);
  assert.match(await evening.innerText(),/Be compassionate to those who have died/i);
  const sequence=await evening.locator('.sec > b').allTextContents();
  const ordered=['Responsory','Magnificat','Intercessions','Our Father','Concluding prayer','Conclusion'];
  let lastIndex=-1;
  for(const section of ordered){
    const nextIndex=sequence.indexOf(section);
    assert.ok(nextIndex>lastIndex,'missing or out-of-order published Vespers '+section);
    lastIndex=nextIndex;
  }
  // Move across Advent's opening evening with the app's date controls.
  await page.goto(`${base}index.html?tab=pray&rite=roman&date=2026-11-28&kind=evening`);
  const adventHour=()=>page.locator('#st0').evaluate(el=>{
    const sections=Array.from(el.querySelectorAll('.sec'));
    const title=sec=>sec.querySelector('b')?.textContent||'';
    const gospel=sections.find(sec=>['Benedictus','Magnificat'].includes(title(sec)));
    return {
      heading:el.querySelector('.roman-office-heading')?.textContent||'',
      reading:title(sections.find(sec=>title(sec).startsWith('Short reading'))||el),
      gospel:gospel?title(gospel):'',
      antiphons:Array.from(gospel?.querySelectorAll('.ant')||[],ant=>ant.textContent),
      collect:sections.find(sec=>title(sec)==='Concluding prayer')?.textContent||''
    };
  });
  const firstAdvent=await adventHour();
  assert.match(firstAdvent.heading,/^Evening Prayer I · .*Psalter Week I$/);
  assert.equal(firstAdvent.reading,'Short reading · 1 Thessalonians 5:23-24');
  assert.equal(firstAdvent.gospel,'Magnificat');

  await page.locator('#hdr [data-act="next"]').click();
  assert.equal(await page.locator('#dp').inputValue(),'2026-11-29');
  const secondAdvent=await adventHour();
  assert.match(secondAdvent.heading,/^Evening Prayer II \(Vespers\) · Psalter Week I$/);
  assert.equal(secondAdvent.reading,'Short reading · Philippians 4:4-7');
  assert.equal(secondAdvent.gospel,'Magnificat');

  await page.locator('[data-act="kind"][data-v="morning"]').click();
  const morningAdvent=await adventHour();
  assert.match(morningAdvent.heading,/^Morning Prayer \(Lauds\) · Psalter Week I$/);
  assert.equal(morningAdvent.reading,'Short reading · Romans 13:11-12');
  assert.equal(morningAdvent.gospel,'Benedictus');
  const adventHours=[firstAdvent,secondAdvent,morningAdvent];
  for(const {antiphons,collect} of adventHours){
    assert.equal(antiphons.length,2);
    assert.equal(antiphons[0],antiphons[1]);
    assert.ok(collect);
  }
  assert.equal(new Set(adventHours.map(hour=>hour.antiphons[0])).size,3);
  assert.equal(new Set(adventHours.map(hour=>hour.collect)).size,1);
  console.log('First Sunday of Advent: Saturday Evening Prayer I, Sunday Evening Prayer II and Sunday Lauds passed.');

  await page.goto(`${base}index.html?tab=pray&rite=roman&date=2027-01-11&kind=morning`);
  for(const colorScheme of ['light','dark'])for(const width of [320,390]){
    await page.emulateMedia({colorScheme});await page.setViewportSize({width,height:844});
    assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth),false);
    await page.screenshot({path:path.join(artifacts,`roman-icel-${width}-${colorScheme}.png`),fullPage:true});
    if(width===390)await page.screenshot({path:path.join(artifacts,`roman-icel-preview-${colorScheme}.jpg`),type:'jpeg',quality:30,fullPage:false});
  }
  for(const [date,kind,pattern]of [
    ['2027-01-25','morning',/persecutor of Christ/],['2027-01-25','evening',/instrument.*Paul|Apostle Paul/is],
    ['2027-02-22','morning',/strengthen the faith of your brothers/],
    ['2027-04-03','evening',/Evening Prayer I/],['2027-04-07','morning',/John Baptist de la Salle/],
    ['2027-05-07','evening',/Father will send the Holy Spirit/],
    ['2027-05-17','morning',/disciples devoted themselves with one accord/],
    ['2027-05-17','evening',/Woman, behold your son/],
    ['2027-05-31','evening',/All generations will call me blessed/],
    ['2027-02-01','morning',/LXX2012/],['2026-11-17','morning',/Elizabeth/],
    ['2027-06-21','morning',/Aloysius/]
  ]){
    await page.goto(`${base}index.html?tab=pray&rite=roman&date=${date}&kind=${kind}`);
    const text=await page.locator('#st0').innerText();assert.match(text,pattern);
    assert.doesNotMatch(text,/Intercessions \(devotional\)|Short reading \(traditional chapter\)|Scriptural refrain:/);
    assert.equal(await page.locator('.prayer-opening').count(),1);
  }
  for(const kind of ['readings','daytime','terce','sext','none']){
    await page.goto(`${base}index.html?tab=pray&rite=roman&date=2027-01-11&kind=${kind}`);
    assert.deepEqual(await page.locator('.prayer-minor [data-act="kind"]').evaluateAll(nodes=>nodes.map(node=>node.dataset.v)),['morning','evening','night']);
    assert.equal(await page.locator('[data-act="kind"][data-v="morning"].on').count(),1,'retired hours open Lauds');
    assert.equal(await page.locator('.office-readings-text, .roman-daytime-access').count(),0);
  }
  await page.locator('#nav [data-tab="readings"]').click();
  assert.equal(await page.locator('[data-act="rr"][data-v="roman"]').count(),1,'daily Roman Readings remains reachable');
  // First Edition uses these same hour-specific Sunday antiphons in A/B/C.
  for(const [date,kind,pattern]of [
    ['2026-11-14','evening',/Well done, my good and faithful servant/],
    ['2026-11-15','morning',/They will see the Son of Man coming in the clouds/],
    ['2026-11-15','evening',/By your trusting acceptance of trials/]
  ]){
    await page.goto(`${base}index.html?tab=pray&rite=roman&date=${date}&kind=${kind}`);
    const text=await page.locator('#st0').innerText();assert.match(text,pattern);
    assert.doesNotMatch(text,/Scriptural refrain:/);
  }
  for(const [date,kind,pattern]of [
    ['2026-12-17','evening',/O Wisdom/],['2026-12-23','evening',/O Emmanuel/],
    ['2026-12-30','morning',/born/],['2027-01-06','morning',/seen his star/],
    ['2027-05-14','evening',/chosen you/],['2027-06-28','evening',/How glorious are the apostles/]
  ]){
    await page.goto(`${base}index.html?tab=pray&rite=roman&date=${date}&kind=${kind}`);
    const text=await page.locator('#st0').innerText();assert.match(text,pattern);
    assert.doesNotMatch(text,/Scriptural refrain:|Intercessions \(devotional\)/);
    assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth),false);
  }
  for(const iso of ['2026-12-28','2026-12-29','2026-12-30']){
    await page.goto(`${base}index.html?tab=pray&rite=roman&date=${iso}&kind=night`);
    assert.equal(await page.locator('#dp').inputValue(),iso);
    const office=page.locator('#st0');
    assert.match(await office.innerText(),/Night Prayer · Christmas octave/);
    assert.deepEqual(await office.locator('div.sec > b').filter({hasText:/^Psalm /}).allTextContents(),['Psalm 91 · Douay–Rheims']);
    assert.match(await office.innerText(),/Short reading · Revelation 22:4–5/i);
    assert.match(await office.innerText(),/Into your hands, Lord/i);
  }
  await page.goto(`${base}index.html?tab=pray&rite=roman&date=2026-11-19&kind=night`);
  assert.match(await page.locator('#st0').innerText(),/send peaceful sleep/);
  assert.match(await page.locator('#st0').innerText(),/restful night and a peaceful death/);
  assert.equal(await page.locator('#st0 .roman-office-credit').count(),1);
  for(const colorScheme of ['light','dark']){
    await page.setViewportSize({width:390,height:844});await page.emulateMedia({colorScheme});
    await page.goto(`${base}index.html?tab=pray&rite=roman&date=2027-01-17&kind=morning`);
    const office=page.locator('#st0');
    assert.match(await office.innerText(),/Blessed art thou in the holy temple/);
    assert.doesNotMatch(await office.innerText(),/Bow head|of_the_Blessed|\*/);
    assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth),false);
    await page.screenshot({path:path.join(artifacts,`roman-lauds-${colorScheme}.png`),fullPage:true});
    await page.goto(`${base}index.html?tab=pray&rite=roman&date=2027-03-30&kind=night`);
    assert.match(await page.locator('#st0').innerText(),/Psalm 91/i);
    assert.match(await page.locator('#st0').innerText(),/Regina Caeli/i);
    assert.match(await page.locator('#st0').innerText(),/reign for ever and ever/);
    assert.equal(await page.locator('#st0 details[open]').count(),0);
    await page.screenshot({path:path.join(artifacts,`roman-compline-${colorScheme}.png`),fullPage:true});
  }
  // Source: First Edition Monday Night Prayer (Vol. III p. 1275), dated
  // ordinary weekday Jan 11 2027. Check rendered order and transparent
  // alternative-translation labels, not copyrighted word-for-word parity.
  await page.goto(`${base}index.html?tab=pray&rite=roman&date=2027-01-11&kind=night`);
  const mondayNight=page.locator('#st0');
  assert.deepEqual(await mondayNight.locator('div.sec > b').allTextContents(),[
    'Opening',
    'Hymn · historical English — Before the Ending of the Day (Neale, 1852)',
    'Psalm 86 · Douay–Rheims',
    'Short reading · 1 Thessalonians 5:9–10 · Douay–Rheims',
    'Responsory',
    'Canticle of Simeon (Nunc Dimittis)',
    'Concluding prayer',
    'Blessing',
    'Salve Regina'
  ],'Monday Compline order and translation provenance');
  const psalmAntiphons=await mondayNight.locator('div.sec').nth(2).locator('.ant').allTextContents();
  assert.equal(psalmAntiphons.length,2,'Monday psalm antiphon is repeated');
  assert.equal(psalmAntiphons[0],psalmAntiphons[1]);
  const canticleAntiphons=await mondayNight.locator('div.sec').nth(5).locator('.ant').allTextContents();
  assert.equal(canticleAntiphons.length,2,'Nunc Dimittis antiphon is repeated');
  assert.equal(canticleAntiphons[0],canticleAntiphons[1]);
  assert.equal(await mondayNight.locator('details:not([open]) > summary').filter({hasText:'Examination of conscience'}).count(),1,
    'examination is available but optional');
  assert.match(await mondayNight.innerText(),/Into your hands, Lord/i,'appointed responsory visible');
  assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth),false,'Monday Compline fits narrow phone');
  for(const [date,title,end] of [
    ['2027-03-25','Holy Thursday',/accepting even death\.$/i],
    ['2027-03-26','Good Friday',/death on a cross\.$/i]
  ]){
    await page.goto(`${base}index.html?tab=pray&rite=roman&date=${date}&kind=night`);
    const office=page.locator('#st0'),text=await office.innerText();
    assert.match(text,new RegExp('Night Prayer for '+title));
    assert.deepEqual((await office.locator('div.sec > b').allTextContents())
      .filter(value=>value.startsWith('Psalm ')),['Psalm 91 · Douay–Rheims']);
    assert.match(text,/Revelation 22:4–5/i);
    assert.match(await office.locator('div.sec').filter({has:page.getByText('Antiphon after the reading',{exact:true})}).innerText(),end);
    assert.match(text,/beg you to visit this house/i);
    assert.doesNotMatch(text,/Alleluia|Into your hands, Lord|Pray this Hour only if/i);
  }
  for(const [date,service] of [
    ['2027-03-25',/evening Mass of the Lord’s Supper/],
    ['2027-03-26',/Celebration of the Lord’s Passion/]
  ]){
    await page.goto(`${base}index.html?tab=pray&rite=roman&date=${date}&kind=evening`);
    const office=page.locator('#st0');
    const notice=page.locator('.roman-office-rubric');
    assert.match(await notice.innerText(),service);
    assert.ok(await office.getByText('Psalmody',{exact:true}).isVisible());
    await page.locator('[data-act="kind"][data-v="morning"]').click();
    assert.equal(await notice.count(),0);
  }
  // GILH 211; First Edition Night Prayer for Holy Saturday, Vol. II p. 1628.
  await page.goto(`${base}index.html?tab=pray&rite=roman&date=2027-03-27&kind=night`);
  {
    const office=page.locator('#st0'), text=await office.innerText();
    assert.match(text,/only if you do not attend the Easter Vigil/i);
    assert.deepEqual((await office.locator('div.sec > b').allTextContents())
      .filter(value=>value.startsWith('Psalm ')),['Psalm 91 · Douay–Rheims']);
    assert.match(text,/Revelation 22:4–5/i);
    assert.match(text,/Antiphon after the reading[\s\S]*raised him on high/i);
    assert.match(text,/beg you to visit this house/i);
    assert.doesNotMatch(text,/Alleluia|Into your hands, Lord|Deuteronomy 6/i);
  }
  await page.goto(`${base}index.html?tab=pray&rite=roman&date=2027-03-29&kind=night`);
  assert.match(await page.locator('#st0').innerText(),/mystery of the rising of Christ to new life/i);

  // GILH 88, 230: the Immaculate Conception's First Vespers begin on
  // December 7, and its Second Vespers are December 8. The approved
  // First Edition source selects Sunday I / II patterns respectively.
  for(const [date,part,psalmLabels,reading]of [
    ['2026-12-07','First',['Psalm 4','Psalm 134'],'Deuteronomy 6:4–7'],
    ['2026-12-08','Second',['Psalm 91'],'Revelation 22:4–5']
  ]){
    await page.goto(`${base}index.html?tab=pray&rite=roman&date=${date}&kind=night`);
    const office=page.locator('#st0');
    assert.match(await office.locator('.roman-office-heading').innerText(),
      new RegExp('Night Prayer after '+part+' Vespers.*Immaculate Conception','i'),
      date+' identifies liturgical day and Vespers context');
    const headings=await office.locator('div.sec > b').allTextContents();
    assert.deepEqual(headings.filter(x=>x.startsWith('Psalm ')),
      psalmLabels.map(x=>x+' · Douay–Rheims'),date+' appointed psalmody');
    assert.ok(headings.includes('Short reading · '+reading+' · Douay–Rheims'),
      date+' appointed reading');
    assert.equal(await office.locator('details:not([open]) > summary').filter({hasText:'Examination of conscience'}).count(),1);
    assert.equal(await office.locator('div.sec > b').filter({hasText:'Canticle of Simeon'}).count(),1);
    assert.equal(await office.locator('div.sec > b').filter({hasText:'Concluding prayer'}).count(),1);
    assert.equal(await office.locator('div.sec > b').filter({hasText:'Blessing'}).count(),1);
    assert.equal(await office.locator('div.sec > b').filter({hasText:'Salve Regina'}).count(),1);
    assert.equal(await office.locator('.ant').count(),psalmLabels.length*2+2,
      date+' psalm and Nunc Dimittis antiphons repeated');
    await page.setViewportSize({width:320,height:720});
    assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth),false,
      date+' contextual label fits 320px');
    await page.setViewportSize({width:390,height:844});
  }
  // The U.S. Ascension setting is a user choice, not a location inference.
  // In 2027 Boston + four provinces observe Thursday May 6; other U.S.
  // provinces transfer to Sunday May 9. Check saved settings and actual HTML.
  await page.goto(`${base}index.html?tab=more&date=2027-05-08`);
  await page.locator('[data-act="settings"]').click();
  assert.match(await page.locator('#dlg').innerText(),/Boston, Hartford, New York, Omaha and Philadelphia/);
  const originalAscension=await page.locator('#s_asc').inputValue();
  await page.locator('#s_asc').selectOption('thursday');
  await page.locator('#dlg [data-act="savesettings"]').click();
  await page.goto(`${base}index.html?tab=pray&rite=roman&date=2027-05-08&kind=night`);
  assert.match(await page.locator('#st0 .roman-office-heading').innerText(),
    /First Vespers.*7th Sunday of Easter/i);
  await page.goto(`${base}index.html?tab=pray&rite=roman&date=2027-05-06&kind=night`);
  assert.match(await page.locator('#st0 .roman-office-heading').innerText(),
    /Second Vespers.*Ascension of the Lord/i);
  await page.setViewportSize({width:390,height:844});
  await page.goto(`${base}index.html?tab=more&date=2027-05-08`);
  await page.locator('[data-act="settings"]').click();
  assert.equal(await page.locator('#s_asc').inputValue(),'thursday','regional selection persists');
  await page.locator('#s_asc').selectOption('sunday');
  await page.locator('#dlg [data-act="savesettings"]').click();
  await page.goto(`${base}index.html?tab=pray&rite=roman&date=2027-05-08&kind=night`);
  assert.match(await page.locator('#st0 .roman-office-heading').innerText(),
    /First Vespers.*Ascension of the Lord/i);
  await page.goto(`${base}index.html?tab=pray&rite=roman&date=2027-05-06&kind=night`);
  assert.equal(await page.locator('#st0 .roman-office-heading').count(),0,
    'Thursday is an Easter weekday in Sunday-transfer provinces');
  assert.match(await page.locator('#st0').textContent(),/Psalm 16 · Douay–Rheims/);
  await page.goto(`${base}index.html?tab=more&date=2027-05-08`);
  await page.locator('[data-act="settings"]').click();
  await page.locator('#s_asc').selectOption(originalAscension);
  await page.locator('#dlg [data-act="savesettings"]').click();
  assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth),false);
  await page.goto(`${base}index.html?tab=pray&rite=roman&date=2026-11-17&kind=night`);
  const text=await page.locator('#st0').innerText();
  assert.match(text,/Psalm 143/i);assert.doesNotMatch(text,/destroy my enemies|cut off all/);
  await page.goto(`${base}index.html?tab=pray&rite=roman&date=2026-11-18&kind=night`);
  assert.match(await page.locator('#st0').innerText(),/Psalm 31/i);
  assert.doesNotMatch(await page.locator('#st0').innerText(),/vessel that is destroyed/);
  await page.goto(`${base}index.html?tab=pray&rite=roman&date=2026-11-21&kind=night`);
  assert.match(await page.locator('#st0').innerText(),/thy children/);
  await page.goto(`${base}index.html?tab=pray&rite=roman&date=2027-02-10&kind=night`);
  assert.doesNotMatch(await page.locator('#st0').innerText(),/Alleluia/i);
  await page.setViewportSize({width:320,height:720});
  assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth),false);
  for(const [date,firstPsalm,canticle]of [
    ['2026-12-24',113,/Philippians 2/],['2026-12-25',110,/Colossians 1/],
    ['2026-12-26',113,/Ephesians 1/],['2026-12-27',122,/Ephesians 1/],
    ['2027-01-02',135,/1 Timothy 3/],['2027-01-03',110,/Revelation 15/],
    ['2027-02-02',110,/Colossians 1/],['2027-03-19',15,/Revelation 15/],
    ['2027-04-05',110,/Colossians 1/],['2027-05-09',110,/Revelation 11/],
    ['2027-05-15',113,/Revelation 15/]
  ]){
    await page.goto(`${base}index.html?tab=pray&rite=roman&date=${date}&kind=evening`);
    assert.match(await page.locator('#st0 .psalm').first().innerText(),new RegExp('Psalm '+firstPsalm+'\\b','i'));
    assert.match(await page.locator('#st0').innerText(),canticle);
    assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth),false);
  }
  // All Souls Sunday has different Mass and individual Office appointments.
  await page.goto(`${base}index.html?tab=today&rite=roman&date=2031-11-02`);
  assert.match(await page.locator('.glance').innerText(),/All Souls/);
  await page.goto(`${base}index.html?tab=pray&rite=roman&date=2031-11-02&kind=morning`);
  assert.match(await page.locator('#st0').innerText(),/Individual recitation: 31st Sunday in Ordinary Time/);
  assert.equal(await page.locator('#dp').inputValue(),'2031-11-02');
  assert.doesNotMatch(await page.locator('#st0').innerText(),/Isaiah 38:10–14/);
  await page.locator('[data-act="kind"][data-v="evening"]').click();
  assert.match(await page.locator('#st0 .roman-office-heading').innerText(),/Evening Prayer II.*Psalter Week III/);
  assert.match(await page.locator('#st0').innerText(),/Individual recitation: 31st Sunday in Ordinary Time/);
  await page.locator('#hdr [data-act="prev"]').click();
  assert.equal(await page.locator('#dp').inputValue(),'2031-11-01');
  assert.doesNotMatch(await page.locator('#st0').innerText(),/Individual recitation: 31st Sunday/);
  await page.locator('#hdr [data-act="next"]').click();
  assert.equal(await page.locator('#dp').inputValue(),'2031-11-02');
  assert.match(await page.locator('#st0').innerText(),/Mass remains All Souls/);
  await page.locator('[data-act="kind"][data-v="night"]').click();
  assert.match(await page.locator('#st0 .roman-office-heading').innerText(),/Night Prayer after Second Vespers · 31st Sunday in Ordinary Time/i);
  assert.match(await page.locator('#st0').innerText(),/Psalm 91/i);
  assert.match(await page.locator('#st0').innerText(),/Revelation 22:4–5/i);
  assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth),false);
  await page.setViewportSize({width:390,height:844});await page.emulateMedia({colorScheme:'light'});
  for(const [date,kind,prayer]of [
    ['2026-12-01','morning',/Jerusalem/],['2026-12-24','evening',/Christ/],
    ['2027-03-03','morning',/Lord/],['2027-04-01','morning',/This is the day the Lord has made/],
    ['2027-05-29','evening',/Lord/]
  ]){
    await page.goto(`${base}index.html?tab=pray&rite=roman&date=${date}&kind=${kind}`);
    const text=await page.locator('#st0').innerText();assert.match(text,prayer);
    assert.doesNotMatch(text,/Intercessions \(devotional\)|Collect \(traditional\)|Scriptural refrain:/);
    assert.equal(await page.locator('#st0 .roman-office-credit').count(),1);
    assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth),false);
  }
};
