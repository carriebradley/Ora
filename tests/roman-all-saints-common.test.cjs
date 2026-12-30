const {test}=require('node:test'),assert=require('node:assert/strict');
const H=require('../hours'),L=require('../calendar'),R=require('../roman-office-texts'),O=require('../roman-office');
const S={epiphany:'sunday',ascension:'sunday',corpus:'sunday'},D=s=>new Date(s+'T00:00:00Z');
const hash=v=>require('node:crypto').createHash('sha256').update(JSON.stringify(v)).digest('hex');
const exact={
 ep1:['6b994c5934b25b2de52ff32b8085d7d1283cf26925e6eb1a1b90684c2713b757','07a9c341be9af771c3f237ec9e6930beb0b8026c964c25cec7e9ca85d74c57d9','f4a76f28c50678b9065383f232638fcea370b4c59e37941cd38797215a123bb3','25723f8cd2502c9b8cae1cab939a0a6c37a41f525527d218beee62f446ca39e6'],
 mp:['f40d481a0fe4795e3f179ed31f993fd5919c1e30670a853f65c525aa0a71f55f','aa6e94fcb7bb3403009392064901cc0551f8368b00eb157fd7f0361cf09ccd1e','bea86357289de7e3b1479598802f86ec2800bde34f3c3e604be4f0c339369a2c','bd2abde21025d8d38d21d944d7f21a46d2a5e9d6c008b03999e9db42135547e8'],
 ep2:['40396fb71c8ee340c7f26b35aa0143b4184c9332c68ac00f427409b13cabc70a','64413bc944c658d8dfb84580f0e94b58270084eb800da2803925224dd3720b6a','033cbd973b12824487e3a1f4d295b36187a9833a1247c95ab68cdc50baa50fa4','25723f8cd2502c9b8cae1cab939a0a6c37a41f525527d218beee62f446ca39e6']
};
test('All Saints uses the three distinct witnessed First Edition offices',()=>{
 for(const year of [2026,2027,2031])for(const [md,w,form,ref] of [['10-31','V','ep1','Hebrews 12:22-24'],['11-01','L','mp','Ephesians 1:17-18'],['11-01','V','ep2','2 Corinthians 6:16b; 7:1']]){
  const d=D(year+'-'+md),p=H.modernPsalmody(L,d,w,S),r=R.select(L,p.d,w,S,p);
  assert.equal(r.id,'1101-'+form);
  assert.deepEqual(['antiphons','gospelAntiphon','responsory','intercessions'].map(k=>hash(r[k])),exact[form]);
  assert.equal(hash(r.collect),'1e2c1ec34876e642cb40d17bfe0c134e3414a45fa492d9ff668cc7f5d66c2f5c');
  if(form==='mp')assert.equal(r.responsory,R.record('1124-ep2').responsory);
  assert.equal(O.properReading(L,p.d,w,S,p.first).ref,ref);
  assert.doesNotMatch(H.modern(L,d,w,S),/roman-office-coverage|data-ref=/);
 }
});
test('All Saints propers cannot leak into neighboring dates or October 31 Lauds',()=>{
 for(const [iso,w] of [['2027-10-30','V'],['2027-10-31','L'],['2027-11-02','L'],['2027-11-02','V']]){
  const p=H.modernPsalmody(L,D(iso),w,S);assert.doesNotMatch(R.select(L,p.d,w,S,p)?.id||'',/^1101-/);
 }
});
