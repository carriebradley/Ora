// Preserve the audited 2027 Roman prayer availability floor. This is a
// section-presence and rendering check, not independent textual certification.
'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const {execFileSync}=require('node:child_process');
const root=path.resolve(__dirname,'..');
const L=require('../calendar'),H=require('../hours'),R=require('../roman-office-texts');
const from='2026-12-17',through='2027-12-31';

test('2027 Roman Morning and Evening Prayer: no missing appointed fields or network placeholders in any profile', {timeout:120000},()=>{
 const report=JSON.parse(execFileSync(process.execPath,[path.join(root,'tools/audit_retained_roman_coverage.cjs'),root],{encoding:'utf8',timeout:110000,maxBuffer:8*1024*1024}));
 assert.equal(report.from,from);assert.equal(report.through,through);
 assert.equal(report.transferOptions.length,8);
 for(const p of report.transferOptions){
  const profile=JSON.stringify(p.options);
  assert.equal(p.checked,760,profile);
  assert.equal(p.withVisibleGaps,0,profile+' missing views');
  assert.equal(p.flaggedFields,0,profile+' missing fields');
  assert.deepEqual(p.network,[],profile+' remote text placeholders');
 }
});

test('2027 Roman Night Prayer: actual renderer has complete required sections and follows selected plan in every profile',()=>{
 L.setData(require('../data'));
 const renderer=fs.readFileSync(path.join(root,'app.js'),'utf8').match(/  function romanNightHTML\(\) \{[\s\S]*?\n  \}(?=\n  \/\/ Hide editorial notices)/)?.[0];
 assert.ok(renderer,'actual app renderer');
 const S={},st={};
 const esc=x=>String(x).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'})[c]);
 const render=vm.runInNewContext(renderer+'\nromanNightHTML',{Hours:H,L,self:{RomanOfficeTexts:R},S,st,esc,P:d=>new Date(d+'T00:00:00Z')});
 let count=0;
 for(const epiphany of ['sunday','jan6'])for(const ascension of ['sunday','thursday'])for(const corpus of ['sunday','thursday']){
  Object.assign(S,{epiphany,ascension,corpus});
  for(let d=new Date(from);L.iso(d)<=through;d=L.add(d,1)){
   st.date=L.iso(d);const plan=H.romanNightPlan(L,d,S),office=R.night(plan),html=render(),key=st.date+' '+JSON.stringify(S);
   for(const section of ['Opening','Hymn ·','Short reading ·','Canticle of Simeon','Concluding prayer','Blessing'])assert.ok(html.includes('<b>'+section),key+' '+section);
   for(const field of ['collect','gospelAntiphon','source'])assert.ok(office[field]?.trim(),key+' '+field);
   assert.ok(office.responseAntiphon?.trim()||office.responsory?.trim(),key+' missing response');
   const psalms=[...html.matchAll(/<b>Psalm (\d+) · Douay–Rheims<\/b>/g)].map(m=>Number(m[1]));
   assert.deepEqual(psalms,[[91],[86],[143],[31,130],[16],[88],[4,134]][plan.index],key);
   assert.ok(psalms.every((_,i)=>office.antiphons[i]?.trim()),key+' antiphons');
   assert.doesNotMatch(html,/data-ref=|Text not available|>undefined</,key);
   if(plan.kind==='holy-saturday')assert.match(html,/only if you do not attend the Easter Vigil/,key);
   count++;
  }
 }
 assert.equal(count,3040);
});
