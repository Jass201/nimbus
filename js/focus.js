// Focus timer (Pomodoro) + generative ambient sounds (no audio files needed).
import { $, $$, store, toast, emit, esc, ymd } from './core.js';
import { audio, setLive } from './audio.js';

const DUR = { focus: 25, short: 5, long: 15 };
const LABEL = { focus: 'Focus', short: 'Short break', long: 'Long break' };
let mode = 'focus', total = DUR.focus * 60, left = total, timer = null, endAt = 0;
let sessions = store.get('focusSessions', { date: new Date().toDateString(), n: 0 });
if (sessions.date !== new Date().toDateString()) sessions = { date: new Date().toDateString(), n: 0 };
let days = store.get('focusDays', []); // ymd strings with ≥1 finished focus session

export function streak() {
  const set = new Set(days); let n = 0; const d = new Date();
  if (!set.has(ymd(d))) d.setDate(d.getDate() - 1); // today not done yet: count up to yesterday
  while (set.has(ymd(d))) { n++; d.setDate(d.getDate() - 1); }
  return n;
}
export const fmt = s => `${String(Math.floor(s / 60)).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`;

const QUOTES = [
  ['Breathe. Let go. And remind yourself that this very moment is the only one you know you have for sure.', 'Oprah Winfrey'],
  ['The secret of getting ahead is getting started.', 'Mark Twain'],
  ['Concentrate all your thoughts upon the work in hand.', 'Alexander Graham Bell'],
  ['It always seems impossible until it’s done.', 'Nelson Mandela'],
  ['Simplicity is the ultimate sophistication.', 'Leonardo da Vinci'],
  ['Well done is better than well said.', 'Benjamin Franklin'],
  ['The best way out is always through.', 'Robert Frost'],
  ['Slow down. Calm down. Don’t worry. Don’t hurry. Trust the process.', 'Alexandra Stoddard'],
];

function render() {
  $('#focus-time').textContent = fmt(left);
  $('#focus-progress').style.width = (100 * (1 - left / total)) + '%';
  $('#focus-count').textContent = `${sessions.n} session${sessions.n === 1 ? '' : 's'} today`;
  const st = streak();
  const fs = $('#focus-streak'); fs.hidden = !st; fs.innerHTML = `<svg class="i"><use href="#i-flame"/></svg> ${st}`; fs.title = `${st}-day streak`;
  $('#focus-start').textContent = timer ? 'PAUSE' : (left < total ? 'RESUME' : 'START');
  const inCycle = sessions.n % 4;
  $('#focus-dots').innerHTML = [0, 1, 2, 3].map(k => `<i class="${k < inCycle ? 'on' : ''} ${k === inCycle && mode === 'focus' ? 'cur' : ''}"></i>`).join('');
  if (timer) document.title = `${fmt(left)} · ${LABEL[mode]}`; else if (document.title.includes('·')) document.title = 'Nimbus';
  emit('focus', timerState());
}

function chime() {
  const { ctx } = audio();
  [523.25, 659.25, 783.99].forEach((f, i) => {
    const o = ctx.createOscillator(), gn = ctx.createGain();
    o.type = 'sine'; o.frequency.value = f;
    gn.gain.setValueAtTime(0, ctx.currentTime + i * .18);
    gn.gain.linearRampToValueAtTime(.25, ctx.currentTime + i * .18 + .02);
    gn.gain.exponentialRampToValueAtTime(.001, ctx.currentTime + i * .18 + 1.2);
    o.connect(gn).connect(ctx.destination); o.start(ctx.currentTime + i * .18); o.stop(ctx.currentTime + i * .18 + 1.3);
  });
}

function done() {
  stop(); chime();
  if (mode === 'focus') { sessions.n++; store.set('focusSessions', sessions); const t = ymd(new Date()); if (!days.includes(t)) { days.push(t); days = days.slice(-400); store.set('focusDays', days); } }
  const msg = mode === 'focus' ? 'Focus session complete — take a break ☕' : 'Break over — back to it 💪';
  toast(msg);
  if (window.Notification?.permission === 'granted') new Notification('Nimbus', { body: msg });
  setMode(mode === 'focus' ? (sessions.n % 4 === 0 ? 'long' : 'short') : 'focus');
}

