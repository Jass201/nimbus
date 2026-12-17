import { $, store, esc, emit } from './core.js';
import { settings } from './settings.js';

let worldClocks = store.get('worldClocks', []);

export function fmtTime(d, tz, opts = {}) {
  return new Intl.DateTimeFormat(undefined, { hour: '2-digit', minute: '2-digit', hour12: !settings.clock24, timeZone: tz, ...opts }).format(d);
}

export function partOfDay(h = new Date().getHours()) {
  if (h < 5) return 'night'; if (h < 12) return 'morning'; if (h < 18) return 'afternoon'; return 'evening';
}

let lastMinute = -1;
function render() {
  const now = new Date();
  $('#time').textContent = fmtTime(now);
  $('#date').textContent = now.toLocaleDateString(undefined, { weekday: 'long', day: 'numeric', month: 'long' });
  const wrap = $('#world-clocks');
  const html = worldClocks.map((w, i) => { let t = '—'; try { t = fmtTime(now, w.tz); } catch { } return `<span class="wc" data-i="${i}" title="Click to remove">${esc(w.label)} <b>${t}</b></span>`; }).join('');
  if (wrap.dataset.html !== html) { wrap.innerHTML = html; wrap.dataset.html = html; }
  if (now.getMinutes() !== lastMinute) { lastMinute = now.getMinutes(); emit('minute', now); }
}

export function addWorldClock(tz, label) {
  worldClocks.push({ tz, label: label || tz.split('/').pop().replace(/_/g, ' ') });
  store.set('worldClocks', worldClocks); render();
}

export function findTimeZone(query) {
  const q = query.trim().toLowerCase().replace(/\s+/g, '_');
  const zones = Intl.supportedValuesOf ? Intl.supportedValuesOf('timeZone') : [];
  return zones.find(z => z.toLowerCase().endsWith('/' + q)) || zones.find(z => z.toLowerCase().includes(q));
}

export function initClock() {
  render();
  const tick = () => { render(); setTimeout(tick, 1000 - (Date.now() % 1000)); };
  setTimeout(tick, 1000 - (Date.now() % 1000));
  $('#world-clocks').addEventListener('click', e => {
    const c = e.target.closest('.wc'); if (!c) return;
    worldClocks.splice(+c.dataset.i, 1); store.set('worldClocks', worldClocks); render();
  });
}
export { render as renderClock };
