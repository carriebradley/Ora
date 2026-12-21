'use strict';
// Traditional (Sarum) Compline: the "Glory be" after each psalm and the Nunc dimittis carries the same
// V. and R. labels as the opening, which the stylesheet colours bold red (.sec b). Words, asterisks, lines and
// omissions must not change: the hashes below are of the Compline text as it stood on main at 1914b9a
// (tags removed, inline <b>/<i> joined, whitespace trimmed), so any word, asterisk, line or omission that moved
// would change them. Every date is a lookup of Ora's own bundled text; no book is used.
const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm'),crypto=require('node:crypto');
const L=require('../calendar.js');L.setData(require('../data.js'));
const shared=vm.createContext({self:{LitCal:L}});
vm.runInContext(fs.readFileSync(require.resolve('../sarummass.js'),'utf8'),shared);
vm.runInContext(fs.readFileSync(require.resolve('../sarum.js'),'utf8'),shared);
const Hours=require('../hours.js');
const office=(iso,which='C')=>Hours.sarum(L,new Date(iso+'T00:00:00Z'),which,shared.self.Sarum);
const text=h=>h.replace(/<\/?[bi]>/g,'').replace(/<[^>]+>/g,'\n').split('\n').map(s=>s.trim()).filter(Boolean).join('\n');
const hash=h=>crypto.createHash('sha256').update(text(h)).digest('hex');
const gloria=Hours.H.g.Gloria;
// The doxology exactly as it must now be printed: its two source lines, each with a marked label.
const line=l=>'<div>'+l.replace(/^(V\.|R\.) /,'<b>$1</b> ')+'</div>';
const labelled='<div class="muted" style="margin-top:6px">'+gloria.split('\n').map(line).join('')+'</div>';
const plainBefore='<div class="muted" style="margin-top:6px">V. Glory be';
const count=(s,part)=>s.split(part).length-1;
const BASELINE={
  '2026-12-07':['989a1b8e5642b24a92b48bc0afb4194f2c51f55d735e9a6d82e5f906d28a3399',6],
  '2026-12-14':['ed9a30e2ceb2382daf94f422179651e6b72880037f46b2601e766ae946429972',8],
  '2026-12-25':['be7c830795d995497acda68e0a322824544b9b525d9ff778af3d9012ac650265',6],
  '2027-01-01':['354d88b6e46edf9c797cf057469a95255837423154ab72ead4bc9582ab347298',6],
  '2027-02-17':['ca0f16330151305d629c6ef602d9249679654b1564ea40fc6be1d8bd060c42b2',10],
  '2027-03-10':['2fd8d76a02e4d0b44ab3da416f5378a4bb7186d031a97f644a034541a3903b03',10],
  '2027-03-25':['a4e79d56e3c2ec40f840a7ed72f488f3c1e263943d65f2111e47dfa8e0dfe6e3',0],
  '2027-03-26':['80a13443d2b6994b2d87ea0bb7dd209b688179af9d564dd669bc684bf74d8d65',0],
  '2027-03-27':['94c133d19688508cafb404dd485249e570b43614938e70d88dfdd8af69a2a8ca',0],
  '2027-03-28':['d3de41cab99fb4c2c03a6cfd1ef7df1471ea1826b90d8ed67ec4bdbcfe53555d',5],
  '2027-03-30':['a9b056351566867241d8f17ff06610ef6b91cff308d6e7d6ee9176885d95182f',5],
  '2027-04-20':['3b16008a20f65009d7d143d578049c4a1265b055e2afcbd8f5daf9d0392d5eb4',6],
  '2027-05-20':['218af7997416a773af2c2c058b69db3205a86b9ef46b078cc0e6e5fe3a42a9c2',6],
  '2027-07-14':['774d37341b56d0169dcd635cd946e0d3f740b6b0f79b56967f42ea4a2c0d13eb',7],
  '2027-08-15':['7319c4472eea92a6365ce4f3691224559219d3a539199a9073ed856abe962c92',6],
  '2027-11-02':['0f062f30071c1c201dd60cc8794098e1aec417884fe4bbc1c0fb713657178bb3',6]
};

