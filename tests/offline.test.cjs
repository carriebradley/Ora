const { test } = require('node:test');
const assert = require('node:assert/strict');
const vm = require('node:vm');
const fs = require('node:fs');

function worker() {
  const origin = 'https://example.test/Ora/';
  const handlers = {}, stores = new Map();
  const key = r => new URL(typeof r === 'string' ? r : r.url, origin).href;
  const Request = class {
    constructor(url,options={}){this.url=key(url);this.cache=options.cache;}
  };
  const cache = () => {
    const entries = new Map();
    return {
      match: async r => entries.get(key(r))?.clone(),
      put: async (r, value) => entries.set(key(r), value.clone()),
      keys: async () => [...entries.keys()].map(url => ({ url })),
      addAll: async list => { for (const request of list) {
        const file=new URL(request.url).pathname.split('/').pop();
        entries.set(key(request), new Response(['ukrainian-propers.json','melkite-propers-2026.json'].includes(file) ? fs.readFileSync(require.resolve('../'+file)) : '<html>Ora</html>'));
      } }
    };
  };
  const caches = {
    open: async name => { if (!stores.has(name)) stores.set(name, cache()); return stores.get(name); },
    keys: async () => [...stores.keys()],
    delete: async name => stores.delete(name),
    match: async request => { for (const c of stores.values()) { const found = await c.match(request); if (found) return found; } }
  };
  const context = {
    URL, Response, Request, caches,
    fetch: async () => { throw new Error('offline'); },
    self: { location: new URL(origin), addEventListener: (name, fn) => { handlers[name] = fn; }, skipWaiting: async () => {}, clients: { claim: async () => {} } }
  };
  vm.createContext(context); vm.runInContext(fs.readFileSync(require.resolve('../sw.js'), 'utf8'), context);
  const lifecycle = name => { let done; handlers[name]({ waitUntil: promise => { done = promise; } }); return done; };
  const request = (path, mode = 'cors', method = 'GET') => {
    let result;
    handlers.fetch({ request: { url: key(path), mode, method }, respondWith: promise => { result = promise; } });
    return result;
  };
  return { context, caches, lifecycle, request };
}

test('First installation caches the retained Hours, not the retired Roman Office library', async () => {
  const w = worker(); await w.lifecycle('install'); await w.lifecycle('activate');
  const version = fs.readFileSync(require.resolve('../sw.js'),'utf8').match(/const V = '(ora-v\d+)'/)[1];
  const cache = await w.caches.open(version);
  assert.equal(await (await cache.match('./')).text(),await (await cache.match('index.html')).text());
  assert.ok(await cache.match('hours.js'));
  assert.ok(await cache.match('roman-office.js'));
  assert.equal(await cache.match('oor.js'), undefined);
  assert.equal(await cache.match('oortext.json'), undefined);
});

test('Upgrade migrates downloaded texts and leaves unrelated application caches intact', async () => {
  const w = worker(), old = await w.caches.open('ora-v108');
  await old.put('matins.json', Response.json({ saved: 'Matins' }));
  await old.put('fathers.json', new Response('<html>server error</html>', { status: 500 }));
  await w.caches.open('another-app');
  await w.lifecycle('install'); await w.lifecycle('activate');
  assert.deepEqual(await (await w.request('matins.json')).json(), { saved: 'Matins' });
  assert.ok((await w.caches.keys()).includes('another-app'));
  assert.ok(!(await w.caches.keys()).includes('ora-v108'));
  assert.equal((await w.request('fathers.json')).status, 503);
});

test('Old persistent Ukrainian propers cannot hide the current bundled edition', async () => {
  const w = worker(), data = await w.caches.open('ora-data-v1');
  await data.put('ukrainian-propers.json', Response.json({ old: 'library' }));
  await w.lifecycle('install'); await w.lifecycle('activate');
  assert.deepEqual(await (await w.request('ukrainian-propers.json')).json(), require('../ukrainian-propers.json'));
});

test('If migration runs out of storage, previously downloaded texts remain available', async () => {
  const w = worker(), old = await w.caches.open('ora-v108'), data = await w.caches.open('ora-data-v1');
  await old.put('matins.json', Response.json({ saved: 'Matins' }));
  data.put = async () => { throw new Error('quota exceeded'); };
  await w.lifecycle('install'); await w.lifecycle('activate');
  assert.ok((await w.caches.keys()).includes('ora-v108'));
  assert.deepEqual(await (await w.request('matins.json')).json(), { saved: 'Matins' });
});

