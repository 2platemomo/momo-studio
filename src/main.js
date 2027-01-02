import './style.css';
import './studio.css';
import { initPlatform, chooseModelDirectory } from './device-profile.js';
import { initAppearance } from './appearance.js';
import { initCasting } from './casting-ui.js';
import { makeZip } from './zip.js';
import { remoteGenerate } from './remote.js';
import { enhanceStudio } from './studio-layout.js';
import { voices } from './registry.js';
import { presets, clamp, peaks, renderAudio, bufferWav, resample } from './audio.js';
import { library } from './library.js';
const icons={
  Studio:'<path d="M3 12h3l2-7 4 14 3-11 2 4h4"/>',
  Voices:'<rect x="9" y="3" width="6" height="12" rx="3"/><path d="M5 11a7 7 0 0 0 14 0M12 18v3m-4 0h8"/>',
  Library:'<path d="M4 5v14m4-14v14m4-14 5 14m0-15 4 13"/>',
  Settings:'<path d="M4 7h16M4 17h16"/><circle cx="9" cy="7" r="3" fill="#f0ece4"/><circle cx="15" cy="17" r="3" fill="#f0ece4"/>'
};
const art='<svg class="art" viewBox="0 0 300 190" preserveAspectRatio="xMidYMid slice" aria-hidden="true">'+Array.from({length:32},(_,i)=>{
  const y=15+i*5.1;
  const points=Array.from({length:100},(_,j)=>{
    const x=j*3, envelope=Math.sin(Math.PI*j/99);
    return (j?'L':'M')+x.toFixed(1)+' '+(y+Math.sin(j*.095+i*.11)*36*envelope+Math.sin(j*.18+i*.04)*9*envelope).toFixed(1);
  }).join(' ');
  return '<path d="'+points+'" fill="none" stroke="#b74637" stroke-width="1.1" opacity=".62"/>';
}).join('')+'</svg>';
const app=document.querySelector('#app');
app.innerHTML='<div class="shell"><aside><div class="brand"><img class="brand-logo" src="/brand/momo-studio-logo-red-white.png" alt="MOMO Studio"></div><div><div class="nav-label">Workspace</div><nav aria-label="Workspace">'+Object.keys(icons).map(n=>'<button class="navbtn" data-page="'+n+'"><svg viewBox="0 0 24 24" aria-hidden="true">'+icons[n]+'</svg>'+n+'</button>').join('')+'</nav></div><div class="sidefoot"><strong>Producer workspace</strong>No account &middot; audio stays here</div></aside><main><div class="top"><span class="crumb">Workspace / <strong id="crumb">Studio</strong></span><span class="badge"><span class="dot"></span> Local processing</span></div><section id="Studio"><div class="hero">'+art+'<div class="hero-copy"><div class="eyebrow">Producer workspace</div><h1>Give your sound<br>a signature.</h1><p>Create a producer tag, shape its tone, and export your take.</p></div></div><div class="card"><div class="sectionhead"><h2>Voice generator</h2><span class="step">01 / CREATE</span></div><p class="sub">Choose a workflow and write the words you want spoken.</p><div class="modes" id="modes"><button class="mode selected" data-mode="quick"><strong>Quick Tag</strong><small>Preset voice</small></button><button class="mode" data-mode="actor"><strong>Voice FX</strong><small>Voice + tone shaping</small></button><button class="mode" disabled title="Requires a validated voice design engine"><strong>Voice Design</strong><small>Unavailable</small></button><button class="mode" disabled title="Requires a validated cloning engine"><strong>Voice Clone</strong><small>Unavailable</small></button></div><div class="field"><label for="tag">Tag text</label><textarea id="tag" maxlength="180">Damn, RENAR made this?</textarea><div class="counter" id="count"></div></div><div class="row"><div class="field"><label for="voice">Voice</label><select id="voice">'+voices.map(v=>'<option value="'+v.id+'">'+v.name+' · '+v.accent+'</option>').join('')+'</select></div><div class="field"><label for="speed">Pace</label><select id="speed"><option value=".8">Relaxed</option><option value="1" selected>Natural</option><option value="1.2">Fast</option></select></div><div class="field"><label for="takes">Takes</label><select id="takes"><option>1</option><option>2</option><option>3</option><option>4</option></select></div></div><div id="actorControls" hidden class="field"><label for="tone">Audio processing</label><select id="tone"><option>Bright</option><option>Dark</option><option>Clean</option><option>Rage</option><option>Luxury</option></select><span class="notice">Tone uses audio effects. Kokoro does not provide instructed emotional acting.</span></div><div class="actions"><button class="primary" id="generate">Generate tag</button><button class="secondary" id="cancel" hidden>Cancel</button></div><div id="status" class="status" role="status" aria-live="polite"></div><progress id="progress" class="progress" hidden></progress></div><div class="card"><div class="sectionhead"><h2>Take desk</h2><span class="step">02 / EDIT</span></div><div class="actions"><label class="secondary" for="upload">Import audio</label><input id="upload" type="file" accept="audio/*" hidden><span class="notice">WAV, MP3 or supported audio · max 20 MB</span></div><div id="takeList" class="empty" style="margin-top:14px">Generate a tag or import audio to start editing.</div><div id="editor" hidden><div class="wave" id="wave" role="img" aria-label="Audio waveform"></div><div class="actions"><button class="primary" id="previewTake" type="button">Play take</button></div><div class="actions"><button class="secondary" id="dry">Play dry</button><button class="secondary" id="play">Play processed</button><button class="quiet" id="stop">Stop</button></div><details open style="margin-top:20px"><summary>Effects & trim</summary><div class="field" style="margin-top:14px"><label for="preset">Studio preset</label><select id="preset">'+Object.keys(presets).map(p=>'<option>'+p+'</option>').join('')+'</select></div><div class="effects" id="effects"></div><div class="row" style="margin-top:14px"><div class="field"><label for="bpm">Tempo (BPM)</label><input id="bpm" type="number" min="40" max="240" value="120"></div><div class="field"><label for="sync">Sync delay</label><select id="sync"><option value="">Free timing</option><option value="1">Quarter note</option><option value=".5">Eighth note</option><option value=".25">Sixteenth note</option></select></div></div><div class="grid2"><div class="field"><label for="start">Start (seconds)</label><input id="start" type="number" min="0" step=".01" value="0"></div><div class="field"><label for="end">End (seconds)</label><input id="end" type="number" min=".01" step=".01"></div></div><div class="actions"><button class="secondary" id="apply">Apply effects</button><button class="quiet" id="reset">Reset</button><button class="quiet" id="undo">Undo</button></div></details><div class="row" style="margin-top:18px"><div class="field"><label for="rate">Export rate</label><select id="rate"><option value="native">Native</option><option value="44100">44.1 kHz</option><option value="48000">48 kHz</option></select></div><div class="field"><label for="bits">Bit depth</label><select id="bits"><option>16</option><option>24</option></select></div></div><div class="actions"><button class="primary" id="export">Export WAV</button><button class="secondary" id="save">Save to library</button></div><div id="editStatus" class="status" role="status"></div></div></div></section><section id="Voices" hidden><h1 class="page-title">Voice collection</h1><div class="card"><h2>Kokoro presets</h2><p class="sub">English preset voices. Select one to return to the generator.</p><div class="voicegrid">'+voices.map(v=>'<div class="voicecard"><strong>'+v.name+'</strong><p>'+v.accent+' · '+v.description+'</p><button class="secondary choose" data-voice="'+v.id+'">Use voice</button></div>').join('')+'</div></div><div class="card"><h2>Voice design & cloning</h2><p class="sub">These modes require a validated design or reference-cloning engine. They are currently unavailable. No recordings are uploaded.</p></div></section><section id="Library" hidden><h1 class="page-title">Local library</h1><div class="card"><h2>Saved takes</h2><p class="sub">WAV files saved on this browser only. Saving is optional.</p><div id="libraryList"></div><button class="secondary" id="clearLibrary">Delete all saved takes</button></div></section><section id="Settings" hidden><h1 class="page-title">Settings</h1><div class="card"><h2>Privacy & runtime</h2><p class="sub">Generation runs on your device. The first generation downloads a pinned 92.4 MB model and a 0.52 MB voice from Hugging Face. Text and audio stay in this browser. Model bytes are held for the current session.</p><p class="sub">The browser may cache runtime assets. Saved takes remain in IndexedDB until deleted.</p><button id="release" class="secondary">Release model memory</button><div id="settingsStatus" class="status" role="status"></div></div></section></main></div><dialog id="consent"><h2>Load local voice model?</h2><p class="sub">Your browser will fetch approximately 93 MB from Hugging Face to generate speech on this device. No text or audio is sent. The model stays in memory for this session.</p><button id="chooseGpuFolderFromConsent" class="secondary" type="button" hidden>Choose WebGPU download folder</button><p id="gpuDownloadFolderStatus" class="notice" role="status" hidden></p><div class="actions"><button class="primary" id="accept">Download & generate</button><button class="secondary" id="decline">Cancel</button></div></dialog>';
enhanceStudio();
const $=id=>document.getElementById(id);
let localBackend='wasm';
/** @type {FileSystemDirectoryHandle & {queryPermission:(descriptor:{mode:'read'|'readwrite'})=>Promise<PermissionState>}|null} */
let modelDirectoryHandle=null;
let page='Studio', mode='quick', worker=null, ready=false, busy=false, pending=null, context=null, player=null, selected=-1, takes=[], processed=null, settings={...presets.Clean}, history=[], dirty=false;
const ctx=()=>context||(context=new AudioContext());
function pageTo(name){
  page=name;
  $('transport').hidden=selected<0||name!=='Studio';
  for(const n of Object.keys(icons)){ $(n).hidden=n!==name; const b=document.querySelector('[data-page="'+n+'"]');b.classList.toggle('active',n===name);if(n===name)b.setAttribute('aria-current','page');else b.removeAttribute('aria-current'); }
  $('crumb').textContent=name;
  if(name==='Library') refreshLibrary();
}
document.querySelectorAll('[data-page]').forEach(b=>b.onclick=()=>pageTo(b.dataset.page));
document.querySelectorAll('.choose').forEach(b=>b.onclick=()=>{$('voice').value=b.dataset.voice;pageTo('Studio');});
document.querySelectorAll('[data-mode]').forEach(b=>b.onclick=()=>{
  if(b.disabled)return; mode=b.dataset.mode;
  document.querySelectorAll('[data-mode]').forEach(x=>{x.classList.toggle('selected',x===b);x.setAttribute('aria-pressed',String(x===b));});
  $('actorControls').hidden=mode!=='actor';casting.refresh();
});
function count(){ $('count').textContent=$('tag').value.length+' / 180'; }
$('tag').oninput=count;count();pageTo('Studio');
function setBusy(v){busy=v;$('generate').disabled=v;$('cancel').hidden=!v;$('progress').hidden=!v;}
function release(){if(worker)worker.terminate();worker=null;ready=false;if(pending){pending.reject(new Error('Generation cancelled'));pending=null;}}
function makeWorker(){
  if(worker)return;
  worker=new Worker(new URL('./inference.worker.js',import.meta.url),{type:'module'});
  worker.onmessage=({data})=>{
    if(data.type==='progress'){$('status').textContent='Loading '+data.path+' · '+Math.round(data.size/data.total*100)+'%';$('progress').max=data.total;$('progress').value=data.size;}
    if(data.type==='generating'){$('status').textContent='Generating speech…';$('progress').removeAttribute('value');ready=true;}
    if(data.type==='result' && pending){const p=pending;pending=null;p.resolve(data);}
    if(data.type==='error' && pending){const p=pending;pending=null;p.reject(new Error(data.message));}
  };
  worker.onerror=e=>{if(pending){pending.reject(new Error(e.message||'Worker failed'));pending=null;}release();};
}
function generateOne(text,voice,speed){
  makeWorker();return new Promise((resolve,reject)=>{pending={resolve,reject};worker.postMessage({type:'generate',text,voice,speed,backend:localBackend,modelDirectory:localBackend==='webgpu'?modelDirectoryHandle:null});});
}
async function generate(){
  if(busy)return;
  const text=$('tag').value.trim(),voice=$('voice').value,speed=Number($('speed').value),n=Number($('takes').value);
  if(!text){$('status').textContent='Enter tag text first.';return;}
  const tone=mode==='actor'?$('tone').value:'Clean';
  const started=performance.now();let seconds=0;
  setBusy(true);$('progress').removeAttribute('value');
  try{
    if(localBackend==='webgpu'&&!modelDirectoryHandle)throw new Error('Choose a WebGPU model folder before downloading.');
    if(localBackend==='webgpu'&&modelDirectoryHandle&&await modelDirectoryHandle.queryPermission({mode:'readwrite'})!=='granted')throw new Error('WebGPU folder write permission is required. Re-select it in Settings.');
    for(let i=0;i<n;i++){
      const result=await generateOne(text,voice,clamp(speed+(i?((i%2?1:-1)*Math.ceil(i/2)*.05):0),.7,1.3));
      seconds+=result.samples.length/result.sampleRate;
      const b=ctx().createBuffer(1,result.samples.length,result.sampleRate);b.copyToChannel(result.samples,0);
      if(tone!=='Clean') { const shaped=await renderAudio(b,presets[tone]); addTake(shaped,text+' · '+(i+1)); }
      else addTake(b,text+' · '+(i+1));
    }

    const elapsed=(performance.now()-started)/1000;
    $('status').textContent='Generation complete · '+elapsed.toFixed(2)+' s elapsed · '+seconds.toFixed(2)+' s audio · RTF '+(elapsed/seconds).toFixed(2);
  }catch(e){$('status').textContent=e.message;if(localBackend==='webgpu'){$('gpuRetry').hidden=false;$('status').textContent='GPU generation failed: '+e.message+' Retry with CPU / WASM.';}release();}
  finally{busy=false;$('generate').disabled=false;$('cancel').hidden=true;$('progress').hidden=true;}
}
let consentAction=null,remoteCancelled=false;
$('generate').onclick=()=>{if(casting.shouldUse()){casting.request();return;}consentAction=generate;if(! $('tag').value.trim()){$('status').textContent='Enter tag text first.';return;}if(ready)generate();else showLocalConsent();};
$('accept').onclick=()=>{$('consent').close();(consentAction||generate)();};
$('decline').onclick=()=>$('consent').close();
$('cancel').onclick=()=>{remoteCancelled=true;release();casting.cancel();};
$('release').onclick=()=>{if(busy){$('settingsStatus').textContent='Cancel generation first.';return;}release();$('settingsStatus').textContent='Model memory released.';};
let playingBuffer=null,playerGain=null,playStart=0,playOffset=0,playFrame=0,compareIndex=-1,redoHistory=[];
function clockText(t){return Math.floor(t/60)+':'+String(Math.floor(t%60)).padStart(2,'0');}
function updateTransport(){
  if(!player||!playingBuffer)return;
  const t=Math.min(playingBuffer.duration,playOffset+ctx().currentTime-playStart);
  $('seek').value=t;$('timeReadout').textContent=clockText(t)+' / '+clockText(playingBuffer.duration);
  playFrame=requestAnimationFrame(updateTransport);
}
function stop(){
  cancelAnimationFrame(playFrame);
  const previewButton=document.querySelector('#previewTake');if(previewButton)previewButton.textContent='Play take';
  if(player){const p=player;player=null;p.onended=null;try{p.stop();}catch{}p.disconnect();}
  if(playerGain){playerGain.disconnect();playerGain=null;}
  if($('seek')){$('seek').value=0;$('timeReadout').textContent='0:00';}
}
async function playBuffer(buffer,offset=0,match=false){
  if(!buffer)return;stop();await ctx().resume();playingBuffer=buffer;playOffset=Math.min(offset,Math.max(0,buffer.duration-.01));
  const p=ctx().createBufferSource();player=p;p.buffer=buffer;playerGain=ctx().createGain();
  if(match){const d=buffer.getChannelData(0);let sum=0,peak=0,n=0;for(let i=0;i<d.length;i+=8){sum+=d[i]*d[i];peak=Math.max(peak,Math.abs(d[i]));n++;}playerGain.gain.value=Math.min(1.5,.126/Math.max(1e-5,Math.sqrt(sum/n)),.95/Math.max(1e-5,peak));}
  p.connect(playerGain).connect(ctx().destination);
  $('seek').max=buffer.duration;playStart=ctx().currentTime;
  p.onended=()=>{if(player===p)stop();};p.start(0,playOffset);updateTransport();
}
$('seek').onchange=()=>{if(player&&playingBuffer)playBuffer(playingBuffer,Number($('seek').value));};
$('seek').oninput=()=>{$('timeReadout').textContent=clockText(Number($('seek').value));};
$('compare').onclick=()=>{
  if(takes.length<2){$('editStatus').textContent='Add a second take to compare.';return;}
  if(compareIndex<0||compareIndex===selected)compareIndex=(selected+1)%takes.length;
  const next=compareIndex;compareIndex=selected;selectTake(next);playBuffer(processed,0,true);
};
$('stop').onclick=stop;
function addTake(buffer,label,original=buffer){
  takes.push({buffer,original,label:String(label).slice(0,180)});
  if(takes.length>12){takes.shift();}
  selectTake(takes.length-1);
}
function selectTake(i){
  stop();selected=i;processed=takes[i].buffer;history=[];redoHistory=[];dirty=false;
  $('transport').hidden=page!=='Studio';$('transportName').textContent=takes[i].label;
  settings={...presets.Clean};$('preset').value='Clean';drawEffects();
  $('start').value='0';$('end').value=processed.duration.toFixed(2);$('editor').hidden=false;$('editStatus').textContent='';
  drawTakes();drawWave(processed);
}
function drawTakes(){
  const list=$('takeList');list.className='';list.replaceChildren();
  takes.forEach((t,i)=>{
    const b=document.createElement('button');b.className='pill'+(i===selected?' selected':'');b.textContent='Take '+(i+1)+' · '+t.label;b.style.margin='3px';b.onclick=()=>selectTake(i);list.append(b);
  });
}
function drawWave(b){
  $('seek').max=b.duration;$('seek').value=0;$('timeReadout').textContent='0:00 / '+clockText(b.duration);
  let peak=0,sum=0,n=0;for(let c=0;c<b.numberOfChannels;c++){const data=b.getChannelData(c);for(let i=0;i<data.length;i+=8){peak=Math.max(peak,Math.abs(data[i]));sum+=data[i]*data[i];n++;}}
  const meter=$('meterReadout');if(meter)meter.textContent='Peak '+(20*Math.log10(Math.max(peak,1e-6))).toFixed(1)+' dBFS · RMS '+(20*Math.log10(Math.max(Math.sqrt(sum/n),1e-6))).toFixed(1)+' dBFS';
  $('wave').replaceChildren(...peaks(b).map(v=>{const el=document.createElement('i');el.style.height=Math.max(2,Math.min(100,v*100))+'%';return el;}));
}
$('upload').onchange=async e=>{
  const f=e.target.files[0];e.target.value='';if(!f)return;
  if(f.size>20*1024*1024){$('status').textContent='Audio must be 20 MB or smaller.';return;}
  try{const b=await ctx().decodeAudioData(await f.arrayBuffer());if(b.duration>60||b.numberOfChannels>2)throw new Error('Use mono or stereo audio up to 60 seconds.');addTake(b,f.name);$('status').textContent='Audio imported.';}
  catch(err){$('status').textContent='Import failed: '+err.message;}
};
const controls=[['gain','Gain',-18,6,1],['low','Low EQ',-12,12,1],['high','High EQ',-12,12,1],['drive','Saturation',0,1,.05],['delay','Delay (s)',0,2,.01],['mix','Delay wet',0,.5,.01],['compression','Compression',0,1,.05],['deess','De-esser',0,1,.05],['reverb','Reverb',0,.5,.01],['reverse','Reverse reverb',0,1,1],['telephone','Telephone',0,1,1],['stutter','Stutter',0,1,.05],['pitch','Pitch / speed (semitones)',-4,4,1],['double','Stereo doubling',0,.4,.01],['fadeIn','Fade in (ms)',0,500,1],['fadeOut','Fade out (ms)',0,500,1],['wet','Effects wet',0,1,.05]];
function drawEffects(){
  $('effects').replaceChildren();
  for(const [key,label,min,max,step] of controls){
    const box=document.createElement('div');box.className='effect';
    const l=document.createElement('label');l.htmlFor='fx-'+key;l.textContent=label;
    const value=document.createElement('span');value.textContent=settings[key]||0;l.append(value);
    const input=document.createElement('input');input.id='fx-'+key;input.type='range';input.min=min;input.max=max;input.step=step;input.value=settings[key]||0;
    input.oninput=()=>{settings[key]=Number(input.value);value.textContent=input.value;dirty=true;};
    box.append(l,input);$('effects').append(box);
  }
}
$('preset').onchange=()=>{settings={...presets[$('preset').value]};dirty=true;drawEffects();};
$('reset').onclick=()=>{settings={...presets.Clean};$('preset').value='Clean';$('start').value=0;if(selected>=0)$('end').value=takes[selected].original.duration.toFixed(2);dirty=true;drawEffects();};
$('undo').onclick=()=>{if(!history.length){$('editStatus').textContent='No previous render.';return;}redoHistory.push(processed);processed=history.pop();drawWave(processed);$('editStatus').textContent='Previous render restored.';dirty=false;};
$('redo').onclick=()=>{if(!redoHistory.length){$('editStatus').textContent='No render to redo.';return;}history.push(processed);processed=redoHistory.pop();drawWave(processed);dirty=false;$('editStatus').textContent='Render restored.';};
$('sync').onchange=()=>{const bpm=clamp(Number($('bpm').value),40,240);if($('sync').value){settings.delay=60/bpm*Number($('sync').value);if(!settings.mix)settings.mix=.15;dirty=true;drawEffects();}};
$('bpm').onchange=()=>$('sync').onchange();
for(const id of ['start','end']) $(id).oninput=()=>{dirty=true;};
$('apply').onclick=async()=>{
  if(selected<0)return;
  const source=takes[selected].original,start=Number($('start').value),end=Number($('end').value);
  if(!Number.isFinite(start)||!Number.isFinite(end)||start<0||end>source.duration+.011||end<=start){$('editStatus').textContent='Enter a valid trim range.';return;}
  $('apply').disabled=true;
  try{const b=await renderAudio(source,settings,{start,end:Math.min(end,source.duration)});history.push(processed);redoHistory=[];if(history.length>5)history.shift();processed=b;drawWave(b);dirty=false;$('editStatus').textContent='Effects applied.';}
  catch(e){$('editStatus').textContent=e.message;}
  finally{$('apply').disabled=false;}
};
$('dry').onclick=()=>playBuffer(takes[selected]?.original).catch(e=>$('editStatus').textContent=e.message);
$('play').onclick=()=>{if(dirty){$('editStatus').textContent='Apply effects before playback.';return;}playBuffer(processed,Number($('seek').value)).catch(e=>$('editStatus').textContent=e.message);};
$('previewTake').onclick=()=>{if(player){stop();return;}if(dirty){$('editStatus').textContent='Apply effects before playback.';return;}playBuffer(processed,0).then(()=>{$('previewTake').textContent='Pause preview';}).catch(e=>$('editStatus').textContent=e.message);};
async function wavBlob(dry=false){
  if(!processed)throw new Error('No take selected');
  if(dirty&&!dry)throw new Error('Apply effects before exporting or saving.');
  const rate=$('rate').value==='native'?processed.sampleRate:Number($('rate').value);
  const b=await resample(dry?takes[selected].original:processed,rate);
  return new Blob([bufferWav(b,Number($('bits').value))],{type:'audio/wav'});
}
$('export').onclick=async()=>{try{const blob=await wavBlob($('exportSource').value==='dry');const url=URL.createObjectURL(blob);const a=document.createElement('a');a.href=url;a.download=safeName(takes[selected].label)+'.wav';a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);$('editStatus').textContent='WAV exported.';}catch(e){$('editStatus').textContent=e.message;}};
$('save').onclick=async()=>{try{const blob=await wavBlob();await library('save',{id:crypto.randomUUID(),name:takes[selected].label,blob,created:Date.now()});$('editStatus').textContent='Saved to local library.';}catch(e){$('editStatus').textContent=e.message;}};
async function refreshLibrary(){
  const list=$('libraryList');list.replaceChildren();
  try{
    const items=await library('list');
    if(!items.length){list.textContent='No saved takes yet.';return;}
    for(const item of items.sort((a,b)=>b.created-a.created)){
      const row=document.createElement('div');row.className='libraryitem';
      const name=document.createElement('strong');name.textContent=item.name;row.append(name,document.createElement('br'));
      const listen=document.createElement('button');listen.className='secondary';listen.textContent='Play';listen.onclick=async()=>{try{await playBuffer(await ctx().decodeAudioData(await item.blob.arrayBuffer()));}catch(e){list.append(document.createTextNode(e.message));}};
      const del=document.createElement('button');del.className='quiet';del.textContent='Delete';del.onclick=async()=>{await library('delete',item.id);refreshLibrary();};
      row.append(listen,del);list.append(row);
    }
  }catch(e){list.textContent='Library unavailable: '+e.message;}
}
$('clearLibrary').onclick=async()=>{if(confirm('Delete all saved takes from this browser?')){await library('clear');refreshLibrary();}};
drawEffects();
document.addEventListener('keydown',e=>{
  if((e.metaKey||e.ctrlKey)&&e.key==='Enter'&&page==='Studio'&&!busy){e.preventDefault();$('generate').click();return;}
  if(e.target.closest('input,textarea,select,dialog')||page!=='Studio'||selected<0)return;
  if(e.code==='Space'&&!e.target.closest('button')){e.preventDefault();if(player)stop();else if(!dirty)playBuffer(processed);}
  if((e.ctrlKey||e.metaKey)&&e.key.toLowerCase()==='z'){e.preventDefault();$(e.shiftKey?'redo':'undo').click();}
});

