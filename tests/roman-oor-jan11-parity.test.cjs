'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const vm=require('node:vm');
const L=require('../calendar.js');
const Hours=require('../hours.js');
L.setData(require('../data.js'));
const app=fs.readFileSync(path.join(__dirname,'../app.js'),'utf8');
const bibleIndex=fs.readFileSync(path.join(__dirname,'../oor.js'),'utf8');
const texts=require('../oortext.json');
const worksheet=require('../docs/roman-liturgical-day-parity-2027-01-11.json');
const options={epiphany:'sunday',ascension:'sunday',corpus:'sunday',ladyDayTransfer:true};
const d=L.D(2027,1,11);
const sandbox={self:{}};
vm.runInNewContext(bibleIndex,sandbox,{filename:'oor.js'});
// Keep the archive-only extraction self-contained when a memorial is present.
const start=app.indexOf('  const NAMEW =');
const end=app.indexOf('  function sarumMassHTML(',start);
assert.ok(start>=0&&end>start,'readings renderer exists');
const esc=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const render=new Function('self','L','S','P','esc','bible','displayTitle','Hours',
 app.slice(start,end)+'\nreturn oorHTML;')(
 sandbox.self,L,options,
 s=>L.D(+s.slice(0,4),+s.slice(5,7),+s.slice(8,10)),
 esc, ref=>'https://www.drbo.org/?q='+encodeURIComponent(ref),s=>s,Hours
);
const rows=Object.fromEntries(worksheet.sections.map(row=>[row.id,row]));

test('January 11 selects appointed Monday Week I Scripture and Clement of Rome',()=>{
 assert.equal(L.roman(d,options).title,'Monday of the 1st Week in Ordinary Time');
 assert.equal(L.oorKey(d,options),'o1-1');
 const chosen=sandbox.self.OOR['o1-1'];
 assert.equal(chosen.r,'Sir 1:1-18');
 assert.equal(chosen.q,undefined);
 assert.equal(chosen.a,'Clement of Rome');
 assert.match(chosen.w,/Letter to the Corinthians 59, 2/);
 const history=texts[chosen.a+'|'+chosen.w];
 assert.ok(history,'historically translated appointed excerpt is indexed');
 assert.match(history.src,/Kirsopp Lake.*1912/);
 assert.match(history.p[0],/^\[59:2\]/);
 assert.match(history.p.at(-1),/\[61:3\]/);
});

test('actual Ora rendering is an explicitly incomplete readings index',()=>{
 const html=render('2027-01-11');
 assert.match(html,/class="muted office-readings-limits"/);
 assert.match(html,/Readings index and psalm preview — not the complete Office of Readings/);
 assert.match(html,/Sir 1:1-18/);
 assert.doesNotMatch(html,/data-tr="dra"|data-ref=/);
 assert.match(html,/Douay–Rheims verse numbers do not match/);
 assert.match(html,/Clement of Rome/);
 assert.match(html,/data-k="Clement of Rome\|Letter to the Corinthians 59, 2–60, 4; 61, 3"/);
 assert.match(html,/Full office \(Universalis\)/);
 assert.doesNotMatch(html,/<b>Psalm 6<\/b>|<b>Psalm 9A<\/b>|class="psalmody"|<b>First responsory<\/b>|<b>Second responsory<\/b>/i,
  'do not mistake unrendered full Office material for completed content');
});

test('the dated offline historical preview contains only the three appointed psalm parts',()=>{
 const html=render('2027-01-11');
 const sections=[...html.matchAll(/<section class="office-preview-psalm">([\s\S]*?)<\/section>/g)];
 assert.deepEqual(sections.map(s=>s[1].match(/<h4>([^<]+)/)[1]),[
  'Psalm 6 · 6:2–11','Psalm 9A, Part I · 9:2–11','Psalm 9A, Part II · 9:12–21'
 ]);
 assert.deepEqual(sections.map(s=>{
  const verses=[...s[1].matchAll(/data-verse="([^"]+)"/g)].map(v=>v[1]);
  return [verses[0],verses.at(-1),verses.length];
 }),[['2','11',10],['2','11',12],['12','21',11]]);
 assert.match(html,/Psalmody preview · Douay–Rheims/);
 assert.match(html,/not the approved First Edition translation/);
 assert.match(html,/Antiphons, doxologies and psalm prayers are not included/);
 for(const day of ['2027-01-14','2027-02-15','2026-01-12']){
  assert.doesNotMatch(render(day),/office-psalmody-preview/);
 }
});

