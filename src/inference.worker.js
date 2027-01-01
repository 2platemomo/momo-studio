import { model, voices } from './registry.js';
import { readStoredModel, saveStoredModel } from './model-storage.js';
const nativeFetch = self.fetch.bind(self);
Object.defineProperty(self, 'caches', { value: { open: async () => ({ match: async () => undefined, put: async () => {} }) }, configurable: true });
let engine,engineBackend,modelDirectoryHandle;
async function verify(bytes, spec) {
  if (bytes.byteLength !== spec[0]) throw new Error('Artifact size mismatch');
  const [kind, expected] = spec[1].split(':');
  let input = bytes;
  if (kind === 'git') {
    const header = new TextEncoder().encode('blob ' + bytes.byteLength + '\0');
    input = new Uint8Array(header.length + bytes.byteLength);
    input.set(header); input.set(new Uint8Array(bytes), header.length);
  }
  const digest = await crypto.subtle.digest(kind === 'git' ? 'SHA-1' : 'SHA-256', input);
  const actual = Array.from(new Uint8Array(digest), x => x.toString(16).padStart(2,'0')).join('');
  if (actual !== expected) throw new Error('Artifact integrity check failed');
}
self.fetch = async (resource, options) => {
  const url = new URL(typeof resource === 'string' ? resource : resource.url || resource, self.location.href);
  if (url.origin === self.location.origin) return nativeFetch(resource, options);
  if (url.hostname !== 'huggingface.co') throw new Error('Unexpected network destination');
  const prefix = '/' + model.id + '/resolve/';
  if (!url.pathname.startsWith(prefix)) throw new Error('Unexpected model path');
  const parts = url.pathname.slice(prefix.length).split('/');
  parts.shift();
  const path = parts.join('/');
  const spec = model.files[path];
  if (!spec) throw new Error('Unapproved model artifact: ' + path);
  const target = 'https://huggingface.co/' + model.id + '/resolve/' + model.revision + '/' + path;
  const saved=await readStoredModel(modelDirectoryHandle,model.id,model.revision,path,bytes=>verify(bytes,spec));
  if(saved)return new Response(saved,{status:200,headers:{'Content-Length':String(saved.byteLength)}});
  const response = await nativeFetch(target, { signal: options?.signal, credentials:'omit', cache:'no-store' });
  if (!response.ok) throw new Error('Model download failed (' + response.status + ')');
  const reader = response.body.getReader();
  const chunks = []; let size = 0;
  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    size += value.byteLength;
    if (size > spec[0]) { await reader.cancel(); throw new Error('Artifact exceeds expected size'); }
    chunks.push(value);
    self.postMessage({ type:'progress', path, size, total:spec[0] });
  }
  const bytes = new Uint8Array(size); let offset = 0;
  for (const chunk of chunks) { bytes.set(chunk, offset); offset += chunk.length; }
  await verify(bytes.buffer, spec);
  if(modelDirectoryHandle)await saveStoredModel(modelDirectoryHandle,model.id,model.revision,path,bytes);
  return new Response(bytes, { status:200, headers:{ 'Content-Length':String(size) } });
};
self.onmessage = async ({data}) => {
  try {
    if (data.type !== 'generate' || !voices.some(v => v.id === data.voice) || typeof data.text !== 'string' || !data.text.trim() || data.text.length > 180) throw new Error('Invalid generation request');
    const backend=data.backend||'wasm';
    if(!['wasm','webgpu'].includes(backend)||engineBackend&&engineBackend!==backend)throw new Error('Invalid inference backend');
    if(backend==='webgpu'&&!data.modelDirectory)throw new Error('Choose a WebGPU model folder before downloading.');
    if(backend==='webgpu')modelDirectoryHandle=data.modelDirectory;else modelDirectoryHandle=null;
    if (!engine) {
      const { KokoroTTS, env } = await import(/* @vite-ignore */ (self.location.origin + '/vendor/kokoro-1.2.1.js'));
      env.wasmPaths = self.location.origin + '/runtime/';
      engine = await KokoroTTS.from_pretrained(model.id, { dtype:backend==='webgpu'?'fp32':'q8', device:backend });
      engineBackend=backend;
    }
    self.postMessage({type:'generating'});
    const audio = await engine.generate(data.text, { voice:data.voice, speed:Math.max(0.7,Math.min(1.3,Number(data.speed)||1)) });
    const samples = new Float32Array(audio.audio);
    if (!samples.length || samples.length / audio.sampling_rate > 60 || !Number.isFinite(audio.sampling_rate)) throw new Error('Invalid audio output');
    let peak = 0;
    for (const sample of samples) { if (!Number.isFinite(sample)) throw new Error('Non-finite audio output'); peak = Math.max(peak, Math.abs(sample)); }
    if (peak < 0.0001) throw new Error('Silent audio output');
    self.postMessage({type:'result', samples, sampleRate:audio.sampling_rate}, [samples.buffer]);
  } catch (error) { self.postMessage({type:'error', message:String(error?.message || error)}); }
};