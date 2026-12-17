// Calendar with recurring events and .ics import/export (RFC 5545 subset).
import { $, store, esc, uid, ymd, parseYmd, pad, download, toast, emit } from './core.js';
import { settings } from './settings.js';

let events = store.get('events', []);
let view = new Date(); view.setDate(1);
let selected = ymd(new Date());
const save = () => { store.set('events', events); occCache.clear(); emit('events', events); };

/* ---------------- recurrence ---------------- */
const DAYS = ['SU', 'MO', 'TU', 'WE', 'TH', 'FR', 'SA'];
const dayDiff = (a, b) => Math.round((parseYmd(b) - parseYmd(a)) / 864e5);
const occCache = new Map();

function matchesRule(ev, d) {
  const r = ev.rrule, s = parseYmd(ev.date), t = parseYmd(d), iv = r.interval || 1;
  if (t < s) return false;
  if (r.until && d > r.until) return false;
  if (ev.exdates?.includes(d)) return false;
  switch (r.freq) {
    case 'DAILY': return dayDiff(ev.date, d) % iv === 0;
    case 'WEEKLY': {
      const startWeek = new Date(s); startWeek.setDate(s.getDate() - s.getDay());
      const weeks = Math.floor(dayDiff(ymd(startWeek), d) / 7);
      if (weeks % iv) return false;
      return r.byday?.length ? r.byday.includes(DAYS[t.getDay()]) : t.getDay() === s.getDay();
    }
    case 'MONTHLY': {
      const months = (t.getFullYear() - s.getFullYear()) * 12 + t.getMonth() - s.getMonth();
      return months % iv === 0 && t.getDate() === s.getDate();
    }
    case 'YEARLY': return (t.getFullYear() - s.getFullYear()) % iv === 0 && t.getMonth() === s.getMonth() && t.getDate() === s.getDate();
  }
  return false;
}

function occursOn(ev, d) {
  if (!ev.rrule) return d >= ev.date && d <= (ev.endDate || ev.date);
  if (!ev.rrule.count) return matchesRule(ev, d);
  // COUNT: precompute the first N occurrences once
  if (!occCache.has(ev.id)) {
    const set = new Set(); const cur = parseYmd(ev.date);
    for (let i = 0; i < 20000 && set.size < ev.rrule.count; i++) {
      const k = ymd(cur); if (matchesRule(ev, k)) set.add(k); cur.setDate(cur.getDate() + 1);
    }
    occCache.set(ev.id, set);
  }
  return occCache.get(ev.id).has(d);
}

export function eventsOn(d) {
  return events.filter(ev => occursOn(ev, d)).sort((a, b) => (a.start || '') > (b.start || '') ? 1 : -1);
}
export const getEvents = () => events;

export function addEvent(ev) {
  const e = { id: uid(), color: getComputedStyle(document.documentElement).getPropertyValue('--accent').trim() || '#f5a524', start: null, end: null, rrule: null, ...ev };
  events.push(e); save(); render(); return e;
}

/* ---------------- rendering ---------------- */
function render() {
  const y = view.getFullYear(), m = view.getMonth();
  $('#cal-title').textContent = view.toLocaleDateString(undefined, { month: 'long', year: 'numeric' });
  const ws = +settings.weekStart;
  const first = new Date(y, m, 1);
  const offset = (first.getDay() - ws + 7) % 7;
  const start = new Date(y, m, 1 - offset);
  const today = ymd(new Date());
  const dow = [...Array(7)].map((_, i) => new Date(2023, 0, 1 + ((i + ws) % 7)).toLocaleDateString(undefined, { weekday: 'narrow' }));
  let html = dow.map(d => `<div class="cal-dow">${d}</div>`).join('');
  for (let i = 0; i < 42; i++) {
    const d = new Date(start); d.setDate(start.getDate() + i);
    const k = ymd(d); const evs = eventsOn(k);
    const cls = ['cal-cell', d.getMonth() !== m && 'other', k === today && 'today', k === selected && 'sel'].filter(Boolean).join(' ');
    html += `<button class="${cls}" data-d="${k}"><span>${d.getDate()}</span><span class="dots">${evs.slice(0, 3).map(e => `<i style="background:${esc(e.color)}"></i>`).join('')}</span></button>`;
  }
  $('#cal-grid').innerHTML = html;
  renderDay();
}

