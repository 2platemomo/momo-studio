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
const browser=spawn(chrome,['--headless=new','--disable-gpu','--no-first-run','--no-default-browser-check','--remote-debugging-port=0','--user-data-dir='+resolve(root,'chrome-profile'),'about:blank'],{stdio:['ignore','ignore','pipe'],windowsHide:true});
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
  assert.equal(await evalJS("document.documentElement.dataset.theme"),'night');
  assert.equal(await evalJS("document.querySelector('.brand-logo').getAttribute('src')"),'/brand/momo-studio-logo-red-white.png');
  assert.equal(await evalJS("document.querySelector('#inspectorFields').parentElement.querySelector('h2').textContent"),'Voice & delivery');
  const workerUrl='/assets/'+(await readdir('dist/assets')).find(n=>n.startsWith('inference.worker-'));
  const workerCheck=await evalJS("(async()=>{return await new Promise((resolve,reject)=>{const w=new Worker("+JSON.stringify(workerUrl)+",{type:'module'});w.onmessage=e=>{w.terminate();resolve(e.data.type==='error')};w.onerror=e=>{w.terminate();reject(new Error(e.message))};w.postMessage({type:'invalid'})})})()");
  assert.equal(workerCheck,true);
  const vendorCheck=await evalJS("(async()=>{const code='import {KokoroTTS,env} from \"'+location.origin+'/vendor/kokoro-1.2.1.js\"; postMessage({ok:typeof KokoroTTS.from_pretrained===\"function\"});';const url=URL.createObjectURL(new Blob([code],{type:'text/javascript'}));return await new Promise((resolve,reject)=>{const w=new Worker(url,{type:'module'});w.onmessage=e=>{w.terminate();URL.revokeObjectURL(url);resolve(e.data.ok)};w.onerror=e=>{w.terminate();reject(new Error(e.message))};setTimeout(()=>{w.terminate();reject(new Error('Vendor import timeout'))},10000)})})()");
  assert.equal(vendorCheck,true);
  const wasmCheck=await evalJS("(async()=>{const r=await fetch('/runtime/ort-wasm-simd-threaded.jsep.wasm');return !!(await WebAssembly.compile(await r.arrayBuffer()))})()");
  assert.equal(wasmCheck,true);

  await evalJS("document.querySelector('#generate').click()");
  assert.equal(await evalJS("document.querySelector('#consent').open"),true);
  await evalJS("document.querySelector('#decline').click();document.querySelector('[data-page=Voices]').click()");
  assert.equal(await evalJS("!document.querySelector('#Voices').hidden"),true);
  await evalJS("document.querySelector('.choose').click()");
  const doc=await call('DOM.getDocument');
  const node=await call('DOM.querySelector',{nodeId:doc.root.nodeId,selector:'#upload'});
  await call('DOM.setFileInputFiles',{nodeId:node.nodeId,files:[wav]});
  for(let i=0;i<100;i++){if(await evalJS("!document.querySelector('#editor').hidden"))break;await sleep(100);}
  assert.equal(await evalJS("!document.querySelector('#editor').hidden"),true);
  assert.equal(await evalJS("document.querySelector('#previewTake').textContent"),'Play take');
  assert.equal(await evalJS("document.querySelector('#previewTake').tagName"),'BUTTON');
  assert.equal(await evalJS("document.querySelector('#wave').children.length"),180);
  await evalJS('document.querySelector("#previewTake").scrollIntoView({block:"center"})');
  const previewPoint=await evalJS("(()=>{const r=document.querySelector('#previewTake').getBoundingClientRect();return {x:r.x+r.width/2,y:r.y+r.height/2}})()");
  await call('Input.dispatchMouseEvent',{type:'mouseMoved',...previewPoint});
  await call('Input.dispatchMouseEvent',{type:'mousePressed',...previewPoint,button:'left',clickCount:1});
  await call('Input.dispatchMouseEvent',{type:'mouseReleased',...previewPoint,button:'left',clickCount:1});
  for(let i=0;i<50;i++){if(await evalJS("document.querySelector('#previewTake').textContent==='Pause preview'"))break;await sleep(50);}
  assert.equal(await evalJS("document.querySelector('#previewTake').textContent"),'Pause preview');
  const pausePoint=await evalJS("(()=>{const r=document.querySelector('#previewTake').getBoundingClientRect();return {x:r.x+r.width/2,y:r.y+r.height/2}})()");
  await call('Input.dispatchMouseEvent',{type:'mousePressed',...pausePoint,button:'left',clickCount:1});
  await call('Input.dispatchMouseEvent',{type:'mouseReleased',...pausePoint,button:'left',clickCount:1});
  assert.equal(await evalJS("document.querySelector('#previewTake').textContent"),'Play take');
  await call('Emulation.setDeviceMetricsOverride',{width:1440,height:1000,deviceScaleFactor:1,mobile:false});
  const takeShot=await call('Page.captureScreenshot',{format:'png'});
  await writeFile(resolve('docs','preview-control.png'),Buffer.from(takeShot.data,'base64'));
  await evalJS("document.querySelector('#preset').value='Trap';document.querySelector('#preset').dispatchEvent(new Event('change'));document.querySelector('#apply').click()");
  for(let i=0;i<100;i++){if(await evalJS("document.querySelector('#editStatus').textContent==='Effects applied.'"))break;await sleep(100);}
  assert.equal(await evalJS("document.querySelector('#editStatus').textContent"),'Effects applied.');
  await evalJS("(()=>{for(const [key,value] of Object.entries({reverb:.2,reverse:1,telephone:1,deess:.4,compression:.4,stutter:.5,pitch:2,double:.2})){const el=document.querySelector('#fx-'+key);el.value=value;el.dispatchEvent(new Event('input'));}document.querySelector('#editStatus').textContent='';document.querySelector('#apply').click()})()");
  for(let i=0;i<100;i++){if(await evalJS("document.querySelector('#editStatus').textContent==='Effects applied.'"))break;await sleep(100);}
  assert.equal(await evalJS("document.querySelector('#editStatus').textContent"),'Effects applied.');
  const exports=await evalJS("(async()=>{const original=HTMLAnchorElement.prototype.click,create=URL.createObjectURL,files=[],captured=new Map();URL.createObjectURL=function(b){const u=create.call(URL,b);captured.set(u,b);return u;};HTMLAnchorElement.prototype.click=function(){files.push(captured.get(this.href).arrayBuffer().then(b=>({name:this.download,size:b.byteLength,magic:String.fromCharCode(...new Uint8Array(b,0,4))})));};try{document.querySelector('#bits').value='24';document.querySelector('#export').click();for(let i=0;i<100&&!files.length;i++)await new Promise(r=>setTimeout(r,50));document.querySelector('#zipExport').click();for(let i=0;i<100&&files.length<2;i++)await new Promise(r=>setTimeout(r,50));return await Promise.all(files);}finally{HTMLAnchorElement.prototype.click=original;URL.createObjectURL=create;}})()");
  assert.equal(exports[0].magic,'RIFF');assert.equal(exports[1].magic,'PK\u0003\u0004');
  await evalJS("document.querySelector('#save').click()");
  for(let i=0;i<100;i++){if(await evalJS("document.querySelector('#editStatus').textContent==='Saved to local library.'"))break;await sleep(100);}
  await evalJS("document.querySelector('[data-page=Library]').click()");
  for(let i=0;i<100;i++){if(await evalJS("document.querySelectorAll('.libraryitem').length===1"))break;await sleep(100);}
  assert.equal(await evalJS("document.querySelectorAll('.libraryitem').length"),1);
  await evalJS("document.querySelector('.libraryitem .quiet').click()");
  await evalJS("document.querySelector('[data-page=Studio]').click()");
  await call('Emulation.setDeviceMetricsOverride',{width:1440,height:1000,deviceScaleFactor:1,mobile:false});
  await call('Page.reload');
  for(let i=0;i<100;i++){try{if(await evalJS("!!document.querySelector('#generate') && document.querySelector('#status').textContent===''"))break;}catch{}await sleep(100);}
  const shot=await call('Page.captureScreenshot',{format:'png'});
  await writeFile(resolve(root,'studio-desktop.png'),Buffer.from(shot.data,'base64'));
  await call('Emulation.setDeviceMetricsOverride',{width:375,height:812,deviceScaleFactor:1,mobile:false});
  assert.equal(await evalJS("document.documentElement.scrollWidth<=window.innerWidth"),true);
  assert.deepEqual(errors,[]);
  console.log('Browser checks passed: consent, navigation, import, waveform, effects, library, mobile width. Screenshot: .tmp/studio-desktop.png');
} finally {if(ws)ws.close();browser.kill();server.kill();}
