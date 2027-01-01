export function enhanceStudio(){
  const buttons=document.querySelectorAll('.mode:disabled');
  buttons[0].dataset.mode='design';buttons[1].dataset.mode='clone';
  const main=document.querySelector('main');main.id='main-content';
  const skip=document.createElement('a');skip.className='skip-link';skip.href='#main-content';skip.textContent='Skip to workspace';document.body.prepend(skip);
  const studio=document.querySelector('#Studio');
  const hero=studio.querySelector('.hero');
  hero.outerHTML='<header class="studio-heading"><div><div class="eyebrow">MOMO / Producer workspace</div><h1>Producer studio</h1><p>Write a tag, cast a voice, and shape the final take.</p></div><span class="session-label"><span class="dot"></span> Studio session</span></header>';
  const [generator,desk]=studio.querySelectorAll(':scope > .card');
  generator.classList.add('generator-panel');desk.classList.add('desk-panel');
  const workspace=document.createElement('div');workspace.className='studio-workspace';
  const editor=document.createElement('div');editor.className='editor-column';
  const inspector=document.createElement('section');inspector.className='inspector-panel';inspector.setAttribute('aria-label','Voice controls');
  inspector.innerHTML='<div class="glass-orbit" aria-hidden="true"><span></span><span></span><span></span></div><div class="inspector-content"><div class="panel-title"><h2>Voice controls</h2><span class="step">CAST</span></div><p class="sub">Choose a preset voice and delivery pace.</p><div id="inspectorFields"></div><div class="inspector-note"><strong>Local voice engine</strong><span>Kokoro · English presets</span><span>Voice quality requires listening validation.</span></div></div>';
  studio.append(workspace);workspace.append(editor,inspector);editor.append(generator,desk);
  const row=generator.querySelector('.row');inspector.querySelector('#inspectorFields').append(row);
  const settings=document.querySelector('#Settings .card');
  const composition=document.createElement('div');composition.className='field';
  composition.innerHTML='<label for="composition">Workspace composition</label><select id="composition"><option value="editor">Focused editor</option><option value="casting">Casting first</option></select>';
  settings.append(composition);
  const savedComposition=localStorage.getItem('momo-composition');
  if(savedComposition==='casting')document.documentElement.dataset.composition='casting';
  else document.documentElement.dataset.composition='editor';
  composition.querySelector('select').value=document.documentElement.dataset.composition;
  composition.querySelector('select').onchange=e=>{document.documentElement.dataset.composition=e.target.value;localStorage.setItem('momo-composition',e.target.value);};

  const transport=document.createElement('div');transport.id='transport';transport.className='transport';transport.hidden=true;
  transport.innerHTML='<div class="transport-title"><span class="eyebrow">Transport</span><strong id="transportName">Selected take</strong></div><div class="transport-actions"></div><label class="seek-label" for="seek">Position</label><input id="seek" aria-label="Playback position" type="range" min="0" max="1" step=".01" value="0"><span id="timeReadout" class="time-readout">0:00</span>';
  document.body.append(transport);
  const actions=transport.querySelector('.transport-actions');
  for(const id of ['dry','play','stop'])actions.append(document.getElementById(id));
  const redo=document.createElement('button');redo.id='redo';redo.className='quiet';redo.textContent='Redo';document.querySelector('#undo').after(redo);
  const audition=document.createElement('button');audition.id='compare';audition.className='secondary';audition.textContent='A/B previous';actions.append(audition);

}