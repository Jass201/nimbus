// Nimbus — app bootstrap: layout, settings drawer, command palette, shortcuts.
import { $, $$, store, toast, download, on } from './core.js';
import { settings, set, THEMES } from './settings.js';
import { initTheme, applyTheme, nextTheme } from './theme.js';
import { initClock, renderClock } from './clock.js';
import { initWeather, refreshWeather } from './weather.js';
import { initTodo } from './todo.js';
import { initCalendar, renderCalendar } from './calendar.js';
import { initMedia, setMediaService } from './media.js';
import { initVisualizer, setVizStyle, VIZ_STYLES, toggleVizFullscreen } from './visualizer.js';
import { initFocus, setMode, toggleAmbient, AMBIENT, stop as stopTimer, timerState } from './focus.js';
import { initNotes, initLinks } from './extras.js';
import { initBackground, PRESETS, setBackground } from './background.js';
import { initAssistant, send } from './assistant.js';

const WIDGETS = [
  ['weather', 'Weather'], ['todo', 'To-do'], ['calendar', 'Calendar'], ['media', 'Music'], ['visualizer', 'Visualizer'],
  ['assistant', 'Assistant'], ['focus', 'Focus'], ['notes', 'Notes'], ['links', 'Quick links'],
];
const TABS = ['media', 'visualizer', 'assistant', 'focus', 'notes', 'links'];

/* ---------------- layout: show/hide widgets ---------------- */
function applyLayout() {
  WIDGETS.forEach(([id]) => {
    const hidden = settings.hidden.includes(id);
    $$(`[data-widget="${id}"]`).forEach(el => el.classList.toggle('hidden', hidden && !TABS.includes(id)));
    $(`.dock-tab[data-tab="${id}"]`)?.classList.toggle('hidden', hidden);
    if (hidden && openTab === id) toggleTab(id, false);
  });
  const sideEmpty = ['todo', 'calendar'].every(id => settings.hidden.includes(id));
  $('#sidebar').classList.toggle('hidden', sideEmpty);
  $('#dock').classList.toggle('hidden', TABS.every(id => settings.hidden.includes(id)));
}
function initLayout() {
  applyLayout();
  $('#widget-toggles').innerHTML = WIDGETS.map(([id, name]) => `<label>${name}<input type="checkbox" class="switch" data-w="${id}" ${settings.hidden.includes(id) ? '' : 'checked'}></label>`).join('');
  $('#widget-toggles').addEventListener('change', e => {
    const id = e.target.dataset.w;
    set('hidden', e.target.checked ? settings.hidden.filter(x => x !== id) : [...settings.hidden, id]);
    applyLayout();
  });
}

/* ---------------- dock: small tabs that open one panel at a time ---------------- */
let openTab = null;
export function toggleTab(id, force) {
  const show = force ?? openTab !== id;
  $$('.dock-panel > .card').forEach(c => c.classList.toggle('open', show && c.dataset.widget === id));
  $$('.dock-tab').forEach(t => t.classList.toggle('active', show && t.dataset.tab === id));
  openTab = show ? id : null;
  if (show) {
    window.dispatchEvent(new Event('resize'));
    const focusEl = { assistant: '#ai-input', notes: '#notes', media: '#media-url' }[id];
    if (focusEl && matchMedia('(pointer: fine)').matches) setTimeout(() => $(focusEl)?.focus({ preventScroll: true }), 120);
  }
}
function initDock() {
  $('#dock').addEventListener('click', e => { const t = e.target.closest('.dock-tab'); if (t) toggleTab(t.dataset.tab); });
  document.addEventListener('pointerdown', e => {
    if (!openTab) return;
    if (e.target.closest('.dock, .dock-panel > .card.open, dialog, .palette, .drawer, .toasts')) return;
    toggleTab(openTab, false);
  });
  // live indicators: timer countdown on the Focus tab, dot when sound is playing
  setInterval(() => {
    const ts = timerState(), f = $('.dock-tab[data-tab="focus"]');
    $('.lbl', f).textContent = ts.running ? `${String(Math.floor(ts.left / 60)).padStart(2, '0')}:${String(ts.left % 60).padStart(2, '0')}` : 'Focus';
    f.classList.toggle('live', ts.running || !!$('.amb.on'));
    $('.dock-tab[data-tab="media"]').classList.toggle('live', !$('#local-audio').paused);
  }, 500);
}

