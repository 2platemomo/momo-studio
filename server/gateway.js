import { languages, speakers } from '../src/casting.js';
import { createServer } from 'node:http';
import { createHash, randomUUID, timingSafeEqual } from 'node:crypto';
const hash=s=>createHash('sha256').update(s).digest();
export function wavInfo(buf) {
  if(!Buffer.isBuffer(buf)||buf.length<44||buf.toString('ascii',0,4)!=='RIFF'||buf.toString('ascii',8,12)!=='WAVE'||buf.readUInt32LE(4)+8!==buf.length)throw new Error('Invalid WAV');
  let fmt=null,data=null;
  for(let p=12;p+8<=buf.length;){
    const id=buf.toString('ascii',p,p+4),n=buf.readUInt32LE(p+4),start=p+8;
    if(start+n>buf.length)throw new Error('Invalid WAV chunk');
    if(id==='fmt '){if(fmt||n<16)throw new Error('Invalid format');fmt={type:buf.readUInt16LE(start),channels:buf.readUInt16LE(start+2),rate:buf.readUInt32LE(start+4),bits:buf.readUInt16LE(start+14),align:buf.readUInt16LE(start+12)};}
    if(id==='data'){if(data!==null)throw new Error('Duplicate data');data=n;}
    p=start+n+(n%2);
  }
  if(!fmt||data===null||fmt.type!==1||![1,2].includes(fmt.channels)||![16,24].includes(fmt.bits)||fmt.rate<8000||fmt.rate>96000||fmt.align!==fmt.channels*fmt.bits/8||data%fmt.align)throw new Error('Unsupported WAV');
  return {...fmt,duration:data/(fmt.rate*fmt.align)};
}
function validateJob(body) {
  if(!body||!['actor','design','clone'].includes(body.mode)||typeof body.text!=='string'||!body.text.trim()||body.text.length>180||body.consent!==true)throw new Error('Invalid request or consent');
  if(typeof body.direction!=='string'||body.direction.length>500)throw new Error('Invalid direction');
  if(body.mode==='clone'&&body.adult_female_authorized!==true)throw new Error('Adult female voice authorization required');
  const language=body.language||'English';
  if(!languages.includes(language))throw new Error('Unsupported language');
  if(body.mode==='actor'&&!speakers.includes(body.speaker||'Serena'))throw new Error('Unsupported speaker');
  if(body.mode==='clone'&&body.direction)throw new Error('Clone direction unsupported');
  const job={mode:body.mode,text:body.text,direction:body.direction,consent:true,language,speaker:body.mode==='actor'?(body.speaker||'Serena'):undefined};
  if(body.mode==='clone'){
    if(typeof body.reference!=='string'||body.reference.length>6_500_000||!/^[A-Za-z0-9+/]+={0,2}$/.test(body.reference))throw new Error('Invalid reference');
    const reference=Buffer.from(body.reference,'base64');
    if(reference.toString('base64')!==body.reference)throw new Error('Invalid base64');
    const info=wavInfo(reference);
    if(info.channels!==1||info.bits!==16||info.rate>48000||info.duration<1||info.duration>15)throw new Error('Reference must be mono PCM16, 1–15 seconds, up to 48 kHz');
    job.reference=reference;job.adult_female_authorized=true;
    if(typeof body.transcript!=='string'||!body.transcript.trim())throw new Error('Reference transcript required');
    if(body.transcript!==undefined){if(typeof body.transcript!=='string'||body.transcript.length>500)throw new Error('Invalid transcript');job.transcript=body.transcript;}
  }
  return job;
}
async function readJson(req){
  const chunks=[];let size=0;
  for await(const chunk of req){size+=chunk.length;if(size>6_600_000)throw new Error('Request too large');chunks.push(chunk);}
  return JSON.parse(Buffer.concat(chunks).toString('utf8'));
}
export function createGateway({principals,provider,origin,modes=[],maxJobs=0,concurrency=1,timeoutMs=60000,ttlMs=300000,perMinute=10}){
  if(!origin||!Array.isArray(principals)||!principals.length||typeof provider!=='function'||!Number.isInteger(maxJobs)||maxJobs<1||concurrency<1)throw new Error('Gateway requires explicit configuration');
  const identities=principals.map(p=>{if(!p.id||typeof p.token!=='string'||p.token.length<32)throw new Error('Invalid principal');return {id:p.id,digest:hash(p.token)};});
  if(!Array.isArray(modes)||modes.some(m=>!['actor','design','clone'].includes(m)))throw new Error('Invalid modes');
  const jobs=new Map(),rates=new Map();let running=0,started=0;
  function cleanup(){const now=Date.now();for(const [id,j] of jobs)if(j.state!=='running'&&now-j.updated>ttlMs)jobs.delete(id);}
  function send(res,status,data){res.writeHead(status,{'Content-Type':'application/json','Cache-Control':'no-store','X-Content-Type-Options':'nosniff'});res.end(JSON.stringify(data));}
  const server=createServer(async(req,res)=>{
    cleanup();
    if(req.headers.origin&&req.headers.origin!==origin)return send(res,403,{error:'Origin denied'});
    if(req.headers.origin===origin){res.setHeader('Access-Control-Allow-Origin',origin);res.setHeader('Vary','Origin');}
    if(req.method==='OPTIONS'){res.writeHead(204,{'Access-Control-Allow-Methods':'GET,POST,DELETE,OPTIONS','Access-Control-Allow-Headers':'Authorization,Content-Type'});return res.end();}
    const auth=req.headers.authorization||'',digest=hash(auth.startsWith('Bearer ')?auth.slice(7):'');
    const principal=identities.find(p=>timingSafeEqual(p.digest,digest));
    if(!principal)return send(res,401,{error:'Unauthorized'});
    const path=new URL(req.url,'http://localhost').pathname;
    if(req.method==='GET'&&path==='/capabilities')return send(res,200,{modes,languages,speakers});
    if(req.method==='POST'&&path==='/jobs'){
      if(!req.headers['content-type']?.startsWith('application/json'))return send(res,415,{error:'JSON required'});
      const now=Date.now(),rate=rates.get(principal.id)||{time:now,count:0};
      if(now-rate.time>=60000){rate.time=now;rate.count=0;}
      if(rate.count>=perMinute)return send(res,429,{error:'Rate limit'});
      rate.count++;rates.set(principal.id,rate);
      let input;
      try{input=validateJob(await readJson(req));if(!modes.includes(input.mode))throw new Error('Mode disabled');}catch{return send(res,400,{error:'Invalid job'});}
      if(running>=concurrency||started>=maxJobs)return send(res,503,{error:'Capacity or job budget exhausted'});
      const id=randomUUID(),controller=new AbortController();
      const job={owner:principal.id,state:'running',updated:now,controller};
      jobs.set(id,job);running++;started++;
      const timer=setTimeout(()=>controller.abort(),timeoutMs);timer.unref();
      Promise.resolve().then(()=>provider(input,controller.signal)).then(output=>{
        if(controller.signal.aborted)throw new Error('Aborted');
        const bytes=Buffer.from(output),info=wavInfo(bytes);
        if(bytes.length>12_000_000||info.duration<=0||info.duration>60)throw new Error('Invalid output');
        job.audio=bytes;job.state='complete';
      }).catch(error=>{job.state=controller.signal.aborted?'cancelled':'failed';if(error?.message==='gpu_unavailable')job.error='gpu_unavailable';}).finally(()=>{
        clearTimeout(timer);running--;job.updated=Date.now();delete job.controller;
        if(job.deleted)jobs.delete(id);
      });
      return send(res,202,{id,state:'running'});
    }
    const match=path.match(/^\/jobs\/([a-f0-9-]{36})(\/audio)?$/);
    if(!match)return send(res,404,{error:'Not found'});
    const job=jobs.get(match[1]);
    if(!job||job.owner!==principal.id||job.deleted)return send(res,404,{error:'Not found'});
    if(req.method==='DELETE'&&!match[2]){
      job.deleted=true;job.controller?.abort();delete job.audio;
      if(job.state!=='running')jobs.delete(match[1]);
      return send(res,200,{deleted:true});
    }
    if(req.method==='GET'&&match[2]){
      if(job.state!=='complete')return send(res,409,{error:'Not ready'});
      res.writeHead(200,{'Content-Type':'audio/wav','Cache-Control':'no-store','X-Content-Type-Options':'nosniff'});return res.end(job.audio);
    }
    if(req.method==='GET'&&!match[2])return send(res,200,{id:match[1],state:job.state,...(job.error?{error:job.error}:{})});
    return send(res,405,{error:'Method not allowed'});
  });
  const sweep=setInterval(cleanup,Math.min(ttlMs,60000));sweep.unref();
  server.on('close',()=>{clearInterval(sweep);for(const j of jobs.values())j.controller?.abort();jobs.clear();});
  return server;
}