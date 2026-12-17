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

function story() {
  const todos = getTodos(), open = todos.filter(x => !x.done), ev = upcoming();
  const next = ev.find(e => e.start);
  const p = [];

  // 1 — your day
  if (next && open.length) p.push(`You have ${act('tasks', `<span class="hl">${plural(open.length, 'task')}</span>`)} on your list, and <i>${esc(next.title)}</i> at <span class="hl">${next.start}</span>.`);
  else if (next) p.push(`Your list is clear. Next up is <i>${esc(next.title)}</i> at <span class="hl">${next.start}</span>.`);
  else if (open.length) p.push(`Your calendar is free for the rest of the day, and ${act('tasks', `<span class="hl">${plural(open.length, 'task')}</span>`)} ${open.length === 1 ? 'is' : 'are'} waiting.`);
  else p.push(`Nothing on your list and nothing on the calendar. A rare, quiet day.`);

  // 2 — weather
  const w = getWeatherSnapshot();
  let code = null;
  if (w) {
    const c = w.current, d = w.daily; code = c.weather_code;
    p.push(`Outside in ${esc(w.place)} it’s <span class="hl">${Math.round(c.temperature_2m)}°</span> and ${describe(code, c.is_day).text.toLowerCase()}, with a high of ${Math.round(d.temperature_2m_max[0])}° and a low of ${Math.round(d.temperature_2m_min[0])}°.`);
  } else p.push(`${act('loc', 'Tell me where you are')} and I’ll keep an eye on the weather for you.`);

  // 3 — a gentle suggestion
  const pod = partOfDay(), wet = code != null && code >= 51 && code <= 82, snow = code != null && code >= 71 && code <= 86;
  const ts = timerState();
  if (ts.running) p.push(`You’re in a ${ts.label.toLowerCase()} session with <span class="hl">${fmt(ts.left)}</span> to go. Keep going.`);
  else if (snow) p.push(`Snow like this calls for staying in. Try a ${act('focus:fire', 'fireside focus session')}.`);
  else if (wet) p.push(`Rain outside? Lean into it with a ${act('focus:rain', 'focus session and rain sounds')}.`);
  else if (pod === 'night' || pod === 'evening') p.push(`The ${pod} is yours. Maybe ${act('sound:fire', 'some fireplace crackle')} and ${act('view:notes', 'your notes')}.`);
  else if (open.length) p.push(`A good moment to start on <i>${esc(open.find(t => t.prio)?.text || open[0].text)}</i>. ${act('focus', 'Begin a 25-minute focus')}.`);
  else p.push(`A bright, open day. ${act('focus', 'Start a focus session')} or ${act('music', 'put some music on')}.`);

  $('#story').innerHTML = p.map(x => `<p>${x}</p>`).join('');
}

function dayCard() {
  const todos = getTodos(), done = todos.filter(t => t.done).length, total = todos.length, ev = upcoming();
  const pct = total ? Math.round(done / total * 100) : 0;
  const items = [
    ...ev.slice(0, 3).map(e => `<div class="next-item" data-act="view:calendar"><span class="t">${e.start || 'All day'}</span><span>${esc(e.title)}</span></div>`),
    ...todos.filter(t => !t.done).slice(0, Math.max(0, 3 - ev.length)).map(t => `<div class="next-item" data-act="view:tasks"><span class="t">${t.prio ? '!' : '○'}</span><span>${esc(t.text)}</span></div>`),
  ];
  $('#day-badge').textContent = new Date().toLocaleDateString(undefined, { weekday: 'short' });
  $('#day-body').innerHTML = `
    <div class="day-stats"><div><small>Tasks done</small><b>${done}/${total}</b></div><div><small>Events left</small><b>${ev.length}</b></div></div>
    <div class="progress"><i style="width:${pct}%"></i></div>
    <div class="next-up">${items.join('') || '<div class="foot">Nothing coming up. Add something in Tasks or Calendar.</div>'}</div>
    <div class="foot">${total ? `${pct}% of your tasks are done` : 'No tasks yet'}</div>`;
}

function focusCard() {
  const ts = timerState(), on = ambientOn();
  $('#streak-badge').textContent = ts.streak ? `${ts.streak}-day streak` : '';
  const sounds = [['rain', '🌧️ Rain'], ['fire', '🔥 Fire'], ['waves', '🌊 Waves'], ['brown', '🟤 Noise']];
  $('#focus-card-body').innerHTML = `
    <div class="fc-row">
      <div class="meta"><div class="fc-time">${fmt(ts.left)}</div><small>${ts.label}${ts.intent ? ` · ${esc(ts.intent)}` : ''}</small></div>
      <button class="play-btn" data-act="toggle-timer" aria-label="${ts.running ? 'Pause' : 'Start'}"><svg class="i"><use href="#i-${ts.running ? 'pause' : 'play'}"/></svg></button>
    </div>
    <div class="progress"><i style="width:${100 * (1 - ts.left / ts.total)}%"></i></div>
    <div class="chip-row">${sounds.map(([id, n]) => `<button class="chip ${on.includes(id) ? 'on' : ''}" data-act="sound:${id}">${n}</button>`).join('')}</div>
    <div class="foot">${plural(ts.sessions, 'session')} today</div>`;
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
  on('focus', ts => { if (ts.left !== lastSec) { lastSec = ts.left; focusCard(); } });
  renderHome();
}
