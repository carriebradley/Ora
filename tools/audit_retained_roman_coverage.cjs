// Reflect what the current app actually renders; coverage is not textual fidelity.
'use strict';
const assert=require('node:assert/strict');
const path=require('node:path');
const root=path.resolve(process.argv[2]||path.join(__dirname,'..'));
const L=require(path.join(root,'calendar.js')),H=require(path.join(root,'hours.js'));
L.setData(require(path.join(root,'data.js'))); // same imported calendar as app.js
const from='2026-12-17',through='2027-12-31';
const boston={epiphany:'sunday',ascension:'thursday',corpus:'sunday'};
function audit(options){
 const holes=[],network=[],totals={};let checked=0;
 for(let d=new Date(from);L.iso(d)<=through;d=L.add(d,1))for(const hour of ['L','V']){
  const plan=H.modernPsalmody(L,d,hour,options),html=H.modern(L,d,hour,options);
  assert.match(html,/roman-office-heading/);
  const gap=html.match(/<details class="roman-office-coverage">([\s\S]*?)<\/details>/);
  const fields=gap?[...gap[1].matchAll(/<li>(.*?)<\/li>/g)].map(x=>x[1]):[];
  if(gap)assert.ok(fields.length);
  const row={date:L.iso(d),effective:L.iso(plan.d),hour,first:plan.first,observance:L.roman(plan.d,options).title};
  if(fields.length){holes.push({...row,fields});for(const field of fields)totals[field]=(totals[field]||0)+1;}
  const refs=[...html.matchAll(/data-ref="([^"]+)"/g)].map(x=>x[1]);
  if(refs.length)network.push({...row,refs});
  checked++;
 }
 return {options,checked,withVisibleGaps:holes.length,flaggedFields:Object.values(totals).reduce((a,b)=>a+b,0),totals,network,holes};
}
const configs=[];
let primary;
for(const epiphany of ['sunday','jan6'])for(const ascension of ['sunday','thursday'])for(const corpus of ['sunday','thursday']){
 const a=audit({epiphany,ascension,corpus});
 const {holes,...summary}=a; configs.push(summary);
 if(JSON.stringify(a.options)===JSON.stringify(boston))primary=a;
}
assert.ok(primary);
console.log(JSON.stringify({from,through,calendarData:'app.js imported data.js; visible coverage notices and Scripture placeholders only',boston:primary,transferOptions:configs},null,2));
