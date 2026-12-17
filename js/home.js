// Home: the greeting, the little written story of your day, and the three cards.
import { $, esc, ymd, on, prompt, emit } from './core.js';
import { settings, set } from './settings.js';
import { partOfDay } from './clock.js';
import { getTodos } from './todo.js';
import { eventsOn } from './calendar.js';
import { getWeatherSnapshot, describe, openLocationSearch } from './weather.js';
import { timerState, toggleTimer, toggleAmbient, ambientOn, setMode, fmt } from './focus.js';

const nowHM = () => { const d = new Date(); return `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`; };
const plural = (n, w) => `${n} ${w}${n === 1 ? '' : 's'}`;
const act = (a, text) => `<button class="act" data-act="${a}">${text}</button>`;

function greeting() {
  const pod = partOfDay();
  const hello = pod === 'night' ? 'Still up' : `Good ${pod}`;
  const name = settings.name ? esc(settings.name) : 'friend';
  $('#greeting').innerHTML = `${hello}, <em data-act="name" title="${settings.name ? 'Change name' : 'What should I call you?'}">${name}.</em>`;
}

function upcoming() {
  const today = ymd(new Date()), t = nowHM();
  return eventsOn(today).filter(e => !e.start || (e.end || e.start) >= t);
}

// One short line of chips instead of paragraphs: weather · tasks · next event · (timer)
function story() {
  const open = getTodos().filter(x => !x.done), next = upcoming().find(e => e.start), w = getWeatherSnapshot(), ts = timerState();
  const chips = [];
  if (w) { const d = describe(w.current.weather_code, w.current.is_day); chips.push(`<button class="pill-s" data-act="loc" title="${esc(w.place)}: ${d.text}"><svg class="i"><use href="#wx-${d.key}"/></svg>${Math.round(w.current.temperature_2m)}°</button>`); }
  else chips.push(`<button class="pill-s" data-act="loc"><svg class="i"><use href="#i-pin"/></svg>Set location</button>`);
  chips.push(`<button class="pill-s" data-act="tasks"><svg class="i"><use href="#i-check"/></svg>${open.length ? plural(open.length, 'task') : 'All done'}</button>`);
  if (next) chips.push(`<button class="pill-s" data-act="view:calendar"><svg class="i"><use href="#i-cal"/></svg>${next.start} ${esc(next.title)}</button>`);
  if (ts.running) chips.push(`<button class="pill-s hot" data-act="view:focus"><svg class="i"><use href="#i-timer"/></svg>${fmt(ts.left)}</button>`);
  $('#story').innerHTML = chips.join('');
}

function dayCard() {
  const todos = getTodos(), done = todos.filter(t => t.done).length, total = todos.length, ev = upcoming();
  const items = [
    ...ev.slice(0, 3).map(e => `<div class="next-item" data-act="view:calendar"><span class="t">${e.start || '•'}</span><span>${esc(e.title)}</span></div>`),
    ...todos.filter(t => !t.done).slice(0, Math.max(0, 3 - ev.length)).map(t => `<div class="next-item" data-act="view:tasks"><span class="t">${t.prio ? '!' : '○'}</span><span>${esc(t.text)}</span></div>`),
  ];
  $('#day-badge').textContent = total ? `${done}/${total}` : '';
  $('#day-body').innerHTML = `<div class="progress"><i style="width:${total ? done / total * 100 : 0}%"></i></div>
    <div class="next-up">${items.join('') || '<div class="quiet">Nothing planned</div>'}</div>`;
}

function focusCard() {
  const ts = timerState(), on = ambientOn();
  $('#streak-badge').innerHTML = ts.streak ? `🔥 ${ts.streak}` : '';
  const sounds = [['rain', '🌧️', 'Rain'], ['fire', '🔥', 'Fireplace'], ['waves', '🌊', 'Waves'], ['brown', '🟤', 'Brown noise']];
  $('#focus-card-body').innerHTML = `
    <div class="fc-row">
      <div class="meta"><div class="fc-time">${fmt(ts.left)}</div></div>
      <button class="play-btn" data-act="toggle-timer" aria-label="${ts.running ? 'Pause' : 'Start'}"><svg class="i"><use href="#i-${ts.running ? 'pause' : 'play'}"/></svg></button>
    </div>
    <div class="progress"><i style="width:${100 * (1 - ts.left / ts.total)}%"></i></div>
    <div class="chip-row">${sounds.map(([id, e, n]) => `<button class="chip icon ${on.includes(id) ? 'on' : ''}" data-act="sound:${id}" title="${n}" aria-label="${n}">${e}</button>`).join('')}</div>`;
}

let raf = 0;
export function renderHome() {
  cancelAnimationFrame(raf);
  raf = requestAnimationFrame(() => { greeting(); story(); dayCard(); focusCard(); });
}

async function handleAct(a) {
  const [k, v] = a.split(':');
  if (k === 'name') {
    const r = await prompt('What should I call you?', [{ name: 'name', label: 'Your name', value: settings.name, placeholder: 'e.g. Jass' }], 'Save');
    if (r) { set('name', r.name); renderHome(); }
  }
  else if (k === 'tasks') emit('navigate', 'tasks');
  else if (k === 'view') emit('navigate', v);
  else if (k === 'loc') openLocationSearch();
  else if (k === 'toggle-timer') toggleTimer();
  else if (k === 'sound') toggleAmbient(v);
  else if (k === 'music') emit('open-sheet', 'player');
  else if (k === 'focus') { if (v) toggleAmbient(v, true); setMode('focus', true); emit('navigate', 'focus'); }
}

export function initHome() {
  document.addEventListener('click', e => {
    const el = e.target.closest('[data-act]');
    if (el && el.closest('.view[data-view="home"]')) { e.preventDefault(); handleAct(el.dataset.act); }
  });
  ['todos', 'events', 'weather', 'settings', 'minute', 'ambient'].forEach(ev => on(ev, renderHome));
  let lastSec = -1;
  on('focus', ts => { if (ts.left !== lastSec) { lastSec = ts.left; focusCard(); if (ts.left % 60 === 0 || ts.left === ts.total) story(); } });
  renderHome();
}
