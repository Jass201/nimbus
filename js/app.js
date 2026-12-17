// Nimbus — app bootstrap: navigation, sheets, player bar, ask bar, settings, palette, shortcuts.
import { $, $$, store, toast, download, on, emit } from './core.js';
import { settings, set } from './settings.js';
import { initScene, SCENES, setScene, nextScene } from './scene.js';
import { initClock, renderClock } from './clock.js';
import { initWeather, refreshWeather } from './weather.js';
import { initTodo } from './todo.js';
import { initCalendar, renderCalendar } from './calendar.js';
import { initMedia, setMediaService, nowPlaying, togglePlayLocal, hasLocal, step } from './media.js';
import { initVisualizer, setVizStyle, VIZ_STYLES, toggleVizFullscreen } from './visualizer.js';
import { initFocus, setMode, toggleAmbient, AMBIENT, toggleTimer } from './focus.js';
import { initNotes, initLinks } from './extras.js';
import { initAssistant, send } from './assistant.js';
import { initHome, renderHome } from './home.js';

const VIEWS = ['home', 'focus', 'tasks', 'calendar', 'notes', 'visualizer'];
let view = 'home';

/* ---------------- views ---------------- */
export function navigate(v) {
  if (!VIEWS.includes(v)) return;
  view = v;
  const swap = () => {
    $$('.view').forEach(s => s.classList.toggle('active', s.dataset.view === v));
    $$('#nav .tab').forEach(t => t.classList.toggle('active', t.dataset.view === v));
  };
  document.startViewTransition && !settings.reduceMotion ? document.startViewTransition(swap) : swap();
  if (v === 'home') renderHome();
  if (v === 'visualizer') setTimeout(() => dispatchEvent(new Event('resize')), 50);
  history.replaceState(null, '', v === 'home' ? location.pathname : '#' + v);
  window.scrollTo({ top: 0, behavior: 'smooth' });
}

/* ---------------- sheets ---------------- */
let openSheetId = null;
export function sheet(id, force) {
  const show = force ?? openSheetId !== id;
  $$('.sheet').forEach(s => { const on = show && s.id === 'sheet-' + id; s.classList.toggle('open', on); s.setAttribute('aria-hidden', !on); });
  openSheetId = show ? id : null;
  $('#pl-expand').classList.toggle('on', openSheetId === 'player');
  $('#pl-chat').classList.toggle('on', openSheetId === 'chat');
  $('#pl-sounds').classList.toggle('on', openSheetId === 'sounds');
  if (show && id === 'chat' && matchMedia('(pointer: fine)').matches) setTimeout(() => $('#ai-input').focus({ preventScroll: true }), 150);
}

/* ---------------- player bar ---------------- */
function renderPlayer(np = nowPlaying()) {
  $('#np-title').textContent = np.title; $('#np-sub').textContent = np.sub;
  const art = $('#np-art'); art.className = 'np-art' + (np.svc ? ' svc-' + np.svc : '') + (np.playing ? ' spin' : '');
  $('#pl-play use').setAttribute('href', np.playing ? '#i-pause' : '#i-play');
}
function initPlayer() {
  $('#pl-play').addEventListener('click', () => { if (!(hasLocal() && togglePlayLocal())) sheet('player'); });
  $('#pl-prev').addEventListener('click', () => step(-1));
  $('#pl-next').addEventListener('click', () => step(1));
  $('#pl-expand').addEventListener('click', () => sheet('player'));
  $('#pl-chat').addEventListener('click', () => sheet('chat'));
  $('#pl-sounds').addEventListener('click', () => sheet('sounds'));
  $('#pl-viz').addEventListener('click', () => navigate('visualizer'));
  $('.np').addEventListener('click', () => sheet('player'));
  const a = $('#local-audio');
  $('#pl-vol').addEventListener('input', e => a.volume = e.target.value / 100);
  a.addEventListener('timeupdate', () => $('#pl-progress').style.width = (a.duration ? a.currentTime / a.duration * 100 : 0) + '%');
  $('.pl-progress').addEventListener('click', e => { if (a.duration) { const r = e.currentTarget.getBoundingClientRect(); a.currentTime = (e.clientX - r.left) / r.width * a.duration; } });
  $$('[data-close]').forEach(b => b.addEventListener('click', () => sheet(null, false)));
  document.addEventListener('pointerdown', e => {
    if (!openSheetId || e.target.closest('.sheet-card, .player, dialog, .palette, .drawer, .askbar, .toasts')) return;
    sheet(null, false);
  });
  on('media', renderPlayer);
  on('open-sheet', id => sheet(id, true));
  renderPlayer();
}

