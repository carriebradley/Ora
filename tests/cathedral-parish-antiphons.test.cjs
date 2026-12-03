'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const F=require('../liturgical-format.js');
const D=require('../liturgy-document.js');
function fixture(){
 const specs=[
  [4,39,[[18,'FIRST ANTIPHON'],[21,'Sunday Antiphon: Psalm 65']]],
  [5,36,[[1,'Weekday Antiphon: Psalm 65'],[16,'Typica: Psalm 102'],[30,'Small Litany']]],
  [6,35,[[15,'SECOND ANTIPHON'],[18,'Sunday Antiphon: Psalm 66']]],
  [7,38,[[1,'Weekday Antiphon: Psalm 92'],[17,'Typica: Psalm 102'],[28,'Only-Begotten Son']]],
  [8,33,[[1,'Small Litany'],[24,'THIRD ANTIPHON'],[27,'Sunday Antiphon: Psalm 94']]],
  [9,39,[[11,'Weekday Antiphon: Psalm 94'],[27,'The Beatitudes']]],
  [10,51,[[10,'The Small Entrance']]]
 ];
 const pages={};
 for(const [page,count,markers] of specs){
  pages[page]=Array.from({length:count},(_,i)=>({text:'ALL: Source fixture '+page+'/'+(i+1)+'.',page}));
  for(const [row,text] of markers)pages[page][row-1].text=text;
 }
 return pages;
}
test('all source-matched antiphons are alternatives; small litanies, hymn and entrance remain shared',()=>{
 const source=fixture(),before=JSON.stringify(source),result=F.cathedralAntiphonRows(source);
 assert.ok(result);
 assert.equal(JSON.stringify(source),before,'source rows were mutated');
 const counts={};
 for(const page of Object.values(result))for(const row of page){
  if(row.alternative)counts[row.alternative]=(counts[row.alternative]||0)+1;
 }
 assert.deepEqual(counts,{sunday:54,weekday:47,typica:25,beatitudes:22});
 for(const [page,index] of [[5,30],[7,28],[8,1],[10,10]]){
  assert.equal(result[page][index-1].alternative,undefined,'shared prayer was hidden');
 }
 assert.equal(result[9][0].alternative,'sunday','third Sunday response continues across page break');
 assert.equal(result[10][8].alternative,'beatitudes','Beatitudes continue across page break');
 assert.equal(result[10][9].alternative,undefined,'entrance follows the optional Beatitudes');
});
test('changed, partial or unrelated cathedral PDF rows are never silently classified',()=>{
 const full=fixture();
 for(const changed of [
  {...full,5:full[5].slice(0,-1)},
  {...full,9:full[9].map((r,i)=>i===26?{...r,text:'Other heading'}:r)},
  {...full,7:full[7].map((r,i)=>i===27?{...r,text:'Missing shared hymn'}:r)},
  {...full,10:full[10].map((r,i)=>i===9?{...r,text:'Missing entrance'}:r)}
 ])assert.equal(F.cathedralAntiphonRows(changed),null);
 assert.equal(F.cathedralAntiphonRows({}),null);
});
test('cathedral edition identity survives the source trim and daily hymn compositor',()=>{
 const source=[{heading:'Liturgy of the Word',lines:[
  'DEACON: Master, give the blessing.','PRIEST: Blessed be the Kingdom.',
  'Little Entrance','Trisagion','Epistle','Gospel','Holy Communion'
 ]}];
 source.cathedral2020=true;
 const trimmed=F.startAtOpeningBlessing(source);
 assert.equal(trimmed.cathedral2020,true);
 const composed=D.compose(trimmed,null,{church:'ukrainian',iso:'2026-11-21',id:'chrysostom'});
 assert.equal(composed.sections.cathedral2020,true);
});

test('cathedral closing row correction preserves the surrounding source and repeats only the acclamation',()=>{
 const make=(page,count,values)=>Array.from({length:count},(_,i)=>({page,text:values[i+1]||'Fixture row '+(i+1)}));
 const ambo=make(29,31,{5:'Ambo Prayer',23:'All: Amen. Blessed be the name of the Lord, now and for',24:'ever. (3)',25:'(3).',26:'Final Blessing',27:'Priest: Fixture blessing.'});
 const dismissal=make(30,17,{1:'Dismissal',5:'All: †Glory be to the Father and to the Son and to the Holy',6:'Spirit, now and for ever and ever. Amen. Lord, have (3)',7:'mercy. (3). Give the blessing.',9:'Priest: Fixture final prayer.'});
 for(const [page,rows,first,phrase] of [[29,ambo,22,'Blessed be the name of the Lord, now and for ever.'],[30,dismissal,4,'Lord, have mercy.']]){
  const before=JSON.stringify(rows);
  assert.equal(F.cathedralClosingRows(rows,page),rows);
  assert.equal(F.cathedralClosingRows(rows,page===29?30:29,true),rows);
  const out=F.cathedralClosingRows(rows,page,true);
  assert.equal(JSON.stringify(rows),before);
  assert.equal(out.length,rows.length-2);
  assert.equal(out[first].text.split(phrase).length-1,3);
  assert.equal(out[first].text.split('Amen.').length-1,1);
  assert.equal(out[first].text.includes('(3)'),false);
  assert.equal(out[first].text.split('Give the blessing.').length-1,page===30?1:0);
  assert.deepEqual(out.slice(0,first),rows.slice(0,first));
  assert.deepEqual(out.slice(first+1),rows.slice(first+3));
  assert.equal(F.cathedralClosingRows(out,page,true),out);
  const changed=rows.map((row,i)=>i===first?{...row,text:'All: Changed prayer.'}:row);
  assert.equal(F.cathedralClosingRows(changed,page,true),changed);
 }
});

