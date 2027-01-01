import test from 'node:test';
import assert from 'node:assert/strict';
import { readStoredModel, saveStoredModel } from '../src/model-storage.js';

function fakeDirectory(){
  const entries=new Map();
  function directory(prefix=''){
    return {entries,
      async getDirectoryHandle(name,{create=false}={}){
        const key=prefix+'/'+name;
        if(!entries.has(key)){if(!create){const error=new Error('Missing');error.name='NotFoundError';throw error;}entries.set(key,directory(key));}
        return entries.get(key);
      },
      async getFileHandle(name,{create=false}={}){
        const key=prefix+'/'+name;
        if(!entries.has(key)){if(!create){const error=new Error('Missing');error.name='NotFoundError';throw error;}entries.set(key,{bytes:null});}
        const entry=entries.get(key);
        return {
          async getFile(){if(!entry.bytes){const error=new Error('Missing');error.name='NotFoundError';throw error;}return new Blob([entry.bytes]);},
          async createWritable(){let next;return {write:async bytes=>{next=new Uint8Array(bytes);},close:async()=>{entry.bytes=next;},abort:async()=>{next=null;}};},
        };
      },
    };
  }
  const root=directory();
  root.entries=entries;
  return root;
}
test('stores repository, revision and artifact as separate directory segments',async()=>{
  const root=fakeDirectory(),expected=new Uint8Array([1,2,3,4]);
  const verify=bytes=>{if(new Uint8Array(bytes).join(',')!==expected.join(','))throw new Error('integrity');};
  assert.equal(await readStoredModel(root,'org/model','abc123','onnx/model.onnx',verify),null);
  await saveStoredModel(root,'org/model','abc123','onnx/model.onnx',expected);
  assert.ok(root.entries.has('/org'));
  assert.ok(root.entries.get('/org').entries.has('/org/model'));
  assert.ok(root.entries.get('/org').entries.get('/org/model').entries.has('/org/model/abc123'));
  const restored=await readStoredModel(root,'org/model','abc123','onnx/model.onnx',verify);
  assert.deepEqual([...new Uint8Array(restored)],[1,2,3,4]);
});
test('rejects traversal and re-downloads a corrupt cached model',async()=>{
  const root=fakeDirectory();
  await assert.rejects(saveStoredModel(root,'org/model','abc123','../outside.onnx',new Uint8Array([1])),/Invalid model path/);
  await saveStoredModel(root,'org/model','abc123','onnx/model.onnx',new Uint8Array([0]));
  assert.equal(await readStoredModel(root,'org/model','abc123','onnx/model.onnx',()=>{throw new Error('integrity');}),null);
});