function tick() { left = Math.max(0, Math.round((endAt - Date.now()) / 1000)); render(); if (left <= 0) done(); }
export function start(minutes) {
  if (minutes) { total = left = Math.round(minutes * 60); }
  if (window.Notification && Notification.permission === 'default') Notification.requestPermission();
  endAt = Date.now() + left * 1000; clearInterval(timer); timer = setInterval(tick, 250); render();
}
export function stop() { clearInterval(timer); timer = null; render(); }
export function reset() { stop(); left = total; render(); }
export function setMode(m, autostart = false) {
  mode = m; stop(); total = left = DUR[m] * 60;
  $$('#focus-mode .pill').forEach(t => t.classList.toggle('on', t.dataset.m === m));
  render(); if (autostart) start();
}
export const timerState = () => ({ running: !!timer, left, total, mode, label: LABEL[mode], sessions: sessions.n, streak: streak(), intent: store.get('focusIntent', '') });
export const toggleTimer = () => (timer ? stop() : start());
export function skip() { stop(); if (mode === 'focus') { left = 0; done(); } else setMode('focus'); }

/* ---------------- ambient sound generator ---------------- */
const SOUNDS = [
  { id: 'rain', name: '🌧️ Rain' }, { id: 'waves', name: '🌊 Waves' },
  { id: 'brown', name: '🟤 Brown noise' }, { id: 'white', name: '⚪ White noise' },
  { id: 'fire', name: '🔥 Fireplace' }, { id: 'drone', name: '🎐 Drone' },
];
const amb = {}; // id -> {gain, nodes, on}
let ambVol = store.get('ambVol', {});

function noiseBuffer(ctx, type) {
  const len = ctx.sampleRate * 4, buf = ctx.createBuffer(2, len, ctx.sampleRate);
  for (let c = 0; c < 2; c++) {
    const d = buf.getChannelData(c); let last = 0, b0 = 0, b1 = 0, b2 = 0;
    for (let i = 0; i < len; i++) {
      const w = Math.random() * 2 - 1;
      if (type === 'brown') { last = (last + 0.02 * w) / 1.02; d[i] = last * 3.5; }
      else if (type === 'pink') { b0 = .99765 * b0 + w * .099; b1 = .963 * b1 + w * .2965; b2 = .57 * b2 + w * 1.0526; d[i] = (b0 + b1 + b2 + w * .1848) * .2; }
      else d[i] = w * .5;
    }
  }
  return buf;
}