/* ---------------- settings drawer ---------------- */
const openDrawer = (open = true) => { $('#settings').classList.toggle('open', open); $('#scrim').classList.toggle('on', open); $('#settings').setAttribute('aria-hidden', !open); };
function initSettings() {
  $('#btn-settings').addEventListener('click', () => openDrawer(true));
  $('#settings-close').addEventListener('click', () => openDrawer(false));
  $('#scrim').addEventListener('click', () => openDrawer(false));

  const bind = (sel, key, prop = 'value', after) => {
    const el = $(sel); el[prop] = settings[key];
    el.addEventListener(prop === 'checked' || el.tagName === 'SELECT' ? 'change' : 'input', () => {
      let v = el[prop]; if (key === 'weekStart') v = +v; set(key, v); after?.();
    });
  };
  bind('#user-name', 'name', 'value', renderClock);
  bind('#clock24', 'clock24', 'checked', renderClock);
  bind('#clock-sec', 'clockSeconds', 'checked', renderClock);
  bind('#units', 'units', 'value', () => refreshWeather(true));
  bind('#week-start', 'weekStart', 'value', renderCalendar);

  $('#backup-export').addEventListener('click', () => download(`nimbus-backup-${new Date().toISOString().slice(0, 10)}.json`, JSON.stringify({ app: 'nimbus', version: 1, data: store.dump() }, null, 2), 'application/json'));
  $('#backup-import').addEventListener('change', async e => {
    try {
      const j = JSON.parse(await e.target.files[0].text());
      if (j.app !== 'nimbus') throw new Error();
      store.load(j.data); toast('Backup restored — reloading…'); setTimeout(() => location.reload(), 800);
    } catch { toast('That isn’t a Nimbus backup file'); }
  });
  $('#reset-all').addEventListener('click', () => {
    if (!confirm('Erase all Nimbus data on this device (tasks, events, notes, settings)? This cannot be undone.')) return;
    store.clear(); indexedDB.deleteDatabase('nimbus'); location.reload();
  });
}

/* ---------------- search ---------------- */
const ENGINES = {
  ddg: 'https://duckduckgo.com/?q=', google: 'https://www.google.com/search?q=', bing: 'https://www.bing.com/search?q=',
  brave: 'https://search.brave.com/search?q=', wiki: 'https://en.wikipedia.org/w/index.php?search=', yt: 'https://www.youtube.com/results?search_query=',
};
function initSearch() {
  const sel = $('#search-engine'); sel.value = settings.searchEngine;
  sel.addEventListener('change', () => set('searchEngine', sel.value));
  $('#search-form').addEventListener('submit', e => {
    e.preventDefault(); const q = $('#search-input').value.trim(); if (!q) return;
    if (/^[\w-]+(\.[\w-]+)+(\/\S*)?$/.test(q) && !q.includes(' ')) window.open('https://' + q, '_blank', 'noopener');
    else if (q.startsWith('>')) { send(q.slice(1)); $('#search-input').value = ''; toggleTab('assistant', true); return; }
    else window.open(ENGINES[sel.value] + encodeURIComponent(q), '_blank', 'noopener');
    $('#search-input').value = '';
  });
}

