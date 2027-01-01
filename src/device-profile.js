export function platformStyle(nav) {
  const platform = nav.userAgentData?.platform || nav.platform || '';
  return /Mac|iPhone|iPad|iPod/i.test(platform) || (/Mac/i.test(nav.userAgent || '') && nav.maxTouchPoints > 1) ? 'apple' : 'standard';
}
export function graphicsBudget({ maxTextureSize = 0, maxRenderbufferSize = 0, memory, cores, dpr = 1 }) {
  const low = maxTextureSize < 4096 || maxRenderbufferSize < 4096 || (memory && memory <= 4) || (cores && cores <= 2);
  const medium = !low && ((memory && memory <= 8) || (cores && cores <= 4) || maxTextureSize < 8192);
  const tier = low ? 'low' : medium ? 'balanced' : 'high', ceiling = tier === 'low' ? 1 : tier === 'balanced' ? 1.25 : 1.5;
  return { tier, maxDpr: Math.min(Math.max(1, dpr), ceiling), fps: tier === 'low' ? 30 : 60 };
}
export function gpuEligible(adapter, memory) {
  if (!adapter || adapter.isFallbackAdapter || adapter.info?.isFallbackAdapter) return false;
  const limits = adapter.limits;
  return !!limits && limits.maxBufferSize >= 256 * 1024 * 1024 && limits.maxStorageBufferBindingSize >= 128 * 1024 * 1024 && (!memory || memory > 4);
}
export async function probeGpu(nav) {
  if (!nav.gpu?.requestAdapter) return { available: false, reason: 'WebGPU unavailable' };
  try {
    const adapter = await nav.gpu.requestAdapter();
    if (!gpuEligible(adapter, nav.deviceMemory)) return { available: false, reason: 'GPU limits or memory below the experimental threshold' };
    return { available: true, reason: 'WebGPU adapter available' };
  } catch {
    return { available: false, reason: 'WebGPU adapter unavailable' };
  }
}
/**
 * @typedef {FileSystemDirectoryHandle & {queryPermission:(descriptor:{mode:'read'|'readwrite'})=>Promise<PermissionState>}} PermissionedDirectoryHandle
 * @returns {Promise<PermissionedDirectoryHandle>}
 */
export async function chooseModelDirectory() {
  const pickerWindow = /** @type {Window & {showDirectoryPicker?: (options?:object)=>Promise<FileSystemDirectoryHandle>} } */ (window);
  const handle = /** @type {PermissionedDirectoryHandle|null} */ (await pickerWindow.showDirectoryPicker?.({ mode: 'readwrite', id: 'momo-webgpu-models' }));
  if (!handle) throw new Error('Folder picking is unavailable. Use CPU / WASM in this browser.');
  const permission = await handle.queryPermission({ mode: 'readwrite' });
  if (permission !== 'granted') throw new Error('Folder write permission was not granted.');
  return handle;
}
/**
 * @param {(backend:'webgpu'|'wasm')=>boolean} onBackendChange
 * @param {(handle:PermissionedDirectoryHandle|null)=>void} onDirectoryChange
 */
export function initPlatform(onBackendChange, onDirectoryChange = () => {}) {
  const pickerWindow = /** @type {Window & {showDirectoryPicker?: (options?:object)=>Promise<FileSystemDirectoryHandle>} } */ (window);
  const style = platformStyle(navigator);
  document.documentElement.dataset.platform = style;
  const settings = document.querySelector('#Settings .card');
  const area = document.createElement('div');
  area.className = 'appearance-settings';
  area.innerHTML = '<h3>Hardware</h3><div class="field"><label for="inferenceHardware">Local inference hardware</label><select id="inferenceHardware"><option value="auto">Automatic</option><option value="wasm">CPU / WASM</option><option value="webgpu" disabled>GPU / WebGPU experimental</option></select><span id="gpuStatus" class="notice" role="status">Checking GPU capabilities</span></div><div class="field"><label>WebGPU model storage</label><button id="chooseGpuFolder" class="secondary" type="button">Choose model folder</button><button id="clearGpuFolder" class="quiet" type="button" hidden>Forget folder</button><span id="gpuFolderStatus" class="notice" role="status"></span></div><p id="shortcutHint" class="notice"></p>';
  settings.append(area);
  area.querySelector('#shortcutHint').textContent = style === 'apple' ? '⌘ Return to generate · ⌘ Z to undo' : 'Ctrl+Enter to generate · Ctrl+Z to undo';
  const select = /** @type {HTMLSelectElement} */ (area.querySelector('#inferenceHardware'));
  const status = area.querySelector('#gpuStatus');
  const folderButton = /** @type {HTMLButtonElement} */ (area.querySelector('#chooseGpuFolder'));
  const folderStatus = area.querySelector('#gpuFolderStatus');
  const clearFolder = /** @type {HTMLButtonElement} */ (area.querySelector('#clearGpuFolder'));
  if (typeof pickerWindow.showDirectoryPicker !== 'function') {
    folderButton.disabled = true;
    folderStatus.textContent = 'Folder picking is unavailable in this browser. GPU files remain browser-managed.';
  }
  folderButton.onclick = async () => {
    try {
      const handle = await chooseModelDirectory();
      onDirectoryChange(handle);
      folderStatus.textContent = 'Verified GPU model files save to ' + handle.name + ' for this browser session.';
      clearFolder.hidden = false;
    } catch (error) {
      if (error.name !== 'AbortError') folderStatus.textContent = error.message || 'Could not select folder.';
    }
  };
  clearFolder.onclick = () => {
    onDirectoryChange(null);
    folderStatus.textContent = 'Folder selection cleared. Existing files were not deleted.';
    clearFolder.hidden = true;
  };
  let available = false;
  function apply() {
    const backend = select.value === 'wasm' || !available ? 'wasm' : 'webgpu';
    if (!onBackendChange(backend)) {
      status.textContent = 'Finish the current operation before changing hardware.';
      return;
    }
    status.textContent = available ? (backend === 'webgpu' ? 'WebGPU selected · experimental FP32 model' : 'WASM selected · quantized CPU model') : 'WASM selected · WebGPU unavailable';
  }
  select.onchange = apply;
  probeGpu(navigator).then(result => {
    available = result.available;
    select.querySelector('[value=webgpu]').toggleAttribute('disabled', !available);
    if (!available && typeof pickerWindow.showDirectoryPicker === 'function') {
      folderButton.disabled = true;
      folderStatus.textContent = 'A compatible WebGPU adapter is required to use a model folder.';
    }
    apply();
  });
}
