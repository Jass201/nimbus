// Scenes: procedurally painted, atmospheric backgrounds + matching accent colour and particles.
// Everything is drawn in code, so there are no image files to host. Users can still upload their own photo.
import { $, $$, blobGet, blobSet, prompt, toast } from './core.js';
import { settings, set } from './settings.js';
import { setParticles } from './fx.js';
import { refreshVizColors } from './visualizer.js';

export const SCENES = [
  {
    id: 'fireside', accent2: '#ff5e3a', name: 'Fireside', desc: 'Candles & a crackling fire', accent: '#f5a524', particles: 'embers',
    base: ['#0c0705', '#1a0e08', '#0a0604'],
    glows: [[.86, .82, .55, '#ff7a1a', .55], [.12, .9, .45, '#ff9a3c', .25], [.5, .15, .5, '#3b1d0c', .5], [.95, .3, .3, '#ffb347', .12]],
    bokeh: { n: 70, colors: ['#ffb347', '#ff8c2a', '#ffd27a'], r: [2, 14], region: [0, .25, 1, 1], alpha: [.15, .6] },
    windows: [], fire: [.86, .86],
  },
  {
    id: 'library', accent2: '#7c8cff', name: 'Midnight library', desc: 'Moonlit arches, warm lamps', accent: '#f0a73a', particles: 'dust',
    base: ['#05070f', '#0d1224', '#07060a'],
    glows: [[.5, .35, .45, '#2b5cff', .35], [.12, .85, .35, '#ff9a3c', .3], [.88, .85, .35, '#ff9a3c', .28]],
    bokeh: { n: 60, colors: ['#ffc06b', '#ff9d3d', '#9db8ff'], r: [2, 10], region: [0, .45, 1, 1], alpha: [.15, .55] },
    windows: [[.5, .08, .26, .62, '#5d86ff']],
  },
  {
    id: 'rain', accent2: '#4fd1ff', name: 'Rainy café', desc: 'Rain on the glass, neon outside', accent: '#ff8a5c', particles: 'rain',
    base: ['#060a0d', '#0c151b', '#050708'],
    glows: [[.3, .3, .5, '#1f6f8b', .35], [.75, .4, .4, '#ff6a3d', .22], [.5, .95, .5, '#ffb27a', .18]],
    bokeh: { n: 90, colors: ['#ff8a5c', '#ffd08a', '#4fd1ff', '#ff5c8a'], r: [3, 22], region: [0, 0, 1, .75], alpha: [.08, .4] },
    windows: [],
  },
  {
    id: 'forest', accent2: '#7fdc9a', name: 'Forest dusk', desc: 'Pines, fireflies, last light', accent: '#e9c46a', particles: 'fireflies',
    base: ['#050b08', '#0b1a12', '#040705'],
    glows: [[.5, .1, .6, '#e9a64a', .25], [.2, .7, .4, '#1d5a3a', .4], [.85, .6, .4, '#2c6b4a', .3]],
    bokeh: { n: 40, colors: ['#e9f27a', '#c8f06b', '#ffd27a'], r: [1.5, 6], region: [0, .3, 1, 1], alpha: [.2, .7] },
    windows: [], trees: true,
  },
  {
    id: 'sakura', accent2: '#b18cff', name: 'Sakura evening', desc: 'Petals drifting at dusk', accent: '#ff7aa8', particles: 'petals',
    base: ['#0d0610', '#1d0d22', '#09050b'],
    glows: [[.75, .2, .5, '#ff6aa0', .3], [.2, .3, .45, '#7a4dff', .28], [.5, .95, .5, '#ff9ec2', .15]],
    bokeh: { n: 55, colors: ['#ffb3cf', '#ff7aa8', '#c9a0ff'], r: [2, 12], region: [0, 0, 1, 1], alpha: [.1, .45] },
    windows: [],
  },
  {
    id: 'cabin', accent2: '#8fb4ff', name: 'Snowy cabin', desc: 'Snowfall & a warm window', accent: '#f5a524', particles: 'snow',
    base: ['#060910', '#0e1626', '#05070b'],
    glows: [[.5, .2, .55, '#5b7cff', .25], [.25, .7, .3, '#ffa94d', .32]],
    bokeh: { n: 45, colors: ['#cfe0ff', '#ffffff', '#ffc27a'], r: [1.5, 8], region: [0, 0, 1, 1], alpha: [.1, .5] },
    windows: [[.25, .38, .16, .34, '#ffb057']],
  },
];

const cur = () => SCENES.find(s => s.id === settings.scene) || SCENES[0];

/* -------- painter -------- */
function rng(seed) { let s = seed; return () => (s = (s * 16807) % 2147483647) / 2147483647; }