function renderDay() {
  const d = parseYmd(selected);
  $('#cal-day-title').textContent = d.toLocaleDateString(undefined, { weekday: 'long', day: 'numeric', month: 'long' });
  const evs = eventsOn(selected);
  $('#event-list').innerHTML = evs.length ? evs.map(e => `
    <li class="event"><span class="bar" style="background:${esc(e.color)}"></span>
      <div class="info"><b>${esc(e.title)}</b><small>${e.start ? esc(e.start) + (e.end ? ' – ' + esc(e.end) : '') : 'All day'}${e.rrule ? ' · ↻ ' + e.rrule.freq.toLowerCase() : ''}${e.location ? ' · ' + esc(e.location) : ''}</small></div>
      <button class="del" data-id="${e.id}" title="${e.rrule ? 'Delete this occurrence (Shift: whole series)' : 'Delete'}">✕</button></li>`).join('')
    : '<li class="empty-state">No events. Add one below.</li>';
}

/* ---------------- ICS ---------------- */
const unescapeText = s => s.replace(/\\n/gi, '\n').replace(/\\([,;\\])/g, '$1');
const escapeText = s => String(s).replace(/\\/g, '\\\\').replace(/;/g, '\\;').replace(/,/g, '\\,').replace(/\n/g, '\\n');

function zonedToLocal(y, mo, d, h, mi, s, tz) {
  // Convert a wall-clock time in an IANA zone to a local Date
  const guess = Date.UTC(y, mo, d, h, mi, s);
  try {
    const parts = Object.fromEntries(new Intl.DateTimeFormat('en-US', { timeZone: tz, hourCycle: 'h23', year: 'numeric', month: 'numeric', day: 'numeric', hour: 'numeric', minute: 'numeric', second: 'numeric' })
      .formatToParts(new Date(guess)).map(p => [p.type, +p.value]));
    const asUTC = Date.UTC(parts.year, parts.month - 1, parts.day, parts.hour % 24, parts.minute, parts.second);
    return new Date(guess - (asUTC - guess));
  } catch { return new Date(y, mo, d, h, mi, s); }
}

function parseIcsDate(value, params) {
  const m = value.match(/^(\d{4})(\d{2})(\d{2})(?:T(\d{2})(\d{2})(\d{2})?(Z)?)?/);
  if (!m) return null;
  const [, y, mo, d, h, mi, s = '0', z] = m;
  if (h == null) return { date: `${y}-${mo}-${d}`, time: null };
  let dt;
  if (z) dt = new Date(Date.UTC(+y, +mo - 1, +d, +h, +mi, +s));
  else if (params.TZID) dt = zonedToLocal(+y, +mo - 1, +d, +h, +mi, +s, params.TZID.replace(/^"|"$/g, ''));
  else dt = new Date(+y, +mo - 1, +d, +h, +mi, +s);
  return { date: ymd(dt), time: `${pad(dt.getHours())}:${pad(dt.getMinutes())}` };
}

