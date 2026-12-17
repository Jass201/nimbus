import { $, store, esc, prompt, toast } from './core.js';
import { settings } from './settings.js';

let worldClocks = store.get('worldClocks', []);

export function fmtTime(d, tz, opts = {}) {
  return new Intl.DateTimeFormat(undefined, {
    hour: '2-digit', minute: '2-digit', hour12: !settings.clock24, timeZone: tz, ...opts,
  }).format(d);
}

function greeting(h) {
  const n = settings.name ? `, ${settings.name}` : '';
  if (h < 5) return `Still up${n}? 🌙`;
  if (h < 12) return `Good morning${n}`;
  if (h < 18) return `Good afternoon${n}`;
  return `Good evening${n}`;
}

function render() {
  const now = new Date();
  const h = now.getHours(), m = now.getMinutes(), s = now.getSeconds();
  const pad = n => String(n).padStart(2, '0');
  let hh = settings.clock24 ? pad(h) : String(h % 12 || 12);
  let html = `${hh}:${pad(m)}`;
  if (settings.clockSeconds) html += `<span class="sec">${pad(s)}</span>`;
  if (!settings.clock24) html += `<span class="ampm">${h < 12 ? 'AM' : 'PM'}</span>`;
  const t = $('#time');
  if (t.innerHTML !== html) t.innerHTML = html;
  $('#date').textContent = now.toLocaleDateString(undefined, { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' });
  $('#greeting').textContent = greeting(h);
  document.title = settings.clockSeconds ? 'Nimbus' : `${hh}:${pad(m)} · Nimbus`;
  renderWorld(now);
}

function renderWorld(now) {
  const wrap = $('#world-clocks');
  const html = worldClocks.map((w, i) => {
    let t = '';
    try { t = fmtTime(now, w.tz); } catch { t = '—'; }
    return `<div class="wc"><span class="muted">${esc(w.label)}</span><b>${t}</b><button class="x" data-i="${i}" aria-label="Remove">✕</button></div>`;
  }).join('');
  if (wrap.dataset.html !== html) { wrap.innerHTML = html; wrap.dataset.html = html; }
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
  // tick aligned to the second
  const tick = () => { render(); setTimeout(tick, 1000 - (Date.now() % 1000)); };
  setTimeout(tick, 1000 - (Date.now() % 1000));

  // datalist of time zones for the add dialog
  if (Intl.supportedValuesOf) {
    const dl = document.createElement('datalist'); dl.id = 'tz-list';
    dl.innerHTML = Intl.supportedValuesOf('timeZone').map(z => `<option value="${z}">`).join('');
    document.body.append(dl);
  }
  $('#wc-add').addEventListener('click', async () => {
    const r = await prompt('Add world clock', [
      { name: 'tz', label: 'City or time zone', placeholder: 'e.g. Tokyo or America/New_York', list: 'tz-list' },
      { name: 'label', label: 'Label (optional)' },
    ], 'Add');
    if (!r?.tz) return;
    const tz = r.tz.includes('/') ? r.tz : findTimeZone(r.tz);
    if (!tz) return toast('Time zone not found — try a big city like “Tokyo”');
    addWorldClock(tz, r.label);
  });
  $('#world-clocks').addEventListener('click', e => {
    const b = e.target.closest('.x'); if (!b) return;
    worldClocks.splice(+b.dataset.i, 1); store.set('worldClocks', worldClocks); render();
  });
}
export { render as renderClock };
