import test from 'node:test';
import assert from 'node:assert/strict';
import { createGateway, wavInfo } from '../server/gateway.js';
import { encodeWav } from '../src/audio.js';
const audio=Buffer.from(encodeWav([new Float32Array(24000)],24000));
test('WAV validation rejects malformed data',()=>{
  assert.equal(wavInfo(audio).duration,1);assert.throws(()=>wavInfo(Buffer.alloc(50)));
});
test('gateway enforces auth, ownership, consent and job budget',async()=>{
  const a='a'.repeat(32),b='b'.repeat(32);
  const server=createGateway({principals:[{id:'a',token:a},{id:'b',token:b}],origin:'http://localhost:5175',maxJobs:1,modes:['clone'],provider:async()=>audio});
  await new Promise(r=>server.listen(0,'127.0.0.1',r));
  const base='http://127.0.0.1:'+server.address().port;
  const request=(path,token,method='GET',body)=>fetch(base+path,{method,headers:{Authorization:'Bearer '+token,'Content-Type':'application/json'},body:body?JSON.stringify(body):undefined});
  try{
    assert.equal((await request('/jobs','bad')).status,401);
    const input={mode:'clone',text:'Hello',direction:'',transcript:'Hello',consent:true,adult_female_authorized:true,reference:audio.toString('base64')};
    assert.equal((await request('/jobs',a,'POST',{...input,consent:false})).status,400);
    assert.equal((await request('/jobs',a,'POST',{...input,adult_female_authorized:false})).status,400);
    const created=await request('/jobs',a,'POST',input);assert.equal(created.status,202);
    const {id}=await created.json();
    assert.equal((await request('/jobs/'+id,b)).status,404);
    for(let i=0;i<30;i++){const r=await request('/jobs/'+id,a);if((await r.json()).state==='complete')break;await new Promise(r=>setTimeout(r,5));}
    assert.equal((await request('/jobs/'+id+'/audio',a)).status,200);
    assert.equal((await request('/jobs',a,'POST',input)).status,503);
    assert.equal((await request('/jobs/'+id,a,'DELETE')).status,200);
    assert.equal((await request('/jobs/'+id,a)).status,404);
  }finally{await new Promise(r=>server.close(r));}
});