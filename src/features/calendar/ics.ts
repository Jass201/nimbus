import { format } from 'date-fns';
import { uid, nowIso } from '@/lib/utils';
import type { CalendarEvent, Freq, Recurrence } from '@/types';

/* Minimal RFC 5545 import/export so DAYSPACE can exchange calendars with Google, Apple and Outlook. */
const unesc = (s: string) => s.replace(/\\n/gi, '\n').replace(/\\([,;\\])/g, '$1');
const esc = (s: string) => s.replace(/\\/g, '\\\\').replace(/;/g, '\\;').replace(/,/g, '\\,').replace(/\n/g, '\\n');
const DAYS = ['MO', 'TU', 'WE', 'TH', 'FR', 'SA', 'SU'];

function zonedToLocal(y: number, mo: number, d: number, h: number, mi: number, s: number, tz: string) {
  const guess = Date.UTC(y, mo, d, h, mi, s);
  try {
    const parts = Object.fromEntries(new Intl.DateTimeFormat('en-US', { timeZone: tz, hourCycle: 'h23', year: 'numeric', month: 'numeric', day: 'numeric', hour: 'numeric', minute: 'numeric', second: 'numeric' }).formatToParts(new Date(guess)).map(p => [p.type, +p.value]));
    const asUtc = Date.UTC(parts.year, parts.month - 1, parts.day, parts.hour % 24, parts.minute, parts.second);
    return new Date(guess - (asUtc - guess));
  } catch { return new Date(y, mo, d, h, mi, s); }
}
function parseDate(v: string, params: Record<string, string>): { date: Date; allDay: boolean } | null {
  const m = v.match(/^(\d{4})(\d{2})(\d{2})(?:T(\d{2})(\d{2})(\d{2})?(Z)?)?/);
  if (!m) return null;
  const [, y, mo, d, h, mi, s = '0', z] = m;
  if (h == null) return { date: new Date(+y, +mo - 1, +d), allDay: true };
  if (z) return { date: new Date(Date.UTC(+y, +mo - 1, +d, +h, +mi, +s)), allDay: false };
  if (params.TZID) return { date: zonedToLocal(+y, +mo - 1, +d, +h, +mi, +s, params.TZID.replace(/"/g, '')), allDay: false };
  return { date: new Date(+y, +mo - 1, +d, +h, +mi, +s), allDay: false };
}

export function parseICS(text: string): CalendarEvent[] {
  const lines = text.replace(/\r\n/g, '\n').replace(/\n[ \t]/g, '').split('\n');
  const raw: Record<string, { value: string; params: Record<string, string> }>[] = [];
  let cur: Record<string, { value: string; params: Record<string, string> }> | null = null;
  const exdates: Map<object, string[]> = new Map();
  for (const line of lines) {
    if (line === 'BEGIN:VEVENT') { cur = {}; continue; }
    if (line === 'END:VEVENT') { if (cur) raw.push(cur); cur = null; continue; }
    if (!cur) continue;
    const i = line.indexOf(':'); if (i < 0) continue;
    const [name, ...ps] = line.slice(0, i).split(';');
    const params = Object.fromEntries(ps.map(p => p.split('=') as [string, string]));
    const value = line.slice(i + 1);
    if (name === 'EXDATE') { const list = exdates.get(cur) ?? []; value.split(',').forEach(v => { const d = parseDate(v, params); if (d) list.push(d.date.toISOString()); }); exdates.set(cur, list); }
    else cur[name.toUpperCase()] = { value, params };
  }
  const out: CalendarEvent[] = [];
  for (const v of raw) {
    if (!v.DTSTART) continue;
    const s = parseDate(v.DTSTART.value, v.DTSTART.params); if (!s) continue;
    const e = v.DTEND ? parseDate(v.DTEND.value, v.DTEND.params) : null;
    let end = e?.date ?? new Date(s.date.getTime() + (s.allDay ? 864e5 : 3600e3));
    if (s.allDay && end <= s.date) end = new Date(s.date.getTime() + 864e5);
    let recurrence: Recurrence | null = null;
    if (v.RRULE) {
      const r = Object.fromEntries(v.RRULE.value.split(';').map(p => p.split('=') as [string, string]));
      const freq = r.FREQ?.toLowerCase() as Freq;
      if (['daily', 'weekly', 'monthly', 'yearly'].includes(freq)) {
        const until = r.UNTIL ? parseDate(r.UNTIL, {}) : null;
        recurrence = { freq, interval: +r.INTERVAL || 1, byWeekday: r.BYDAY && freq === 'weekly' ? r.BYDAY.split(',').map(d => DAYS.indexOf(d.slice(-2))).filter(x => x >= 0) : undefined, until: until ? format(until.date, 'yyyy-MM-dd') : null, count: r.COUNT ? +r.COUNT : null };
      }
    }
    const alarm = v.TRIGGER?.value.match(/-P(?:T(?:(\d+)H)?(?:(\d+)M)?|(\d+)D)/);
    out.push({
      id: uid(), title: unesc(v.SUMMARY?.value ?? '(untitled)'), start: s.date.toISOString(), end: end.toISOString(), allDay: s.allDay,
      categoryId: null, color: null, description: unesc(v.DESCRIPTION?.value ?? ''), location: unesc(v.LOCATION?.value ?? ''),
      recurrence, exdates: exdates.get(v) ?? [], reminderMinutes: alarm ? (+(alarm[1] ?? 0) * 60 + +(alarm[2] ?? 0) + +(alarm[3] ?? 0) * 1440) : null,
      createdAt: nowIso(), updatedAt: nowIso(),
    });
  }
  return out;
}

const fold = (l: string) => { const o: string[] = []; while (l.length > 74) { o.push(l.slice(0, 74)); l = ' ' + l.slice(74); } o.push(l); return o.join('\r\n'); };
const utc = (d: Date) => d.toISOString().replace(/[-:]/g, '').replace(/\.\d{3}/, '');

export function toICS(events: CalendarEvent[]) {
  const L = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//DAYSPACE//EN', 'CALSCALE:GREGORIAN'];
  for (const e of events) {
    const s = new Date(e.start), en = new Date(e.end);
    L.push('BEGIN:VEVENT', `UID:${e.id}@dayspace`, `DTSTAMP:${utc(new Date())}`);
    if (e.allDay) L.push(`DTSTART;VALUE=DATE:${format(s, 'yyyyMMdd')}`, `DTEND;VALUE=DATE:${format(en, 'yyyyMMdd')}`);
    else L.push(`DTSTART:${utc(s)}`, `DTEND:${utc(en)}`);
    L.push(`SUMMARY:${esc(e.title)}`);
    if (e.description) L.push(`DESCRIPTION:${esc(e.description)}`);
    if (e.location) L.push(`LOCATION:${esc(e.location)}`);
    if (e.recurrence) {
      const r = e.recurrence;
      let rr = `RRULE:FREQ=${r.freq.toUpperCase()}`;
      if (r.interval > 1) rr += `;INTERVAL=${r.interval}`;
      if (r.byWeekday?.length) rr += `;BYDAY=${r.byWeekday.map(i => DAYS[i]).join(',')}`;
      if (r.until) rr += `;UNTIL=${r.until.replace(/-/g, '')}T235959Z`;
      else if (r.count) rr += `;COUNT=${r.count}`;
      L.push(rr);
      e.exdates.forEach(x => L.push(`EXDATE:${utc(new Date(x))}`));
    }
    if (e.reminderMinutes != null) L.push('BEGIN:VALARM', 'ACTION:DISPLAY', `DESCRIPTION:${esc(e.title)}`, `TRIGGER:-PT${e.reminderMinutes}M`, 'END:VALARM');
    L.push('END:VEVENT');
  }
  L.push('END:VCALENDAR');
  return L.map(fold).join('\r\n') + '\r\n';
}
