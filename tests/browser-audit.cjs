const {chromium}=require('playwright');
const fs=require('node:fs');const path=require('node:path');const os=require('node:os');const assert=require('node:assert/strict');
const artifacts=process.env.ORA_ARTIFACT_DIR || path.join(os.tmpdir(),'ora-browser-audit');fs.mkdirSync(artifacts,{recursive:true});

async function triggerRecordingRefresh(page, context, trigger) {
 if (trigger === 'foreground') {
  await page.evaluate(() => document.dispatchEvent(new Event('visibilitychange')));
 } else if (trigger === 'reconnect') {
  await context.setOffline(true);
  await page.waitForFunction(() => !navigator.onLine);
  await context.setOffline(false);
  await page.waitForFunction(() => navigator.onLine);
 } else {
  await page.clock.fastForward(5 * 60 * 1000);
 }
}

async function checkTodayRollover(browser, base) {
 const context = await browser.newContext({viewport:{width:320,height:844},timezoneId:'America/New_York',serviceWorkers:'block'});
 try {
  const page = await context.newPage();
  await page.clock.install({time:new Date('2026-12-31T23:59:30-05:00')});
  await context.route('**/*', route => route.request().url().startsWith(base) ? route.continue() : route.abort());
  const date = page.locator('#dp');
  const open = tab => page.locator(`#nav [data-tab="${tab}"]`).click();
  await page.goto(`${base}index.html?tab=today&rite=roman`);
  assert.equal(await date.inputValue(),'2026-12-31','Today starts on the local date');
  await page.clock.fastForward(45_000);
  assert.equal(await date.inputValue(),'2027-01-01','an open Today screen advances at local midnight');

  await open('pray');
  await page.clock.fastForward(24 * 60 * 60 * 1000);
  assert.equal(await date.inputValue(),'2027-01-01','midnight leaves the current prayer on screen');
  await open('calendar');
  assert.equal(await date.inputValue(),'2027-01-02','the next tab uses the new day');

  await page.getByRole('button',{name:'Previous month'}).click();
  await page.locator('.cell[data-d="2026-12-15"]').click();
  assert.equal(await date.inputValue(),'2026-12-15');
  await open('today');
  await page.clock.fastForward(24 * 60 * 60 * 1000);
  assert.equal(await date.inputValue(),'2026-12-15','a selected date stays put across midnight and tab changes');

  await open('calendar');
  await page.locator('.calendar-overview').getByRole('button',{name:'Today',exact:true}).click();
  assert.equal(await date.inputValue(),'2027-01-03','the Today button returns to the current date');
  const today = page.locator('.cell[data-d="2027-01-03"]');
  assert.equal(await today.getAttribute('aria-current'),'date');
  assert.equal(await today.getAttribute('aria-pressed'),'true');
  assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth),false,'Calendar fits a narrow phone');

  await page.goto(`${base}index.html?tab=today&date=2027-01-03&rite=roman`);
  await page.clock.fastForward(24 * 60 * 60 * 1000);
  await page.evaluate(()=>document.dispatchEvent(new Event('visibilitychange')));
  assert.equal(await date.inputValue(),'2027-01-03','an explicit link stays on its date');
 } finally {
  await context.close();
 }
}

async function checkLateOfficeRecording(browser, base, trigger) {
 const context = await browser.newContext({viewport: {width: 390, height: 844}, serviceWorkers: 'block'});
 try {
  const page = await context.newPage();
  await page.clock.install();
  const iso = '2030-02-03';
  const feedUrl = `${base}office_audio.json`;
  const recording = {u: 'https://example.test/morning.mp3', t: 'Morning Prayer'};
  let feed = {'2030-02-02': {MorningPrayer: recording}};
  let requests = 0;
  await context.route('**/*', route => {
   const url = route.request().url();
   if (url === feedUrl) {
    requests++;
    return route.fulfill({json: feed});
   }
   return url.startsWith(base) ? route.continue() : route.abort();
  });
  await page.goto(`${base}index.html?tab=pray&date=${iso}&rite=roman&kind=morning`);
  const slot = page.locator('.roman-office-player .doaud');
  await slot.getByText('No Divine Office recording for this day yet', {exact: false}).waitFor();
  assert.equal(requests, 1);
  feed = {...feed, [iso]: {MorningPrayer: recording}};
  await triggerRecordingRefresh(page, context, trigger);
  const player = slot.locator('audio');
  await player.waitFor({state: 'attached'});
  assert.equal(await player.getAttribute('src'), recording.u);
  assert.equal(requests, 2);
  await player.evaluate(el => { el.dataset.playbackCheck = 'current'; });
  if (trigger === 'reconnect') await triggerRecordingRefresh(page, context, trigger);
  await page.evaluate(() => document.dispatchEvent(new Event('visibilitychange')));
  await page.clock.fastForward(5 * 60 * 1000);
  assert.equal(await player.getAttribute('data-playback-check'), 'current');
  assert.equal(requests, 2, 'available Office recording does not trigger another fetch');
 } finally {
  await context.close();
 }
}

async function checkLateDailyRecording(browser, base, trigger, arrival = 'text-first') {
 const context = await browser.newContext({viewport: {width: 390, height: 844}, serviceWorkers: 'block'});
 try {
  const page = await context.newPage();
  await page.clock.install();
  const iso = '2030-02-03';
  const feedUrl = `${base}readings.json`;
  const officialUrl = 'https://bible.usccb.org/podcasts/audio/daily-mass-reading-podcast-february-3-2030';
  const track = '123456789';
  const previousDay = {'2030-02-02': {sections: [{label: 'First Reading', cite: 'Test 1:1'}]}};
  const officialReading = {title: 'Fixture Mass', sections: [{label: 'First Reading', cite: 'Test 2:1', text: 'Browser fixture reading.'}]};
  const withRecording = {...previousDay, [iso]: {sections: [], audio: track}};
  const referencesInitially = arrival === 'initial-references';
  const recordingInitially = arrival === 'initial-recording';
  const {promise:lookup, resolve:releaseCitations} = Promise.withResolvers();
  const refresh = () => triggerRecordingRefresh(page, context, trigger);
  let requests = 0;
  let feed = referencesInitially ? {...previousDay, [iso]: {...officialReading, audio: track, sections: [{label: 'First Reading', cite: 'Test 2:1'}]}} : recordingInitially ? withRecording : previousDay;
  await context.route('**/*', route => {
   const url = route.request().url();
   if (url === feedUrl) {
    requests++;
    return route.fulfill({json: feed});
   }
   if (url.startsWith('https://w.soundcloud.com/player/')) {
    return route.fulfill({contentType: 'text/html', body: '<p>Recording fixture</p>'});
   }
   if (recordingInitially && url.startsWith('https://cpbjr.github.io/catholic-readings-api/')) {
    return lookup.then(() => route.fulfill({
     headers: {'access-control-allow-origin': '*'},
     json: {readings: {gospel: 'Fallback 2:1'}}
    }));
   }
   return url.startsWith(base) ? route.continue() : route.abort();
  });

  await page.goto(`${base}index.html?tab=readings&date=${iso}&rite=roman`);
  const reading = page.getByText('Browser fixture reading.', {exact: true});
  const player = page.locator('iframe.readings-audio-player');
  const officialLink = page.locator(`a[href="${officialUrl}"]`);
  if (referencesInitially) {
   await player.contentFrame().getByText('Recording fixture').waitFor();
   await page.getByRole('link', {name: 'Read the full readings online'}).waitFor();
  } else if (recordingInitially) {
   await player.contentFrame().getByText('Recording fixture').waitFor();
   await page.getByText('Loading readings…', {exact: true}).waitFor();
   const initialFrame = await (await player.elementHandle()).contentFrame();
   releaseCitations();
   await page.getByText('Fallback 2:1', {exact: true}).waitFor();
   assert.equal(await (await player.elementHandle()).contentFrame(), initialFrame, 'late backup citations preserve the running frame');
  } else {
   await page.getByText('Readings aren’t available offline or for this date yet', {exact: false}).waitFor();
  }
  assert.equal(await officialLink.count(), 1, 'the official link is available while waiting');
  assert.equal(requests, 1, 'the initial feed loaded once');

  if (arrival !== 'text-first') {
   if (!recordingInitially && !referencesInitially) {
    feed = withRecording;
    await refresh();
   }
   await player.contentFrame().getByText('Recording fixture').waitFor();
   assert.equal(await reading.count(), 0, 'the player is available while the reading is pending');
   const playerFrame = await (await player.elementHandle()).contentFrame();
   feed = {...previousDay, [iso]: officialReading};
   await refresh();
   await reading.waitFor();
   await page.getByRole('heading', {name: 'Fixture Mass'}).waitFor();
   assert.equal(await (await player.elementHandle()).contentFrame(), playerFrame, 'late readings preserve the running frame');
  } else {
   feed = {...previousDay, [iso]: officialReading};
   await refresh();
   await reading.waitFor();
   assert.equal(await player.count(), 0, 'a recording missing from the feed has no player');
   assert.equal(requests, 2, `${trigger} loaded the reading while audio was still pending`);

   feed = {...previousDay, [iso]: {...officialReading, audio: track}};
   await refresh();
  }
  await player.waitFor({state: 'attached'});
  const src = new URL(await player.getAttribute('src'));
  assert.equal(src.origin, 'https://w.soundcloud.com');
  assert.equal(src.searchParams.get('url'), `https://api.soundcloud.com/tracks/${track}`);
  const expectedRequests = recordingInitially || referencesInitially ? 2 : 3;
  assert.equal(requests, expectedRequests, `${trigger} refreshed the feed without reloading the page`);
  assert.equal(await officialLink.count(), 1, 'the direct official link stays available');
  assert.equal(await reading.count(), 1, 'the readings stay on screen');

  await player.evaluate(iframe => { iframe.dataset.playbackCheck = 'current'; });
  if (trigger === 'reconnect') await refresh();
  await page.evaluate(() => document.dispatchEvent(new Event('visibilitychange')));
  await page.clock.fastForward(5 * 60 * 1000);
  assert.equal(await player.getAttribute('data-playback-check'), 'current', 'later refresh triggers retain the same player');
  assert.equal(requests, expectedRequests, 'complete readings and a player do not trigger another feed fetch');
 } finally {
  await context.close();
 }
}