export function parseICS(text) {
  const lines = text.replace(/\r\n/g, '\n').replace(/\n[ \t]/g, '').split('\n');
  const out = []; let cur = null;
  for (const line of lines) {
    if (line === 'BEGIN:VEVENT') { cur = {}; continue; }
    if (line === 'END:VEVENT') { if (cur) out.push(cur); cur = null; continue; }
    if (!cur) continue;
    const idx = line.indexOf(':'); if (idx < 0) continue;
    const [name, ...rawParams] = line.slice(0, idx).split(';');
    const params = Object.fromEntries(rawParams.map(p => p.split('=')));
    const value = line.slice(idx + 1);
    const key = name.toUpperCase();
    if (key === 'EXDATE') (cur.EXDATE ||= []).push(...value.split(',').map(v => parseIcsDate(v, params)?.date).filter(Boolean));
    else cur[key] = { value, params };
  }
  return out.map(v => {
    if (!v.DTSTART) return null;
    const s = parseIcsDate(v.DTSTART.value, v.DTSTART.params);
    const e = v.DTEND ? parseIcsDate(v.DTEND.value, v.DTEND.params) : null;
    if (!s) return null;
    const ev = {
      id: uid(), uid: v.UID?.value, title: unescapeText(v.SUMMARY?.value || '(untitled)'),
      date: s.date, start: s.time, end: e?.time || null,
      desc: v.DESCRIPTION ? unescapeText(v.DESCRIPTION.value) : '', location: v.LOCATION ? unescapeText(v.LOCATION.value) : '',
      color: v.COLOR?.value || '#f5a524', rrule: null, exdates: v.EXDATE || undefined,
    };
    if (e) {
      // all-day DTEND is exclusive
      if (!s.time) { const end = parseYmd(e.date); end.setDate(end.getDate() - 1); if (ymd(end) > s.date) ev.endDate = ymd(end); }
      else if (e.date > s.date) ev.endDate = e.date;
    }
    if (v.RRULE) {
      const r = Object.fromEntries(v.RRULE.value.split(';').map(p => p.split('=')));
      if (['DAILY', 'WEEKLY', 'MONTHLY', 'YEARLY'].includes(r.FREQ)) {
        ev.rrule = { freq: r.FREQ, interval: +r.INTERVAL || 1 };
        if (r.COUNT) ev.rrule.count = +r.COUNT;
        if (r.UNTIL) ev.rrule.until = parseIcsDate(r.UNTIL, {})?.date;
        if (r.BYDAY && r.FREQ === 'WEEKLY') ev.rrule.byday = r.BYDAY.split(',').map(x => x.slice(-2));
        delete ev.endDate;
      }
    }
    return ev;
  }).filter(Boolean);
}

function fold(line) {
  const out = []; while (line.length > 74) { out.push(line.slice(0, 74)); line = ' ' + line.slice(74); }
  out.push(line); return out.join('\r\n');
}
const icsDate = (d, t) => d.replace(/-/g, '') + (t ? 'T' + t.replace(':', '') + '00' : '');

export function toICS(list = events) {
  const stamp = new Date().toISOString().replace(/[-:]/g, '').replace(/\.\d+/, '');
  const L = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Nimbus Dashboard//EN', 'CALSCALE:GREGORIAN'];
  for (const e of list) {
    L.push('BEGIN:VEVENT', `UID:${e.uid || e.id + '@nimbus'}`, `DTSTAMP:${stamp}`);
    if (e.start) {
      L.push(`DTSTART:${icsDate(e.date, e.start)}`);
      if (e.end) L.push(`DTEND:${icsDate(e.endDate || e.date, e.end)}`);
    } else {
      const end = parseYmd(e.endDate || e.date); end.setDate(end.getDate() + 1);
      L.push(`DTSTART;VALUE=DATE:${icsDate(e.date)}`, `DTEND;VALUE=DATE:${icsDate(ymd(end))}`);
    }
    L.push(`SUMMARY:${escapeText(e.title)}`);
    if (e.desc) L.push(`DESCRIPTION:${escapeText(e.desc)}`);
    if (e.location) L.push(`LOCATION:${escapeText(e.location)}`);
    if (e.color) L.push(`COLOR:${e.color}`);
    if (e.rrule) {
      let r = `RRULE:FREQ=${e.rrule.freq}`;
      if (e.rrule.interval > 1) r += `;INTERVAL=${e.rrule.interval}`;
      if (e.rrule.count) r += `;COUNT=${e.rrule.count}`;
      if (e.rrule.until) r += `;UNTIL=${icsDate(e.rrule.until)}`;
      if (e.rrule.byday) r += `;BYDAY=${e.rrule.byday.join(',')}`;
      L.push(r);
    }
    if (e.exdates?.length) L.push(`EXDATE;VALUE=DATE:${e.exdates.map(d => icsDate(d)).join(',')}`);
    L.push('END:VEVENT');
  }
  L.push('END:VCALENDAR');
  return L.map(fold).join('\r\n') + '\r\n';
}