function paint(scene, img) {
  const cv = $('#bg'), dpr = Math.min(1.5, devicePixelRatio || 1);
  const W = innerWidth, H = innerHeight;
  cv.width = W * dpr; cv.height = H * dpr;
  const g = cv.getContext('2d'); g.setTransform(dpr, 0, 0, dpr, 0, 0);
  if (img) {
    const k = Math.max(W / img.width, H / img.height);
    g.drawImage(img, (W - img.width * k) / 2, (H - img.height * k) / 2, img.width * k, img.height * k);
    return;
  }
  const r = rng(scene.id.length * 7919 + 13);
  const lin = g.createLinearGradient(0, 0, 0, H);
  scene.base.forEach((c, i) => lin.addColorStop(i / (scene.base.length - 1), c));
  g.fillStyle = lin; g.fillRect(0, 0, W, H);

  // soft light blobs
  g.globalCompositeOperation = 'lighter';
  for (const [x, y, rad, col, a] of scene.glows) {
    const R = rad * Math.max(W, H);
    const rg = g.createRadialGradient(x * W, y * H, 0, x * W, y * H, R);
    rg.addColorStop(0, hexA(col, a)); rg.addColorStop(1, hexA(col, 0));
    g.fillStyle = rg; g.fillRect(0, 0, W, H);
  }
  g.globalCompositeOperation = 'source-over';

  // arched windows (moonlight / warm cabin light)
  for (const [x, y, w, h, col] of scene.windows) {
    const X = x * W - (w * W) / 2, Y = y * H, ww = w * W, hh = h * H;
    g.save();
    g.shadowColor = col; g.shadowBlur = 80;
    const wg = g.createLinearGradient(0, Y, 0, Y + hh);
    wg.addColorStop(0, hexA(col, .4)); wg.addColorStop(1, hexA(col, .1));
    g.fillStyle = wg;
    g.beginPath(); g.moveTo(X, Y + hh); g.lineTo(X, Y + ww / 2); g.arc(X + ww / 2, Y + ww / 2, ww / 2, Math.PI, 0); g.lineTo(X + ww, Y + hh); g.closePath(); g.fill();
    g.shadowBlur = 0; g.strokeStyle = 'rgba(0,0,0,.55)'; g.lineWidth = Math.max(3, ww * .025);
    g.beginPath(); g.moveTo(X + ww / 2, Y); g.lineTo(X + ww / 2, Y + hh);
    for (let i = 1; i < 4; i++) { g.moveTo(X, Y + ww / 2 + (hh - ww / 2) * i / 4); g.lineTo(X + ww, Y + ww / 2 + (hh - ww / 2) * i / 4); }
    g.stroke(); g.restore();
  }

  // pine silhouettes
  if (scene.trees) {
    for (let layer = 0; layer < 3; layer++) {
      g.fillStyle = ['#0b1d14', '#08150e', '#040a07'][layer];
      const base = H * (.62 + layer * .12);
      for (let x = -40; x < W + 40; x += 30 + r() * 50) {
        const th = (120 + r() * 160) * (1 + layer * .35), tw = th * .38;
        g.beginPath(); g.moveTo(x, base - th); g.lineTo(x - tw / 2, base + 20); g.lineTo(x + tw / 2, base + 20); g.fill();
      }
      g.fillRect(0, base + 10, W, H);
    }
  }

  // bokeh lights (candles, lamps, city glow)
  const b = scene.bokeh, [x0, y0, x1, y1] = b.region;
  g.globalCompositeOperation = 'lighter';
  for (let i = 0; i < b.n; i++) {
    const x = (x0 + r() * (x1 - x0)) * W, y = (y0 + r() * (y1 - y0)) * H;
    const rad = b.r[0] + Math.pow(r(), 2) * (b.r[1] - b.r[0]);
    const col = b.colors[Math.floor(r() * b.colors.length)], a = b.alpha[0] + r() * (b.alpha[1] - b.alpha[0]);
    const rg = g.createRadialGradient(x, y, 0, x, y, rad * 3);
    rg.addColorStop(0, hexA(col, a)); rg.addColorStop(.35, hexA(col, a * .5)); rg.addColorStop(1, hexA(col, 0));
    g.fillStyle = rg; g.beginPath(); g.arc(x, y, rad * 3, 0, Math.PI * 2); g.fill();
  }
  g.globalCompositeOperation = 'source-over';
}
function hexA(hex, a) {
  const n = parseInt(hex.slice(1), 16);
  return `rgba(${n >> 16 & 255},${n >> 8 & 255},${n & 255},${a})`;
}

/* -------- apply -------- */
let userImg = null;
async function loadUserImage() {
  userImg = null;
  const b = settings.bg;
  const src = b.kind === 'upload' ? (await blobGet('bgImage').then(x => x && URL.createObjectURL(x))) : b.kind === 'url' ? b.value : null;
  if (!src) return;
  userImg = await new Promise(res => { const i = new Image(); i.crossOrigin = 'anonymous'; i.onload = () => res(i); i.onerror = () => { toast('Could not load that background image'); res(null); }; i.src = src; });
}

