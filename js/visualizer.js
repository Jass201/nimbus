// Audio visualizer with swappable animation styles.
import { $, store, toast, prefersReduced } from './core.js';
import { audio, getAnalyser, isLive, setLive } from './audio.js';

const canvas = $('#viz');
const g = canvas.getContext('2d');
let style = store.get('vizStyle', 'bars');
let source = 'auto';
let freq = new Uint8Array(1024), wave = new Uint8Array(2048);
let captureStream = null, micNode = null;
let W = 0, H = 0, DPR = 1, t0 = performance.now(), particles = [], terrainRows = [];

function cssVar(n) { return getComputedStyle(document.documentElement).getPropertyValue(n).trim() || '#7c9cff'; }
let colA = '#7c9cff', colB = '#ff7ad9';
export function refreshVizColors() { colA = cssVar('--accent'); colB = cssVar('--accent-2'); }

function resize() {
  const r = canvas.getBoundingClientRect();
  DPR = Math.min(2, window.devicePixelRatio || 1);
  W = Math.max(1, r.width); H = Math.max(1, r.height);
  canvas.width = W * DPR; canvas.height = H * DPR;
  g.setTransform(DPR, 0, 0, DPR, 0, 0);
}

// Fake but musical-looking spectrum for "ambient" mode (no audio)
function synth(t) {
  const n = freq.length;
  for (let i = 0; i < n; i++) {
    const x = i / n;
    const v = (Math.sin(t * 1.3 + x * 9) + Math.sin(t * 0.7 + x * 23) * .6 + Math.sin(t * 2.1 - x * 4) * .4) / 2;
    freq[i] = Math.max(0, (0.55 + v * 0.35) * 255 * Math.pow(1 - x, 1.4));
  }
  for (let i = 0; i < wave.length; i++) wave[i] = 128 + Math.sin(i / 40 + t * 3) * 30 * Math.sin(t * .8) + Math.sin(i / 9 + t * 5) * 8;
}

function sample(t) {
  const an = getAnalyser();
  const useReal = an && (source === 'mic' || source === 'tab' || (source === 'auto' && isLive()));
  if (useReal) { an.getByteFrequencyData(freq); an.getByteTimeDomainData(wave); }
  else synth(t);
  $('#viz-hint').style.opacity = useReal ? 0 : 1;
}
const band = (a, b) => { let s = 0; const i0 = Math.floor(a * 1024), i1 = Math.max(i0 + 1, Math.floor(b * 1024)); for (let i = i0; i < i1; i++) s += freq[i]; return s / (i1 - i0) / 255; };
const grad = (x0, y0, x1, y1) => { const gr = g.createLinearGradient(x0, y0, x1, y1); gr.addColorStop(0, colA); gr.addColorStop(1, colB); return gr; };

