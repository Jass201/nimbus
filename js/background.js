// Backgrounds: theme default, gradient presets, uploaded image (IndexedDB) or image URL.
import { $, $$, blobGet, blobSet, prompt, toast } from './core.js';
import { settings, set } from './settings.js';

export const PRESETS = [
  { id: 'aurora', css: 'radial-gradient(circle at 20% 20%,#3a7bd5,transparent 50%),radial-gradient(circle at 80% 30%,#00d2a8,transparent 50%),radial-gradient(circle at 50% 90%,#7f00ff,transparent 55%),#0b1026' },
  { id: 'peach', css: 'linear-gradient(135deg,#ffecd2,#fcb69f)' },
  { id: 'ocean', css: 'linear-gradient(160deg,#0f2027,#203a43 50%,#2c5364)' },
  { id: 'berry', css: 'linear-gradient(135deg,#41295a,#2f0743)' },
  { id: 'mint', css: 'linear-gradient(135deg,#d4fc79,#96e6a1)' },
  { id: 'dusk', css: 'linear-gradient(180deg,#0f0c29,#302b63 50%,#24243e)' },
  { id: 'candy', css: 'radial-gradient(circle at 30% 30%,#ff9a9e,transparent 60%),radial-gradient(circle at 70% 70%,#a18cd1,transparent 60%),#fad0c4' },
  { id: 'forest', css: 'linear-gradient(160deg,#134e5e,#71b280)' },
  { id: 'mono', css: 'linear-gradient(180deg,#232526,#414345)' },
  { id: 'sand', css: 'linear-gradient(160deg,#e6dada,#c9b8a8 60%,#a1887f)' },
  { id: 'cyber', css: 'linear-gradient(135deg,#120136,#035aa6 50%,#40bad5)' },
  { id: 'ember', css: 'radial-gradient(circle at 50% 120%,#ff512f,transparent 60%),linear-gradient(#1a0a0a,#3b0d0d)' },
];

let objectUrl = null;

export async function applyBackground() {
  const bg = $('#bg'), b = settings.bg || { kind: 'theme' };
  bg.classList.remove('has-image');
  if (b.kind === 'preset') bg.style.setProperty('--bg-image', PRESETS.find(p => p.id === b.value)?.css || 'var(--bg-default)');
  else if (b.kind === 'url') { bg.style.setProperty('--bg-image', `url("${encodeURI(b.value)}")`); bg.classList.add('has-image'); }
  else if (b.kind === 'upload') {
    const blob = await blobGet('bgImage');
    if (blob) { if (objectUrl) URL.revokeObjectURL(objectUrl); objectUrl = URL.createObjectURL(blob); bg.style.setProperty('--bg-image', `url("${objectUrl}")`); bg.classList.add('has-image'); }
    else bg.style.removeProperty('--bg-image');
  } else bg.style.removeProperty('--bg-image');
  bg.classList.toggle('animated', !!settings.bgAnim);
  document.documentElement.style.setProperty('--bg-dim', settings.bgDim / 100);
  document.documentElement.style.setProperty('--bg-blur', settings.bgBlur + 'px');
  $$('.bg-swatch').forEach(s => s.classList.toggle('on', b.kind === 'preset' && s.dataset.id === b.value));
}

export function setBackground(kind, value) { set('bg', { kind, value }); applyBackground(); }

export function setPresetByName(name) {
  const p = PRESETS.find(x => x.id === name.toLowerCase());
  if (p) setBackground('preset', p.id); return !!p;
}

// Downscale uploads so they stay light
async function shrink(file, max = 2400) {
  const img = await createImageBitmap(file);
  const k = Math.min(1, max / Math.max(img.width, img.height));
  const c = new OffscreenCanvas(Math.round(img.width * k), Math.round(img.height * k));
  c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
  return c.convertToBlob({ type: 'image/jpeg', quality: .88 });
}

export function initBackground() {
  $('#bg-grid').innerHTML = PRESETS.map(p => `<button class="bg-swatch" data-id="${p.id}" style="background:${p.css}" title="${p.id}"></button>`).join('');
  $('#bg-grid').addEventListener('click', e => { const s = e.target.closest('.bg-swatch'); if (s) setBackground('preset', s.dataset.id); });
  $('#bg-theme').addEventListener('click', () => setBackground('theme', null));
  $('#bg-url-btn').addEventListener('click', async () => {
    const r = await prompt('Background image URL', [{ name: 'url', label: 'Direct link to an image', placeholder: 'https://…/photo.jpg' }], 'Use');
    if (r?.url) setBackground('url', r.url);
  });
  $('#bg-upload').addEventListener('change', async e => {
    const f = e.target.files[0]; if (!f) return;
    try { const blob = typeof OffscreenCanvas !== 'undefined' ? await shrink(f) : f; await blobSet('bgImage', blob); setBackground('upload', 'idb'); toast('🖼️ Background updated'); }
    catch (err) { console.error(err); toast('Could not use that image'); }
    e.target.value = '';
  });
  const dim = $('#bg-dim'), blur = $('#bg-blur'), anim = $('#bg-anim');
  dim.value = settings.bgDim; blur.value = settings.bgBlur; anim.checked = settings.bgAnim;
  const out = () => { $('#bg-dim-out').textContent = dim.value + '%'; $('#bg-blur-out').textContent = blur.value + 'px'; };
  out();
  dim.addEventListener('input', () => { set('bgDim', +dim.value); out(); applyBackground(); });
  blur.addEventListener('input', () => { set('bgBlur', +blur.value); out(); applyBackground(); });
  anim.addEventListener('change', () => { set('bgAnim', anim.checked); applyBackground(); });
  applyBackground();
}