(async()=>{
 const browser=await chromium.launch({...(process.env.ORA_CHROMIUM ? {executablePath:process.env.ORA_CHROMIUM} : fs.existsSync('/usr/bin/chromium') ? {executablePath:'/usr/bin/chromium'} : {}),headless:true,args:['--no-sandbox']});
 const context=await browser.newContext({viewport:{width:390,height:844},serviceWorkers:'allow'});
 const page=await context.newPage();const errors=[],results=[],violations=[];
 page.on('pageerror',e=>{errors.push(e.message);console.error('PAGE ERROR:',e.message)});
 await context.route('**/*',route=>route.request().url().startsWith(process.env.ORA_BASE_URL || 'http://127.0.0.1:8765/')?route.continue():route.abort());
 const base=process.env.ORA_BASE_URL || 'http://127.0.0.1:8765/';
 // Source coverage belongs in More, not among the spoken prayers. The
 // national April 12 cycle must not be presented as an active selection.
 await page.goto(`${base}index.html?tab=more&date=2026-04-05&rite=byz`);
 await page.locator('[data-act="byzchoice"][data-v="ukrainian"]').click();
 await page.locator('.more-paschal-basis summary').click();
 let basisText=await page.locator('.more-paschal-basis').innerText();
 assert.match(basisText,/April 5 Paschal cycle/);
 assert.match(basisText,/St. George/);
 assert.match(basisText,/2026-04-12/);
 assert.match(basisText,/new calendar/);
 assert.match(basisText,/Julian calendar for fixed feasts/);
 assert.equal(await page.locator('.more-paschal-basis a[href="https://eeparchy.com/parishes/st-george-parish"]').count(),1);
 assert.match(basisText,/not selectable yet/);
 assert.equal(await page.locator('.more-paschal-basis a[href="https://eeparchy.com/Easter%20Program%20.pdf"]').count(),1);
 assert.equal(await page.locator('.more-paschal-basis a[href="https://ugcc.ua/data/tserkovnyy-kalendar-ugkts-na-2026-rik-8059/"]').count(),1);
 await page.locator('[data-act="byzchoice"][data-v="melkite"]').click();
 if(!(await page.locator('.more-paschal-basis').evaluate(el=>el.open)))
  await page.locator('.more-paschal-basis summary').click();
 basisText=await page.locator('.more-paschal-basis').innerText();
 assert.match(basisText,/Melkite Diocese of Newton/);
 assert.doesNotMatch(basisText,/St. George|2026-04-12/);
 await page.locator('[data-act="byzchoice"][data-v="ukrainian"]').click();
 await page.goto(`${base}index.html?tab=more&date=2027-04-04&rite=byz`);
 await page.locator('.more-paschal-basis summary').click();
 assert.match(await page.locator('.more-paschal-basis').innerText(),/checked diocesan Paschal source for 2027 has not been bundled/);
 assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth),false);
 // Browser-level prayer text checks use the actual shared formatter and
 // rendered DOM, not only static inspection of implementation source.
 await page.goto(`${base}index.html?tab=liturgy&date=2026-11-15&rite=byz`);
 const prayerRender=await page.evaluate(()=>{
  const source=[
   {text:'PRIEST: Blessed is the Kingdom of the Father',page:1,y:300,height:12},
   {text:'and of the Son and of the Holy Spirit.',page:1,y:240,height:12},
   {text:'ALL: Amen.',page:2,y:350,height:12}
  ];
  const lines=LiturgicalFormat.combine(source);
  const parent=document.createElement('div');
  parent.className='reader-byzantine-prayers';
  for(const line of lines){
   const speaker=LiturgicalFormat.role(line);
   const p=document.createElement('p');p.className='byz-prayer-line';
   if(speaker){
    const label=document.createElement('span');label.className='byz-speaker';label.textContent=speaker.name;
    const words=document.createElement('span');words.className='byz-prayer-words';words.textContent=LiturgicalFormat.displayPrayer(speaker.words);
    p.append(label,words);
   }else p.textContent=LiturgicalFormat.displayPrayer(line);
   parent.append(p);
  }
  document.body.append(parent);
  const result=[...parent.querySelectorAll('p')].map(p=>p.innerText);
  parent.remove();
  return result;
 });
 assert.equal(prayerRender.length,2,'PDF page continuation should not create a separate prayer');
 assert.match(prayerRender[0],/Priest[\\s\\S]*Blessed is the Kingdom of the Father and of the Son and of the Holy Spirit/);
 assert.match(prayerRender[1],/All[\\s\\S]*Amen/);
 // Validate source boundaries in the real mobile browser. These fixtures
 // are synthetic; they cannot certify a complete private Melkite PDF.
 const melTest=await page.evaluate(()=>{
  const classify=LiturgicalFormat.melkiteReferenceBoundary;
  const rows=[
   'The celebrant(s) alternate with the Choir the singing of the hymns',
   'Table of Kontakia for the Year',
   'O Never-Failing Protectress of Christians',
   'The Trisagion Prayer of St. John Chrysostom',
   'PRIEST: Holy God, who rest in the saints.',
   'Table of Hirmoi for the Year',
   'On the great feasts the Hirmos is appointed.',
   'During the singing of the Hirmos, the Priest continues:',
   'PRIEST: Remember, O Lord, those who bring offerings.'
  ];
  let suppressed=false;
  const visible=[];
  for(const text of rows){
   const boundary=classify(text);
   if(boundary==='kontakia-start'||boundary==='hirmoi-start'){suppressed=true;continue;}
   if(suppressed){
    if(boundary==='kontakia-end'||boundary==='hirmoi-end')suppressed=false;
    else continue;
   }
   visible.push(text);
  }
  return {visible,transliteration:[
   'Arabic: Qud---doo---son---il---laah,',
   'Greek: A---gi---os o The---os,'
  ].map(text=>({text,instruction:LiturgicalFormat.instruction(text)}))};
 });
 assert.deepEqual(melTest.visible,[
  'The Trisagion Prayer of St. John Chrysostom',
  'PRIEST: Holy God, who rest in the saints.',
  'During the singing of the Hirmos, the Priest continues:',
  'PRIEST: Remember, O Lord, those who bring offerings.'
 ]);
 assert.ok(melTest.transliteration.every(x=>!x.instruction),'sung transliterations must remain visible');
 // Daily Mass podcast must actually render on the Readings screen. The
 // iframe may be blocked by the network, but the official USCCB link must
 // remain available independently and must point to the selected date.
 await page.goto(`${base}index.html?tab=readings&date=2026-11-24&rite=roman`);
 await page.locator('[data-act="rr"][data-v="roman"]').click();
 const recording=page.locator('iframe.readings-audio-player');
 await recording.waitFor({state:'attached',timeout:10000});
 const recordingSrc=await recording.getAttribute('src');
 assert.ok(recordingSrc.startsWith('https://w.soundcloud.com/player/'),'official SoundCloud player URL');
 assert.ok(recordingSrc.includes('tracks%2F2418304374'),'official November 24 recording embedded');
 assert.equal(await page.locator('a[href="https://bible.usccb.org/podcasts/audio/daily-mass-reading-podcast-november-24-2026"]').count(),1,'date-specific official recording remains directly accessible');
 assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth),false,'Mass audio card fits mobile width');
 // A date not yet imported must never lose the official link or show a fake
 // recording player.
 await page.goto(`${base}index.html?tab=readings&date=2030-02-03&rite=roman`);
 await page.locator('[data-act="rr"][data-v="roman"]').click();
 const futureAudio=page.locator('a[href="https://bible.usccb.org/podcasts/audio/daily-mass-reading-podcast-february-3-2030"]');
 await futureAudio.waitFor({state:'attached',timeout:10000});
 assert.equal(await page.locator('iframe.readings-audio-player').count(),0,'no invented player for an unimported date');
 assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth),false,'future-date recording link fits mobile width');
 await checkLateDailyRecording(browser, base, 'foreground');
 await checkLateDailyRecording(browser, base, 'timer');
 await checkLateDailyRecording(browser, base, 'timer', 'recording-first');
 await checkLateDailyRecording(browser, base, 'foreground', 'initial-recording');
 await checkLateDailyRecording(browser, base, 'foreground', 'initial-references');
 await checkLateDailyRecording(browser, base, 'reconnect', 'recording-first');
 await checkLateOfficeRecording(browser, base, 'foreground');
 await checkLateOfficeRecording(browser, base, 'timer');
 await checkLateOfficeRecording(browser, base, 'reconnect');
 await checkTodayRollover(browser, base);
 await require('./private-office-update-browser.cjs')(browser);
 await require('./interrupted-update-browser.cjs')(browser);
 const feastContext = await browser.newContext({viewport:{width:390,height:844},serviceWorkers:'block'});
 try {
  const feastPage = await feastContext.newPage();
  const feastFeed = {
   '2026-11-25': {sections:[{label:'Gospel',cite:'Test 1:1'}]},
   '2026-11-26': {sections:[],audio:'123456789'},
   '2026-12-24': {title:'Misdated Vigil fixture',sections:[
    {label:'Reading I',cite:'Isaiah 62:1-5',text:'Vigil text with the morning date.'},
    {label:'Gospel',cite:'Matthew 1:1-25'}
   ],audio:'2439185064',audio_suffix:'vigil'},
   '2026-12-25': {title:'Christmas Night fixture',sections:[
    {label:'Reading I',cite:'Isaiah 9:1-6',text:'Night Mass fixture.'},
    {label:'Gospel',cite:'Luke 2:1-14'}
   ],audio:'2439185304',audio_suffix:'day'},
   '2027-01-03': {sections:[{label:'Reading I',cite:'Isaiah 60:1-6'},
    {label:'Gospel',cite:'Matthew 2:1-12',text:'Sunday Epiphany fixture.'}],audio:'111103'},
   '2027-01-06': {sections:[{label:'Reading I',cite:'1 John 4:11-18'},
    {label:'Gospel',cite:'Mark 6:45-52',text:'Wednesday after Epiphany fixture.'}],audio:'111106'},
   '2027-05-06': {sections:[{label:'Reading I',cite:'Acts 18:1-8',text:'Thursday fixture.'},
    {label:'Gospel',cite:'John 16:16-20'}], audio:'111001'},
   '2027-05-09': {sections:[{label:'Reading I',cite:'Acts 1:1-11',text:'Ascension fixture.'},
    {label:'Gospel',cite:'Mark 16:15-20'}], audio:'111009', audio_suffix:'ascension'}
  };
  await feastContext.route('**/*', route => {
   const url = route.request().url();
   if (url === `${base}readings.json`) return route.fulfill({json:feastFeed});
   return url.startsWith(base) ? route.continue() : route.abort();
  });
  const chooseCalendarSetting = async (selector, value) => {
   await feastPage.locator('#nav [data-tab="more"]').click();
   await feastPage.getByRole('button',{name:'Open settings'}).click();
   await feastPage.locator(selector).selectOption(value);
   await feastPage.getByRole('button',{name:'Save',exact:true}).click();
   await feastPage.locator('#nav [data-tab="readings"]').click();
  };
  await feastPage.goto(`${base}index.html?tab=readings&date=2026-11-26&rite=roman`);
  await feastPage.getByText('Luke 21:20-28', {exact:true}).waitFor();
  assert.match(await feastPage.locator('.readings-audio-player').getAttribute('src'), /tracks%2F123456789/);
  await feastPage.goto(`${base}index.html?tab=readings&date=2026-12-25&rite=roman`);
  await feastPage.getByText('John 1:1-18 or John 1:1-5, 9-14', {exact:true}).waitFor();
  const dayLink = feastPage.getByRole('link', {name:'Christmas Mass during the Day recording'});
  assert.equal(await dayLink.getAttribute('href'), 'https://bible.usccb.org/podcasts/audio/daily-mass-reading-podcast-december-25-2026-day');
  const dayPlayer = feastPage.locator('.readings-audio-player');
  await dayPlayer.waitFor({state:'attached'});
  assert.match(await dayPlayer.getAttribute('src'), /tracks%2F2439185304\b/);
  assert.equal(await feastPage.getByRole('link',{name:'USCCB page'}).getAttribute('href'),'https://bible.usccb.org/bible/readings/122526-Day.cfm');
  assert.equal(await feastPage.getByText('Night Mass fixture.').count(),0);

  await dayPlayer.evaluate(el=>{el.dataset.playbackCheck='daytime';});
  feastFeed['2026-12-25'] = {title:'Christmas Day fixture',sections:[
   {label:'Reading I',cite:'Isaiah 52:7-10',text:'Daytime Mass fixture.'},
   {label:'Gospel',cite:'John 1:1-18'}
  ]};
  await feastPage.evaluate(()=>document.dispatchEvent(new Event('visibilitychange')));
  await feastPage.getByText('Daytime Mass fixture.',{exact:true}).waitFor();
  assert.equal(await dayPlayer.getAttribute('data-playback-check'),'daytime','arriving daytime readings keep the running podcast player');

  const christmasForms = feastPage.getByRole('group',{name:'Christmas Mass form'});
  const massDay = christmasForms.getByRole('button',{name:'Mass during the Day'});
  const massNight = christmasForms.getByRole('button',{name:'Mass during the Night'});
  const massDawn = christmasForms.getByRole('button',{name:'Mass at Dawn'});
  const usccbPage = feastPage.getByRole('link',{name:'USCCB page',exact:true});
  const nightRecording = 'https://bible.usccb.org/podcasts/audio/daily-mass-reading-podcast-december-25-2026-night';
  assert.equal(await massDay.getAttribute('aria-pressed'),'true');
  await massNight.click();
  for (const cite of ['Isaiah 9:1-6','Psalm 96:1-2, 2-3, 11-12, 13','Titus 2:11-14','Luke 2:10-11','Luke 2:1-14']) {
   await feastPage.getByText(cite,{exact:true}).waitFor();
  }
  assert.equal(await usccbPage.getAttribute('href'),'https://bible.usccb.org/bible/readings/122526-Night.cfm');
  assert.equal(await feastPage.getByRole('link',{name:'Christmas Mass during the Night recording'}).getAttribute('href'),nightRecording);
  assert.equal(await dayLink.count(),0);
  assert.match(await dayPlayer.getAttribute('src'),/tracks%2F2439185385\b/);
  await massDawn.click();
  for (const cite of ['Isaiah 62:11-12','Psalm 97:1, 6, 11-12','Titus 3:4-7','Luke 2:14','Luke 2:15-20']) {
   await feastPage.getByText(cite,{exact:true}).waitFor();
  }
  const dawnRecording = 'https://bible.usccb.org/podcasts/audio/daily-mass-reading-podcast-december-25-2026-dawn';
  assert.equal(await feastPage.getByText('Luke 2:1-14',{exact:true}).count(),0);
  assert.match(await usccbPage.getAttribute('href'),/122526-Dawn\.cfm$/);
  assert.equal(await feastPage.getByRole('link',{name:'Christmas Mass at Dawn recording'}).getAttribute('href'),dawnRecording);
  assert.match(await dayPlayer.getAttribute('src'),/tracks%2F2439185202\b/);
  await dayPlayer.evaluate(el=>{el.dataset.playbackCheck='dawn';});

  feastFeed['2026-12-25'].sections[1].text = 'Late Day Gospel fixture.';
  await feastPage.evaluate(()=>document.dispatchEvent(new Event('visibilitychange')));
  await feastPage.waitForFunction(()=>JSON.parse(localStorage.getItem('ora.feed'))?.['2026-12-25']?.sections?.[1]?.text==='Late Day Gospel fixture.');
  assert.equal(await feastPage.getByText('Late Day Gospel fixture.',{exact:true}).count(),0);
  assert.equal(await feastPage.getByText('Daytime Mass fixture.',{exact:true}).count(),0);
  assert.equal(await dayPlayer.getAttribute('data-playback-check'),'dawn','a Day refresh must not replace Dawn playback');
  await massDay.click();
  await feastPage.getByText('Late Day Gospel fixture.',{exact:true}).waitFor();
  assert.equal(await feastPage.getByText('Luke 2:15-20',{exact:true}).count(),0);
  assert.match(await dayPlayer.getAttribute('src'),/tracks%2F2439185304\b/);
  assert.match(await usccbPage.getAttribute('href'),/122526-Day\.cfm$/);

  await feastPage.locator('#nav [data-tab="more"]').click();
  await feastPage.locator('.more-liturgy > summary').click();
  await feastPage.getByRole('button',{name:'Roman Mass',exact:true}).click();
  const inlineChristmas = feastPage.locator('.mass-inline-readings');
  const christmasSummary = inlineChristmas.locator(':scope > summary');
  await christmasSummary.click();
  await massDawn.click();
  assert.equal(await massDawn.getAttribute('aria-pressed'),'true');
  assert.equal(await massDawn.evaluate(button=>document.activeElement===button),true);
  await inlineChristmas.getByText('Luke 2:15-20',{exact:true}).waitFor();
  assert.match(await christmasSummary.innerText(),/Christmas Mass at Dawn/);
  assert.equal(await inlineChristmas.getByRole('link',{name:'USCCB audio',exact:true}).getAttribute('href'),dawnRecording);
  assert.equal(await inlineChristmas.locator('iframe').count(),0);
  assert.equal(await feastPage.evaluate(()=>document.documentElement.scrollWidth>innerWidth),false);
  await feastPage.getByRole('button',{name:'Open the day’s readings',exact:true}).click();
  assert.equal(await massDawn.getAttribute('aria-pressed'),'true','dated Readings opens with the same form as Mass');
  await feastPage.getByRole('button',{name:'Byzantine',exact:true}).click();
  assert.equal(await christmasForms.count(),0);
  await feastPage.getByRole('button',{name:'Roman',exact:true}).click();
  await feastPage.getByRole('button',{name:'Previous day',exact:true}).click();
  assert.equal(await christmasForms.count(),0);
  const eveForms = feastPage.getByRole('group',{name:'December 24 Mass form'});
  const morning = eveForms.getByRole('button',{name:'Mass in the Morning'});
  const vigil = eveForms.getByRole('button',{name:'Christmas Vigil Mass'});
  const morningRecording = 'https://bible.usccb.org/podcasts/audio/daily-mass-reading-podcast-december-24-2026';
  assert.equal(await morning.getAttribute('aria-pressed'),'true');
  await feastPage.getByText('Luke 1:67-79',{exact:true}).waitFor();
  assert.match(await usccbPage.getAttribute('href'),/122426\.cfm$/);
  assert.equal(await feastPage.getByText('Vigil text with the morning date.',{exact:true}).count(),0);
  assert.equal(await dayPlayer.count(),0,'the Morning form rejects a Vigil track even with the selected date');
  assert.equal(await feastPage.locator('a[href*="/podcasts/audio/"]').getAttribute('href'),morningRecording);
  await vigil.click();
  for (const cite of ['Isaiah 62:1-5','Psalm 89:4-5, 16-17, 27, 29','Acts 13:16-17, 22-25','Matthew 1:1-25 or Matthew 1:18-25']) {
   await feastPage.getByText(cite,{exact:true}).waitFor();
  }
  assert.match(await usccbPage.getAttribute('href'),/122526-Vigil\.cfm$/);
  assert.match(await feastPage.getByRole('link',{name:'Christmas Vigil Mass recording'}).getAttribute('href'),/december-25-2026-vigil$/);
  assert.match(await dayPlayer.getAttribute('src'),/tracks%2F2439185064\b/);
  await dayPlayer.evaluate(el=>{el.dataset.playbackCheck='vigil';});

  feastFeed['2026-12-24'] = {sections:[
   {label:'Reading I',cite:'2 Samuel 7:1-5, 8b-12, 14a, 16',text:'Late Advent Morning fixture.'},
   {label:'Gospel',cite:'Luke 1:67-79',text:'Advent Morning Gospel fixture.'}
  ],audio:'2439184818'};
  await feastPage.evaluate(()=>document.dispatchEvent(new Event('visibilitychange')));
  await feastPage.waitForFunction(()=>JSON.parse(localStorage.getItem('ora.feed'))?.['2026-12-24']?.audio==='2439184818');
  assert.equal(await feastPage.getByText('Late Advent Morning fixture.',{exact:true}).count(),0);
  assert.equal(await dayPlayer.getAttribute('data-playback-check'),'vigil','a Morning refresh must not replace Vigil playback');
  await morning.click();
  await feastPage.getByText('Late Advent Morning fixture.',{exact:true}).waitFor();
  assert.match(await dayPlayer.getAttribute('src'),/tracks%2F2439184818\b/);
  assert.equal(await feastPage.locator('a[href*="/podcasts/audio/"]').getAttribute('href'),morningRecording);
  await vigil.click();
  await feastPage.getByRole('button',{name:'Previous day',exact:true}).click();
  assert.equal(await eveForms.count(),0);
  assert.match(await usccbPage.getAttribute('href'),/122326\.cfm$/);
  await feastPage.getByRole('button',{name:'Next day',exact:true}).click();
  assert.equal(await morning.getAttribute('aria-pressed'),'true','returning to December 24 starts with Morning');
  await vigil.click();
  await feastPage.getByRole('button',{name:'Next day',exact:true}).click();
  assert.equal(await massDay.getAttribute('aria-pressed'),'true','returning to Christmas starts with Day');
  assert.equal(await eveForms.count(),0);
  await feastPage.getByRole('button',{name:'Next day',exact:true}).click();
  assert.equal(await christmasForms.count(),0);
  assert.match(await usccbPage.getAttribute('href'),/122626\.cfm$/);
  await feastPage.goto(`${base}index.html?tab=readings&date=2027-12-25&rite=roman`);
  assert.equal(await christmasForms.count(),0,'other years retain the existing Christmas Day form');
  assert.match(await usccbPage.getAttribute('href'),/122527-Day\.cfm$/);

  await feastPage.goto(`${base}index.html?tab=readings&date=2027-05-06&rite=roman`);
  await feastPage.getByText('Thursday fixture.',{exact:true}).waitFor();
  const source = feastPage.getByRole('link',{name:'USCCB page'});
  assert.match(await source.getAttribute('href'),/050627-Thursday\.cfm$/);
  assert.match(await dayPlayer.getAttribute('src'),/tracks%2F111001/);
  await chooseCalendarSetting('#s_asc','thursday');
  await feastPage.getByText('Mark 16:15-20',{exact:true}).waitFor();
  assert.match(await source.getAttribute('href'),/050627-Ascension$/);
  assert.equal(await dayPlayer.count(),0,'changing the Ascension setting clears the former Mass and its player');
  feastFeed['2027-05-06']={sections:[],audio:'111006',audio_suffix:'ascension'};
  await feastPage.evaluate(()=>document.dispatchEvent(new Event('visibilitychange')));
  await dayPlayer.waitFor({state:'attached'});
  assert.match(await dayPlayer.getAttribute('src'),/tracks%2F111006/);

  await feastPage.goto(`${base}index.html?tab=readings&date=2027-05-09&rite=roman`);
  await feastPage.getByText('John 17:11b-19',{exact:true}).waitFor();
  assert.match(await source.getAttribute('href'),/050927-Sunday\.cfm$/);
  assert.equal(await dayPlayer.count(),0,'an Ascension track cannot accompany the Seventh Sunday of Easter');

  await feastPage.goto(`${base}index.html?tab=readings&date=2027-01-06&rite=roman`);
  await feastPage.getByText('Wednesday after Epiphany fixture.',{exact:true}).waitFor();
  assert.match(await dayPlayer.getAttribute('src'),/tracks%2F111106/);
  await chooseCalendarSetting('#s_epi','jan6');
  await feastPage.getByText('Matthew 2:1-12',{exact:true}).waitFor();
  const vaticanSource = feastPage.getByRole('link',{name:'Vatican News (Italian)',exact:true});
  assert.match(await vaticanSource.getAttribute('href'),/\/2027\/01\/06\.html$/);
  assert.equal(await dayPlayer.count(),0,'the Wednesday US podcast cannot accompany January 6 Epiphany');
  assert.equal(await source.count(),0);

  await feastPage.goto(`${base}index.html?tab=readings&date=2027-01-03&rite=roman`);
  await feastPage.getByText('John 1:1-18',{exact:true}).waitFor();
  assert.match(await vaticanSource.getAttribute('href'),/\/2027\/01\/03\.html$/);
  assert.equal(await dayPlayer.count(),0,'the US Epiphany podcast cannot accompany the Second Sunday after Christmas');
  await chooseCalendarSetting('#s_epi','sunday');
  await feastPage.getByText('Sunday Epiphany fixture.',{exact:true}).waitFor();
  assert.match(await source.getAttribute('href'),/010327\.cfm$/);
  assert.match(await dayPlayer.getAttribute('src'),/tracks%2F111103/);
 } finally {
  await feastContext.close();
 }
 // A previously cached, truncated reading must not return in the dated Office.
 await page.evaluate(() => localStorage.setItem('ora.dra.sirach 1:1-18', JSON.stringify('Stale truncated Sirach fixture')));
 // The Roman Office of Readings is explicitly an incomplete readings index.
 await page.goto(`${base}index.html?tab=pray&kind=readings&date=2027-01-11&rite=roman`);
 const oorLimits=page.locator('.office-readings-limits');
 assert.equal(await oorLimits.count(),1,'dated Roman Office of Readings states its scope');
 assert.match(await oorLimits.innerText(),/Readings index and psalm preview.*not the complete Office of Readings/i);
 assert.match(await page.locator('.office-readings-text').innerText(),/Sir 1:1-18/);
 const oorScreen=page.locator('.office-readings-text');
 const psalmPreview=oorScreen.locator('.office-psalmody-preview');
 await psalmPreview.locator('summary').click();
 assert.deepEqual(await psalmPreview.locator('h4').allTextContents(),[
  'Psalm 6 · 6:2–11','Psalm 9A, Part I · 9:2–11','Psalm 9A, Part II · 9:12–21'
 ]);
 assert.equal(await psalmPreview.locator('[data-verse]').count(),33);
 assert.equal(await psalmPreview.locator('[data-verse="22"]').count(),0);
 await oorScreen.getByText('The Douay–Rheims verse numbers do not match', {exact:false}).waitFor();
 await oorScreen.getByText('Historical translation, not the approved First Edition wording.',{exact:true}).waitFor();
 assert.match(await oorScreen.innerText(),/Clement of Rome/);
 assert.doesNotMatch(await oorScreen.innerText(),/Stale truncated Sirach fixture/);
 assert.equal(await oorScreen.locator('[data-ref]').count(),0);
 assert.match(await oorScreen.getByRole('link',{name:'Full office (Universalis)'}).getAttribute('href'),/20270111\/readings\.htm$/);
 assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth),false,'dated Roman Office readings fit phone width');
 // Roman daytime access is dated, compact and source-linked; no fake text.
 await page.goto(`${base}index.html?tab=pray&date=2027-01-11&rite=roman&kind=morning`);
 const daytime=page.locator('details.roman-daytime-access');
 assert.equal(await daytime.count(),1,'Roman prayer provides Daytime Hours');
 assert.match(await daytime.locator(':scope > summary').innerText(),/Daytime Prayer.*Terce.*Sext.*None/);
 assert.equal(await daytime.getAttribute('open'),null,'extra links are collapsed by default');
 await daytime.locator(':scope > summary').click();
 for(const [file,name] of [['terce.htm','Midmorning'],['sext.htm','Midday'],['none.htm','Midafternoon']]){
   const anchor=daytime.locator(`a[href="https://universalis.com/usa/20270111/${file}"]`);
   assert.equal(await anchor.count(),1,'date-specific '+name+' link');
   assert.equal(await anchor.getAttribute('target'),'_blank');
 }
 assert.match(await daytime.innerText(),/does not yet contain the complete Daytime Hours/);
 assert.match(await daytime.innerText(),/complementary psalms/);
 assert.match(await daytime.innerText(),/go to More → Prayer books → Saved Liturgy of the Hours book/);
 assert.equal(await daytime.locator('[data-text-id="roman-office"]').count(),0,'Daytime points to the shared entry without duplicating its controls');
 assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth),false,'Daytime links fit mobile width');
 await page.goto(`${base}index.html?tab=pray&date=2027-01-11&rite=byz&kind=morning`);
 assert.equal(await page.locator('.roman-daytime-access').count(),0,'no Roman-only source links in Byzantine rite');
 // Saint of the Day must appear below liturgical day for Byzantine Philip on November 14.
 for(const church of ['ukrainian','melkite']){
  await page.goto(`${base}index.html?tab=more&date=2026-11-14&rite=byz`);
  await page.locator(`[data-act="byzchoice"][data-v="${church}"]`).click();
  await page.goto(`${base}index.html?tab=today&date=2026-11-14&rite=byz`);
  await page.waitForTimeout(200);
  const card=page.locator('.today-saint-bio');
  assert.equal(await card.count(),1,`${church} Philip saint card`);
  assert.match(await card.innerText(),/Holy Apostle Philip/);
  assert.equal(await card.locator('.saint-bio-portrait').count(),0,'no invented portrait for Philip');
  assert.equal(await card.locator('.saint-bio-copy').count(),1,'biography visible without artwork');
  assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth),false);
 }
 // Roman Saint of the Day includes available optional memorials without
 // changing the weekday's green vestments or replacing a solemnity's title.
 for (const [date,name,vestment,optional] of [
  ['2026-11-23','Clement','g',true],
  ['2026-11-24','Andrew Dung-Lac','r',false],
  ['2026-11-25','Catherine','g',true]
 ]) {
  await page.goto(`${base}index.html?tab=today&date=${date}&rite=roman`);
  const card=page.locator('.today-saint-bio');
  assert.equal(await card.count(),1,'Roman saint card on '+date);
  assert.equal(await card.locator('.saint-bio-fallback').count(),0,'no placeholder artwork on '+date);
  assert.equal(await card.locator('.saint-bio-copy').count(),1,'biography remains visible on '+date);
  assert.match(await card.locator('.saint-bio-name').innerText(),new RegExp(name,'i'));
  assert.equal(await card.locator('.saint-bio-meta').innerText().then(t=>/Optional memorial/.test(t)),optional,'optional label on '+date);
  assert.equal(await page.locator('.gl[data-v="roman"]').getAttribute('data-vestment'),vestment,'Roman vestment on '+date);
  assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth),false,'Roman saint card width on '+date);
 }
 await page.goto(`${base}index.html?tab=today&date=2026-11-22&rite=roman`);
 assert.equal(await page.locator('.today-saint-bio').count(),0,'Christ the King does not appoint displaced Cecilia as Saint of the Day');
 // Melkite's dated Sunday and Great Feasts must never show a generic
 // weekday commemoration badge merely because the source is diocesan.
 await page.goto(`${base}index.html?tab=more&date=2026-11-15&rite=byz`);
 await page.locator('[data-act="byzchoice"][data-v="melkite"]').click();
 for(const [date,badge] of [
  ['2026-11-15','Sunday'],
  ['2026-11-21','Major Feast'],
  ['2026-12-08','Commemoration'],
  ['2026-12-25','Major Feast']
 ]){
  await page.goto(`${base}index.html?tab=today&date=${date}&rite=byz`);
  const row=page.locator('.gl[data-v="byz"]');
  assert.equal(await row.locator('.gb').innerText(),badge,'Melkite rank on '+date);
  assert.ok((await row.innerText()).length>18,'Melkite day title on '+date);
  if(date==='2026-11-15'){
   assert.match(await row.innerText(),/Eighth Sunday after the Holy Cross Beginning of the Nativity Fast/);
   assert.doesNotMatch(await row.innerText(),/EIGHTH SUNDAY AFTER THE HOLY CROSS/);
  }
 }
 // Each verified Byzantine bio must replace the missing-bio placeholder.
 for(const church of ['ukrainian','melkite']){
  await page.goto(`${base}index.html?tab=more&date=2026-11-16&rite=byz`);
  await page.locator(`[data-act="byzchoice"][data-v="${church}"]`).click();
  for(const [day,name] of [['16','Matthew'],['17','Gregory the Wonderworker'],['18','Plato'],['19','Obadiah'],['20',church==='ukrainian'?'Josaphata':'Gregory the Decapolite']]){
    await page.goto(`${base}index.html?tab=today&date=2026-11-${day}&rite=byz`);
    const card=page.locator('.today-saint-bio');
    assert.equal(await card.count(),1,`${church} November ${day} biography visible`);
    assert.match(await card.locator('.saint-bio-name').innerText(),new RegExp(name,'i'));
    assert.doesNotMatch(await card.innerText(),/verified biographical summary has not yet been added/i);
    assert.match(await card.locator('a.saint-bio-source').getAttribute('href'),/^https:\/\//);
  }
 }
 for (const rite of ['roman','byz','sarum']) for(const tab of ['today','pray','readings','liturgy','justice','calendar','more']) {
  await page.goto(`${base}index.html?tab=${tab}&date=2026-11-15&rite=${rite}&kind=morning`);
  await page.waitForTimeout(150);
  assert.ok((await page.locator('#app').innerText()).length>100,`${rite} ${tab} content`);
  assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth),false,`${rite} ${tab} overflow`);
  await page.addScriptTag({path:require.resolve('axe-core/axe.min.js')});
  const axe=await page.evaluate(()=>axe.run(document,{runOnly:{type:'tag',values:['wcag2a','wcag2aa','wcag21aa']}}));
  violations.push(...axe.violations.map(v=>({rite,tab,id:v.id,impact:v.impact,examples:v.nodes.slice(0,3).map(n=>({html:n.html,summary:n.failureSummary}))})));
  const heading = page.locator('#app > .tab-heading');
  assert.equal(await heading.count(),1,`${tab} has one page heading`);
  assert.equal(await heading.locator('h1').innerText(),({today:'Today',pray:'Divine Office',readings:'Daily Mass Readings',liturgy:'Sacred Liturgy',justice:'Catholic Social Teaching',calendar:'Calendar',more:'More'})[tab]);
  // Read the current heading atomically: asynchronous feed rendering may replace it.
  const metrics = await page.evaluate(()=>{const el=document.querySelector('#app > .tab-heading h1');const s=getComputedStyle(el);return [s.fontFamily,s.fontSize,s.fontWeight,s.textAlign]});
  assert.equal(metrics[1],'24px');assert.equal(metrics[3],'start');
  results.push(`${rite}/${tab}`);
 }
 await require('./sacred-art-browser.cjs')(page,base,artifacts);
 await require('./liturgical-colors-browser.cjs')(page,base);
 await require('./roman-office-browser.cjs')(page,base,artifacts);
 await require('./roman-vr-browser.cjs')(browser,base,artifacts);
 await require('./sarum-compline-labels-browser.cjs')(browser,base);
 await require('./office-date-hour-browser.cjs')(browser,base);
 await require('./roman-calendar-coherence-browser.cjs')(browser,base);
 await require('./roman-pentecost-vigil-browser.cjs')(browser,base);
 await require('./edmonton-gospel-warning-browser.cjs')(browser,base);
 await require('./byzantine-office-browser.cjs')(page,base,artifacts);
 await require('./theme-browser.cjs')(page,base);
 await require('./swipe-browser.cjs')(browser,base);
 await require('./justice-browser.cjs')(page,base,artifacts);
 await page.evaluate(()=>{const s=JSON.parse(localStorage.getItem('ora.settings')||'{}');s.byzChurch='melkite';s.byzLiturgyChurch='melkite';s.byzAnna='9';delete s.ruthenian2026;localStorage.setItem('ora.settings',JSON.stringify(s));});
 await page.goto(`${base}index.html?tab=readings&rite=byz&date=2026-11-11`);
 assert.match(await page.locator('#app').innerText(),/Melkite Catholic Diocese of Newton/);
 assert.deepEqual(await page.evaluate(()=>{const s=JSON.parse(localStorage.getItem('ora.settings'));return [s.byzChurch,s.byzLiturgyChurch]}),['melkite','melkite']);
 await page.goto(`${base}index.html?tab=more`);
 await page.locator('[data-act="byzchoice"][data-v="ukrainian"]').click();
 await page.goto(`${base}index.html?tab=readings&rite=byz&date=2026-11-11`);
 assert.match(await page.locator('#app').innerText(),/Edmonton/);
 assert.match(await page.locator('#app').innerText(),/Luke 12:48-59/);
 // References absent from bundled rolling RSS must be visible without a licensed text.
 await page.goto(`${base}index.html?tab=readings&rite=roman&date=2027-01-11`);
 await page.locator('.mass-citation-provenance').waitFor();
 const verifiedMass=await page.locator('#app').innerText();
 for(const reference of ['Hebrews 1:1-6','Psalm 97:1, 2b, 6, 7c, 9','Mark 1:15','Mark 1:14-20'])
   assert.ok(verifiedMass.includes(reference),'missing Mass citation '+reference);
 assert.match(verifiedMass,/Lectionary 305/);
 assert.equal(await page.locator('.reading-group .tx').count(),0);
 assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth),false);
 for(const rite of ['roman','byz']) {
  await page.goto(`${base}index.html?tab=pray&date=2026-11-15&rite=${rite}&kind=night`);
  assert.match(await page.locator('#app').innerText(), /Night Prayer|Song of Simeon|Nunc Dimittis|Compline/i);
  assert.equal(await page.locator('[data-act="kind"].on').getAttribute('data-v'),'night');
 }
 await page.goto(`${base}index.html?tab=justice&date=2026-11-11`);
 const intro=page.locator('.tab-heading');
 assert.equal(await intro.locator('h1').innerText(),'Catholic Social Teaching');
 await page.waitForFunction(()=>{const el=document.querySelector('.tab-heading');if(!el)return false;const h=el.getBoundingClientRect().height;return h>0 && h<110;});
 await page.screenshot({path:path.join(artifacts,'justice-simple-mobile.png'),fullPage:true});
 await page.goto(`${base}index.html?tab=liturgy&date=2026-11-15&rite=byz`);
 assert.match(await page.locator('#app').innerText(),/Twenty-fifth Sunday after Pentecost/);
 assert.equal(await page.locator('.simple-liturgy-readings').count(),0,'Scripture stays in Readings');
 await page.locator('[data-act="goReadings"]').click();
 assert.match(await page.locator('#app').innerText(),/Luke 10:25-37/);
 assert.equal(await page.locator('#nav [data-tab="readings"]').getAttribute('aria-current'),'page');
 await page.goto(`${base}index.html?tab=liturgy&date=2026-11-11&rite=sarum`);
 await page.locator('[data-act="liturgyview"][data-v="mass"]').click();
 assert.match(await page.locator('#app .card > h2').innerText(),/Saint Martin of Tours, Bishop/);
 assert.doesNotMatch(await page.locator('.simple-liturgy').innerText(),/Sarum Mass|Martinmas|After Trinity|Confessor/);
 await page.screenshot({path:path.join(artifacts,'current-roman-mass-mobile.png'),fullPage:true});
 await page.addScriptTag({path:require.resolve('axe-core/axe.min.js')});
 const massAudit=await page.evaluate(()=>axe.run(document,{runOnly:{type:'tag',values:['wcag2a','wcag2aa','wcag21aa']}}));
 violations.push(...massAudit.violations.map(v=>({tab:'liturgy-mass',id:v.id})));
 await page.locator('[data-act="liturgyview"][data-v="byz"]').click();
 assert.match(await page.locator('.service-summary').innerText(),/Divine Liturgy of St. John Chrysostom/);
 await require('./liturgical-format-browser.cjs')(page,base,artifacts,violations);
 await require('./liturgy-reader-browser.cjs')(page,context,base,artifacts,violations);
 await require('./epub-reader-browser.cjs')(page,context,base,artifacts,violations);
 await require('./saved-book-search-browser.cjs')(browser,base);
 await require('./roman-missal-browser.cjs')(page,context,base,artifacts,violations);
 await page.goto(`${base}index.html?tab=more`);await page.locator('[data-act="settings"]').click();
 await page.selectOption('#s_reading','large');await page.locator('[data-act="savesettings"]').click();
 await page.setViewportSize({width:320,height:740});
 await page.goto(`${base}index.html?tab=liturgy&rite=roman&date=2026-11-12`);
 await page.locator('[data-act="liturgyview"][data-v="mass"]').click();
 await page.waitForFunction(()=>document.querySelector('.reader-inline-text')?.textContent.includes('Fixture collect'));
 const romanFont=await page.locator('.reader-inline-text').evaluate(el=>parseFloat(getComputedStyle(el).fontSize));
 assert.ok(romanFont>20,'Roman Mass respects the large reading-size setting');
 assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth),false,'large Roman prayers at 320px');
 await page.goto(`${base}index.html?tab=justice`);
 assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth),false,'large text at 320px');
 await page.emulateMedia({colorScheme:'dark'});
 await page.screenshot({path:path.join(artifacts,'justice-simple-dark-mobile.png'),fullPage:true});
 await page.setViewportSize({width:390,height:844});
 await page.goto(`${base}index.html?tab=today&date=2026-11-15&rite=sarum`);
 assert.doesNotMatch(await page.locator('.glance').innerText(),/St. Martin's Lent/);
 assert.match(await page.locator('.gl[data-v="sarum"]').innerText(),/St. Machutus/);
 await page.screenshot({path:path.join(artifacts,'traditional-sunday-mobile.png'),fullPage:true});
 await page.goto(`${base}index.html?tab=calendar&date=2026-11-15&rite=sarum`);
 assert.match(await page.locator('#app').innerText(),/St. Martin's Lent/);
 assert.match(await page.locator('#app').innerText(),/Sunday — no historical fast today/);
 await page.goto(`${base}index.html?tab=pray&date=2026-02-23&rite=roman&kind=readings`);
 fs.writeFileSync(path.join(artifacts,'accessibility-results.json'),JSON.stringify(violations,null,2));
 const poly=page.locator('.oortx-slot[data-k^="Church of Smyrna|"]');
 assert.equal(await poly.count(),1,'Polycarp available as Lenten commemoration');
 await page.waitForFunction(()=>document.querySelector('.oortx-slot[data-k^="Church of Smyrna|"]')?.textContent.includes('costly spices'));
 await page.screenshot({path:path.join(artifacts,'polycarp-mobile.png'),fullPage:true});
 await page.goto(`${base}index.html?tab=pray&rite=roman`);await page.locator('[data-act="rite"][data-v="sarum"]').click();
 await page.goto(`${base}index.html?tab=pray`);assert.equal(await page.locator('[data-act="rite"].on').getAttribute('data-v'),'sarum','tradition persists');
 await page.goto(`${base}index.html?tab=pray&rite=bogus&kind=bogus&date=2026-99-99`);assert.ok((await page.locator('#app').innerText()).length>100);
 await page.goto(`${base}index.html?tab=calendar&date=2026-11-15`);
 const next=page.locator('[data-act="mnext"]');await next.focus();await page.keyboard.press('Enter');assert.equal(await page.evaluate(()=>document.activeElement?.dataset.act),'mnext');
 await page.goto(`${base}index.html?tab=more`);await page.locator('[data-act="settings"]').click();
 assert.equal(await page.locator('#s_byzchurch').inputValue(),'ukrainian');await page.locator('[data-act="savesettings"]').click();
 for (const tab of ['today','pray','readings','calendar','liturgy']) {
  await page.goto(`${base}index.html?tab=${tab}&rite=byz&date=2026-12-09`);
  if(tab==='liturgy') await page.locator('[data-act="liturgyview"][data-v="byz"]').click();
  assert.match(await page.locator('#app').innerText(),/Conception of Saint Anna/,tab+' follows Edmonton December 9');
 }
 await page.goto(`${base}index.html?tab=calendar&rite=byz&date=2026-12-08`);
 assert.match(await page.locator('#app').innerText(),/Patapius/);
 assert.doesNotMatch(await page.locator('#app').innerText(),/Archeparchy of Winnipeg|your UGCC calendar/);
 await page.goto(`${base}index.html?tab=readings&rite=byz&date=2026-05-02`);
 assert.match(await page.locator('#app').innerText(),/source conflict and was withheld/);
 await page.goto(`${base}index.html?tab=more&rite=byz&date=2026-11-12`);
 await page.locator('.more-liturgy > summary').click();
 await page.locator('[data-act="liturgyview"][data-v="byz"]').click();
 // Both More and the deep link support the device-local reader.
 if(!await page.locator('.reader-offline > summary').isVisible())await page.locator('.more-liturgy > summary').click();
 await page.locator('.reader-offline > summary').click();
 await page.waitForFunction(()=>!document.querySelector('[data-reader="open"]').disabled);
 assert.equal(await page.locator('#nav [data-tab="calendar"]').count(),1);
 // Publisher sources are consolidated under More, separate from personal books.
 await page.locator('.more-sources > summary').click();
 assert.ok(await page.locator('a[href="https://eeparchy.com/calendar"]').count());
 assert.ok(await page.locator('a[href="https://www.usccb.org/prayer-and-worship/the-mass/order-of-mass"]').count());
 assert.equal(await page.locator('.simple-liturgy-readings').count(),0);

 await page.evaluate(async()=>{await navigator.serviceWorker.ready;if(!navigator.serviceWorker.controller)await new Promise(r=>navigator.serviceWorker.addEventListener('controllerchange',r,{once:true}));});
 // Store the large texts once, then verify deep links and prayer data with the network disabled.
 await page.evaluate(async()=>{for(const file of ['matins.json','fathers.json','oortext.json']){const r=await fetch(file);if(!r.ok)throw new Error(file);await r.json();}});
 await context.setOffline(true);
 await page.goto(`${base}index.html?tab=pray&kind=readings&date=2027-01-11&rite=roman`);
 const offlinePsalmPreview=page.locator('.office-psalmody-preview');
 await offlinePsalmPreview.locator('summary').click();
 assert.equal(await offlinePsalmPreview.locator('[data-verse]').count(),33);
 assert.equal(await offlinePsalmPreview.getByText(/Vulgate numbering/).isVisible(),true);
 for(const [date,total,firstLabel] of [
  ['2027-01-12',30,'Psalm 10, Part I · 10:1–11'],
  ['2027-01-13',33,'Psalm 18, Part I · 18:2–7']
 ]){
  await page.goto(`${base}index.html?tab=pray&kind=readings&date=${date}&rite=roman`);
  await offlinePsalmPreview.locator('summary').click();
  assert.equal(await offlinePsalmPreview.locator('[data-verse]').count(),total);
  assert.equal(await offlinePsalmPreview.locator('h4').first().innerText(),firstLabel);
 }
 await page.goto(`${base}index.html?tab=today&rite=sarum&date=2026-11-15`);
 assert.match(await page.locator('.gl[data-v="sarum"]').innerText(),/St. Machutus/);
 assert.doesNotMatch(await page.locator('.glance').innerText(),/St. Martin's Lent/);
 await page.goto(`${base}index.html?tab=pray&rite=roman&date=2026-12-24&kind=evening`);
 assert.match(await page.locator('#st0').innerText(),/Galatians 4:4-5/i);
 assert.match(await page.locator('#st0').innerText(),/adoption of sons/);
 await page.goto(`${base}index.html?tab=pray&rite=roman&date=2027-05-09&kind=evening`);
 assert.match(await page.locator('#st0').innerText(),/Therefore rejoice, O heavens/);
 assert.doesNotMatch(await page.locator('#st0').innerText(),/Woe to the earth/);
 await page.goto(`${base}index.html?tab=pray&rite=roman&date=2027-05-16&kind=evening`);
 assert.match(await page.locator('#st0').innerText(),/marriage of the Lamb is come/);
 const byzChurch=await page.evaluate(()=>{
  const settings=JSON.parse(localStorage.getItem('ora.settings')||'{}');
  localStorage.setItem('ora.settings',JSON.stringify({...settings,byzChurch:'ukrainian'}));
  return settings.byzChurch;
 });
 await page.goto(`${base}index.html?tab=pray&rite=byz&date=2026-12-06&kind=morning`);
 assert.match(await page.locator('.divine-office-card').innerText(),/Matins Gospel · Luke 24:36–53/);
 assert.equal(await page.locator('.byz-fixed-psalms .tx').first().isVisible(),true);
 const offlineCanon=page.locator('.step').filter({has:page.getByText('Ode 9',{exact:true})}).locator('.tx');
 assert.equal(await offlineCanon.isVisible(),true);
 assert.match(await offlineCanon.innerText(),/Irmos:/);
 const offlineClosing=page.locator('.step').filter({has:page.getByText('Great Doxology',{exact:true})}).locator('.tx');
 assert.equal(await offlineClosing.isVisible(),true);
 assert.match(await offlineClosing.innerText(),/in Your light we see light/);
 await page.goto(`${base}index.html?tab=pray&rite=byz&date=2026-12-13&kind=morning`);
 const forefathers=page.locator('.divine-office-card');
 assert.match(await forefathers.innerText(),/Sunday of the Holy Forefathers/);
 const forefathersGospel=forefathers.locator('.step').filter({has:page.getByText('Matins Gospel · John 20:1–10',{exact:true})}).locator('.tx');
 assert.equal(await forefathersGospel.isVisible(),true);
 assert.match(await forefathersGospel.innerText(),/Mary Magdalen[\s\S]*departed again to their home/);
 assert.equal(await forefathers.locator('.byz-matins-gap').count(),5);
 assert.equal(await forefathers.getByText('Polyeleos · Psalms 134 and 135',{exact:true}).isVisible(),true);
 assert.doesNotMatch(await forefathers.innerText(),/Matins Gospel · Luke 24:36–53|Exaltation of St\. Nicholas/);
 await page.goto(`${base}index.html?tab=pray&rite=byz&date=2026-12-20&kind=morning`);
 const beforeNativity=page.locator('.divine-office-card');
 assert.match(await beforeNativity.innerText(),/Sunday before the Nativity of Christ/);
 const beforeNativityGospel=beforeNativity.locator('.step').filter({has:page.getByText('Matins Gospel · John 20:11–18',{exact:true})}).locator('.tx');
 assert.equal(await beforeNativityGospel.isVisible(),true);
 assert.match(await beforeNativityGospel.innerText(),/Mary stood at the sepulchre[\s\S]*I have seen the Lord/);
 assert.doesNotMatch(await beforeNativity.innerText(),/Sunday of the Holy Forefathers|Matins Gospel · John 20:1–10/);
 await page.goto(`${base}index.html?tab=pray&rite=byz&date=2026-12-25&kind=morning`);
 const christmas=page.locator('.divine-office-card');
 const christmasGospel=christmas.locator('.step').filter({has:page.getByText('Matins Gospel · Matthew 1:18–25',{exact:true})}).locator('.tx');
 assert.match(await christmas.innerText(),/Festal Matins · Nativity of Christ/);
 assert.equal(await christmasGospel.isVisible(),true);
 assert.match(await christmasGospel.innerText(),/Mary was espoused to Joseph[\s\S]*Emmanuel[\s\S]*he called his name JESUS/);
 assert.equal(await christmas.getByText('Troparion of the Nativity · Tone 4',{exact:true}).count(),2);
 const light=christmas.locator('.step').filter({has:page.getByText('Hymn of Light · Nativity',{exact:true})}).locator('.tx');
 assert.equal(await light.isVisible(),true);
 assert.equal((await light.innerText()).match(/Dawn from the East/g)?.length,3);
 assert.equal(await christmas.getByText('Sticheron at the Praises 4 · Tone 4',{exact:true}).isVisible(),true);
 assert.match(await christmas.innerText(),/Exaltation of the Nativity[\s\S]*Christ is born, him glorify[\s\S]*A mystery strange and wondrous I behold/);
 const firstOde=christmas.locator('.step').filter({has:page.getByText('First Nativity Canon · Ode 1',{exact:true})}).locator('.tx');
 assert.match(await firstOde.innerText(),/all-wise Creator[\s\S]*bowed the heavens[\s\S]*made us new/);
 const finalOde=christmas.locator('.step').filter({has:page.getByText('First Nativity Canon · Ode 9',{exact:true})}).locator('.tx');
 assert.match(await finalOde.innerText(),/Magnify, O my soul[\s\S]*the Magi[\s\S]*returned to their country/);
 assert.equal(await christmas.locator('.byz-matins-gap').count(),0);
 const readerOrder=christmas.locator('.byz-office-guide details');
 assert.equal(await readerOrder.getAttribute('open'),null);
 await readerOrder.locator('summary').click();
 assert.match(await readerOrder.locator('p').innerText(),/omitting the two Psalter readings[\s\S]*Second Nativity Canon is not yet available/);
 assert.doesNotMatch(await christmas.innerText(),/Hymn of Resurrection|Evlogitaria|Matins Gospel · Matthew 2:/);
 await page.goto(`${base}index.html?tab=pray&rite=byz&date=2026-12-27&kind=morning`);
 const afterNativity=page.locator('.divine-office-card');
 const afterNativityGospel=afterNativity.locator('.step').filter({has:page.getByText('Matins Gospel · John 20:19–31',{exact:true})}).locator('.tx');
 assert.match(await afterNativity.innerText(),/Sunday after the Nativity of Christ/);
 assert.equal(await afterNativityGospel.isVisible(),true);
 assert.match(await afterNativityGospel.innerText(),/the doors were shut[\s\S]*My Lord, and my God[\s\S]*you may have life in his name/);
 for(const [title,first,last,text] of [
  ['First Psalter reading · Kathisma 2',9,16,/with my whole heart[\s\S]*when thy glory shall appear/],
  ['Second Psalter reading · Kathisma 3',17,23,/I will love thee[\s\S]*the Lord of hosts/]
 ]){
  const reading=afterNativity.locator('.step').filter({has:page.getByText(title,{exact:true})});
  assert.equal(await reading.locator('details').count(),0);
  assert.deepEqual(await reading.locator('.byz-fixed-psalms .t').allTextContents(),
   Array.from({length:last-first+1},(_,i)=>`Psalm ${first+i}`));
  assert.match(await reading.innerText(),text);
 }
 const sundayOrder=afterNativity.locator('.byz-office-guide details');
 assert.equal(await sundayOrder.getAttribute('open'),null);
 await sundayOrder.locator('summary').click();
 assert.match(await sundayOrder.locator('p').innerText(),/separate Theotokos canon and the appointed Nativity troparia are pending verification/);
 const relativesOde=afterNativity.locator('.step').filter({has:page.getByText('Canon of the relatives of the Lord · Ode 9',{exact:true})});
 assert.match(await relativesOde.innerText(),/Heaven offered a star[\s\S]*you joined earth to heaven/);
 assert.equal(await afterNativity.getByText('Ikos of the relatives of the Lord',{exact:true}).isVisible(),true);
 const psalm118=afterNativity.locator('.step').filter({has:page.getByText('Psalm 118 · Blessed are the undefiled',{exact:true})});
 assert.match(await psalm118.innerText(),/gone astray like a sheep/);
 const prokeimenon=afterNativity.locator('.step').filter({has:page.getByText('Prokeimenon · Tone 6',{exact:true})});
 assert.match(await prokeimenon.innerText(),/stir up thy strength[\s\S]*leadest Joseph like a flock/);
 assert.equal(await afterNativity.getByText('Sunday closing troparion',{exact:true}).isVisible(),true);
 assert.equal(await afterNativity.getByText('Glory · Troparion of the relatives of the Lord · Tone 2',{exact:true}).isVisible(),true);
 const sundayLight=afterNativity.locator('.step').filter({has:page.getByText('Hymn of Light · Ninth Resurrection Gospel',{exact:true})});
 assert.match(await sundayLight.innerText(),/Though the doors were shut[\s\S]*Eight days later you showed Thomas/);
 assert.equal(await afterNativity.getByText('Magnificat',{exact:true}).isVisible(),true);
 assert.equal(await afterNativity.getByText('Resurrection sticheron 4 · Tone 6',{exact:true}).isVisible(),true);
 assert.equal(await afterNativity.getByText('Nativity sticheron 4 · Tone 4',{exact:true}).isVisible(),true);
 const praiseGlory=afterNativity.locator('.step').filter({has:page.getByText('Glory · Sticheron of the relatives · Tone 8',{exact:true})});
 assert.match(await praiseGlory.innerText(),/wonders that Joel foresaw/);
 for(const [date,saint,hymn] of [
  ['2026-12-04','St. John of Damascus','Friday'],['2026-12-07','St. Ambrose','Monday'],['2026-12-08','St. Patapius','Tuesday'],
  ['2026-12-11','St. Daniel the Stylite','Friday'],['2026-12-16','Prophet Haggai','Wednesday']
 ]){
  await page.goto(`${base}index.html?tab=pray&rite=byz&date=${date}&kind=morning`);
  const card=page.locator('.divine-office-card');
  assert.equal(await card.getByText(`Hymn of Light · ${hymn}`,{exact:true}).isVisible(),true);
  assert.ok((await card.locator('.step > .t').allTextContents()).some(title=>title.startsWith(`Troparion of ${saint} · Tone `)));
  assert.equal(await card.locator('.byz-fixed-psalms .tx').first().isVisible(),true);
 }
 await page.evaluate(byzChurch=>{
  const settings=JSON.parse(localStorage.getItem('ora.settings')||'{}');
  localStorage.setItem('ora.settings',JSON.stringify({...settings,byzChurch}));
 },byzChurch);
 const offline=await page.evaluate(async()=>{const out={};for(const f of ['matins.json','fathers.json','oortext.json']){const r=await fetch(f);out[f]=[r.status,Object.keys(await r.json()).length]}return out});
 assert.equal(offline['oortext.json'][1],require('../docs/office-of-readings-availability.json').bundled);assert.equal(offline['matins.json'][0],200);
 assert.deepEqual(errors,[]);
 await context.setOffline(false);
 for(const colorScheme of ['light','dark']) {
  await page.setViewportSize({width:1280,height:900});await page.emulateMedia({colorScheme});
  await page.goto(`${base}index.html?tab=calendar&rite=sarum&date=2026-11-15`);await page.waitForTimeout(200);
  assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth),false);
  await page.addScriptTag({path:require.resolve('axe-core/axe.min.js')});
  const audit=await page.evaluate(()=>axe.run(document,{runOnly:{type:'tag',values:['wcag2a','wcag2aa','wcag21aa']}}));
  violations.push(...audit.violations.map(v=>({viewport:'desktop',colorScheme,id:v.id,examples:v.nodes.slice(0,3).map(n=>({html:n.html,summary:n.failureSummary}))})));
 }
 fs.writeFileSync(path.join(artifacts,'browser-results.json'),JSON.stringify({pages:results,offline,errors,violations},null,2));
 console.log(JSON.stringify({pages:results.length,offline,errors,violations},null,2));
 if(process.env.GITHUB_ACTIONS==='true'&&process.env.GITHUB_REF==='refs/heads/main'&&process.env.GITHUB_REPOSITORY==='carriebradley/Ora')
  await require('./published-smoke.cjs')(browser,artifacts);
 console.log('Ora browser audit: all page checks complete; closing browser.');
 await browser.close();
 console.log('Ora browser audit: browser closed cleanly.');
 assert.equal(violations.length,0,'automated accessibility violations');
})().catch(e=>{console.error(e);process.exit(1)});

