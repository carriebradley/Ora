'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict');
const R=require('../roman-office-texts.js'),D=require('../roman-office-texts-data.js');
const L=require('../calendar.js'),H=require('../hours.js');
const us={epiphany:'sunday',ascension:'sunday',corpus:'sunday'};
const date=s=>new Date(s+'T00:00:00Z');

// What a sighted reader sees: the V./R. marks and the words, without the spoken-only labels.
const unescape=s=>s.replace(/&amp;/g,'&').replace(/&lt;/g,'<').replace(/&gt;/g,'>').replace(/&quot;/g,'"').replace(/&#39;/g,"'");
const words=html=>unescape(html.replace(/<span class="vh">[^<]*<\/span>/g,'').replace(/<span aria-hidden="true">[VR]\.<\/span>/g,'')
  .replace(/<[^>]+>/g,' ')).split(/\s+/).filter(Boolean);
const sourceWords=text=>String(text).replace(/^\s*—\s*/gm,'').split(/\s+/).filter(Boolean);
const responses=text=>String(text).split('\n').filter(line=>/^\s*—/.test(line)).length;
const count=(html,re)=>(html.match(re)||[]).length;
const section=(html,name)=>{
  const start=html.indexOf(`<div class="sec"><b>${name}</b>`);assert.ok(start>=0,'missing section '+name);
  return html.slice(start,html.indexOf('<div class="sec">',start+1));
};

test('every Roman responsory, the opening and the Gloria keep each word and repetition in the V./R. layout',()=>{
  const texts=[R.ordinary.opening,R.ordinary.gloria,...Object.values(D.records).map(r=>r.responsory).filter(Boolean)];
  assert.ok(texts.length>400,'all responsories are checked');
  for(const text of texts){
    const html=R.vr(text);
    assert.deepEqual(words(html),sourceWords(text),text.slice(0,60));
    assert.equal(count(html,/<span class="vh">Response<\/span>/g),responses(text),'one R. for each response line: '+text.slice(0,60));
    assert.equal(count(html,/<span class="vh">Verse<\/span>/g),count(html,/<span aria-hidden="true">V\.<\/span>/g));
    assert.doesNotMatch(html,/—|roman-response/,'the dash is replaced by the R. label');
  }
});

test('the V. and R. marks are shown on their own lines and spoken as Verse and Response',()=>{
  const html=R.vr(R.ordinary.opening);
  assert.equal(html,
    '<div class="roman-vr-start"><b class="roman-vr"><span aria-hidden="true">V.</span><span class="vh">Verse</span></b> God, come to my assistance.</div>'+
    '<div><b class="roman-vr"><span aria-hidden="true">R.</span><span class="vh">Response</span></b> Lord, make haste to help me.</div>');
  // A responsory verse continues onto the next line under the same V., as in the source.
  const two=R.vr('Your light will come, Jerusalem;\nthe Lord will dawn on you in radiant beauty.\n— Your light will come, Jerusalem;\nthe Lord will dawn on you in radiant beauty.');
  assert.equal(count(two,/<div[ >]/g),2);
  assert.match(two,/Jerusalem;<br>the Lord will dawn/);
  // Each part of the source starts a row marked for the small gap, without blank lines.
  const parts=R.vr('A.\n— B.\n\nC.\n— D.');
  assert.equal(count(parts,/class="roman-vr-start"/g),2);
  assert.doesNotMatch(parts,/<\/div><br>/);
});

test('Roman Lauds and First Vespers use the V./R. layout for the opening and responsory only',()=>{
  for(const [day,which] of [['2026-12-08','L'],['2026-12-12','V'],['2027-01-11','L'],['2027-01-11','V']]){
    const html=H.modern(L,date(day),which,us),plan=H.modernPsalmody(L,date(day),which,us),sel=R.select(L,plan.d,which,us,plan);
    const opening=section(html,'Opening'),responsory=section(html,'Responsory');
    assert.equal(count(opening,/<span class="vh">Verse<\/span>/g),2,day+which+' opening verses');
    assert.equal(count(opening,/<span class="vh">Response<\/span>/g),2,day+which+' opening responses');
    assert.ok(responsory.includes(R.vr(sel.responsory)),day+which+' responsory');
    assert.doesNotMatch(opening+responsory,/roman-response|—/);
    // The other Roman sections keep their current markup.
    assert.ok(html.includes(R.html(sel.intercessions)),day+which+' intercessions');
  }
  assert.match(H.modern(L,date('2026-12-12'),'V',us),/Evening Prayer I · /);
});

test('Traditional Hours keep their own V./R. markup',()=>{
  for(const [day,which] of [['2026-12-08','L'],['2026-12-12','V']]){
    const html=H.hour(L,date(day),which);
    assert.match(section(html,'Opening'),/^<div class="sec"><b>Opening<\/b><div><b>V\.<\/b> O God, \+ come to my assistance;<\/div><div><b>R\.<\/b> O Lord, make haste to help me\.<\/div>/);
    assert.doesNotMatch(html,/roman-vr|class="vh"/);
    // The Traditional choice in the app is the Sarum office.
    const sarum=H.sarum(L,date(day),which,require('../sarum.js'));
    assert.match(section(sarum,'Opening'),/<div><b>V\.<\/b> O God, make speed to save us\.<\/div><div><b>R\.<\/b> O Lord, make haste to help us\.<\/div>/);
    assert.doesNotMatch(sarum,/roman-vr|class="vh"/);
  }
});