const STYLES = {
  bars() {
    g.clearRect(0, 0, W, H);
    const n = Math.min(96, Math.floor(W / 7)), bw = W / n;
    g.fillStyle = grad(0, H, W, 0);
    for (let i = 0; i < n; i++) {
      const v = freq[Math.floor(Math.pow(i / n, 1.6) * 700)] / 255;
      const h = Math.max(2, v * H * .92);
      g.beginPath(); g.roundRect(i * bw + 1.5, H - h, bw - 3, h, 3); g.fill();
    }
  },
  mirror() {
    g.fillStyle = 'rgba(0,0,0,0.12)'; g.globalCompositeOperation = 'destination-out'; g.fillRect(0, 0, W, H); g.globalCompositeOperation = 'source-over';
    g.lineWidth = 2.5; g.strokeStyle = grad(0, 0, W, 0); g.shadowBlur = 14; g.shadowColor = colA;
    for (const dir of [1, -1]) {
      g.beginPath();
      for (let i = 0; i <= 128; i++) {
        const x = (i / 128) * W, v = (wave[Math.floor(i * 16)] - 128) / 128;
        const amp = band(0, .1) * .6 + .25;
        const y = H / 2 + dir * Math.abs(v) * H * amp + v * 10;
        i ? g.lineTo(x, y) : g.moveTo(x, y);
      }
      g.stroke();
    }
    g.shadowBlur = 0;
  },
  radial(t) {
    g.clearRect(0, 0, W, H);
    const cx = W / 2, cy = H / 2, r = Math.min(W, H) * .22 * (1 + band(0, .05) * .25), n = 120;
    g.save(); g.translate(cx, cy); g.rotate(t * .1);
    for (let i = 0; i < n; i++) {
      const v = freq[Math.floor((i < n / 2 ? i : n - i) / (n / 2) * 500)] / 255;
      const a = (i / n) * Math.PI * 2, len = v * Math.min(W, H) * .32 + 2;
      g.strokeStyle = i % 2 ? colA : colB; g.lineWidth = 3; g.lineCap = 'round';
      g.beginPath(); g.moveTo(Math.cos(a) * r, Math.sin(a) * r); g.lineTo(Math.cos(a) * (r + len), Math.sin(a) * (r + len)); g.stroke();
    }
    g.restore();
    g.beginPath(); g.arc(cx, cy, r * .82, 0, Math.PI * 2); g.fillStyle = grad(cx - r, cy - r, cx + r, cy + r); g.globalAlpha = .25 + band(0, .05) * .5; g.fill(); g.globalAlpha = 1;
  },
  particles(t) {
    g.fillStyle = 'rgba(0,0,0,0.18)'; g.globalCompositeOperation = 'destination-out'; g.fillRect(0, 0, W, H); g.globalCompositeOperation = 'source-over';
    const bass = band(0, .06), mid = band(.06, .3);
    const target = Math.floor(60 + mid * 160);
    while (particles.length < target) particles.push({ x: W / 2, y: H / 2, a: Math.random() * Math.PI * 2, s: .4 + Math.random() * 1.6, r: 1 + Math.random() * 2.5, c: Math.random() < .5 ? 0 : 1, life: 0 });
    particles = particles.filter(p => p.life < 260 && p.x > -10 && p.x < W + 10 && p.y > -10 && p.y < H + 10);
    for (const p of particles) {
      const sp = p.s * (1 + bass * 5);
      p.a += Math.sin(t + p.life * .02) * .02;
      p.x += Math.cos(p.a) * sp; p.y += Math.sin(p.a) * sp; p.life++;
      g.beginPath(); g.arc(p.x, p.y, p.r * (1 + bass), 0, Math.PI * 2); g.fillStyle = p.c ? colA : colB; g.fill();
    }
  },
  orb(t) {
    g.clearRect(0, 0, W, H);
    const cx = W / 2, cy = H / 2, base = Math.min(W, H) * .26, bass = band(0, .06);
    for (let layer = 0; layer < 3; layer++) {
      g.beginPath();
      for (let i = 0; i <= 90; i++) {
        const a = (i / 90) * Math.PI * 2;
        const f = freq[Math.floor((Math.abs(Math.sin(a * 1.5 + layer)) * 300))] / 255;
        const r = base * (1 + bass * .35 + layer * .12) + f * base * .35 + Math.sin(a * 3 + t * (1 + layer * .4)) * 6;
        const x = cx + Math.cos(a) * r, y = cy + Math.sin(a) * r;
        i ? g.lineTo(x, y) : g.moveTo(x, y);
      }
      g.closePath();
      const gr = g.createRadialGradient(cx, cy, 0, cx, cy, base * 1.6);
      gr.addColorStop(0, layer ? colB : colA); gr.addColorStop(1, 'transparent');
      g.globalAlpha = .55 - layer * .14; g.fillStyle = gr; g.fill();
    }
    g.globalAlpha = 1;
  },
  rings(t) {
    g.clearRect(0, 0, W, H);
    const cx = W / 2, cy = H / 2, maxR = Math.hypot(W, H) / 2;
    for (let i = 0; i < 10; i++) {
      const v = band(i / 14, (i + 1) / 14);
      const r = ((t * 30 + i * maxR / 10) % maxR);
      g.beginPath(); g.arc(cx, cy, r, 0, Math.PI * 2);
      g.strokeStyle = i % 2 ? colA : colB; g.lineWidth = 1 + v * 10; g.globalAlpha = (1 - r / maxR) * (.3 + v); g.stroke();
    }
    g.globalAlpha = 1;
  },
  terrain() {
    g.clearRect(0, 0, W, H);
    const cols = 64, row = []; for (let i = 0; i < cols; i++) row.push(freq[Math.floor(Math.pow(i / cols, 1.5) * 600)] / 255);
    terrainRows.unshift(row); if (terrainRows.length > 28) terrainRows.pop();
    for (let r = terrainRows.length - 1; r >= 0; r--) {
      const k = r / 28, y0 = H * .35 + k * H * .6, spread = .35 + k * .75, data = terrainRows[r];
      g.beginPath();
      for (let i = 0; i < cols; i++) {
        const sym = data[i < cols / 2 ? cols / 2 - 1 - i : i - cols / 2] || 0;
        const x = W / 2 + (i / (cols - 1) - .5) * W * spread, y = y0 - sym * H * .35 * (1 - k * .6);
        i ? g.lineTo(x, y) : g.moveTo(x, y);
      }
      g.strokeStyle = r % 2 ? colA : colB; g.globalAlpha = 1 - k; g.lineWidth = 1.5; g.stroke();
    }
    g.globalAlpha = 1;
  },
};

