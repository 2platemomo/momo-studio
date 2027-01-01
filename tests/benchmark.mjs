import { directions } from '../src/casting.js';
import { wavInfo } from '../server/gateway.js';
import { readFile,writeFile,mkdir } from 'node:fs/promises';
const corpus=JSON.parse(await readFile(new URL('../docs/casting-corpus.json',import.meta.url),'utf8'));
const styles=Object.keys(directions);
const selectedLanguage=process.env.MOMO_BENCH_LANGUAGE;
if(selectedLanguage&&!corpus[selectedLanguage])throw Error('Unknown benchmark language');
const plan=Object.entries(corpus).filter(([language])=>!selectedLanguage||language===selectedLanguage).flatMap(([language,tags])=>styles.flatMap(style=>tags.map(text=>({language,style,text}))));
if(!process.argv.includes('--execute')){
  console.log(JSON.stringify({status:'plan only',cases:plan.length,languages:Object.keys(corpus),styles,requires:'Explicit authorized gateway execution and native listening review'},null,2));
  process.exit(0);
}
if(process.env.MOMO_BENCH_AUTHORIZED!=='YES'||!process.env.MOMO_BENCH_TOKEN)throw Error('Authorized compute and token required');
const max=Number(process.env.MOMO_BENCH_MAX);
if(!selectedLanguage||!Number.isInteger(max)||max<1||max>plan.length)throw Error('Select one language and an explicit maximum case count');
const port=Number(process.env.MOMO_GATEWAY_PORT||8767);
if(!Number.isInteger(port)||port<1024||port>65535)throw Error('Invalid loopback port');
const base='http://127.0.0.1:'+port,headers={Authorization:'Bearer '+process.env.MOMO_BENCH_TOKEN,'Content-Type':'application/json'};
const mode=process.env.MOMO_BENCH_MODE||'actor',speaker=process.env.MOMO_BENCH_SPEAKER||'Serena';
const rows=[];
for(const item of plan.slice(0,max)){
  const start=performance.now();let id;
  try{
    const r=await fetch(base+'/jobs',{method:'POST',headers,body:JSON.stringify({mode,text:item.text,language:item.language,direction:directions[item.style],speaker,consent:true})});
    if(!r.ok)throw Error('HTTP '+r.status);
    id=(await r.json()).id;if(!/^[a-f0-9-]{36}$/.test(id))throw Error('Invalid ID');
    let state='running';
    for(let i=0;i<160&&state==='running';i++){await new Promise(r=>setTimeout(r,500));const s=await fetch(base+'/jobs/'+id,{headers});if(!s.ok)throw Error('Status failed');state=(await s.json()).state;}
    if(state!=='complete')throw Error('Job '+state);
    const audio=await fetch(base+'/jobs/'+id+'/audio',{headers});if(!audio.ok)throw Error('Audio failed');
    const bytes=Buffer.from(await audio.arrayBuffer()),info=wavInfo(bytes);
    rows.push({...item,elapsedMs:performance.now()-start,...info,bytes:bytes.length,status:'audio received',listening:'pending'});
  }catch(e){rows.push({...item,elapsedMs:performance.now()-start,status:'failed',error:e.message});break;}
  finally{if(id)await fetch(base+'/jobs/'+id,{method:'DELETE',headers}).catch(()=>{});}
}
const times=rows.filter(r=>r.status==='audio received').map(r=>r.elapsedMs).sort((a,b)=>a-b);
const percentile=p=>times.length?times[Math.min(times.length-1,Math.ceil(times.length*p)-1)]:null;
await mkdir('.tmp',{recursive:true});
await writeFile('.tmp/casting-benchmark.json',JSON.stringify({mode,speaker,planned:plan.length,completed:times.length,p50Ms:percentile(.5),p95Ms:percentile(.95),note:'Includes polling and queue time. Listening, cold/warm isolation and device metrics require separate review.',rows},null,2));
console.log('Results written to .tmp/casting-benchmark.json');
