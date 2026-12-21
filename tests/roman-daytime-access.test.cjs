'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const read=name=>fs.readFileSync(path.join(__dirname,'..',name),'utf8');
const app=read('app.js');
const pry=app.slice(app.indexOf('  function viewPray()'),app.indexOf('  const QS ='));
const planner=read('content.js').split('  const HOURS = {')[1].split('    byz: [')[0];

test('Roman Prayer offers only Lauds, Vespers and Compline',()=>{
 assert.match(pry,/data-v="morning"/);
 assert.match(pry,/data-v="evening"/);
 assert.match(pry,/data-v="night"/);
 assert.doesNotMatch(pry,/data-v="readings"|romanDaytimeLinksHTML|oorHTML/);
 assert.doesNotMatch(planner,/Office of Readings|Midmorning Prayer|Midday Prayer|Midafternoon Prayer/);
 assert.match(pry,/SHOURS\.map/,'Traditional Hours remain available');
});

test('old Office and Daytime deep links keep a working prayer destination',()=>{
 const start=app.indexOf('    const requestedKind');
 const end=app.indexOf("    if (Object.hasOwn(RITES, q.get('rite')))",start);
 const pick=new Function('q','st',app.slice(start,end)+'return st.kind;');
 for(const old of ['readings','daytime','terce','sext','none']){
  assert.equal(pick(new URLSearchParams({kind:old}),{kind:'night'}),'morning');
 }
 for(const kind of ['morning','evening','night']){
  assert.equal(pick(new URLSearchParams({kind}),{kind:'night'}),kind);
 }
});

test('Daily Readings remains a separate tab and private books stay in More',()=>{
 assert.match(app,/'today', 'pray', 'readings', 'liturgy'/);
 assert.match(app,/case 'goReadings':[\s\S]{0,280}openTab\('readings'\)/);
 assert.doesNotMatch(pry,/LiturgicalText\.card\('roman-office'/);
 assert.match(app,/Prayer books[\s\S]+data-act="saved-office" data-v="open">Saved Liturgy of the Hours book/);
 assert.match(app,/LiturgicalText\.card\('roman-office', \{date: st\.date, hour, first\}\)/);
 assert.doesNotMatch(read('index.html'),/src="oor\.js"/);
 assert.doesNotMatch(read('sw.js'),/['"]oor\.js['"]|['"]oortext\.json['"]/);
});
