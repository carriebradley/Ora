const V = 'ora-v768', DATA = 'ora-data-v1';
const FILES = ['index.html', 'app.js', 'liturgy-schedule.js', 'epub-reader.js', 'roman-missal.js', 'roman-office-book.js', 'liturgical-format.js', 'liturgy-reader.js', 'liturgy-document.js', 'liturgy-reader-ui.js', 'source-reader.js', 'vendor/pdfjs/pdf.mjs', 'vendor/pdfjs/pdf.worker.mjs', 'edmonton-2026.js', 'edmonton.js', 'calendar.js', 'melkite.js', 'melkite-2026.js', 'sarummass.js', 'sarum.js', 'data.js', 'content.js', 'edmonton-matins-texts.js', 'byzantine-office.js', 'sacred-art.js', 'liturgical-colors.js', 'byzlect.js', 'justice.js', 'justice-readings.js', 'felire.js', 'roman-office-texts-data.js', 'roman-office-texts.js', 'roman-office.js', 'roman-short-readings.js', 'hours.js', 'ukrainian-propers.json', 'melkite-propers-2026.json', 'manifest.webmanifest', 'icon.svg', 'icon-180.png'];
const JSON_FILES = new Set(['readings.json', 'fathers.json', 'matins.json', 'office_audio.json', 'angelus.json', 'ukrainian-propers.json', 'melkite-propers-2026.json']);
const VERSIONED_JSON = new Set(['ukrainian-propers.json', 'melkite-propers-2026.json']);

// A slow response that was requested earlier must not roll back the
// readings saved by a later successful request from another open tab.
let readingsRequest = 0, lastSavedReadingsRequest = 0;
let readingsCacheWrites = Promise.resolve();
function saveReadingsResponse(cache, request, response, sequence) {
  const saved = readingsCacheWrites.then(async () => {
    if (sequence < lastSavedReadingsRequest) return await cache.match(request) || response;
    try {
      await cache.put(request, response.clone());
      lastSavedReadingsRequest = sequence;
    } catch (_) { /* storage full: keep serving online */ }
    return response;
  });
  readingsCacheWrites = saved.catch(() => {});
  return saved;
}

// Read-only build handshake: a background-activated worker can already
// control an old open page before the user presses "Update now".
self.addEventListener('message', event => {
  if (event.data?.type !== 'ORA_VERSION_QUERY') return;
  event.ports?.[0]?.postMessage({ type: 'ORA_VERSION', version: V });
});