function joinPhrases(parts){
  if(parts.length===1)return parts[0].buffer;
  const rate=ctx().sampleRate,total=parts.reduce((n,p,i)=>n+p.buffer.length+(i<parts.length-1?Math.round(rate*p.pause/1000):0),0);
  if(total/rate>60)throw new Error('Combined take exceeds 60 seconds');
  const out=ctx().createBuffer(1,total,rate),dest=out.getChannelData(0);let offset=0;
  for(let i=0;i<parts.length;i++){const {buffer,pause}=parts[i],data=buffer.getChannelData(0),fade=Math.min(Math.floor(rate*.005),Math.floor(data.length/3));
    for(let j=0;j<data.length;j++)dest[offset+j]=data[j]*Math.min(1,j/Math.max(1,fade),(data.length-1-j)/Math.max(1,fade));
    offset+=data.length+(i<parts.length-1?Math.round(rate*pause/1000):0);
  }return out;
}
async function runRemote(input){
  if(busy)return;
  remoteCancelled=false;const n=Number($('takes').value),started=performance.now();let seconds=0;
  setBusy(true);$('progress').removeAttribute('value');
  try{
    for(let i=0;i<n;i++){
      if(remoteCancelled)throw new Error('Generation cancelled');
      const {phrases,...base}=input,parts=phrases?.length?phrases:[{text:base.text,direction:base.direction,pause:0}],buffers=[];
      for(const part of parts){
        if(remoteCancelled)throw new Error('Generation cancelled');
        const bytes=await remoteGenerate({...base,text:part.text,direction:part.direction},state=>{$('status').textContent='Remote job · '+state;});
        buffers.push({buffer:await ctx().decodeAudioData(bytes),pause:part.pause});
      }
      const b=joinPhrases(buffers);seconds+=b.duration;
      if(b.duration>60)throw new Error('Remote audio exceeds duration limit');
      addTake(b,input.text+' · '+(i+1));
    }
    $('status').textContent='Remote generation complete · '+((performance.now()-started)/1000).toFixed(2)+' s · '+seconds.toFixed(2)+' s audio';
  }catch(e){$('status').textContent=e.message;}
  finally{busy=false;$('generate').disabled=false;$('cancel').hidden=true;$('progress').hidden=true;}
}
initAppearance();
initPlatform(backend=>{if(busy||$('consent').open)return false;if(localBackend!==backend){release();localBackend=backend;}return true;},handle=>{if(modelDirectoryHandle!==handle){if(worker&&!busy)release();modelDirectoryHandle=handle;}});
const casting=initCasting({getMode:()=>mode,run:runRemote});