/* ---------------- command palette ---------------- */
function commands() {
  return [
    ...THEMES.map(t => ({ name: `Theme: ${t.name}`, hint: t.desc, run: () => { set('theme', t.id); applyTheme(true); } })),
    { name: 'Appearance: Dark', run: () => { set('appearance', 'dark'); applyTheme(true); } },
    { name: 'Appearance: Light', run: () => { set('appearance', 'light'); applyTheme(true); } },
    { name: 'Appearance: Match system', run: () => { set('appearance', 'auto'); applyTheme(true); } },
    ...PRESETS.map(p => ({ name: `Background: ${p.id}`, run: () => setBackground('preset', p.id) })),
    { name: 'Background: Theme default', run: () => setBackground('theme', null) },
    ...VIZ_STYLES.map(s => ({ name: `Visualizer: ${s}`, run: () => setVizStyle(s) })),
    { name: 'Visualizer: Fullscreen', hint: 'F', run: toggleVizFullscreen },
    { name: 'Focus: Start 25 min', run: () => setMode('focus', true) },
    { name: 'Focus: Short break', run: () => setMode('short', true) },
    { name: 'Focus: Stop', run: stopTimer },
    ...AMBIENT.map(a => ({ name: `Sound: ${a.name.replace(/^\S+\s/, '')}`, hint: 'toggle', run: () => toggleAmbient(a.id) })),
    { name: 'Sound: Stop all', run: () => AMBIENT.forEach(a => toggleAmbient(a.id, false)) },
    ...['spotify', 'apple', 'youtube', 'local'].map(s => ({ name: `Music: ${{ spotify: 'Spotify', apple: 'Apple Music', youtube: 'YouTube Music', local: 'Local files' }[s]}`, run: () => setMediaService(s) })),
    ...TABS.map(id => ({ name: `Open: ${WIDGETS.find(w => w[0] === id)[1]}`, hint: String(TABS.indexOf(id) + 1), run: () => toggleTab(id, true) })),
    ...WIDGETS.map(([id, n]) => ({ name: `Show/hide: ${n}`, run: () => { set('hidden', settings.hidden.includes(id) ? settings.hidden.filter(x => x !== id) : [...settings.hidden, id]); applyLayout(); } })),
    { name: 'Zen mode', hint: 'Z', run: () => document.body.classList.toggle('zen') },
    { name: 'Open settings', hint: ',', run: () => openDrawer(true) },
    { name: 'Focus search bar', hint: '/', run: () => $('#search-input').focus() },
    { name: 'Ask assistant…', hint: 'type after >', run: () => toggleTab('assistant', true) },
    { name: 'Export backup', run: () => $('#backup-export').click() },
  ];
}
let palIdx = 0, palItems = [];
function openPalette(open = true) {
  $('#palette').classList.toggle('open', open); $('#palette').setAttribute('aria-hidden', !open);
  if (open) { $('#palette-input').value = ''; renderPalette(); setTimeout(() => $('#palette-input').focus(), 30); }
}
function fuzzy(q, s) { q = q.toLowerCase(); s = s.toLowerCase(); let i = 0; for (const ch of s) if (ch === q[i]) i++; return i === q.length; }
function renderPalette() {
  const q = $('#palette-input').value.trim();
  if (q.startsWith('>')) palItems = [{ name: `Ask: ${q.slice(1).trim() || '…'}`, hint: 'assistant', run: () => send(q.slice(1)) }];
  else palItems = commands().filter(c => !q || fuzzy(q, c.name)).slice(0, 40);
  palIdx = Math.min(palIdx, Math.max(0, palItems.length - 1));
  $('#palette-list').innerHTML = palItems.map((c, i) => `<li class="${i === palIdx ? 'on' : ''}" data-i="${i}">${c.name}<small>${c.hint || ''}</small></li>`).join('') || '<li><small>No matches — start with &gt; to ask the assistant</small></li>';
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

/* ---------------- keyboard shortcuts ---------------- */
function initKeys() {
  document.addEventListener('keydown', e => {
    if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') { e.preventDefault(); openPalette(!$('#palette').classList.contains('open')); return; }
    if (e.key === 'Escape') { openPalette(false); openDrawer(false); document.body.classList.remove('zen'); if (openTab) toggleTab(openTab, false); }
    const typing = /^(INPUT|TEXTAREA|SELECT)$/.test(document.activeElement.tagName) || document.activeElement.isContentEditable;
    if (typing || e.metaKey || e.ctrlKey || e.altKey) return;
    if (e.key === '/') { e.preventDefault(); $('#search-input').focus(); }
    else if (e.key.toLowerCase() === 't') { const t = nextTheme(); toast(`🎨 ${t.name}`); }
    else if (e.key.toLowerCase() === 'z') document.body.classList.toggle('zen');
    else if (e.key.toLowerCase() === 'f') toggleVizFullscreen();
    else if (e.key === ',') openDrawer(true);
    else if (/^[1-6]$/.test(e.key)) { const id = TABS[+e.key - 1]; if (!settings.hidden.includes(id)) toggleTab(id); }
  });
  $('#btn-zen').addEventListener('click', () => document.body.classList.toggle('zen'));
  $('#btn-theme').addEventListener('click', e => { const t = nextTheme({ x: e.clientX, y: e.clientY }); toast(`🎨 ${t.name}`); });
}

/* ---------------- boot ---------------- */
function boot() {
  const steps = [initTheme, initBackground, initLayout, initDock, initClock, initWeather, initTodo, initCalendar, initMedia, initVisualizer, initFocus, initNotes, initLinks, initAssistant, initSettings, initSearch, initPalette, initKeys];
  for (const s of steps) { try { s(); } catch (e) { console.error(`[nimbus] ${s.name} failed`, e); } }
  on('settings', ({ key }) => { if (key === 'name') renderClock(); });
  // first-run welcome
  if (!store.get('welcomed', false)) { store.set('welcomed', true); setTimeout(() => toast('Welcome to Nimbus ☁️  Press T to try a theme, Ctrl/⌘ K for commands'), 900); }
}
boot();
