'use strict';
// Synthetic publication race: no network reaches Ora, USCCB or GitHub.
const assert=require('node:assert/strict'),http=require('node:http'),path=require('node:path');
const {readFile}=require('node:fs/promises'),{once}=require('node:events');
const root=path.resolve(__dirname,'..');
module.exports=async function checkReadingsCacheOrder(browser){
const day='2026-12-18', previous='2026-12-17';
const full = n => ({title:'Synthetic date',sections:[{label:'Gospel',cite:'Fixture 1:1',text:'Synthetic section '+n}]});
const old={[previous]:full(17),[day]:{audio:'1234',sections:[]}};
const current={...old,[day]:{...full(18),audio:'1234'}};
const mime={'.html':'text/html','.js':'text/javascript','.mjs':'text/javascript','.json':'application/json','.webmanifest':'application/manifest+json','.svg':'image/svg+xml','.png':'image/png'};
let stage='initial', readingsRequests=0, held, laterFails=false;
function reply(res,record){ res.writeHead(200,{'Content-Type':'application/json','Cache-Control':'no-store'}).end(JSON.stringify(record)); }
const server=http.createServer(async(req,res)=>{
 const name=new URL(req.url,'http://localhost').pathname.slice(1)||'index.html';
 if(name==='readings.json'){
  if(stage==='initial')return reply(res,old);
  if(stage==='offline')return res.writeHead(503).end();
  readingsRequests++;
  if(readingsRequests===1){held=res;return;}
  if(laterFails)return res.writeHead(503).end();
  return reply(res,current);
 }
 if(name==='race.html')return res.writeHead(200,{'Content-Type':'text/html'}).end('<title>Private reproducer</title>');
 const file=path.resolve(root,name);
 if(!file.startsWith(root+path.sep)||!mime[path.extname(file)])return res.writeHead(404).end();
 try{res.writeHead(200,{'Content-Type':mime[path.extname(file)]}).end(await readFile(file));}
 catch{res.end();}
});
 server.listen(0,'127.0.0.1'); await once(server,'listening');
 const base='http://127.0.0.1:'+server.address().port+'/';
 try{
  for(const fail of [false,true]){
   stage='initial'; readingsRequests=0; held=null; laterFails=fail;
   const c=await browser.newContext({serviceWorkers:'allow'});
   try {
    const a=await c.newPage(),b=await c.newPage();
    await a.goto(base+'race.html');
    await a.evaluate(async()=>{await navigator.serviceWorker.register('sw.js');await navigator.serviceWorker.ready});
    await a.waitForFunction(()=>!!navigator.serviceWorker.controller);
    await b.goto(base+'race.html');
    await b.waitForFunction(()=>!!navigator.serviceWorker.controller);
    const read=p=>p.evaluate(async d=>(await (await fetch('readings.json')).json())[d].sections.length,day);
    assert.equal(await read(a),0);
    stage='race';
    const first=read(a).catch(()=>-1);
    for(let i=0;!held && i<200;i++)await new Promise(r=>setTimeout(r,20));
    assert.ok(held,'first archive request is waiting');
    assert.equal(await read(b), fail?0:1,'later request either caches the complete record or keeps the previous record on failure');
    reply(held,fail?current:old);
    const firstResult=await first;
    stage='offline';await c.setOffline(true);
    assert.equal(await read(b),1,'late partial response cannot erase full text; a failed newer response cannot block valid text');
    assert.equal(firstResult,1,'first tab sees the complete record when its request resolves');
   } finally {
    await c.close();
   }
  }
  console.log('Readings cache retains the full text after a delayed partial response or a later failed request.');
 }finally{server.closeAllConnections();await new Promise(resolve=>server.close(resolve));}
};
