import { $, $$ } from './core.js';
import { settings, set, THEMES } from './settings.js';
import { refreshVizColors } from './visualizer.js';

const mq = matchMedia('(prefers-color-scheme: dark)');

function resolveMode() {
  if (settings.appearance === 'auto') return mq.matches ? 'dark' : 'light';
  return settings.appearance;
}

function commit() {
  const root = document.documentElement;
  root.dataset.theme = settings.theme;
  // Themes that are dark-only / light-only ignore the mode attribute in CSS.
  root.dataset.mode = resolveMode();
  if (settings.accent) root.style.setProperty('--accent', settings.accent); else root.style.removeProperty('--accent');
  document.body.classList.toggle('reduce-motion', !!settings.reduceMotion);
  $$('.theme-card').forEach(c => c.classList.toggle('on', c.dataset.id === settings.theme));
  const accent = getComputedStyle(root).getPropertyValue('--accent').trim();
  $('#accent').value = /^#[0-9a-f]{6}$/i.test(accent) ? accent : '#7c9cff';
  $('meta[name="theme-color"]').content = getComputedStyle(root).getPropertyValue('--card').trim() ? (resolveMode() === 'dark' ? '#0b0d12' : '#f2f3f8') : '#0b0d12';
  refreshVizColors();
}

/** Apply the current theme. animate=true uses a circular reveal (View Transitions API) where supported. */
export function applyTheme(animate = false, origin) {
  if (origin) { document.documentElement.style.setProperty('--vt-x', origin.x + 'px'); document.documentElement.style.setProperty('--vt-y', origin.y + 'px'); }
  if (animate && document.startViewTransition && !settings.reduceMotion) document.startViewTransition(commit);
  else commit();
}

export function nextTheme(origin) {
  const i = THEMES.findIndex(t => t.id === settings.theme);
  set('theme', THEMES[(i + 1) % THEMES.length].id);
  applyTheme(true, origin);
  return THEMES[(i + 1) % THEMES.length];
}

export function initTheme() {
  $('#theme-grid').innerHTML = THEMES.map(t => `<button class="theme-card" data-id="${t.id}"><div class="sw" style="background:${t.sw}"><i></i></div><span class="nm">${t.name} <span class="muted small">· ${t.desc}</span></span></button>`).join('');
  $('#theme-grid').addEventListener('click', e => {
    const c = e.target.closest('.theme-card'); if (!c) return;
    const r = c.getBoundingClientRect();
    set('theme', c.dataset.id); applyTheme(true, { x: r.left + r.width / 2, y: r.top + r.height / 2 });
  });
  $('#accent').addEventListener('input', e => { set('accent', e.target.value); applyTheme(); });
  $('#accent-reset').addEventListener('click', () => { set('accent', null); applyTheme(); });
  $('#appearance').value = settings.appearance;
  $('#appearance').addEventListener('change', e => { set('appearance', e.target.value); applyTheme(true); });
  $('#reduce-motion').checked = settings.reduceMotion;
  $('#reduce-motion').addEventListener('change', e => { set('reduceMotion', e.target.checked); applyTheme(); });
  mq.addEventListener('change', () => settings.appearance === 'auto' && applyTheme(true));
  applyTheme();
}
