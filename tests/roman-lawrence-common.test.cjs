const {test}=require('node:test'),assert=require('node:assert/strict');
const H=require('../hours.js'),L=require('../calendar.js'),R=require('../roman-office-texts.js');
const S={epiphany:'sunday',ascension:'sunday',corpus:'sunday'};
const date=s=>new Date(s+'T00:00:00Z');
function selected(s,w){const p=H.modernPsalmody(L,date(s),w,S);return R.select(L,p.d,w,S,p);}
test('Saint Lawrence retains his proper psalmody and readings while using the verified Common of One Martyr',()=>{
 for(const s of ['2026-08-10','2027-08-10','2028-08-10'])for(const [w,id,common,gospel,reading] of [
 ['L','0810-mp','1112-mp','Benedictus antiphon','2 Corinthians 1:3-5'],
 ['V','0810-ep2','1112-ep2','Magnificat antiphon','1 Peter 4:13-14']]){
   const p=selected(s,w);assert.equal(p.id,id);
   assert.equal(p.responsory,R.record(common).responsory);assert.equal(p.intercessions,R.record(common).intercessions);
   assert.equal(p.antiphons.length,3);for(const k of ['gospelAntiphon','collect'])assert.ok(p[k],k);
   const html=H.modern(L,date(s),w,S);
   assert.doesNotMatch(html,/roman-office-coverage/);
   assert.ok(html.includes('Short reading · '+reading));
   assert.doesNotMatch(html,/Intercessions \(devotional\)|Short responsory \(traditional\)|data-ref=/);
 }
});
test('Saint Lawrence cannot displace Sunday or fill neighboring days',()=>{
 for(const s of ['2027-08-09','2027-08-11','2025-08-10','2025-08-09'])for(const w of ['L','V'])assert.ok(!/^0810-/.test(selected(s,w)?.id||''));
});
