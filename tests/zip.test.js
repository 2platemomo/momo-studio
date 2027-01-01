import test from 'node:test';
import assert from 'node:assert/strict';
import { makeZip } from '../src/zip.js';
test('stored ZIP contains local and central directory records',async()=>{
  const blob=makeZip([{name:'01-tag.wav',data:Uint8Array.of(1,2,3).buffer}]);
  const bytes=new Uint8Array(await blob.arrayBuffer()),v=new DataView(bytes.buffer);
  assert.equal(v.getUint32(0,true),0x04034b50);
  assert.equal(v.getUint32(bytes.length-22,true),0x06054b50);
  assert.equal(v.getUint16(bytes.length-12,true),1);
  const offset=v.getUint32(bytes.length-6,true);assert.equal(v.getUint32(offset,true),0x02014b50);
});
test('ZIP rejects empty and oversized entry counts',()=>{
  assert.throws(()=>makeZip([]));
  assert.throws(()=>makeZip(Array.from({length:13},()=>({name:'x',data:new ArrayBuffer(1)}))));
});