test('the doxology source is the two V./R. lines with their asterisks',()=>{
 assert.equal(gloria,'V. Glory be to the Father, and to the Son, * and to the Holy Ghost.\nR. As it was in the beginning, is now, * and ever shall be, world without end. Amen.');
});

test('December 7 (an Advent weekday) marks every psalm doxology and the Nunc dimittis like the opening',()=>{
 const h=office('2026-12-07');
 assert.ok(h.includes('<b>Compline</b> · Advent'),'an Advent Compline');
 assert.ok(h.includes('Come, O Lord, and visit us in peace'),'with the Advent Nunc dimittis antiphon');
 assert.equal(count(h,labelled),5,'four psalms and the Nunc dimittis');
 assert.ok(!h.includes(plainBefore),'no unmarked V./R. doxology remains');
 assert.equal(count(h,'Glory be to the Father'),6,'the opening plus the five doxologies');
 // The opening's own labels are the model, and the doxology uses the same markup.
 assert.ok(h.includes('<div><b>V.</b> O God, make speed to save us.</div><div><b>R.</b> O Lord, make haste to help us.</div><div><b>V.</b> Glory be to the Father, and to the Son, and to the Holy Ghost.</div>'));
 const sections=h.split('<div class="sec">');
 const psalms=sections.find(s=>s.startsWith('<b>Psalms</b>'));
 assert.equal(count(psalms,labelled),4);
 for(const part of psalms.split('<div class="psalm">').slice(1))assert.ok(part.includes(labelled),'a psalm lacks its labelled Glory be');
 const nunc=sections.find(s=>s.startsWith('<b>Nunc dimittis</b>'));
 assert.equal(count(nunc,labelled),1);
 assert.ok(nunc.includes('world without end. Amen.</div></div></div><div class="ant"><i>Ant.</i>'),'the doxology closes the canticle, before its antiphon');
});

test('words, asterisks, lines and omissions are unchanged on a spread of dates',()=>{
 for(const [iso,[digest,glories]] of Object.entries(BASELINE)){
  const h=office(iso);
  assert.equal(hash(h),digest,iso+' text changed');
  assert.equal(count(h,'Glory be to the Father'),glories,iso+' doxology count changed');
 }
});

test('Holy Week control: Maundy Thursday to Easter Eve say no Glory be and gain no doxology markup',()=>{
 for(const iso of ['2027-03-25','2027-03-26','2027-03-27']){
  const h=office(iso);
  assert.equal(count(h,'Glory be to the Father'),0,iso);
  assert.ok(!h.includes('margin-top:6px'),iso+' has no doxology block');
  assert.ok(h.includes('the psalms are said without "Glory be"'),iso);
  assert.equal(hash(h),BASELINE[iso][0],iso);
 }
 // The versicles that remain keep their ordinary labels.
 assert.ok(office('2027-03-25').includes('<div><b>V.</b> The Lord be with you.</div><div><b>R.</b> And with thy spirit.</div>'));
 assert.ok(office('2027-03-26').includes('All the versicles and responses are left out'));
});

test('Easter Day and Easter Week mark their doxologies too',()=>{
 for(const iso of ['2027-03-28','2027-03-30']){
  const h=office(iso);
  assert.equal(count(h,labelled),4,iso+': three psalms and the Nunc dimittis');
  assert.ok(!h.includes(plainBefore),iso);
 }
});

test('only Compline changes: the other Sarum Hours keep their plain doxology',()=>{
 for(const which of ['L','V','M']){
  const h=office('2026-12-07',which);
  assert.ok(h.includes(plainBefore),which+' still prints its doxology as before');
  assert.ok(!h.includes(labelled),which);
 }
});