/* ---------------- ask bar ---------------- */
const ENGINES = {
  ddg: 'https://duckduckgo.com/?q=', google: 'https://www.google.com/search?q=', bing: 'https://www.bing.com/search?q=',
  brave: 'https://search.brave.com/search?q=', wiki: 'https://en.wikipedia.org/w/index.php?search=', yt: 'https://www.youtube.com/results?search_query=',
};
let askMode = 'ask';
function setAskMode(m) {
  askMode = m;
  $$('#ask-mode button').forEach(b => b.classList.toggle('on', b.dataset.mode === m));
  $('#ask-input').placeholder = m === 'ask' ? 'Ask anything, or tell me what to do…' : 'Search the web…';
}
function initAsk() {
  $('#ask-mode').addEventListener('click', e => { const b = e.target.closest('button'); if (b) { setAskMode(b.dataset.mode); $('#ask-input').focus(); } });
  $('#ask-form').addEventListener('submit', e => {
    e.preventDefault(); const q = $('#ask-input').value.trim(); if (!q) return;
    if (askMode === 'search') {
      const url = /^[\w-]+(\.[\w-]+)+(\/\S*)?$/.test(q) ? 'https://' + q : ENGINES[settings.searchEngine] + encodeURIComponent(q);
      window.open(url, '_blank', 'noopener');
    } else { sheet('chat', true); send(q); }
    $('#ask-input').value = '';
  });
}

/* ---------------- settings drawer ---------------- */
const openDrawer = (open = true) => { $('#settings').classList.toggle('open', open); $('#scrim').classList.toggle('on', open); $('#settings').setAttribute('aria-hidden', !open); };
function initSettings() {
  $('#btn-settings').addEventListener('click', () => openDrawer(true));
  $('#settings-close').addEventListener('click', () => openDrawer(false));
  $('#scrim').addEventListener('click', () => openDrawer(false));
  $('#btn-scene').addEventListener('click', () => { const s = nextScene(); toast(`${s.name}: ${s.desc}`); });
  const bind = (sel, key, after) => {
    const el = $(sel), isBox = el.type === 'checkbox';
    isBox ? el.checked = settings[key] : el.value = settings[key];
    el.addEventListener(isBox || el.tagName === 'SELECT' ? 'change' : 'input', () => {
      let v = isBox ? el.checked : el.value; if (key === 'weekStart') v = +v; set(key, v); after?.();
    });
  };
  bind('#user-name', 'name', renderHome);
  bind('#clock24', 'clock24', renderClock);
  bind('#units', 'units', () => refreshWeather(true));
  bind('#week-start', 'weekStart', renderCalendar);
  bind('#search-engine', 'searchEngine');
  bind('#show-links', 'showLinks', applyPrefs);
  bind('#show-quote', 'showQuote', applyPrefs);

  $('#backup-export').addEventListener('click', () => download(`nimbus-backup-${new Date().toISOString().slice(0, 10)}.json`, JSON.stringify({ app: 'nimbus', version: 2, data: store.dump() }, null, 2), 'application/json'));
  $('#backup-import').addEventListener('change', async e => {
    try { const j = JSON.parse(await e.target.files[0].text()); if (j.app !== 'nimbus') throw 0; store.load(j.data); toast('Backup restored, reloading…'); setTimeout(() => location.reload(), 800); }
    catch { toast('That isn’t a Nimbus backup file'); }
  });
  $('#reset-all').addEventListener('click', () => {
    if (!confirm('Erase all Nimbus data on this device (tasks, events, notes, settings)? This cannot be undone.')) return;
    store.clear(); indexedDB.deleteDatabase('nimbus'); location.reload();
  });
}
function applyPrefs() {
  $('#links-row').classList.toggle('hidden', !settings.showLinks);
  $('#quote').classList.toggle('hidden', !settings.showQuote);
}