function build(id) {
  const { ctx, out } = audio();
  const gain = ctx.createGain(); gain.gain.value = 0; gain.connect(out);
  const nodes = [];
  const loop = type => { const s = ctx.createBufferSource(); s.buffer = noiseBuffer(ctx, type); s.loop = true; s.start(); nodes.push(s); return s; };
  if (id === 'white') loop('white').connect(gain);
  if (id === 'brown') loop('brown').connect(gain);
  if (id === 'rain') {
    const s = loop('pink'), hp = ctx.createBiquadFilter(); hp.type = 'highpass'; hp.frequency.value = 800;
    const lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 9000;
    s.connect(hp).connect(lp).connect(gain);
  }
  if (id === 'waves') {
    const s = loop('brown'), lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 600;
    const swell = ctx.createGain(); swell.gain.value = .5;
    const lfo = ctx.createOscillator(); lfo.frequency.value = 0.09; const lg = ctx.createGain(); lg.gain.value = .45;
    lfo.connect(lg).connect(swell.gain); lfo.start(); nodes.push(lfo);
    s.connect(lp).connect(swell).connect(gain);
  }
  if (id === 'fire') {
    const s = loop('brown'), lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 400; s.connect(lp).connect(gain);
    // crackles: short random clicks
    const crack = ctx.createBufferSource(), len = ctx.sampleRate * 6, b = ctx.createBuffer(1, len, ctx.sampleRate), d = b.getChannelData(0);
    for (let i = 0; i < len; i++) if (Math.random() < 0.00035) { const amp = Math.random(); for (let k = 0; k < 300 && i + k < len; k++) d[i + k] += (Math.random() * 2 - 1) * amp * Math.exp(-k / 40); }
    crack.buffer = b; crack.loop = true; const hp = ctx.createBiquadFilter(); hp.type = 'highpass'; hp.frequency.value = 1500;
    crack.connect(hp).connect(gain); crack.start(); nodes.push(crack);
  }
  if (id === 'drone') {
    const lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 900; lp.connect(gain);
    [110, 164.81, 220, 277.18].forEach((f, i) => {
      const o = ctx.createOscillator(); o.type = i % 2 ? 'triangle' : 'sine'; o.frequency.value = f; o.detune.value = (Math.random() - .5) * 12;
      const og = ctx.createGain(); og.gain.value = .12;
      const lfo = ctx.createOscillator(); lfo.frequency.value = .05 + i * .03; const lg = ctx.createGain(); lg.gain.value = .08;
      lfo.connect(lg).connect(og.gain); lfo.start(); o.connect(og).connect(lp); o.start(); nodes.push(o, lfo);
    });
  }
  return { gain, nodes, on: false };
}

export function toggleAmbient(id, force) {
  const { ctx } = audio();
  amb[id] ||= build(id);
  const a = amb[id]; a.on = force ?? !a.on;
  const v = (ambVol[id] ?? 60) / 100;
  a.gain.gain.cancelScheduledValues(ctx.currentTime);
  a.gain.gain.setTargetAtTime(a.on ? v * (id === 'white' ? .35 : .8) : 0, ctx.currentTime, .4);
  $$(`.amb[data-id="${id}"]`).forEach(el => el.classList.toggle('on', a.on));
  emit('ambient', ambientOn());
  setLive('ambient', Object.values(amb).some(x => x.on));
  return a.on;
}
export const AMBIENT = SOUNDS;
export const ambientOn = () => SOUNDS.filter(x => amb[x.id]?.on).map(x => x.id);

export function initFocus() {
  const chipHtml = SOUNDS.map(s => `<label class="amb" data-id="${s.id}"><span>${s.name}</span><input type="range" min="0" max="100" value="${ambVol[s.id] ?? 60}" aria-label="${s.name} volume" /></label>`).join('');
  ['#amb-grid', '#amb-grid-mini'].forEach(sel => {
    const g = $(sel); if (!g) return; g.innerHTML = chipHtml;
    g.addEventListener('click', e => { const c = e.target.closest('.amb'); if (c && e.target.type !== 'range') { e.preventDefault(); toggleAmbient(c.dataset.id); } });
    g.addEventListener('input', e => {
      const id = e.target.closest('.amb').dataset.id; ambVol[id] = +e.target.value; store.set('ambVol', ambVol);
      $$(`.amb[data-id="${id}"] input`).forEach(r => { if (r !== e.target) r.value = e.target.value; });
      if (amb[id]?.on) toggleAmbient(id, true);
    });
  });
  $('#focus-start').addEventListener('click', toggleTimer);
  $('#focus-reset').addEventListener('click', reset);
  $('#focus-skip').addEventListener('click', skip);
  $('#focus-mode').addEventListener('click', e => { const b = e.target.closest('.pill'); if (b) setMode(b.dataset.m); });
  const intent = $('#focus-intent'); intent.value = store.get('focusIntent', '');
  intent.addEventListener('input', () => { store.set('focusIntent', intent.value); emit('focus', timerState()); });
  intent.addEventListener('keydown', e => { if (e.key === 'Enter') { intent.blur(); if (!timer) start(); } });
  const [q, a] = QUOTES[Math.floor(Date.now() / 864e5) % QUOTES.length];
  $('#quote').innerHTML = `“${esc(q)}”<cite>— ${esc(a)}</cite>`;
  render();
}