test('HTTP errors and invalid JSON cannot replace the last successful readings', async () => {
  const w = worker(); await w.lifecycle('install'); await w.lifecycle('activate');
  const good = {'2026-11-22': {sections: [{label: 'Gospel', cite: 'John 1:1', text: 'Good text'}]}};
  w.context.fetch = async () => Response.json(good);
  assert.deepEqual(await (await w.request('readings.json')).json(), good);
  for (const response of [new Response('error', { status: 500 }), new Response('<html>not JSON</html>')]) {
    w.context.fetch = async () => response.clone();
    assert.deepEqual(await (await w.request('readings.json')).json(), good);
  }
  w.context.fetch = async () => { throw new Error('offline'); };
  assert.deepEqual(await (await w.request('readings.json')).json(), good);
});

test('Fresh online JSON updates cached text, and quota failures still serve the online copy', async () => {
  const w = worker(); await w.lifecycle('install'); await w.lifecycle('activate');
  const data = await w.caches.open('ora-data-v1');
  await data.put('matins.json', Response.json({ version: 1 }));
  w.context.fetch = async () => Response.json({ version: 2 });
  assert.deepEqual(await (await w.request('matins.json')).json(), { version: 2 });
  assert.deepEqual(await (await data.match('matins.json')).json(), { version: 2 });
  data.put = async () => { throw new Error('quota exceeded'); };
  w.context.fetch = async () => Response.json({ version: 3 });
  assert.deepEqual(await (await w.request('matins.json')).json(), { version: 3 });
});

test('Offline deep links fall back to the cached app; missing downloads return a defined failure', async () => {
  const w = worker(); await w.lifecycle('install'); await w.lifecycle('activate');
  const response = await w.request('index.html?tab=pray&date=2026-11-15', 'navigate');
  assert.equal(response.status, 200);
  assert.match(await response.text(), /Ora/);
  assert.equal((await w.request('matins.json')).status, 503);
  assert.equal(w.request('https://external.test/text.json'), undefined);
  assert.equal(w.request('readings.json', 'cors', 'POST'), undefined);
});

// Updating one without the other causes a perpetual false update notice.
test('App build and installed worker version agree', () => {
  const app = fs.readFileSync(require.resolve('../app.js'), 'utf8');
  const sw = fs.readFileSync(require.resolve('../sw.js'), 'utf8');
  assert.equal(app.match(/const APP_BUILD = '(ora-v\d+)'/)[1], sw.match(/const V = '(ora-v\d+)'/)[1]);
});


test('JSON refresh bypasses HTTP cache and retains the last valid offline copy', async () => {
  const w = worker(); await w.lifecycle('install'); await w.lifecycle('activate');
  const calls = [];
  const updated = {'2026-11-22': {sections: [{label: 'Gospel', text: 'New text'}]}};
  w.context.fetch = async (_request, options) => {
    calls.push(options);
    return Response.json(updated);
  };
  assert.deepEqual(await (await w.request('readings.json')).json(), updated);
  assert.equal(calls[0]?.cache, 'no-store');
  w.context.fetch = async () => { throw new Error('offline'); };
  assert.deepEqual(await (await w.request('readings.json')).json(), updated);
});


test('Installed app includes year-round Melkite hymns offline without changing local saved books', async()=>{
 const w=worker(); await w.lifecycle('install');await w.lifecycle('activate');
 const saved=await w.request('melkite-propers-2026.json');
 assert.equal(saved.status,200);
 const data=await saved.json();
 assert.equal(Object.keys(data.coverage).length,12);
 assert.equal(Object.keys(data.days).length,63);
 assert.equal(data.days['2026-12-24'],undefined);
 assert.ok(!fs.readFileSync(require.resolve('../sw.js'),'utf8').includes("'melkite-propers-2026-11.json'"),
  'outdated month-only source is not pre-cached as the live year-round source');
});


test('update probes bypass shell caching and fail cleanly offline', async () => {
  const w = worker(); await w.lifecycle('install'); await w.lifecycle('activate');
  const current = fs.readFileSync(require.resolve('../sw.js'), 'utf8').match(/const V = '(ora-v\d+)'/)[1];
  const shell = await w.caches.open(current);
  const before = (await shell.keys()).length;
  const calls = [];
  w.context.fetch = async (_request, options) => { calls.push(options); return new Response('const V = \'ora-v401\''); };
  for (let i=0; i<25; i++) {
    const response = await w.request('sw.js?update-check='+i);
    assert.equal(response.status, 200);
    assert.match(await response.text(), /ora-v401/);
  }
  assert.equal((await shell.keys()).length, before, 'unique update probes must not grow the shell');
  assert.ok(calls.every(options=>options.cache==='no-store'));
  w.context.fetch = async () => { throw new Error('offline'); };
  assert.equal((await w.request('sw.js?update-check=offline')).status, 503);
  assert.equal((await shell.keys()).length, before);
});