test('fingerprinted cathedral seasonal alternatives are separated without editing source words',()=>{
 const rows=Array.from({length:44},(_,i)=>({page:11,text:'Fixture row '+(i+1)}));
 for(const [row,text] of [[8,'Trisagion'],[27,'Baptismal Hymn'],[30,'All you who have been baptized. (3)'],[35,'Exaltation of the Cross'],[37,'To Your cross. (3)']])rows[row-1].text=text;
 const before=JSON.stringify(rows),out=F.cathedralSeasonalRows(rows,11,true);
 assert.notEqual(out,rows);
 assert.equal(JSON.stringify(rows),before);
 assert.deepEqual(out.map(r=>r.text),rows.map(r=>r.text));
 assert.equal(out.filter(r=>r.alternative==='baptismal').length,8);
 assert.equal(out.filter(r=>r.alternative==='cross').length,10);
 assert.ok(out.slice(0,26).every(r=>!r.alternative));
 assert.equal(F.cathedralSeasonalRows(rows,11),rows);
 assert.equal(F.cathedralSeasonalRows(rows,12,true),rows);
 const changed=rows.map((r,i)=>i===34?{...r,text:'Unrelated title'}:r);
 assert.equal(F.cathedralSeasonalRows(changed,11,true),changed);
 const shortened=rows.slice(0,-1);
 assert.equal(F.cathedralSeasonalRows(shortened,11,true),shortened);
});

test('cathedral threefold opening stanzas follow the exact audited PDF row boundaries',()=>{
 const rows=Array.from({length:44},(_,i)=>({page:11,text:'Fixture row '+(i+1),...(i>=26?{alternative:i<33?'baptismal':'cross'}:{})}));
 const ordinary='Holy God, Holy and Mighty, Holy and Immortal, have mercy on us.';
 const baptism='All you who have been baptized into Christ, have put on Christ. Alleluia.';
 const cross='To Your cross, O Master, we bow in veneration, and we glorify Your holy resurrection.';
 const source={
  13:'†Holy God, Holy and Mighty, Holy and Immortal, have',14:'†',15:'mercy on us. (3)',16:'(3)',
  17:'Fixture doxology.',21:'†Holy God, Holy and Mighty, Holy and Immortal, have',22:'mercy on us.',
  30:'†'+baptism+' (3)',31:'Fixture baptismal doxology.',33:'†'+baptism,
  36:'To Your cross, O Master, we bow in veneration, and we glorify Your holy resurrec-',37:'tion.(3)',
  38:'Fixture cross doxology.',40:'To Your cross, O Master, we bow in veneration, and we glorify Your holy resurrec-',41:'',42:'tion.'
 };
 for(const [row,text] of Object.entries(source))rows[Number(row)-1].text=text;
 const snapshot=JSON.stringify(rows),out=F.cathedralTrisagionRepeats(rows,11,true);
 assert.notEqual(out,rows);
 assert.equal(JSON.stringify(rows),snapshot);
 assert.equal(out.length,40);
 const joined=out.map(r=>r.text).join(' ');
 for(const stanza of [ordinary,baptism,cross])assert.ok(joined.includes([stanza,stanza,stanza].join(' ')));
 for(const words of ['Fixture doxology.','Fixture baptismal doxology.','Fixture cross doxology.'])assert.equal(out.filter(r=>r.text===words).length,1);
 for(const index of [20,21,32,39,40,41])assert.ok(out.some(r=>r.text===rows[index].text&&r.alternative===rows[index].alternative));
 assert.equal(F.cathedralTrisagionRepeats(rows,11),rows);
 for(const index of [14,29,41]){
  const changed=rows.map((r,i)=>i===index?{...r,text:'Unmatched prayer. (3)'}:r);
  assert.equal(F.cathedralTrisagionRepeats(changed,11,true),changed);
 }
 assert.equal(F.cathedralTrisagionRepeats(out,11,true),out);
});
