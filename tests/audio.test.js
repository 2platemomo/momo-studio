import test from 'node:test';
import assert from 'node:assert/strict';
import { encodeWav, clamp, presets, peaks } from '../src/audio.js';
import { model, voices } from '../src/registry.js';
test('PCM16 RIFF header and interleaved samples',()=>{
  const data=encodeWav([Float32Array.of(-1,0,1),Float32Array.of(.5,NaN,-.5)],44100,16);
  const v=new DataView(data),text=(p,n)=>String.fromCharCode(...new Uint8Array(data,p,n));
  assert.equal(text(0,4),'RIFF');assert.equal(text(8,4),'WAVE');assert.equal(v.getUint16(22,true),2);
  assert.equal(v.getUint32(24,true),44100);assert.equal(v.getUint32(40,true),12);
  assert.equal(v.getInt16(44,true),-32768);assert.equal(v.getInt16(46,true),16384);assert.equal(v.getInt16(50,true),0);
});
test('PCM24 sign and length',()=>{
  const b=encodeWav([Float32Array.of(-1,1)],48000,24);
  assert.equal(b.byteLength,50);assert.deepEqual([...new Uint8Array(b,44)], [0,0,128,255,255,127]);
});
test('reject invalid formats',()=>{
  assert.throws(()=>encodeWav([],44100));assert.throws(()=>encodeWav([Float32Array.of(1)],1));
  assert.throws(()=>encodeWav([Float32Array.of(1),Float32Array.of(1,2)],44100));
});
test('clamp and waveform remain finite',()=>{
  assert.equal(clamp(NaN,-1,1),-1);
  const p=peaks({getChannelData:()=>Float32Array.of(.2,-.8,0,1)},2);
  assert.ok(Math.abs(p[0]-.8)<.001);assert.equal(p[1],1);
});
test('registry contains a pinned revision and verified voice entries',()=>{
  assert.match(model.revision,/^[a-f0-9]{40}$/);
  for(const v of voices){assert.match(v.id,/^(af|bf)_/);assert.match(model.files['voices/'+v.id+'.bin'][1],/^sha256:[a-f0-9]{64}$/);}assert.equal(voices.length,3);
  assert.equal(Object.keys(presets).length,9);
});
