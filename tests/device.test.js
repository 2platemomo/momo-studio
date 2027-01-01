import test from 'node:test';
import assert from 'node:assert/strict';
import {platformStyle,graphicsBudget,gpuEligible,probeGpu} from '../src/device-profile.js';
test('Apple platform style and iPad desktop mode',()=>{
  assert.equal(platformStyle({platform:'MacIntel'}),'apple');
  assert.equal(platformStyle({platform:'Win32'}),'standard');
  assert.equal(platformStyle({platform:'MacIntel',maxTouchPoints:5}),'apple');
});
test('graphics budgets bound weak and capable devices',()=>{
  assert.deepEqual(graphicsBudget({maxTextureSize:2048,maxRenderbufferSize:2048,dpr:3}),{tier:'low',maxDpr:1,fps:30});
  assert.equal(graphicsBudget({maxTextureSize:16384,maxRenderbufferSize:16384,memory:16,cores:12,dpr:3}).maxDpr,1.5);
  assert.equal(graphicsBudget({maxTextureSize:8192,maxRenderbufferSize:8192,memory:8,cores:8,dpr:2}).tier,'balanced');
});
test('GPU route rejects software adapters and low limits',async()=>{
  const limits={maxBufferSize:256*1024*1024,maxStorageBufferBindingSize:128*1024*1024};
  assert.equal(gpuEligible({limits},8),true);
  assert.equal(gpuEligible({limits,info:{isFallbackAdapter:true}},8),false);
  assert.equal(gpuEligible({limits},4),false);
  assert.equal((await probeGpu({})).available,false);
  assert.equal((await probeGpu({gpu:{requestAdapter:async()=>({limits})},deviceMemory:8})).available,true);
});