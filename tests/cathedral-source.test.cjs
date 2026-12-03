'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const {verify,downloadVerified,readVerifiedSource}=require('../tools/cathedral-source.cjs');
const {mkdtemp,writeFile,rm}=require('node:fs/promises');
const path=require('node:path'),os=require('node:os');
test('source verifier rejects HTML and a changed PDF even if it has the correct file header',()=>{
 for(const bytes of [Buffer.from('<html>access denied</html>'),Buffer.concat([Buffer.from('%PDF-1.7\n'),Buffer.alloc(15000)])]){
  assert.throws(()=>verify(bytes),error=>error.details.bytes===bytes.length&&
   error.details.pdfHeader===(bytes.subarray(0,5).toString()==='%PDF-')&&
   /^[a-f0-9]{64}$/.test(error.details.sha256));
 }
});
test('source downloader retries boundedly and does not accept alternate fingerprints',async()=>{
 const reports=[];let calls=0;
 const fetcher=async()=>++calls===1?new Response('busy',{status:503}):
  new Response(Buffer.concat([Buffer.from('%PDF-1.7\n'),Buffer.alloc(15000)]),{headers:{'Content-Type':'application/pdf'}});
 await assert.rejects(downloadVerified({fetcher,onAttempt:r=>reports.push(r),sleep:async()=>{}}),/after 3 attempts/);
 assert.equal(calls,3);
 assert.equal(reports[0].httpStatus,503);
 assert.equal(reports[1].pdfHeader,true);
 assert.equal(reports[1].verified,false);
 assert.equal(reports[2].sha256,reports[1].sha256);
});
test('missing or corrupt shared runner source fails without network fallback',async()=>{
 const dir=await mkdtemp(path.join(os.tmpdir(),'ora-source-test-'));
 try{
  const file=path.join(dir,'source.pdf');
  await assert.rejects(readVerifiedSource(file),/ENOENT/);
  await writeFile(file,'bad file');
  await assert.rejects(readVerifiedSource(file),/does not match/);
 }finally{await rm(dir,{recursive:true,force:true});}
});
