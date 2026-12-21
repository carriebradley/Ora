'use strict';
const assert = require('node:assert/strict');

module.exports = async function checkBostonMidnight(browser, base) {
 const before = {date:'2030-02-06', cite:'Fixture 6:1', text:'Reading for February 6.', track:'97816'};
 const after = {date:'2030-02-07', cite:'Fixture 7:1', text:'Reading for February 7.', track:'97817'};
 const feedUrl = base + 'readings.json';
 const podcast = day => 'https://bible.usccb.org/podcasts/audio/daily-mass-reading-podcast-february-' + Number(day.date.slice(-2)) + '-2030';
 const record = day => ({sections:[{label:'Gospel',cite:day.cite,text:day.text}],audio:day.track});

 for (const pinned of [false, true]) {
  const context = await browser.newContext({viewport:{width:390,height:844},timezoneId:'America/New_York',serviceWorkers:'block'});
  const late = Promise.withResolvers();
  let downloads = 0;
  try {
   await context.route('**/*', route => {
    const url = route.request().url();
    if (url === feedUrl) {
     downloads++;
     if (downloads === 1) return route.fulfill({json:{[before.date]:{sections:[{label:'Gospel',cite:before.cite}]}}});
     if (downloads === 2) {
      const oldDownload = pinned ? {[before.date]:record(before),[after.date]:record(after)} : {[before.date]:record(before)};
      return late.promise.then(() => route.fulfill({json:oldDownload}));
     }
     return route.fulfill({json:{[before.date]:record(before),[after.date]:record(after)}});
    }
    if (url === 'https://cpbjr.github.io/catholic-readings-api/readings/2030/02-07.json') {
     return route.fulfill({headers:{'access-control-allow-origin':'*'},json:{readings:{gospel:after.cite}}});
    }
    if (url.startsWith('https://w.soundcloud.com/player/')) {
     const track = new URL(url).searchParams.get('url').split('/').at(-1);
     const day = [before, after].find(item => item.track === track);
     return route.fulfill({contentType:'text/html',body:`<p>Recording fixture for ${day?.date || 'unknown date'}</p>`});
    }
    return url.startsWith(base) ? route.continue() : route.abort();
   });
   const page = await context.newPage();
   await page.clock.install({time:new Date('2030-02-06T23:58:30-05:00')});
   await page.goto(base + 'index.html?tab=today&rite=roman');
   const open = tab => page.locator(`#nav [data-tab="${tab}"]`).click();
   const date = page.locator('#dp');
   assert.equal(await date.inputValue(), before.date);

   if (pinned) {
    await page.getByRole('button',{name:'Previous day',exact:true}).click();
    await page.getByRole('button',{name:/^Choose date,/}).click();
    await page.getByLabel('Date',{exact:true}).fill(before.date);
    await page.getByRole('button',{name:'Go to date',exact:true}).click();
    assert.equal(await date.inputValue(), before.date);
   }

   await open('readings');
   await page.getByText(before.cite,{exact:true}).waitFor();
   const downloading = page.waitForRequest(feedUrl);
   await page.evaluate(() => document.dispatchEvent(new Event('visibilitychange')));
   await downloading;
   await open('today');
   await page.clock.fastForward(120_000);
   const expected = pinned ? before : after;
   const other = pinned ? after : before;
   const mode = pinned ? 'a date manually chosen in the picker' : 'Today in Boston';
   assert.equal(await date.inputValue(), expected.date, mode + ' at midnight');

   await page.evaluate(({expected, other, link}) => {
    window.fixtureMidnightLeaks = [];
    new MutationObserver(() => {
     const panel = document.querySelector('[data-roman-readings-date]');
     if (!panel) return;
     const player = panel.querySelector('iframe.readings-audio-player');
     const audio = panel.querySelector('a[href*="/podcasts/audio/"]');
     if (panel.dataset.romanReadingsDate !== expected.date ||
         panel.textContent.includes(other.cite) || panel.textContent.includes(other.text) ||
         (player && !player.src.includes('tracks%2F' + expected.track + '&')) ||
         (audio && audio.href !== link)) window.fixtureMidnightLeaks.push(panel.innerHTML);
    }).observe(document.getElementById('app'),{childList:true,subtree:true,attributes:true});
   },{expected,other,link:podcast(expected)});
   await open('readings');
   const panel = page.locator('[data-roman-readings-date]');
   const player = panel.locator('iframe.readings-audio-player');
   const audio = panel.locator('a[href*="/podcasts/audio/"]');
   assert.equal(await panel.getAttribute('data-roman-readings-date'), expected.date);
   assert.equal(await audio.getAttribute('href'), podcast(expected));
   assert.equal(await player.count(), 0, 'the held response has supplied no player yet');

   late.resolve();
   if (!pinned) {
    await panel.getByText(after.cite,{exact:true}).waitFor();
    assert.equal(await player.count(), 0, 'the late previous day download cannot supply Today’s player');
    assert.equal(await panel.getByText(before.text,{exact:true}).count(), 0);
    await page.evaluate(() => document.dispatchEvent(new Event('visibilitychange')));
   }
   await panel.getByText(expected.text,{exact:true}).waitFor();
   await player.contentFrame().getByText('Recording fixture for ' + expected.date,{exact:true}).waitFor();
   assert.equal(await audio.getAttribute('href'), podcast(expected));
   assert.deepEqual(await page.evaluate(() => window.fixtureMidnightLeaks), []);
   assert.equal(downloads, pinned ? 2 : 3);
   console.log('Boston midnight: ' + mode + ' keeps matching text and recording through a late download.');
   if (pinned) {
    await open('calendar');
    await page.locator('.calendar-overview').getByRole('button',{name:'Today',exact:true}).click();
    await open('today');
    await page.clock.fastForward(24 * 60 * 60 * 1000);
    assert.equal(await date.inputValue(),'2030-02-08','the explicit Today action resumes automatic rollover');
   }
  } finally {
   late.resolve();
   await context.close();
  }
 }
};
