import { spawn } from 'node:child_process';
import { mkdir, writeFile } from 'node:fs/promises';
import { encodeWav } from '../src/audio.js';
import assert from 'node:assert/strict';
import { resolve } from 'node:path';
const root=resolve('.tmp');await mkdir(root,{recursive:true});
const wav=resolve(root,'fixture.wav');
await writeFile(wav,Buffer.from(encodeWav([Float32Array.from({length:24000},(_,i)=>.2*Math.sin(2*Math.PI*440*i/24000))],24000)));
const chrome=process.env.CHROME_PATH||'C:/Program Files/Google/Chrome/Application/chrome.exe';
const {createGateway}=await import('../server/gateway.js');
const jobsSeen=[];const token='a'.repeat(32),mockAudio=Buffer.from(encodeWav([Float32Array.from({length:24000},(_,i)=>.15*Math.sin(i*.1))],24000));
const gateway=createGateway({principals:[{id:'test',token}],origin:'http://127.0.0.1:5185',modes:['actor','design','clone'],maxJobs:10,provider:async input=>{jobsSeen.push(input);if(input.mode==='clone'&&!input.reference)throw Error('Missing reference');return mockAudio;}});
await new Promise(r=>gateway.listen(0,'127.0.0.1',r));
const server=spawn(process.execPath,['node_modules/vite/bin/vite.js','--host','127.0.0.1','--port','5185','--strictPort','--bypass-lock'],{stdio:'pipe',windowsHide:true,env:{...process.env,MOMO_GATEWAY_PORT:String(gateway.address().port),MOMO_TEST_VITE:1}});
const browser=spawn(chrome,['--headless=new','--disable-extensions','--disable-background-networking','--disable-gpu','--no-first-run','--no-default-browser-check','--remote-debugging-port=0','--user-data-dir='+resolve(root,'chrome-remote-profile'),'about:blank'],{stdio:['ignore','ignore','pipe'],windowsHide:true});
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
  for(let i=0;i<100;i++){if(await evalJS("!!document.querySelector('#generate')"))break;await sleep(100);}
  assert.equal(await evalJS("document.querySelector('h1').textContent"),'Producer tag studio');
  await evalJS("document.querySelector('[data-page=Settings]').click();document.querySelector('#gatewayToken').value='aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa';document.querySelector('#connectGateway').click()");
  for(let i=0;i<100;i++){if(await evalJS("document.querySelector('#gatewayStatus').textContent.startsWith('Connected')"))break;await sleep(100);}
  assert.equal(await evalJS("document.querySelector('#gatewayStatus').textContent.startsWith('Connected')"),true);
  await evalJS("document.querySelector('[data-page=Studio]').click();document.querySelector('[data-mode=actor]').click();document.querySelector('#styleDirection').value='Tsundere Snap';document.querySelector('#styleDirection').dispatchEvent(new Event('change'));document.querySelector('#tag').setSelectionRange(6,6);document.querySelector('#splitPhrase').click();document.querySelector('#generate').click()");
  assert.equal(await evalJS("document.querySelector('#remoteConsent').open"),true);
  await evalJS("document.querySelector('#remoteAccept').click()");
  for(let i=0;i<100;i++){if(await evalJS("document.querySelector('#status').textContent.includes('Remote generation complete')"))break;await sleep(100);}
  assert.equal(await evalJS("document.querySelector('#status').textContent.includes('Remote generation complete')"),true);
  await evalJS("document.querySelector('[data-mode=design]').click();document.querySelector('#generate').click();document.querySelector('#remoteAccept').click()");
  for(let i=0;i<100;i++){if(await evalJS("document.querySelectorAll('#takeList button').length===2"))break;await sleep(100);}
  assert.equal(await evalJS("document.querySelectorAll('#takeList button').length"),2);
  await evalJS("document.querySelector('[data-mode=clone]').click()");
  const doc=await call('DOM.getDocument'),node=await call('DOM.querySelector',{nodeId:doc.root.nodeId,selector:'#reference'});
  await call('DOM.setFileInputFiles',{nodeId:node.nodeId,files:[wav]});
  await evalJS("document.querySelector('#transcript').value='Test tone';document.querySelector('#rights').checked=true;document.querySelector('#generate').click();document.querySelector('#remoteAccept').click()");
  for(let i=0;i<100;i++){if(await evalJS("document.querySelectorAll('#takeList button').length===3"))break;await sleep(100);}
  assert.equal(await evalJS("document.querySelectorAll('#takeList button').length"),3);
  assert.deepEqual(jobsSeen.slice(0,2).map(j=>j.text),['Damn,','RENAR made this?']);
  assert.deepEqual(errors,[]);
  console.log('Mock gateway browser contract passed for actor, design and consented clone. No real model tested.');
} finally {if(ws)ws.close();browser.kill();server.kill();await new Promise(r=>gateway.close(r));}