/* ---------------- reminders ---------------- */
const notified = new Set();
function checkReminders() {
  const now = new Date(), today = ymd(now);
  for (const e of eventsOn(today)) {
    if (!e.start) continue;
    const [h, m] = e.start.split(':').map(Number);
    const mins = (h * 60 + m) - (now.getHours() * 60 + now.getMinutes());
    const key = e.id + today;
    if (mins > 0 && mins <= 10 && !notified.has(key)) {
      notified.add(key);
      toast(`⏰ ${e.title} in ${mins} min`);
      if (window.Notification?.permission === 'granted') new Notification('Nimbus', { body: `${e.title} at ${e.start}` });
    }
  }
}

export function goToDate(d) { selected = d; const p = parseYmd(d); view = new Date(p.getFullYear(), p.getMonth(), 1); render(); }

export function initCalendar() {
  render();
  $('#cal-prev').onclick = () => { view.setMonth(view.getMonth() - 1); render(); };
  $('#cal-next').onclick = () => { view.setMonth(view.getMonth() + 1); render(); };
  $('#cal-today').onclick = () => goToDate(ymd(new Date()));
  $('#cal-grid').addEventListener('click', e => {
    const c = e.target.closest('.cal-cell'); if (!c) return;
    selected = c.dataset.d;
    const p = parseYmd(selected);
    if (p.getMonth() !== view.getMonth()) view = new Date(p.getFullYear(), p.getMonth(), 1);
    render();
  });
  $('#event-form').addEventListener('submit', e => {
    e.preventDefault();
    const rep = $('#ev-repeat').value;
    addEvent({
      title: $('#ev-title').value.trim(), date: selected,
      start: $('#ev-start').value || null, end: $('#ev-end').value || null,
      color: $('#ev-color').value, rrule: rep ? { freq: rep, interval: 1 } : null,
    });
    $('#ev-title').value = ''; $('#ev-start').value = ''; $('#ev-end').value = ''; $('#ev-repeat').value = '';
    if (window.Notification && Notification.permission === 'default') Notification.requestPermission();
  });
  $('#event-list').addEventListener('click', e => {
    const b = e.target.closest('.del'); if (!b) return;
    const ev = events.find(x => x.id === b.dataset.id);
    if (ev?.rrule && !e.shiftKey) { (ev.exdates ||= []).push(selected); }
    else events = events.filter(x => x.id !== b.dataset.id);
    save(); render();
  });
  $('#cal-import').addEventListener('change', async e => {
    const f = e.target.files[0]; if (!f) return;
    try {
      const parsed = parseICS(await f.text());
      const known = new Set(events.map(x => x.uid).filter(Boolean));
      const fresh = parsed.filter(x => !x.uid || !known.has(x.uid));
      events.push(...fresh); save(); render();
      toast(`📅 Imported ${fresh.length} event${fresh.length === 1 ? '' : 's'}${parsed.length > fresh.length ? ` (${parsed.length - fresh.length} duplicates skipped)` : ''}`);
    } catch (err) { console.error(err); toast('Could not read that .ics file'); }
    e.target.value = '';
  });
  $('#cal-export').addEventListener('click', () => {
    if (!events.length) return toast('No events to export yet');
    download(`nimbus-calendar-${ymd(new Date())}.ics`, toICS(), 'text/calendar');
  });
  setInterval(checkReminders, 30e3); checkReminders();
}
export { render as renderCalendar };