/* ---------------- command palette ---------------- */
function commands() {
  return [
    ...VIEWS.map((v, i) => ({ name: `Go to ${v[0].toUpperCase() + v.slice(1)}`, hint: String(i + 1), run: () => navigate(v) })),
    ...SCENES.map(s => ({ name: `Scene: ${s.name}`, hint: s.desc, run: () => setScene(s.id) })),
    { name: 'Focus: Start / pause', hint: 'Space', run: toggleTimer },
    { name: 'Focus: Short break', run: () => { setMode('short', true); navigate('focus'); } },
    ...AMBIENT.map(a => ({ name: `Sound: ${a.name.replace(/^\S+\s/, '')}`, hint: 'toggle', run: () => toggleAmbient(a.id) })),
    { name: 'Sound: Stop all', run: () => AMBIENT.forEach(a => toggleAmbient(a.id, false)) },
    { name: 'Music: Open player', run: () => sheet('player', true) },
    ...['spotify', 'apple', 'youtube', 'local'].map(s => ({ name: `Music: ${{ spotify: 'Spotify', apple: 'Apple Music', youtube: 'YouTube Music', local: 'Local files' }[s]}`, run: () => { setMediaService(s); sheet('player', true); } })),
    ...VIZ_STYLES.map(s => ({ name: `Visualizer: ${s}`, run: () => { setVizStyle(s); navigate('visualizer'); } })),
    { name: 'Assistant: Open chat', run: () => sheet('chat', true) },
    { name: 'Zen mode', hint: 'Z', run: () => document.body.classList.toggle('zen') },
    { name: 'Open settings', hint: ',', run: () => openDrawer(true) },
    { name: 'Export backup', run: () => $('#backup-export').click() },
  ];
}
let palIdx = 0, palItems = [];
function openPalette(open = true) {
  $('#palette').classList.toggle('open', open); $('#palette').setAttribute('aria-hidden', !open);
  if (open) { $('#palette-input').value = ''; palIdx = 0; renderPalette(); setTimeout(() => $('#palette-input').focus(), 30); }
}
const fuzzy = (q, s) => { q = q.toLowerCase(); s = s.toLowerCase(); let i = 0; for (const ch of s) if (ch === q[i]) i++; return i === q.length; };
function renderPalette() {
  const q = $('#palette-input').value.trim();
  palItems = q.startsWith('>') ? [{ name: `Ask: ${q.slice(1).trim() || '…'}`, hint: 'assistant', run: () => { sheet('chat', true); send(q.slice(1)); } }]
    : commands().filter(c => !q || fuzzy(q, c.name)).slice(0, 40);
  if (!palItems.length && q) palItems = [{ name: `Ask: ${q}`, hint: 'assistant', run: () => { sheet('chat', true); send(q); } }];
  palIdx = Math.min(palIdx, Math.max(0, palItems.length - 1));
  $('#palette-list').innerHTML = palItems.map((c, i) => `<li class="${i === palIdx ? 'on' : ''}" data-i="${i}">${c.name}<small>${c.hint || ''}</small></li>`).join('');
}
function runPalette(i) { const c = palItems[i]; openPalette(false); c?.run(); }
function initPalette() {
  $('#btn-palette').addEventListener('click', () => openPalette(true));
  $('#palette').addEventListener('click', e => { if (e.target.id === 'palette') openPalette(false); const li = e.target.closest('li[data-i]'); if (li) runPalette(+li.dataset.i); });
  $('#palette-input').addEventListener('input', () => { palIdx = 0; renderPalette(); });
  $('#palette-input').addEventListener('keydown', e => {
    if (e.key === 'ArrowDown') { palIdx = (palIdx + 1) % palItems.length; renderPalette(); e.preventDefault(); }
    if (e.key === 'ArrowUp') { palIdx = (palIdx - 1 + palItems.length) % palItems.length; renderPalette(); e.preventDefault(); }
    if (e.key === 'Enter') runPalette(palIdx);
    if (e.key === 'Escape') openPalette(false);
    $('#palette-list li.on')?.scrollIntoView({ block: 'nearest' });
  });
}

/* ---------------- keyboard ---------------- */
function initKeys() {
  document.addEventListener('keydown', e => {
    if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') { e.preventDefault(); openPalette(!$('#palette').classList.contains('open')); return; }
    if (e.key === 'Escape') { openPalette(false); openDrawer(false); sheet(null, false); document.body.classList.remove('zen'); }
    const typing = /^(INPUT|TEXTAREA|SELECT)$/.test(document.activeElement.tagName) || document.activeElement.isContentEditable;
    if (typing || e.metaKey || e.ctrlKey || e.altKey) return;
    if (/^[1-6]$/.test(e.key)) navigate(VIEWS[+e.key - 1]);
    else if (e.key === '/') { e.preventDefault(); if (view !== 'home') navigate('home'); setTimeout(() => $('#ask-input').focus(), 60); }
    else if (e.key === ' ' && view === 'focus') { e.preventDefault(); toggleTimer(); }
    else if (e.key.toLowerCase() === 's') { const s = nextScene(); toast(`${s.name}: ${s.desc}`); }
    else if (e.key.toLowerCase() === 'z') document.body.classList.toggle('zen');
    else if (e.key.toLowerCase() === 'f' && view === 'visualizer') toggleVizFullscreen();
    else if (e.key === ',') openDrawer(true);
  });
}

/* ---------------- boot ---------------- */
function initNav() {
  $('#nav').addEventListener('click', e => { const t = e.target.closest('.tab'); if (t) navigate(t.dataset.view); });
  $('.brand').addEventListener('click', e => { e.preventDefault(); navigate('home'); });
  on('navigate', navigate);
  const h = location.hash.slice(1); if (VIEWS.includes(h)) navigate(h);
}

async function boot() {
  const steps = [initScene, initClock, initWeather, initTodo, initCalendar, initMedia, initVisualizer, initFocus, initNotes, initLinks,
    initAssistant, initHome, initPlayer, initAsk, initSettings, initPalette, initKeys, initNav, applyPrefs];
  for (const s of steps) { try { await s(); } catch (err) { console.error(`[nimbus] ${s.name} failed`, err); } }
  if (!store.get('welcomed2', false)) { store.set('welcomed2', true); setTimeout(() => toast('Welcome to Nimbus. Press S to change the scene, Ctrl/⌘ K for commands'), 1200); }
}
boot();