const voiceStatus=document.createElement('p');voiceStatus.id='voiceStatus';voiceStatus.className='status';voiceStatus.setAttribute('role','status');document.querySelector('#Voices .card').append(voiceStatus);
let favorites=[];
try{favorites=JSON.parse(localStorage.getItem('momo-favorite-voices')||'[]');if(!Array.isArray(favorites))favorites=[];}catch{}
async function auditionVoice(voice){
  if(busy)return;
  setBusy(true);voiceStatus.textContent='Loading audition…';
  try{
    await ctx().resume();
    const result=await generateOne('Momo studio, ready to record.',voice,1);
    const b=ctx().createBuffer(1,result.samples.length,result.sampleRate);b.copyToChannel(result.samples,0);
    await playBuffer(b);voiceStatus.textContent='Audition playing.';
  }catch(e){voiceStatus.textContent=e.message;release();}
  finally{busy=false;$('generate').disabled=false;$('cancel').hidden=true;$('progress').hidden=true;}
}
for(const choose of document.querySelectorAll('.choose')){
  const voice=choose.dataset.voice,actions=document.createElement('div');actions.className='actions';
  const audition=document.createElement('button');audition.className='secondary';audition.textContent='Audition';
  audition.onclick=()=>{consentAction=()=>auditionVoice(voice);if(ready)consentAction();else showLocalConsent();};
  const favorite=document.createElement('button');favorite.className='quiet';
  const update=()=>{const active=favorites.includes(voice);favorite.textContent=active?'★ Saved':'☆ Favorite';favorite.setAttribute('aria-pressed',String(active));};
  favorite.onclick=()=>{favorites=favorites.includes(voice)?favorites.filter(v=>v!==voice):[...favorites,voice];try{localStorage.setItem('momo-favorite-voices',JSON.stringify(favorites));}catch{}update();};
  update();choose.replaceWith(actions);actions.append(choose,audition,favorite);
}