export async function applyScene() {
  const s = cur(), root = document.documentElement;
  root.dataset.scene = s.id;
  root.style.setProperty('--accent', settings.accent || s.accent);
  root.style.setProperty('--accent-2', s.accent2);
  root.style.setProperty('--bg-dim', settings.bgDim / 100);
  root.style.setProperty('--bg-blur', settings.bgBlur + 'px');
  document.body.classList.toggle('reduce-motion', !!settings.reduceMotion);
  const fire = $('#fire-glow');
  if (s.fire && !userImg) { fire.style.left = s.fire[0] * 100 + '%'; fire.style.top = s.fire[1] * 100 + '%'; fire.hidden = false; } else fire.hidden = true;
  paint(s, userImg);
  setParticles(settings.particles && !settings.reduceMotion ? s.particles : null);
  $$('.scene-card').forEach(c => c.classList.toggle('on', c.dataset.id === s.id && settings.bg.kind === 'scene'));
  const a = getComputedStyle(root).getPropertyValue('--accent').trim();
  refreshVizColors();
  if ($('#accent')) $('#accent').value = /^#[0-9a-f]{6}$/i.test(a) ? a : '#f5a524';
}

export function setScene(id, viaTransition = true) {
  const s = SCENES.find(x => x.id === id); if (!s) return null;
  set('scene', id); set('bg', { kind: 'scene', value: null }); userImg = null;
  const go = () => applyScene();
  viaTransition && document.startViewTransition && !settings.reduceMotion ? document.startViewTransition(go) : go();
  return s;
}
export function nextScene() { const i = SCENES.findIndex(s => s.id === settings.scene); return setScene(SCENES[(i + 1) % SCENES.length].id); }
export function findScene(q) { q = q.toLowerCase(); return SCENES.find(s => s.id === q || s.name.toLowerCase().includes(q) || s.particles === q || s.desc.toLowerCase().includes(q)); }

async function shrink(file, max = 2400) {
  const img = await createImageBitmap(file);
  const k = Math.min(1, max / Math.max(img.width, img.height));
  const c = new OffscreenCanvas(Math.round(img.width * k), Math.round(img.height * k));
  c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
  return c.convertToBlob({ type: 'image/jpeg', quality: .88 });
}

export async function initScene() {
  $('#scene-grid').innerHTML = SCENES.map(s => `<button class="scene-card" data-id="${s.id}"><canvas width="160" height="90"></canvas><span><b>${s.name}</b><small>${s.desc}</small></span></button>`).join('');
  // tiny previews
  $$('.scene-card').forEach(card => {
    const s = SCENES.find(x => x.id === card.dataset.id), c = $('canvas', card), g = c.getContext('2d');
    const lin = g.createLinearGradient(0, 0, 0, 90); s.base.forEach((col, i) => lin.addColorStop(i / (s.base.length - 1), col));
    g.fillStyle = lin; g.fillRect(0, 0, 160, 90); g.globalCompositeOperation = 'lighter';
    s.glows.forEach(([x, y, r, col, a]) => { const rg = g.createRadialGradient(x * 160, y * 90, 0, x * 160, y * 90, r * 160); rg.addColorStop(0, hexA(col, a * 1.4)); rg.addColorStop(1, hexA(col, 0)); g.fillStyle = rg; g.fillRect(0, 0, 160, 90); });
  });
  $('#scene-grid').addEventListener('click', e => { const c = e.target.closest('.scene-card'); if (c) setScene(c.dataset.id); });

  $('#accent').addEventListener('input', e => { set('accent', e.target.value); applyScene(); });
  $('#accent-reset').addEventListener('click', () => { set('accent', null); applyScene(); });
  const bind = (id, key, after) => { const el = $(id); if (el.type === 'checkbox') el.checked = settings[key]; else el.value = settings[key]; el.addEventListener('input', () => { set(key, el.type === 'checkbox' ? el.checked : +el.value); after?.(); }); };
  const outs = () => { $('#bg-dim-out').textContent = settings.bgDim + '%'; $('#bg-blur-out').textContent = settings.bgBlur + 'px'; };
  bind('#bg-dim', 'bgDim', () => { outs(); applyScene(); }); bind('#bg-blur', 'bgBlur', () => { outs(); applyScene(); }); outs();
  bind('#particles', 'particles', applyScene); bind('#reduce-motion', 'reduceMotion', applyScene);

  $('#bg-upload').addEventListener('change', async e => {
    const f = e.target.files[0]; if (!f) return;
    try { await blobSet('bgImage', typeof OffscreenCanvas !== 'undefined' ? await shrink(f) : f); set('bg', { kind: 'upload', value: 'idb' }); await loadUserImage(); applyScene(); toast('Background updated'); }
    catch { toast('Could not use that image'); }
    e.target.value = '';
  });
  $('#bg-url-btn').addEventListener('click', async () => {
    const r = await prompt('Background image URL', [{ name: 'url', label: 'Direct link to an image', placeholder: 'https://…/photo.jpg' }], 'Use');
    if (r?.url) { set('bg', { kind: 'url', value: r.url }); await loadUserImage(); applyScene(); }
  });
  $('#bg-scene').addEventListener('click', () => setScene(settings.scene));

  let t; addEventListener('resize', () => { clearTimeout(t); t = setTimeout(() => paint(cur(), userImg), 150); });
  await loadUserImage();
  applyScene();
}
