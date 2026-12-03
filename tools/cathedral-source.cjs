'use strict';
// Download once into the ephemeral runner, never the public repository.
// Both source inspections authenticate the same bytes independently.
const {createHash}=require('node:crypto');
const fs=require('node:fs/promises');
const url='https://stjosaphat.ab.ca/wp-content/uploads/2020/05/PDF-Divine-Liturgy-Ukr-Eng.pdf';
const fingerprint='74cf0db74f1df45d74959969406b039102e5b11dff854a52942e6dea6be38c17';
const maxBytes=20*1024*1024;
function verify(bytes){
 const buffer=Buffer.from(bytes);
 const sha256=createHash('sha256').update(buffer).digest('hex');
 const pdfHeader=buffer.subarray(0,5).toString('ascii')==='%PDF-';
 const details={bytes:buffer.length,pdfHeader,sha256};
 if(!pdfHeader||buffer.length<10000||buffer.length>maxBytes||sha256!==fingerprint){
  const error=new Error('Cathedral download does not match the verified PDF');
  error.details=details;throw error;
 }
 return buffer;
}
async function readBounded(reply){
 const declared=reply.headers.get('content-length');
 if(declared&&Number(declared)>maxBytes)throw Error('Source response exceeds size limit');
 if(!reply.body)throw Error('Source response has no body');
 const reader=reply.body.getReader();const parts=[];let size=0;
 try{
  while(true){
   const {done,value}=await reader.read();if(done)break;
   size+=value.byteLength;
   if(size>maxBytes)throw Error('Source response exceeds size limit');
   parts.push(Buffer.from(value));
  }
  return Buffer.concat(parts,size);
 }finally{await reader.cancel().catch(()=>{});reader.releaseLock();}
}
async function downloadVerified({fetcher=globalThis.fetch,attempts=3,onAttempt=()=>{},sleep=ms=>new Promise(resolve=>setTimeout(resolve,ms))}={}){
 if(!Number.isInteger(attempts)||attempts<1||attempts>3)throw Error('Invalid retry limit');
 for(let i=1;i<=attempts;i++){
  let info={attempt:i};
  try{
   const reply=await fetcher(url,{headers:{Accept:'application/pdf','Cache-Control':'no-cache','User-Agent':'Ora-source-audit/1.0'},signal:AbortSignal.timeout(25000),cache:'no-store'});
   info={...info,httpStatus:reply.status,contentType:reply.headers.get('content-type')};
   if(!reply.ok){await reply.body?.cancel();throw Error('HTTP '+reply.status);}
   const bytes=await readBounded(reply);
   const buffer=verify(bytes);
   onAttempt({...info,verified:true,bytes:buffer.length,sha256:fingerprint});
   return buffer;
  }catch(error){
   onAttempt({...info,verified:false,...(error.details||{}),error:String(error.message)});
   if(i===attempts)throw Error('No verified cathedral PDF obtained after '+attempts+' attempts');
   await sleep(i*1000);
  }
 }
}
async function readVerifiedSource(path=process.env.ORA_CATHEDRAL_PDF){
 // No fallback if the workflow-provided copy is missing or corrupt.
 return path?verify(await fs.readFile(path)):downloadVerified();
}
module.exports={url,fingerprint,verify,downloadVerified,readVerifiedSource};
if(require.main===module)(async()=>{
 const attempts=[];
 const report={status:'error',expectedSha256:fingerprint,attempts};
 try{
  const path=process.env.ORA_CATHEDRAL_PDF;
  if(!path)throw Error('Missing runner-local source path');
  const bytes=await downloadVerified({onAttempt:x=>attempts.push(x)});
  await fs.writeFile(path,bytes,{mode:0o600});
  report.status='ok';
 }catch(error){report.error=String(error.message);process.exitCode=1;}
 await fs.writeFile('cathedral-download-audit.json',JSON.stringify(report,null,2)+'\n');
 console.log(JSON.stringify(report));
})();