function safeName(label){return String(label).normalize('NFKD').replace(/[^a-zA-Z0-9_-]+/g,'-').replace(/^-+|-+$/g,'').slice(0,60)||'momo-tag';}
const meter=document.createElement('p');meter.id='meterReadout';meter.className='notice';$('wave').after(meter);
const exportSource=document.createElement('select');exportSource.id='exportSource';exportSource.setAttribute('aria-label','Export source');exportSource.innerHTML='<option value="processed">Processed WAV</option><option value="dry">Dry WAV</option>';
$('export').before(exportSource);
const zip=document.createElement('button');zip.id='zipExport';zip.className='secondary';zip.textContent='Export takes ZIP';$('export').after(zip);
zip.onclick=async()=>{
  try{
    if(dirty)throw new Error('Apply effects before batch export.');
    const entries=[];let total=0;
    for(let i=0;i<takes.length;i++){
      const b=i===selected?processed:takes[i].buffer;
      const rate=$('rate').value==='native'?b.sampleRate:Number($('rate').value);
      const rendered=await resample(b,rate),data=bufferWav(rendered,Number($('bits').value));
      total+=data.byteLength;if(total>64*1024*1024)throw new Error('ZIP exceeds the 64 MB limit.');
      entries.push({name:String(i+1).padStart(2,'0')+'-'+safeName(takes[i].label)+'.wav',data});
    }
    const url=URL.createObjectURL(makeZip(entries)),a=document.createElement('a');a.href=url;a.download='momo-takes.zip';a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);
    $('editStatus').textContent='Batch ZIP exported.';
  }catch(e){$('editStatus').textContent=e.message;}
};

