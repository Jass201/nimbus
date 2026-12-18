import { RRule, type Weekday } from 'rrule';
import type { CalendarEvent, Recurrence } from '@/types';

const WD: Weekday[] = [RRule.MO, RRule.TU, RRule.WE, RRule.TH, RRule.FR, RRule.SA, RRule.SU];
const FREQ = { daily: RRule.DAILY, weekly: RRule.WEEKLY, monthly: RRule.MONTHLY, yearly: RRule.YEARLY } as const;

// rrule works in UTC; we treat local wall-clock times as "floating" UTC values and convert back.
const toFloating = (d: Date) => new Date(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate(), d.getHours(), d.getMinutes(), d.getSeconds()));
const fromFloating = (d: Date) => new Date(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate(), d.getUTCHours(), d.getUTCMinutes(), d.getUTCSeconds());

export function buildRule(rec: Recurrence, start: Date) {
  return new RRule({
    freq: FREQ[rec.freq],
    interval: Math.max(1, rec.interval || 1),
    byweekday: rec.freq === 'weekly' && rec.byWeekday?.length ? rec.byWeekday.map(i => WD[i]) : undefined,
    dtstart: toFloating(start),
    until: rec.until ? toFloating(new Date(`${rec.until}T23:59:59`)) : undefined,
    count: rec.count || undefined,
  });
}

export interface Occurrence { event: CalendarEvent; start: Date; end: Date; }

/** All occurrences (including single events) that overlap [from, to). */
export function occurrencesBetween(events: CalendarEvent[], from: Date, to: Date): Occurrence[] {
  const out: Occurrence[] = [];
  for (const ev of events) {
    const s = new Date(ev.start), e = new Date(ev.end);
    const dur = Math.max(0, e.getTime() - s.getTime());
    if (!ev.recurrence) {
      if (s < to && (e > from || (dur === 0 && s >= from))) out.push({ event: ev, start: s, end: e });
      continue;
    }
    const ex = new Set(ev.exdates ?? []);
    const rule = buildRule(ev.recurrence, s);
    for (const f of rule.between(toFloating(new Date(from.getTime() - dur)), toFloating(to), true)) {
      const os = fromFloating(f);
      if (ex.has(os.toISOString())) continue;
      out.push({ event: ev, start: os, end: new Date(os.getTime() + dur) });
    }
  }
  return out.sort((a, b) => a.start.getTime() - b.start.getTime());
}

export function describeRecurrence(r: Recurrence | null) {
  if (!r) return 'Does not repeat';
  const every = r.interval > 1 ? `Every ${r.interval} ${r.freq === 'daily' ? 'days' : r.freq === 'weekly' ? 'weeks' : r.freq === 'monthly' ? 'months' : 'years'}` : { daily: 'Daily', weekly: 'Weekly', monthly: 'Monthly', yearly: 'Yearly' }[r.freq];
  const days = r.freq === 'weekly' && r.byWeekday?.length ? ` on ${r.byWeekday.map(i => ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'][i]).join(', ')}` : '';
  const end = r.until ? ` until ${r.until}` : r.count ? `, ${r.count} times` : '';
  return every + days + end;
}