function frame(now) {
  requestAnimationFrame(frame);
  if (document.hidden || W < 2) return;
  const card = canvas.closest('.card');
  if (card && card.classList.contains('hidden')) return;
  const t = (now - t0) / 1000;
  sample(t);
  (STYLES[style] || STYLES.bars)(prefersReduced() ? 0 : t);
}

async function setSource(s) {
  // tear down previous capture
  if (captureStream) { captureStream.getTracks().forEach(tr => tr.stop()); captureStream = null; }
  if (micNode) { micNode.disconnect(); micNode = null; }
  setLive('capture', false);
  source = s;
  if (s === 'mic' || s === 'tab') {
    try {
      const { ctx, analyser } = audio();
      if (s === 'mic') captureStream = await navigator.mediaDevices.getUserMedia({ audio: true });
      else {
        // Chrome/Edge: choose "This tab" and tick "Share tab audio" to visualize the Spotify/YouTube/Apple embeds
        captureStream = await navigator.mediaDevices.getDisplayMedia({ video: true, audio: true, preferCurrentTab: true, selfBrowserSurface: 'include', systemAudio: 'include' });
        captureStream.getVideoTracks().forEach(tr => tr.stop());
        if (!captureStream.getAudioTracks().length) throw new Error('No audio shared — tick “Share tab audio”.');
      }
      micNode = ctx.createMediaStreamSource(captureStream);
      micNode.connect(analyser); // not to speakers (avoids feedback)
      setLive('capture', true);
      captureStream.getAudioTracks()[0].addEventListener('ended', () => { $('#viz-source').value = 'auto'; setSource('auto'); });
      toast(s === 'mic' ? '🎙️ Listening to microphone' : '🔊 Capturing tab audio');
    } catch (e) {
      toast(e.message?.includes('audio') ? e.message : 'Audio capture was cancelled or isn’t supported here');
      $('#viz-source').value = 'auto'; source = 'auto';
    }
  }
}

export function setVizStyle(s) { if (STYLES[s]) { style = s; store.set('vizStyle', s); $('#viz-style').value = s; particles = []; terrainRows = []; } }
export const VIZ_STYLES = Object.keys(STYLES);
export function toggleVizFullscreen() {
  const w = $('#viz-wrap');
  document.fullscreenElement ? document.exitFullscreen() : w.requestFullscreen?.();
}

export function initVisualizer() {
  if (!g.roundRect) g.roundRect = function (x, y, w, h) { this.rect(x, y, w, h); };
  refreshVizColors();
  $('#viz-style').value = style;
  $('#viz-style').addEventListener('change', e => setVizStyle(e.target.value));
  $('#viz-source').addEventListener('change', e => setSource(e.target.value));
  $('#viz-full').addEventListener('click', toggleVizFullscreen);
  $('#viz-wrap').addEventListener('dblclick', toggleVizFullscreen);
  new ResizeObserver(resize).observe($('#viz-wrap'));
  resize();
  requestAnimationFrame(frame);
}