test('Offline upgrade uses newly bundled Byzantine hymns instead of stale persistent copies', async () => {
  const w = worker(), data = await w.caches.open('ora-data-v1');
  const files = ['ukrainian-propers.json', 'melkite-propers-2026.json'];
  for (const file of files) await data.put(file, Response.json({ schema: 1, days: { stale: {} } }));
  await w.lifecycle('install'); await w.lifecycle('activate');
  for (const file of files) {
    const expected = JSON.parse(fs.readFileSync(require.resolve('../' + file), 'utf8'));
    assert.ok(require('node:util').isDeepStrictEqual(await (await w.request(file)).json(), expected), file + ' should use the installed bundle');
    assert.deepEqual(await (await data.match(file)).json(), { schema: 1, days: { stale: {} } }, 'previous downloads remain intact');
  }
});

test('Fresh Byzantine hymns update the installed shell and remain available offline', async () => {
  const w = worker(); await w.lifecycle('install'); await w.lifecycle('activate');
  for (const file of ['ukrainian-propers.json', 'melkite-propers-2026.json']) {
    const fresh = { schema: 1, days: { fresh: {} } };
    const current=fs.readFileSync(require.resolve('../sw.js'),'utf8').match(/const V = '(ora-v\d+)'/)[1];
    w.context.fetch = async request => String(request).includes('sw.js?build-check=')
      ? new Response("const V = '"+current+"', DATA = 'ora-data-v1';")
      : Response.json(fresh);
    assert.deepEqual(await (await w.request(file)).json(), fresh);
    w.context.fetch = async () => { throw new Error('offline'); };
    assert.deepEqual(await (await w.request(file)).json(), fresh, file + ' should retain the online refresh');
  }
});

test('Empty and incomplete successful readings feeds never erase the last offline copy', async () => {
  const w = worker(); await w.lifecycle('install'); await w.lifecycle('activate');
  const good = {'2026-11-22': {sections: [{label: 'Gospel', text: 'Last valid text'}]}};
  w.context.fetch = async () => Response.json(good);
  assert.deepEqual(await (await w.request('readings.json')).json(), good);
  for (const bad of [{}, [], null, {updated: '2026-11-22'}, {'2026-11-22': {sections: []}}]) {
    w.context.fetch = async () => Response.json(bad);
    assert.deepEqual(await (await w.request('readings.json')).json(), good,
      'invalid response must not replace cached text: ' + JSON.stringify(bad));
  }
  w.context.fetch = async () => { throw Error('offline'); };
  assert.deepEqual(await (await w.request('readings.json')).json(), good);
});

test('First-install readings without dated content fail explicitly instead of caching an empty feed', async () => {
  const w = worker(); await w.lifecycle('install'); await w.lifecycle('activate');
  w.context.fetch = async () => Response.json({});
  assert.equal((await w.request('readings.json')).status, 503);
});

test('new installations bypass HTTP cache for every application shell asset',async()=>{
  const w=worker();
  const build=fs.readFileSync(require.resolve('../sw.js'),'utf8').match(/const V = '(ora-v\d+)'/)[1];
  const shell=await w.caches.open(build);
  let requested=null;
  const originalAddAll=shell.addAll;
  shell.addAll=async files=>{requested=files;return originalAddAll(files);};
  await w.lifecycle('install');
  assert.ok(requested?.length>=30,'all app-shell assets are included');
  assert.ok(requested.every(item=>item.url.startsWith('https://example.test/Ora/')&&item.cache==='reload'),
    'each shell asset must bypass the browser HTTP cache during install');
  const names=requested.map(item=>new URL(item.url).pathname.split('/').pop());
  assert.ok(names.includes('app.js')&&names.includes('hours.js')&&names.includes('index.html'));
  assert.equal((await shell.match('app.js')).status,200,'fresh app script is cached for offline use');
});

test('Interrupted publication keeps the installed shell intact online and offline', async () => {
  const w=worker(); await w.lifecycle('install'); await w.lifecycle('activate');
  const current=fs.readFileSync(require.resolve('../sw.js'),'utf8').match(/const V = '(ora-v\d+)'/)[1];
  const shell=await w.caches.open(current);
  const calls=[];
  w.context.fetch=async (request, options)=>{
    calls.push(String(request));
    if(String(request).includes('sw.js?build-check='))
      return new Response("const V = 'ora-v9999', DATA = 'ora-data-v1';");
    return new Response('uninstalled newer script');
  };
  assert.equal(await (await w.request('index.html','navigate')).text(),'<html>Ora</html>');
  for(const file of ['app.js','hours.js','vendor/pdfjs/pdf.mjs']){
    assert.equal(await (await w.request(file)).text(),'<html>Ora</html>');
    assert.equal(await (await shell.match(file)).text(),'<html>Ora</html>');
  }
  assert.deepEqual(calls.filter(value=>!value.includes('sw.js?build-check=')),[],
    'no new shell files may be fetched while the published build differs');
  const propers=await w.request('ukrainian-propers.json');
  assert.deepEqual(await propers.json(),require('../ukrainian-propers.json'));
  w.context.fetch=async()=>{throw new Error('offline');};
  assert.equal(await (await w.request('hours.js')).text(),'<html>Ora</html>');
});

