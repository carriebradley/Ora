const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');

test('overlapping published-update checks show only one notice',async()=>{
  const app=fs.readFileSync(process.env.ORA_APP_TEST_INPUT || path.join(__dirname,'..','app.js'),'utf8');
  const start=app.indexOf("const APP_BUILD =");
  const end=app.indexOf("  document.addEventListener('visibilitychange'",start);
  assert.ok(start>=0 && end>start,'update checker must exist');
  const appended=[], pending=[];
  const button={addEventListener(){}};
  const document={
    visibilityState:'visible',
    body:{appendChild(node){appended.push(node);}},
    createElement(){return {style:{},setAttribute(){},querySelector(){return button;}};}
  };
  const fetch=()=>new Promise(resolve=>pending.push(resolve));
  const build=(app.slice(start,end).match(/const APP_BUILD = '(ora-v\d+)'/)||[])[1];
  assert.ok(build);
  const check=new Function('document','fetch',app.slice(start,end)+'\nreturn checkForPublishedUpdate;')(document,fetch);
  const first=check(),second=check();
  assert.equal(pending.length,2,'checks must both be in flight');
  const response=()=>({ok:true,text:async()=>"const V = 'ora-v"+(Number(build.slice(5))+1)+"'"}); 
  pending[0](response());
  await first;
  pending[1](response());
  await second;
  assert.equal(appended.length,1,'a late response must not add a duplicate notice');
  await check();
  assert.equal(pending.length,2,'a visible notice prevents unnecessary checks');
});


test('a backgrounded page does not display a late update notice and checks again when visible',async()=>{
  const app=fs.readFileSync(process.env.ORA_APP_TEST_INPUT || path.join(__dirname,'..','app.js'),'utf8');
  const start=app.indexOf("const APP_BUILD =");
  const end=app.indexOf("  document.addEventListener('visibilitychange'",start);
  assert.ok(start>=0 && end>start);
  const notices=[],pending=[];
  const document={
    visibilityState:'visible',
    body:{appendChild(node){notices.push(node);}},
    createElement(){return {style:{},setAttribute(){},querySelector(){return {addEventListener(){}};}};}
  };
  const fetch=()=>new Promise(resolve=>pending.push(resolve));
  const build=app.slice(start,end).match(/const APP_BUILD = '(ora-v\d+)'/)[1];
  const check=new Function('document','fetch',app.slice(start,end)+'\nreturn checkForPublishedUpdate;')(document,fetch);
  const newer=()=>({ok:true,text:async()=>`const V = 'ora-v${Number(build.slice(5))+1}'`});
  const first=check();
  assert.equal(pending.length,1);
  document.visibilityState='hidden';
  pending.shift()(newer());
  await first;
  assert.equal(notices.length,0,'a delayed response cannot show a notice in the background');
  document.visibilityState='visible';
  const second=check();
  assert.equal(pending.length,1,'a visible page retries instead of suppressing the notice permanently');
  pending.shift()(newer());
  await second;
  assert.equal(notices.length,1);
});

test('update handoff is tab-local, one-use, and keeps today-following dates dynamic',()=>{
  const app=fs.readFileSync(process.env.ORA_APP_TEST_INPUT || path.join(__dirname,'..','app.js'),'utf8');
  const start=app.indexOf('  {\n    // Restore the current navigation');
  const stop=app.indexOf('  /* ---------- calendar data ---------- */');
  assert.ok(start>=0&&stop>start);
  const L=require('../calendar.js'), P=d=>new Date(d+'T00:00:00Z');
  const location={search:'?tab=readings&rite=roman&kind=morning&date=2026-12-07'};
  const store={get:()=>({tab:'more',readRite:'roman'})};
  const RITES={roman:1,byz:1,sarum:1};
  const history={state:{unrelated:1,oraUpdateResume:{
    tab:'pray',rite:'byz',readRite:'sarum',date:'2026-12-07',followToday:true,kind:'night',shour:'C'
  }},replaceState(value){this.state=value;}};
  const parse=new Function('L','P','location','history','store','RITES','todayISO',
    'const st={date:todayISO(),followToday:true}, S={rite:"roman"};\n'+app.slice(start,stop)+'\nreturn {st,S};');
  const run=()=>parse(L,P,location,history,store,RITES,()=> '2026-12-08');
  const first=run();
  assert.deepEqual(first.st,{tab:'pray',readRite:'sarum',date:'2026-12-08',followToday:true,kind:'night',shour:'C'});
  assert.equal(first.S.rite,'byz');
  assert.deepEqual(history.state,{unrelated:1});
  assert.deepEqual(run().st,{tab:'readings',readRite:'roman',date:'2026-12-07',followToday:false,kind:'morning'});
});
