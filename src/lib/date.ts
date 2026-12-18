import { format, isToday, isTomorrow, isYesterday, parseISO, startOfDay, differenceInCalendarDays } from 'date-fns';
import { useSettings } from '@/stores/settings';

export const ymd = (d: Date) => format(d, 'yyyy-MM-dd');
export const todayYmd = () => ymd(new Date());
export const parseYmd = (s: string) => { const [y, m, d] = s.split('-').map(Number); return new Date(y, m - 1, d); };

/** Format according to the user's chosen date format */
export function fmtDate(d: Date | string, opts?: { relative?: boolean }) {
  const date = typeof d === 'string' ? (d.length === 10 ? parseYmd(d) : parseISO(d)) : d;
  if (opts?.relative) {
    if (isToday(date)) return 'Today';
    if (isTomorrow(date)) return 'Tomorrow';
    if (isYesterday(date)) return 'Yesterday';
    const diff = differenceInCalendarDays(date, startOfDay(new Date()));
    if (diff > 1 && diff < 7) return format(date, 'EEEE');
  }
  return format(date, useSettings.getState().dateFormat);
}

export function fmtTime(d: Date | string) {
  const date = typeof d === 'string' ? (d.length === 5 ? new Date(`1970-01-01T${d}:00`) : parseISO(d)) : d;
  return format(date, useSettings.getState().timeFormat === '24h' ? 'HH:mm' : 'h:mm a');
}

export function greeting(h = new Date().getHours()) {
  if (h < 5) return 'Good night';
  if (h < 12) return 'Good morning';
  if (h < 18) return 'Good afternoon';
  return 'Good evening';
}
