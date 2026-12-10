'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const root=path.resolve(__dirname,'..');
const read=p=>fs.readFileSync(path.join(root,p),'utf8');

test('public Ora does not claim an unverified CCD digital-app license from RSS access',()=>{
 const app=read('app.js'),readme=read('README.md'),delivery=read('docs/DAILY-IMPORT-PUBLISHING.md');
 assert.doesNotMatch(app,/Used with permission via the USCCB daily readings feed/i);
 assert.match(app,/digital-application reproduction permission/i);
 assert.match(readme,/official USCCB RSS feed/i);
 assert.match(readme,/Private service books stay on the device/i);
 assert.match(delivery,/up to 800 dates/);
 assert.match(delivery,/the default remains full readings/i);
 assert.match(delivery,/User-imported PDF and EPUB books stay on the device/i);
});

test('the archive keeps source attribution and the app and worker use the same build',()=>{
 const importer=read('fetch_readings.py'),sw=read('sw.js'),app=read('app.js');
 assert.match(importer,/KEEP_DAYS = 800/);
 assert.match(importer,/old\['_copyright'\] = copyright_/);
 assert.match(importer,/ORA_READINGS_PUBLICATION_MODE', 'full'/);
 assert.match(sw,/readings\.json/);
 assert.match(app,/fetch\('readings\.json'/);
 const appBuild=app.match(/const APP_BUILD = '(ora-v\d+)'/);
 const workerBuild=sw.match(/const V = '(ora-v\d+)'/);
 assert.ok(appBuild&&workerBuild,'Both scripts declare a build number');
 assert.equal(appBuild[1],workerBuild[1]);
});