test('Tuesday and Wednesday show Office numbering and the exact Douay sections',()=>{
 for(const [iso,key,expected] of [
  ['2027-01-12','o1-2',[
   ['Psalm 10, Part I · 10:1–11','9:22–32','22','32',13],
   ['Psalm 10, Part II · 10:12–18','9:33–39','33','39',8],
   ['Psalm 12 · 12:2–9','11:2–9','2','9',9]
  ]],
  ['2027-01-13','o1-3',[
   ['Psalm 18, Part I · 18:2–7','17:2–7','2','7',9],
   ['Psalm 18, Part II · 18:8–20','17:8–20','8','20',14],
   ['Psalm 18, Part III · 18:21–30','17:21–30','21','30',10]
  ]]
 ]){
  assert.equal(L.oorKey(L.D(2027,1,+iso.slice(-2)),options),key);
  const html=render(iso);
  const sections=[...html.matchAll(/<section class="office-preview-psalm">([\s\S]*?)<\/section>/g)];
  assert.deepEqual(sections.map(s=>{
   const v=[...s[1].matchAll(/data-verse="([^"]+)"/g)].map(m=>m[1]);
   return [s[1].match(/<h4>([^<]+)/)[1],s[1].match(/Douay–Rheims: ([^<]+)/)[1],v[0],v.at(-1),v.length];
  }),expected);
 }
});

test('the three confirmed mismatches retain citations without hydration; a Deuteronomy preview still renders',()=>{
 for(const [date,key,citation] of [
  ['2027-01-11','o1-1','Sir 1:1-18'],
  ['2027-01-12','o1-2','Sir 11:12-28'],
  ['2027-01-13','o1-3','Sir 24:1-22']
 ]){
  assert.equal(sandbox.self.OOR[key].r,citation);
  assert.equal(sandbox.self.OOR[key].q,undefined);
  const html=render(date);
  assert.ok(html.includes(citation));
  assert.match(html,/office-reading-text-unavailable/);
  assert.doesNotMatch(html,/data-ref=/);
  assert.ok(html.includes('/'+date.replace(/-/g,'')+'/readings.htm'));
 }
 const control=render('2027-01-18');
 assert.match(control,/data-tr="dra" data-ref="deuteronomy 4:1-8\|deuteronomy 4:32-40"/);
 assert.doesNotMatch(control,/office-reading-text-unavailable/);
});

test('January 17 shows only the three appointed Psalm 104 parts in the offline preview',()=>{
 assert.equal(L.oorKey(L.D(2027,1,17),options),'o2-0');
 const html=render('2027-01-17');
 const preview=html.match(/<details class="sec office-psalmody-preview">([\s\S]*?)<\/details>/)?.[1];
 assert.ok(preview,'January 17 has a dated psalmody preview');
 assert.match(preview,/Psalmody preview · Douay–Rheims/);
 assert.match(preview,/not the approved First Edition translation/);
 assert.doesNotMatch(preview,/data-ref=|class="asv"/);
 const sections=[...preview.matchAll(/<section class="office-preview-psalm">([\s\S]*?)<\/section>/g)];
 assert.equal(sections.length,3);
 const expected=[
  ['I','1–12','1','12',13,/^Bless the Lord, O my soul/,/give forth their voices\.$/],
  ['II','13–23','13','23',11,/^Thou waterest the hills/,/labour until the evening\.$/],
  ['III','24–35','24','35',12,/^How great are thy works/,/O my soul, bless thou the Lord\.$/]
 ];
 sections.forEach(([,section],i)=>{
  const [part,range,first,last,count,opening,ending]=expected[i];
  assert.ok(section.includes(`<h4>Psalm 104, Part ${part} · 104:${range}</h4>`));
  assert.ok(section.includes(`Douay–Rheims: 103:${range}`));
  const verses=[...section.matchAll(/data-verse="([^"]+)">([^<]+)<\/span>/g)];
  assert.deepEqual([verses[0][1],verses.at(-1)[1],verses.length],[first,last,count]);
  assert.match(verses[0][2],opening);
  assert.match(verses.at(-1)[2],ending);
 });
 assert.match(sections[1][1],/data-verse="17">[^<]*The high hills are a refuge for the harts, the rock for the irchins\./);
 assert.match(html,/Ignatius of Antioch/);
 assert.match(html,/20270117\/readings\.htm/);
 for(const day of ['2027-01-16','2027-01-18','2028-01-16']){
  assert.doesNotMatch(render(day),/office-psalmody-preview/,day);
 }
 assert.equal(L.oorKey(L.D(2028,1,16),options),'o2-0','the same appointment key on another date does not enable the preview');
});

