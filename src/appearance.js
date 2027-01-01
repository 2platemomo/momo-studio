
export function initAppearance(){
  const settings=document.querySelector('#Settings .card');
  const area=document.createElement('div');area.className='appearance-settings';
  area.innerHTML='<h3>Appearance</h3><div class="field"><label for="theme">Theme</label><select id="theme"><option value="system">System</option><option value="pearl">Pearl</option><option value="night">Night</option></select></div><div class="field"><label for="composition">Workspace composition</label><select id="composition"><option value="editor">Focused editor</option><option value="casting">Casting first</option></select></div>';
  settings.append(area);
  function restore(id,key,apply){
    const el=document.getElementById(id);
    try{const value=localStorage.getItem(key);if(value&&[...el.options].some(o=>o.value===value))el.value=value;}catch{}
    apply(el.value);
    el.onchange=()=>{apply(el.value);try{localStorage.setItem(key,el.value);}catch{}};
  }
  const theme=document.getElementById('theme'),media=matchMedia('(prefers-color-scheme: dark)');
  if(/Mac|iPhone|iPad/.test(navigator.platform||''))theme.value='system';else theme.value='pearl';
  const applyTheme=v=>document.documentElement.dataset.theme=v==='system'?(media.matches?'night':'pearl'):v;
  media.addEventListener('change',()=>{if(theme.value==='system')applyTheme('system');});
  restore('theme','momo-theme',applyTheme);
  restore('composition','momo-composition',v=>document.documentElement.dataset.composition=v);
}
