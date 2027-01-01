import { createGateway } from './gateway.js';
const url=new URL(process.env.MOMO_PROVIDER_URL||'https://invalid.invalid');
if(url.protocol!=='https:'||url.hostname==='invalid.invalid'||url.username||url.password)throw new Error('Set an authorized HTTPS MOMO_PROVIDER_URL');
const principals=JSON.parse(process.env.MOMO_PRINCIPALS||'[]');
const provider=async(input,signal)=>{
  const payload={...input,reference:input.reference?.toString('base64')};
  const response=await fetch(url,{method:'POST',redirect:'error',signal,headers:{'Content-Type':'application/json',...(process.env.MOMO_PROVIDER_TOKEN?{Authorization:'Bearer '+process.env.MOMO_PROVIDER_TOKEN}:{})},body:JSON.stringify(payload)});
  if(response.status===503)throw new Error('gpu_unavailable');
  if(!response.ok)throw new Error('Provider failed');
  const reader=response.body.getReader(),chunks=[];let size=0;
  while(true){const {done,value}=await reader.read();if(done)break;size+=value.length;if(size>12_000_000){await reader.cancel();throw new Error('Output too large');}chunks.push(Buffer.from(value));}
  return Buffer.concat(chunks);
};
const server=createGateway({principals,provider,origin:process.env.MOMO_ALLOWED_ORIGIN,modes:(process.env.MOMO_MODES||'').split(',').filter(Boolean),maxJobs:Number(process.env.MOMO_MAX_JOBS),concurrency:1});
server.listen(Number(process.env.MOMO_PORT||8767),'127.0.0.1',()=>console.log('MOMO gateway listening on loopback'));