test('January 17 renders the two appointed Deuteronomy ranges locally and preserves other fetches',()=>{
 const html=render('2027-01-17');
 const firstReading=html.match(/<details class="office-first-reading-preview"[^>]*>([\s\S]*?)<\/details>/)?.[1];
 assert.ok(firstReading,'January 17 has a bundled first reading');
 assert.match(firstReading,/First reading text · Douay–Rheims/);
 assert.match(firstReading,/1899 American Edition.*approved First Edition uses different wording/);
 assert.match(html,/>Deut 1:1, 6-18<\/a>/);
 assert.doesNotMatch(html,/data-ref="deuteronomy 1:1\|deuteronomy 1:6-18"/);
 const parts=[...firstReading.matchAll(/<h4>([^<]+)<\/h4>\s*<p class="tx">([\s\S]*?)<\/p>/g)];
 assert.deepEqual(parts.map(([,ref])=>ref),['Deuteronomy 1:1','Deuteronomy 1:6–18']);
 const verses=parts.map(([, ,body])=>[...body.matchAll(/<sup>(\d+)<\/sup>([^<]+)/g)]);
 assert.deepEqual(verses.map(group=>group.map(([,verse])=>Number(verse))),[[1],[6,7,8,9,10,11,12,13,14,15,16,17,18]]);
 assert.match(verses[0][0][2],/^These are the words, which Moses spoke.*very much gold:$/);
 assert.equal(verses[1][0][2].trim(),'The Lord our God spoke to us in Horeb, saying: You have stayed long enough in this mountain:');
 assert.match(verses[1][11][2],/any man’s person/);
 assert.equal(verses[1].at(-1)[2],'And I commanded you all things that you were to do.');
 for(const [iso,ref] of [
  ['2027-01-18','deuteronomy 4:1-8|deuteronomy 4:32-40'],
  ['2028-01-16','deuteronomy 1:1|deuteronomy 1:6-18']
 ]){
  const other=render(iso);
  assert.doesNotMatch(other,/office-first-reading-preview/,iso);
  assert.ok(other.includes(`data-tr="dra" data-ref="${ref}"`),iso);
 }
});

test('three measured gaps are recorded without falsely certifying translation fidelity',()=>{
 for(const id of ['oor.psalmody','oor.reading-one','oor.reading-two']){
  const row=rows[id];
  assert.ok(row,'the worksheet includes '+id);
  assert.equal(row.oraCompared,true,id);
  assert.equal(row.textCompared,false,id);
  assert.equal(row.comparison,'missing-content',id);
  assert.match(row.sourceUrl,/divineoffice\.org\/ord-w01-mon-or/);
  assert.ok(row.note.length>180,'document actual rendered gap for '+id);
 }
});

test('full Office and first-Hour links follow the selected date and Ascension calendar',()=>{
 try{
  for(const [ascension,calendar] of [['sunday','usa'],['thursday','usa.boston']]){
   options.ascension=ascension;
   for(const iso of ['2027-01-11','2027-05-06']){
    const html=render(iso);
    const base='https://universalis.com/'+calendar+'/'+iso.replace(/-/g,'')+'/';
    assert.ok(html.includes('href="'+base+'readings.htm"'));
    assert.ok(html.includes('href="'+base+'i-readings.htm"'));
    assert.match(html,/First Hour · with Invitatory/);
    assert.match(html,/External prayers require internet/);
    assert.doesNotMatch(html,/complete official office is on Universalis/);
   }
  }
 }finally{options.ascension='sunday';}
});
