const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs');
const RO=require('../roman-office'),L=require('../calendar');
const usa={epiphany:'sunday',ascension:'thursday',corpus:'sunday'},fixed={...usa,epiphany:'jan6'};
const record=n=>({u:'https://example.test/divine-epiphany-ep'+n+'.mp3?date=20270102&prayer=EveningPrayer',t:'Evening Prayer '+(n===1?'I':'II')});
test('Epiphany Vespers audio follows selected calendar and first/second form',()=>{
 assert.equal(RO.recordingMatchesOffice(L,L.D(2027,1,2),'EveningPrayer',usa,record(1)),true);
 assert.equal(RO.recordingMatchesOffice(L,L.D(2027,1,2),'EveningPrayer',fixed,record(1)),false);
 assert.equal(RO.recordingMatchesOffice(L,L.D(2027,1,3),'EveningPrayer',usa,record(2)),true);
 assert.equal(RO.recordingMatchesOffice(L,L.D(2027,1,3),'EveningPrayer',usa,record(1)),false);
 assert.equal(RO.recordingMatchesOffice(L,L.D(2027,1,5),'EveningPrayer',fixed,record(1)),true);
 assert.equal(RO.recordingMatchesOffice(L,L.D(2027,1,6),'EveningPrayer',fixed,record(2)),true);
 assert.equal(RO.recordingMatchesOffice(L,L.D(2027,1,6),'EveningPrayer',usa,record(2)),false);
 for(const h of ['MorningPrayer','NightPrayer'])assert.equal(RO.recordingMatchesOffice(L,L.D(2027,1,2),h,fixed,record(1)),true);
 assert.equal(RO.recordingMatchesOffice(L,L.D(2027,1,2),'EveningPrayer',fixed,{u:'https://example.test/divine-xmas-ordinary-ep1.mp3'}),true);
});
test('actual hydration never creates player for explicitly mismatched Epiphany recording',()=>{
 const source=fs.readFileSync(require.resolve('../app.js'),'utf8');
 const body=source.slice(source.indexOf('  function hydrateDo()'),source.indexOf('  /* ---------- Office of Readings',source.indexOf('  function hydrateDo()')));
 const hydrate=(settings,quiet=false)=>{
  const el={dataset:{iso:'2027-01-02',k:'EveningPrayer',...(quiet?{q:'1'}:{})},innerHTML:''};
  const doc={querySelectorAll:()=>[el]};
  new Function('document','doAudio','self','L','P','S','esc',body+'\nhydrateDo();')(doc,{'2027-01-02':{EveningPrayer:record(1)}},{RomanOffice:RO},L,x=>new Date(x+'T00:00:00Z'),settings,String);
  return el.innerHTML;
 };
 assert.match(hydrate(usa),/<audio controls/);
 assert.doesNotMatch(hydrate(fixed),/<audio/);
 assert.match(hydrate(fixed),/different liturgical calendar/);
 assert.equal(hydrate(fixed,true),'');
});