function updateGpuFolderConsent(){
  const gpu=localBackend==='webgpu',pickerAvailable=typeof window.showDirectoryPicker==='function';
  const button=$('chooseGpuFolderFromConsent'),status=$('gpuDownloadFolderStatus');
  button.hidden=!gpu;
  button.disabled=!pickerAvailable;
  button.textContent=pickerAvailable?'Choose WebGPU download folder':'Folder picker unsupported in this browser';
  status.hidden=!gpu;
  if(!gpu){$('accept').disabled=false;return;}
  if(modelDirectoryHandle){
    status.textContent='Download location: '+modelDirectoryHandle.name;
    $('accept').disabled=false;
  }else if(pickerAvailable){
    status.textContent='Choose a folder before WebGPU downloads any model files.';
    $('accept').disabled=true;
  }else{
    status.textContent='This browser cannot select a local folder. Choose CPU / WASM in Settings instead.';
    $('accept').disabled=true;
  }
}
async function pickGpuFolderFromConsent(){
  try{
    const handle=await chooseModelDirectory();
    modelDirectoryHandle=handle;
    $('gpuFolderStatus').textContent='Verified GPU model files save to '+handle.name+' for this browser session.';
    $('clearGpuFolder').hidden=false;
    updateGpuFolderConsent();
  }catch(error){if(error.name!=='AbortError')$('gpuDownloadFolderStatus').textContent=error.message;}
}
$('chooseGpuFolderFromConsent').onclick=pickGpuFolderFromConsent;
function showLocalConsent(){
  const gpu=localBackend==='webgpu';
  $('consent').querySelector('h2').textContent=gpu?'Load experimental GPU voice model?':'Load local voice model?';
  $('consent').querySelector('p').textContent=gpu?'WebGPU uses the FP32 model, approximately 326 MB plus a voice file. GPU inference is experimental. A selected folder is required before the GPU model downloads. Text and audio stay in this browser.':'Your browser will fetch approximately 93 MB from Hugging Face to generate speech on this device. No text or audio is sent. The model stays in memory for this session.';
  updateGpuFolderConsent();
  $('consent').showModal();
}

const gpuRetry=document.createElement('button');
gpuRetry.id='gpuRetry';gpuRetry.className='secondary';gpuRetry.textContent='Retry with CPU / WASM';gpuRetry.hidden=true;
$('status').after(gpuRetry);
gpuRetry.onclick=()=>{
  const hardware=$('inferenceHardware');hardware.value='wasm';hardware.dispatchEvent(new Event('change'));
  gpuRetry.hidden=true;consentAction=generate;showLocalConsent();
};