test('Unverifiable build and missing cached asset fail closed instead of mixing releases',async()=>{
  const w=worker();await w.lifecycle('install');await w.lifecycle('activate');
  let networkResources=0;
  w.context.fetch=async request=>{
    if(String(request).includes('sw.js?build-check='))return new Response('invalid version response');
    networkResources++;return new Response('potentially incompatible online asset');
  };
  assert.equal(await (await w.request('app.js')).text(),'<html>Ora</html>');
  assert.equal((await w.request('not-in-this-shell.js')).status,503);
  assert.equal(networkResources,0,'no unverified newer scripts were served');
});

test('A current version probe cannot authorize newer static shell bytes',async()=>{
  const w=worker();await w.lifecycle('install');await w.lifecycle('activate');
  const current=fs.readFileSync(require.resolve('../sw.js'),'utf8').match(/const V = '(ora-v\d+)'/)[1];
  const shell=await w.caches.open(current);
  const calls=[];
  w.context.fetch=async request=>{
    calls.push(String(request));
    if(String(request).includes('sw.js?build-check='))
      return new Response("const V = '"+current+"';");
    return new Response('different deployment bytes');
  };
  assert.equal(await (await w.request('index.html?tab=pray','navigate')).text(),'<html>Ora</html>');
  for(const file of ['app.js','hours.js','vendor/pdfjs/pdf.mjs']){
    assert.equal(await (await w.request(file)).text(),'<html>Ora</html>');
    assert.equal(await (await shell.match(file)).text(),'<html>Ora</html>');
  }
  assert.deepEqual(calls.filter(x=>!x.includes('sw.js?build-check=')),[]);
  w.context.fetch=async()=>{throw Error('offline');};
  assert.equal(await (await w.request('hours.js')).text(),'<html>Ora</html>');
});
test('Verified current build continues refreshing other same-origin resources online',async()=>{
  const w=worker();await w.lifecycle('install');await w.lifecycle('activate');
  const current=fs.readFileSync(require.resolve('../sw.js'),'utf8').match(/const V = '(ora-v\d+)'/)[1];
  w.context.fetch=async request=>String(request).includes('sw.js?build-check=')
    ? new Response("const V = '"+current+"', DATA = 'ora-data-v1';")
    : new Response('refreshed current build asset');
  assert.equal(await (await w.request('extra-art.jpg')).text(),'refreshed current build asset');
  w.context.fetch=async()=>{throw new Error('offline');};
  assert.equal(await (await w.request('extra-art.jpg')).text(),'refreshed current build asset');
});

test('Dynamic reading feeds remain refreshable during a shell update',async()=>{
  const w=worker();await w.lifecycle('install');await w.lifecycle('activate');
  const feed={'2030-02-04':{sections:[{label:'Gospel',text:'Synthetic new reading'}]}};
  w.context.fetch=async request=>String(request).includes('sw.js?build-check=')
    ? new Response("const V = 'ora-v9999';") : Response.json(feed);
  assert.deepEqual(await (await w.request('readings.json')).json(),feed);
  w.context.fetch=async()=>{throw new Error('offline');};
  assert.deepEqual(await (await w.request('readings.json')).json(),feed);
});


test('A readings download interrupted after its first bytes retains the dated offline feed', async()=>{
 const w=worker();await w.lifecycle('install');await w.lifecycle('activate');
 const day='2027-01-12', other='2027-01-13';
 const good={[day]:{sections:[{label:'Gospel',cite:'Mark 1:21-28',text:'Saved dated fixture'}],audio:'111012'}};
 w.context.fetch=async()=>Response.json(good);
 await w.request('readings.json');
 let chunks=0;
 w.context.fetch=async()=>new Response(new ReadableStream({
  pull(controller){
   if(chunks++===0)controller.enqueue(new TextEncoder().encode('{"'+other+'":{"sections":['));
   else controller.error(new Error('Connection interrupted halfway through the response body'));
  }
 }),{headers:{'content-type':'application/json'}});
 const fallback=await w.request('readings.json');
 assert.ok(chunks>=2,'the fixture fails after a body chunk, not before headers');
 assert.deepEqual(await fallback.json(),good);
 const saved=await (await w.caches.open('ora-data-v1')).match('readings.json');
 assert.deepEqual(await saved.json(),good);
});