self.addEventListener('install', e => {
  e.waitUntil((async () => {
    const shell = await caches.open(V);
    await shell.addAll(FILES.map(file => new Request(file, { cache: 'reload' })));
    // Keep two keys for the very same startup page, never a second fetch
    // that could return HTML from another deployment.
    const entry = await shell.match('index.html');
    if (!entry) throw new Error('Missing Ora startup page during installation');
    await shell.put('./', entry);
    await self.skipWaiting();
  })());
});
// The installed worker must not serve files from a different published build
// when an update is interrupted. A missing or invalid version response is
// treated as unknown: keep the installed shell rather than mixing scripts.
let checkedBuild = null, checkedAt = 0;
const checkPublishedBuild = () => {
  checkedAt = Date.now();
  checkedBuild = (async () => {
    try {
      const response = await fetch('sw.js?build-check=' + checkedAt, { cache: 'no-store' });
      if (!response.ok) return null;
      const match = (await response.text()).match(/const V = ['"](ora-v\d+)['"]/);
      return match?.[1] || null;
    } catch (_) { return null; }
  })();
  return checkedBuild;
};
const recentPublishedBuild = () => checkedBuild && Date.now() - checkedAt < 30000
  ? checkedBuild : checkPublishedBuild();
const isCurrentBuild = async () => await recentPublishedBuild() === V;
self.addEventListener('activate', e => {
  e.waitUntil((async () => {
    const data = await caches.open(DATA);
    // Retain downloaded texts from the previous version before removing its shell.
    for (const key of await caches.keys()) {
      if (!/^ora-v\d+$/.test(key) || key === V) continue;
      const old = await caches.open(key);
      let migrated = true;
      for (const request of await old.keys()) {
        if (!JSON_FILES.has(new URL(request.url).pathname.split('/').pop()) || await data.match(request)) continue;
        const response = await old.match(request);
        if (response && response.ok) {
          try { await response.clone().json(); } catch (_) { continue; }
          try { await data.put(request, response); } catch (_) { migrated = false; }
        }
      }
      if (migrated) await caches.delete(key);
    }
    await self.clients.claim();
  })());
});

const startupUnavailable = () => new Response(`<!doctype html>
<html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<title>Ora could not open</title><main><h1>Ora could not open</h1>
<p>The saved startup page is unavailable. Connect to the internet, then try again.</p>
<p>You don't need to delete the app or clear its data.</p><p><a href="">Try again</a></p></main></html>`,
  { status: 503, headers: { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-store' } });

self.addEventListener('fetch', e => {
  const u = new URL(e.request.url);
  if (e.request.method !== 'GET' || u.origin !== self.location.origin) return;
  const file = u.pathname.split('/').pop();
  // Published-version probes use a fresh query string. Never store them in
  // the offline shell: each check would otherwise consume a new cache entry.
  if (file === 'sw.js') {
    e.respondWith((async () => {
      try { return await fetch(e.request, { cache: 'no-store' }); }
      catch (_) { return new Response('Update check unavailable offline.', { status: 503 }); }
    })());
    return;
  }
  if (JSON_FILES.has(file)) {
    const readingsSequence = file === 'readings.json' ? ++readingsRequest : null;
    e.respondWith((async () => {
      // Bundled reading and hymn libraries belong to this shell version, so
      // older persistent downloads cannot hide the current offline bundle.
      const data = await caches.open(VERSIONED_JSON.has(file) ? V : DATA);
      // Versioned Office/typikon bundles belong to the installed shell.
      // Preserve their exact bytes if the published version is not verified.
      if (VERSIONED_JSON.has(file) && !(await isCurrentBuild())) {
        return await data.match(e.request) ||
          new Response('Installed library unavailable.', { status: 503 });
      }
      try {
        const response = await fetch(e.request, { cache: 'no-store' });
        if (!response.ok) throw new Error('HTTP ' + response.status);
        const parsed = await response.clone().json();
        // A syntactically valid but empty feed is not a successful update.
        // Keep the last usable offline readings when the publisher job
        // temporarily produces an empty or incomplete payload.
        if (file === 'readings.json' &&
            (!parsed || typeof parsed !== 'object' || Array.isArray(parsed) ||
             !Object.keys(parsed).some(day => /^\d{4}-\d{2}-\d{2}$/.test(day) &&
               Array.isArray(parsed[day]?.sections) && parsed[day].sections.length > 0))) {
          throw new Error('Readings update contains no dated reading sections');
        }
        if (readingsSequence !== null) return await saveReadingsResponse(data, e.request, response, readingsSequence);
        try { await data.put(e.request, response.clone()); } catch (_) { /* storage full: keep serving online */ }
        return response;
      } catch (_) {
        return await data.match(e.request) || await caches.match(e.request) || new Response('Offline: this content has not been downloaded yet.', { status: 503 });
      }
    })());
    return;
  }
  e.respondWith((async () => {
    const shell = await caches.open(V);
    if (e.request.mode === 'navigate') {
      // A newer/unknown published version must not mix its HTML with scripts
      // installed by this worker, even while the next install is failing.
      const installed = await shell.match('index.html') || await shell.match('./');
      // An installed, complete entry belongs to this worker. A published
      // version response can be stale while other assets are already newer.
      // Never replace an existing complete startup page mid-build.
      if (installed) return installed;
      const published = await checkPublishedBuild();
      if (published !== V) return startupUnavailable();
      try {
        const fresh = await fetch(e.request, { cache: 'no-store' });
        if (fresh.ok) return fresh;
      } catch (_) { /* offline: use installed shell */ }
      return installed || startupUnavailable();
    }
    // Read the already-installed static shell before any network probe.
    // Even a successful same-version probe cannot prove individual asset
    // bytes are from that version during publication. Dynamic JSON follows
    // its existing independent refresh rules above.
    const installedPath = FILES.find(path => !VERSIONED_JSON.has(path) &&
      new URL(path, self.location.href).pathname === u.pathname);
    if (installedPath) {
      const installed = await shell.match(installedPath);
      if (installed) return installed;
    }
    // Preserve the existing guarded recovery behavior for cache misses and
    // other same-origin resources, without rewriting installed shell assets.
    if (!(await isCurrentBuild())) {
      return await shell.match(e.request) ||
        new Response('Installed app resource unavailable.', { status: 503 });
    }
    try {
      const fresh = await fetch(e.request, { cache: 'no-store' });
      if (fresh.ok) {
        try { await shell.put(e.request, fresh.clone()); } catch (_) { /* storage full */ }
        return fresh;
      }
    } catch (_) { /* offline */ }
    return await shell.match(e.request) || new Response('Offline: app resource unavailable.', { status: 503 });
  })());
});




