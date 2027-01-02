import { connect, disconnect, capabilities, cancelRemote, referenceBase64, validateReference } from './remote.js';
import { directions } from './casting.js';
export function initCasting({getMode,run}){
  const $=id=>document.getElementById(id),dev=import.meta.env.DEV;
  const settings=document.querySelector('#Settings .card');
  const config=document.createElement('div');config.className='remote-config';
  config.innerHTML=dev?'<h3>Expressive compute</h3><p class="sub">Connect an operator-configured gateway. Tokens stay in memory for this session.</p><div class="field"><label for="gatewayToken">Gateway token</label><input id="gatewayToken" type="password" autocomplete="off"></div><div class="actions"><button class="secondary" id="connectGateway">Connect gateway</button><button class="quiet" id="disconnectGateway">Disconnect</button></div><p id="gatewayStatus" role="status" class="notice">Disconnected</p>':'<h3>Advanced voice engines</h3><p class="sub">Voice Design and Voice Clone are not configured for this public preview.</p>';
  settings.append(config);
  const inspector=document.createElement('div');inspector.id='remoteInspector';inspector.hidden=true;
  inspector.innerHTML='<div class="field"><label for="remoteSpeaker">Speaker</label><select id="remoteSpeaker"></select></div><div class="field"><label for="language">Language</label><select id="language"></select></div>';
  $('inspectorFields').after(inspector);
  const controls=document.createElement('div');controls.id='remoteControls';controls.hidden=true;
  controls.innerHTML='<div class="field" id="directionField"><label for="styleDirection">Performance style</label><select id="styleDirection"></select></div><div class="field" id="instructionField"><label for="instruction">Performance direction</label><textarea id="instruction" maxlength="500"></textarea><span class="notice">Only the tag text is spoken. Style results require listening validation.</span></div><div id="referenceFields" hidden><div class="field"><label for="reference">Authorized reference WAV</label><input id="reference" type="file" accept=".wav,audio/wav"><audio id="referencePreview" controls hidden></audio><button class="quiet" id="clearReference">Clear reference</button><span class="notice">Mono PCM16, 1–15 seconds, up to 48 kHz.</span></div><div class="field"><label for="transcript">Reference transcript</label><textarea id="transcript" maxlength="500"></textarea></div><label class="consent-check"><input id="rights" type="checkbox"> I have permission to use this adult woman’s voice.</label></div>';
  document.querySelector('.generator-panel .field').after(controls);
  const advanced=document.createElement('details');advanced.id='phraseControls';advanced.className='phrase-controls';advanced.innerHTML='<summary>Phrase direction</summary><p class="notice">Split at the tag cursor for separately generated phrases. Each phrase uses the selected speaker.</p><button class="secondary" id="splitPhrase" type="button">Split at cursor</button><button class="quiet" id="resetPhrases" type="button">Reset</button><div id="phrases"></div>';controls.append(advanced);
  const intensity=document.createElement('div');intensity.className='field';intensity.innerHTML='<label for="intensity">Direction intensity</label><select id="intensity"><option value="Natural">Natural</option><option value="Subtle">Subtle</option><option value="Strong">Strong</option></select>';controls.insertBefore(intensity,advanced);
  let splits=[],phraseData=[];
  function renderPhrases(){
    const text=$('tag').value.trim(),bounds=[0,...splits,text.length],list=$('phrases');list.replaceChildren();phraseData=[];
    if(!splits.length)return;
    for(let i=0;i<bounds.length-1;i++){
      const part=text.slice(bounds[i],bounds[i+1]).trim();if(!part)continue;
      const entry={text:part,direction:$('instruction').value,pause:0};phraseData.push(entry);
      const box=document.createElement('div');box.className='phrase-row';
      const title=document.createElement('strong');title.textContent='Phrase '+phraseData.length+' · '+part;
      const direction=document.createElement('textarea');direction.setAttribute('aria-label','Phrase direction '+phraseData.length);direction.maxLength=500;direction.value=entry.direction;direction.oninput=()=>entry.direction=direction.value;
      const pause=document.createElement('input');pause.type='number';pause.min='0';pause.max='1000';pause.step='50';pause.value='0';pause.setAttribute('aria-label','Pause after phrase in milliseconds');pause.oninput=()=>entry.pause=Math.max(0,Math.min(1000,Number(pause.value)||0));
      box.append(title,direction,pause);list.append(box);
    }
  }
  $('splitPhrase').onclick=()=>{
    const tag=$('tag'),raw=tag.value,leading=raw.length-raw.trimStart().length,pos=tag.selectionStart-leading,text=raw.trim();
    if(pos<1||pos>=text.length||!/[\s,.;!?]/.test(text[pos-1]+text[pos])||splits.length>=3||splits.includes(pos)||!text.slice(0,pos).trim()||!text.slice(pos).trim()){$('status').textContent='Place the cursor inside the tag. Up to four phrases are supported.';return;}
    splits.push(pos);splits.sort((a,b)=>a-b);renderPhrases();
  };
  $('resetPhrases').onclick=()=>{splits=[];renderPhrases();};
  $('tag').addEventListener('input',()=>{if(splits.length){splits=[];renderPhrases();}});
  const dialog=document.createElement('dialog');dialog.id='remoteConsent';
  dialog.innerHTML='<h2>Send to expressive compute?</h2><p class="sub" id="remoteNotice">Your tag and direction will be sent to your configured provider.</p><div class="actions"><button class="primary" id="remoteAccept">Send & generate</button><button class="secondary" id="remoteDecline">Cancel</button></div>';
  document.body.append(dialog);
  for(const name of Object.keys(directions)){const opt=new Option(name,name);$('styleDirection').add(opt);}
  $('instruction').value=directions.Natural;
  $('styleDirection').onchange=()=>{$('instruction').value=directions[$('styleDirection').value];};
  let url=null,requestMode='';
  function clearReference(){if(url)URL.revokeObjectURL(url);url=null;$('reference').value='';$('referencePreview').removeAttribute('src');$('referencePreview').hidden=true;$('transcript').value='';$('rights').checked=false;}
  $('clearReference').onclick=clearReference;
  $('reference').onchange=async()=>{if(url)URL.revokeObjectURL(url);const file=$('reference').files[0];try{if(file)await validateReference(file);}catch(e){$('status').textContent=e.message;clearReference();return;}url=file?URL.createObjectURL(file):null;const audio=$('referencePreview');audio.hidden=!url;if(url)audio.src=url;else audio.removeAttribute('src');};
  function shouldUse(){return !!capabilities()?.modes.includes(getMode());}
  function refresh(){
    const cap=capabilities(),mode=getMode(),remote=shouldUse();
    controls.hidden=!remote;inspector.hidden=!remote;
    $('voice').closest('.field').hidden=remote;
    $('remoteSpeaker').closest('.field').hidden=mode!=='actor';
    $('actorControls').hidden=mode!=='actor'||remote;
    advanced.hidden=mode!=='actor';intensity.hidden=mode==='clone';
    $('directionField').hidden=mode==='clone';$('instructionField').hidden=mode==='clone';$('referenceFields').hidden=mode!=='clone';
    for(const key of ['design','clone']){
      const b=document.querySelector('[data-mode="'+key+'"]');b.disabled=!cap?.modes.includes(key);b.querySelector('small').textContent=b.disabled?'Not configured':'Remote model';
    }
    const actor=document.querySelector('[data-mode="actor"] small');actor.textContent=cap?.modes.includes('actor')?'Expressive model':'Voice effects';
    document.querySelector('.inspector-note strong').textContent=remote?'Expressive engine':'Local voice engine';
    document.querySelector('.inspector-note span').textContent=remote?'Qwen · operator configured':'Kokoro · English presets';
  }
  if(dev){
    $('connectGateway').onclick=async()=>{
      try{
        const c=await connect($('gatewayToken').value);
        $('gatewayToken').value='';$('remoteSpeaker').replaceChildren(...c.speakers.map(x=>new Option(x,x)));
        $('language').replaceChildren(...c.languages.map(x=>new Option(x,x)));
        $('gatewayStatus').textContent='Connected · '+c.modes.join(', ');refresh();
        if(c.modes.includes('actor'))document.querySelector('[data-mode="actor"]').click();
      }catch(e){$('gatewayStatus').textContent=e.message;}
    };
    $('disconnectGateway').onclick=()=>{disconnect();clearReference();$('gatewayToken').value='';$('gatewayStatus').textContent='Disconnected';document.querySelector('[data-mode="quick"]').click();refresh();};
  }
  $('remoteDecline').onclick=()=>dialog.close();
  $('remoteAccept').onclick=async()=>{
    dialog.close();
    try{
      const input={mode:requestMode,text:$('tag').value.trim(),language:$('language').value,consent:true,direction:requestMode==='clone'?'':'Adult woman voice. '+$('instruction').value.trim(),speaker:$('remoteSpeaker').value};
      if(requestMode==='clone'){
        if(!$('rights').checked||!$('transcript').value.trim())throw new Error('Confirm this is an authorized adult woman’s voice and provide its transcript.');
        input.adult_female_authorized=true;input.reference=await referenceBase64($('reference').files[0]);input.transcript=$('transcript').value.trim();
      }
      if(requestMode!=='clone'&&$('intensity').value!=='Natural')input.direction=(input.direction+' '+$('intensity').value+' expression.').slice(0,500);
      if(requestMode==='actor'&&phraseData.length)input.phrases=phraseData.map(p=>({...p,direction:('Adult woman voice. '+p.direction+' '+($('intensity').value==='Natural'?'':$('intensity').value+' expression.')).trim().slice(0,500)}));
      await run(input);
    }catch(e){$('status').textContent=e.message;}
  };
  function request(){
    if(!$('tag').value.trim()){$('status').textContent='Enter tag text first.';return;}
    requestMode=getMode();
    if(requestMode==='clone'&&(!$('reference').files[0]||!$('rights').checked||!$('transcript').value.trim())){$('status').textContent='Select a reference, confirm rights and enter its transcript.';return;}
    $('remoteNotice').textContent=requestMode==='clone'?'Your tag, reference audio and transcript will be sent to your configured provider.':'Your tag and performance direction will be sent to your configured provider. Phrase direction may create multiple jobs per take.';
    dialog.showModal();
  }
  refresh();return {refresh,shouldUse,request,cancel:cancelRemote};
}
