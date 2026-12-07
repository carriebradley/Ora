'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const calendar=require('../calendar.js');
const app=fs.readFileSync(require.resolve('../app.js'),'utf8');
const between=(a,b)=>app.slice(app.indexOf('  function '+a+'('),app.indexOf('  function '+b+'('));
const date='2026-12-06',state={date,readings:{[date]:{full:{title:'Second Sunday of Advent'}}}};
const calls=[];
const title={innerHTML:''},body={innerHTML:''};
const panel={dataset:{inlineMassReadings:date},querySelector:s=>s.includes('title')?title:body};
const {inlineRomanMassReadings,updateRomanReadingsView}=new Function(
 'st','esc','PENTECOST_VIGIL_DATE','christmasMass','christmasNightSelected','christmasFormLabel','christmasMassControls',
 'romanReadingsHTML','romanReadingsTitleHTML','romanReadingsContentHTML','document','render',
 between('inlineRomanMassReadings','viewLiturgy')+'\n'+between('updateRomanReadingsView','hydrateByzantinePropers')+'\nreturn {inlineRomanMassReadings,updateRomanReadingsView};'
)(state,String,'2027-05-15',iso=>iso.endsWith('-12-25'),()=>false,()=> 'Mass during the Day',()=> '',
 (iso,audio)=>{calls.push([iso,audio]);return '<p>Fixture readings</p>';},
 r=>r.full.title,(iso,r,audio)=>{calls.push([iso,audio]);return '<p>Fresh fixture text</p>';},
 {querySelector:s=>s.includes('inline-mass')?panel:null},()=>{throw Error('private Missal rerendered');});

test('the dated Mass presents readings independently of a saved book and does not mount a second audio player',()=>{
 assert.match(inlineRomanMassReadings(date),/Read the day’s Mass readings<\/summary><p>Fixture readings/);
 assert.match(inlineRomanMassReadings('2027-05-15'),/Saturday morning/);
 assert.match(inlineRomanMassReadings('2026-12-25'),/Christmas Mass during the Day/);
 assert.deepEqual(calls.splice(0),[[date,false],['2027-05-15',false],['2026-12-25',false]]);
});

test('late text changes only the matching readings panel, not the private Missal',()=>{
 updateRomanReadingsView('2026-12-07');
 assert.equal(body.innerHTML,'');
 updateRomanReadingsView(date);
 assert.equal(title.innerHTML,'Second Sunday of Advent');
 assert.equal(body.innerHTML,'<p>Fresh fixture text</p>');
 assert.deepEqual(calls.splice(0),[[date,false]]);
});

const romanMassPropersLink=new Function(between('romanMassPropersLink','viewLiturgy')+'\nreturn romanMassPropersLink;')();
const us={ascension:'sunday',epiphany:'sunday',corpus:'sunday'};
const romanDay=(iso,settings)=>calendar.roman(new Date(iso+'T00:00:00Z'),settings);

test('the selected U.S. Kateri memorial links to the expanded official formulary in either Ascension profile',()=>{
 for(const ascension of ['sunday','thursday']){
  const settings={...us,ascension};
  const day=romanDay('2027-07-14',settings);
  assert.equal(day.title,'Saint Kateri Tekakwitha, Virgin');
  const link=romanMassPropersLink(day,settings);
  assert.match(link,/Official Mass propers \(USCCB PDF\)/);
  assert.match(link,/href="https:\/\/www\.usccb\.org\/resources\/st-kateri-tekakwitha-expanded-formulary-ENG\.pdf"/);
 }
});

test('the Kateri link stays off other dates, an overriding Sunday and universal calendar settings',()=>{
 const katerisSunday=romanDay('2024-07-14',us);
 assert.equal(katerisSunday.rank,'Sunday');
 assert.ok(katerisSunday.also.some(entry=>entry.title==='Saint Kateri Tekakwitha, Virgin'));
 for(const iso of ['2022-07-14','2024-07-14','2027-07-15']){
  assert.equal(romanMassPropersLink(romanDay(iso,us),us),'',iso);
 }
 for(const setting of [{epiphany:'jan6'},{corpus:'thursday'}]){
  const options={...us,...setting};
  assert.equal(romanMassPropersLink(romanDay('2027-07-14',options),options),'');
 }
});
