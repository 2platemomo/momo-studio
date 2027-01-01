const endpoint='/momo-gateway';
let token='',caps=null,controller=null,job=null;
const headers=()=>({'Authorization':'Bearer '+token,'Content-Type':'application/json'});
export async function connect(value){
  if(!import.meta.env.DEV)throw new Error('Remote gateway is available in the local development workspace only.');
  const r=await fetch(endpoint+'/capabilities',{headers:{Authorization:'Bearer '+value},cache:'no-store'});
  if(!r.ok)throw new Error('Gateway authentication or connection failed ('+r.status+')');
  const c=await r.json();
  if(!Array.isArray(c.modes)||!c.modes.length)throw new Error('Gateway has no configured capabilities');
  token=value;caps=c;return c;
}
export function capabilities(){return caps;}
export async function cancelRemote(){
  controller?.abort();
  if(job){const id=job;job=null;try{await fetch(endpoint+'/jobs/'+id,{method:'DELETE',headers:headers()});}catch{}}
}
export function disconnect(){cancelRemote();token='';caps=null;}
export async function remoteGenerate(input,onProgress){
  if(!caps||!caps.modes.includes(input.mode))throw new Error('Remote mode is unavailable');
  controller=new AbortController();const signal=controller.signal;
  try{
    const r=await fetch(endpoint+'/jobs',{method:'POST',headers:headers(),body:JSON.stringify(input),signal});
    if(!r.ok)throw new Error('Gateway rejected the job ('+r.status+')');
    job=(await r.json()).id;
    if(!/^[a-f0-9-]{36}$/.test(job))throw new Error('Invalid job ID');
    const id=job;
    for(let i=0;i<160;i++){
      await new Promise((resolve,reject)=>{const t=setTimeout(resolve,500);signal.addEventListener('abort',()=>{clearTimeout(t);reject(new Error('Cancelled'));},{once:true});});
      const status=await fetch(endpoint+'/jobs/'+id,{headers:headers(),signal,cache:'no-store'});
      if(!status.ok)throw new Error('Job status unavailable');
      const data=await status.json();onProgress?.(data.state);
      if(data.state==='complete'){
        const audio=await fetch(endpoint+'/jobs/'+id+'/audio',{headers:headers(),signal});
        if(!audio.ok||Number(audio.headers.get('content-length')||0)>12000000)throw new Error('Invalid remote audio');
        const reader=audio.body.getReader(),chunks=[];let size=0;
        while(true){const {done,value}=await reader.read();if(done)break;size+=value.length;if(size>12000000){await reader.cancel();throw new Error('Remote audio exceeds limit');}chunks.push(value);}
        const bytes=new Uint8Array(size);let offset=0;for(const c of chunks){bytes.set(c,offset);offset+=c.length;}
        return bytes.buffer;
      }
      if(data.state!=='running')throw new Error(data.error==='gpu_unavailable'?'Configured GPU has insufficient free memory or is unavailable.':'Remote job '+data.state);
    }
    throw new Error('Remote job timed out');
  }finally{
    if(job){const id=job;job=null;try{await fetch(endpoint+'/jobs/'+id,{method:'DELETE',headers:headers()});}catch{}}
    controller=null;
  }
}
export async function validateReference(file){
  if(!file||file.size>4500000)throw new Error('Choose a WAV reference under 4.5 MB.');
  const bytes=await file.arrayBuffer(),v=new DataView(bytes);
  const text=(p,n)=>String.fromCharCode(...new Uint8Array(bytes,p,n));
  if(bytes.byteLength<44||text(0,4)!=='RIFF'||text(8,4)!=='WAVE'||v.getUint32(4,true)+8!==bytes.byteLength)throw new Error('Invalid WAV reference.');
  let format=null,size=null;
  for(let p=12;p+8<=bytes.byteLength;){
    const id=text(p,4),n=v.getUint32(p+4,true),start=p+8;
    if(start+n>bytes.byteLength)throw new Error('Invalid WAV chunk.');
    if(id==='fmt '&&n>=16)format={type:v.getUint16(start,true),channels:v.getUint16(start+2,true),rate:v.getUint32(start+4,true),align:v.getUint16(start+12,true),bits:v.getUint16(start+14,true)};
    if(id==='data')size=n;
    p=start+n+(n%2);
  }
  if(!format||size===null||format.type!==1||format.channels!==1||format.bits!==16||format.align!==2||format.rate<8000||format.rate>48000||size%2)throw new Error('Reference must be mono PCM16 WAV up to 48 kHz.');
  const duration=size/(format.rate*2);
  if(duration<1||duration>15)throw new Error('Reference must be 1–15 seconds.');
  return {bytes,duration,rate:format.rate};
}
export async function referenceBase64(file){
  const {bytes:buffer}=await validateReference(file),bytes=new Uint8Array(buffer);
  let s='';for(let i=0;i<bytes.length;i+=8192)s+=String.fromCharCode(...bytes.subarray(i,i+8192));
  return btoa(s);
}
