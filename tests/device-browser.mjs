import { spawn } from 'node:child_process';
import { mkdir, writeFile, readdir } from 'node:fs/promises';
import { encodeWav } from '../src/audio.js';
import assert from 'node:assert/strict';
import { resolve } from 'node:path';
const root=resolve('.tmp');await mkdir(root,{recursive:true});
const wav=resolve(root,'fixture.wav');
await writeFile(wav,Buffer.from(encodeWav([Float32Array.from({length:24000},(_,i)=>.2*Math.sin(2*Math.PI*440*i/24000))],24000)));
const chrome=process.env.CHROME_PATH||'C:/Program Files/Google/Chrome/Application/chrome.exe';
const server=spawn(process.execPath,['node_modules/vite/bin/vite.js','preview','--host','127.0.0.1','--port','5185','--strictPort'],{stdio:'pipe',windowsHide:true});
const browser=spawn(chrome,['--headless=new','--disable-gpu','--no-first-run','--no-default-browser-check','--remote-debugging-port=0','--user-data-dir='+resolve(root,'chrome-device-profile'),'about:blank'],{stdio:['ignore','ignore','pipe'],windowsHide:true});
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
let ws;
try {
  let stderr='';browser.stderr.on('data',d=>stderr+=d);
  let endpoint;
  for(let i=0;i<100;i++){endpoint=stderr.match(/DevTools listening on ws:\/\/([^/]+)/)?.[1];if(endpoint)break;await sleep(100);}
  if(!endpoint)throw new Error('Chrome did not start: '+stderr.slice(-1000));
  for(let i=0;i<100;i++){try{if((await fetch('http://127.0.0.1:5185')).ok)break;}catch{}await sleep(100);}
  const target=await (await fetch('http://'+endpoint+'/json/new?http://127.0.0.1:5185',{method:'PUT'})).json();
  ws=new WebSocket(target.webSocketDebuggerUrl);
  await new Promise((r,j)=>{ws.onopen=r;ws.onerror=j;});
  let id=0;const pending=new Map(), errors=[];
  ws.onmessage=e=>{const m=JSON.parse(e.data);if(m.id){const p=pending.get(m.id);if(p){pending.delete(m.id);m.error?p.reject(m.error):p.resolve(m.result);}}else if(m.method==='Runtime.exceptionThrown')errors.push(m.params.exceptionDetails.text);};
  const call=(method,params={})=>new Promise((resolve,reject)=>{const n=++id;pending.set(n,{resolve,reject});ws.send(JSON.stringify({id:n,method,params}));});
  const evalJS=async expression=>{const r=await call('Runtime.evaluate',{expression,returnByValue:true,awaitPromise:true});if(r.exceptionDetails)throw new Error((r.exceptionDetails.exception?.description||r.exceptionDetails.text));return r.result.value;};
  await call('Runtime.enable');await call('Page.enable');
  await call('Storage.clearDataForOrigin',{origin:'http://127.0.0.1:5185',storageTypes:'local_storage'});await call('Page.reload');await sleep(700);
  for(let i=0;i<100;i++){if(await evalJS("!!document.querySelector('#generate')"))break;await sleep(100);}
  assert.equal(await evalJS("document.querySelector('h1').textContent"),'Producer tag studio');

  await call('Emulation.setEmulatedMedia',{features:[{name:'prefers-color-scheme',value:'dark'}]});
  await call('Page.addScriptToEvaluateOnNewDocument',{source: `
    Object.defineProperty(navigator,'platform',{value:'MacIntel',configurable:true});
    Object.defineProperty(navigator,'userAgentData',{value:undefined,configurable:true});
    Object.defineProperty(navigator,'deviceMemory',{value:8,configurable:true});
    Object.defineProperty(window,'showDirectoryPicker',{value:async()=>window.__mockGpuDirectory,configurable:true});
    Object.defineProperty(navigator,'gpu',{value:{requestAdapter:async()=>({limits:{maxBufferSize:268435456,maxStorageBufferBindingSize:134217728}})},configurable:true});
  `});
  await call('Page.reload');
  for(let i=0;i<100;i++){try{if(await evalJS("document.querySelector('#gpuStatus')?.textContent.includes('WebGPU selected')"))break;}catch{}await sleep(100);}
  assert.equal(await evalJS("document.documentElement.dataset.platform"),'apple');
  assert.equal(await evalJS("document.documentElement.dataset.theme"),'night');
  assert.equal(await evalJS("document.querySelector('#theme').value"),'system');
  await evalJS("delete window.showDirectoryPicker;document.querySelector('#generate').click()");
  assert.equal(await evalJS("document.querySelector('#consent p').textContent.includes('326 MB')"),true);
  assert.equal(await evalJS("document.querySelector('#accept').disabled"),true);
  assert.equal(await evalJS("document.querySelector('#chooseGpuFolderFromConsent').hidden"),false);
  assert.equal(await evalJS("document.querySelector('#chooseGpuFolderFromConsent').disabled"),true);
  assert.equal(await evalJS("document.querySelector('#chooseGpuFolderFromConsent').textContent"),'Folder picker unsupported in this browser');
  const workerFile=(await readdir('dist/assets')).find(name=>name.startsWith('inference.worker-'));
  await evalJS('window.__testWorkerUrl='+JSON.stringify('/assets/'+workerFile));
  const workerGuard=await evalJS("(async()=>await new Promise(resolve=>{const w=new Worker(window.__testWorkerUrl);w.onmessage=e=>{if(e.data.type==='error'){w.terminate();resolve(e.data.message.includes('Choose a WebGPU model folder'));}};w.postMessage({type:'generate',text:'test',voice:'af_heart',speed:1,backend:'webgpu'});setTimeout(()=>{w.terminate();resolve(false)},3000)}))()");
  assert.equal(workerGuard,true);
  assert.equal(await evalJS("document.querySelector('#gpuDownloadFolderStatus').textContent.includes('cannot select a local folder')"),true);
  await evalJS("document.querySelector('#decline').click();Object.defineProperty(window,'showDirectoryPicker',{value:async()=>window.__mockGpuDirectory,configurable:true});document.querySelector('#inferenceHardware').value='wasm';document.querySelector('#inferenceHardware').dispatchEvent(new Event('change'));document.querySelector('#generate').click()");
  assert.equal(await evalJS("document.querySelector('#consent p').textContent.includes('93 MB')"),true);
  await evalJS("document.querySelector('#decline').click();window.__mockGpuDirectory={name:'Momo GPU Models',queryPermission:async()=> 'granted'};document.querySelector('#chooseGpuFolder').click()");
  for(let i=0;i<100;i++){if(await evalJS("document.querySelector('#gpuFolderStatus').textContent.includes('Momo GPU Models')"))break;await sleep(50);}
  assert.equal(await evalJS("document.querySelector('#gpuFolderStatus').textContent.includes('Momo GPU Models')"),true);
  await evalJS("document.querySelector('#inferenceHardware').value='auto';document.querySelector('#inferenceHardware').dispatchEvent(new Event('change'));document.querySelector('[data-page=Studio]').click();document.querySelector('#generate').click()");
  assert.equal(await evalJS("document.querySelector('#accept').disabled"),false);
  assert.equal(await evalJS("document.querySelector('#gpuDownloadFolderStatus').textContent.includes('Momo GPU Models')"),true);
  await evalJS("document.querySelector('#decline').click()");
  await evalJS("document.querySelector('#clearGpuFolder').click()");
  assert.equal(await evalJS("document.querySelector('#gpuFolderStatus').textContent.includes('Existing files were not deleted')"),true);
  assert.deepEqual(errors,[]);
  console.log('Simulated Apple GPU, appearance, consent and selected-folder controls passed.');
} finally {if(ws)ws.close();browser.kill();server.kill();}
