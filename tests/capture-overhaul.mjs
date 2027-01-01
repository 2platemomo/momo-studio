import { spawn } from 'node:child_process';
import { mkdir, writeFile } from 'node:fs/promises';
import { encodeWav } from '../src/audio.js';
import { resolve } from 'node:path';
const root=resolve('.tmp');await mkdir(root,{recursive:true});
const wav=resolve(root,'fixture.wav');
await writeFile(wav,Buffer.from(encodeWav([Float32Array.from({length:24000},(_,i)=>.2*Math.sin(2*Math.PI*440*i/24000))],24000)));
const chrome=process.env.CHROME_PATH||'C:/Program Files/Google/Chrome/Application/chrome.exe';
const server=spawn(process.execPath,['node_modules/vite/bin/vite.js','preview','--host','127.0.0.1','--port','5185','--strictPort'],{stdio:'pipe',windowsHide:true});
const browser=spawn(chrome,['--headless=new','--use-angle=swiftshader','--enable-unsafe-swiftshader','--no-first-run','--no-default-browser-check','--remote-debugging-port=0','--user-data-dir='+resolve(root,'chrome-profile'),'about:blank'],{stdio:['ignore','ignore','pipe'],windowsHide:true});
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
  const metrics=[];
  for(const width of [320,390,768,1440,1920]){
    await call('Emulation.setDeviceMetricsOverride',{width,height:900,deviceScaleFactor:1,mobile:false});
    await sleep(150);
    const info=await evalJS("({mascotRemoved:document.querySelector('#mascot')===null,width:innerWidth,scrollWidth:document.documentElement.scrollWidth,navigation:performance.getEntriesByType('navigation').map(n=>({domContentLoaded:n.domContentLoadedEventEnd,load:n.loadEventEnd})),resources:performance.getEntriesByType('resource').map(r=>({name:new URL(r.name).pathname,duration:r.duration,transfer:r.transferSize}))})");
    if(info.scrollWidth>width)throw new Error('Horizontal overflow at ' + width + ' px');
    if(!info.mascotRemoved)throw new Error('Character remained in the interface');
    metrics.push(info);
    const shot=await call('Page.captureScreenshot',{format:'png'});
    await writeFile(resolve('docs','overhaul-'+width+'.png'),Buffer.from(shot.data,'base64'));
  }
  await call('Emulation.setDeviceMetricsOverride',{width:1440,height:900,deviceScaleFactor:1,mobile:false});
  await evalJS("document.querySelector('#composition').value='casting';document.querySelector('#composition').dispatchEvent(new Event('change'))");
  await sleep(250);
  let alt=await call('Page.captureScreenshot',{format:'png'});
  await writeFile(resolve('docs','composition-casting.png'),Buffer.from(alt.data,'base64'));
  await evalJS("document.querySelector('#theme').value='night';document.querySelector('#theme').dispatchEvent(new Event('change'))");
  await sleep(250);
  alt=await call('Page.captureScreenshot',{format:'png'});
  await writeFile(resolve('docs','composition-night.png'),Buffer.from(alt.data,'base64'));
  await evalJS("document.querySelector('#composition').value='editor';document.querySelector('#composition').dispatchEvent(new Event('change'));document.querySelector('#theme').value='pearl';document.querySelector('#theme').dispatchEvent(new Event('change'))");
  await writeFile(resolve('docs','overhaul-browser.json'),JSON.stringify({browser:'Headless Chrome',modelLoaded:false,graphics:"CSS glass forms without a mascot or animation scene",metrics},null,2));
  console.log('Baseline viewport captures saved. No model loaded.');
} finally {if(ws)ws.close();browser.kill();server.kill();}
