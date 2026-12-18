import { createPersisted } from './persist';
import { tomb } from './tombstones';
import { uid, nowIso } from '@/lib/utils';
import type { Alarm, Bookmark, Budget, Habit, HabitEntry, PomodoroSession, Snippet, Transaction } from '@/types';

/* ---------------- Bookmarks ---------------- */
interface BookmarksS {
  bookmarks: Bookmark[];
  add: (b: Omit<Bookmark, 'id' | 'createdAt' | 'updatedAt'>) => void;
  update: (id: string, p: Partial<Bookmark>) => void;
  remove: (id: string) => void;
}
const bm = (title: string, url: string, category: string): Bookmark => ({ id: uid(), title, url, category, favorite: true, icon: '', createdAt: nowIso(), updatedAt: nowIso() });
export const useBookmarks = createPersisted<BookmarksS>('bookmarks', set => ({
  bookmarks: [bm('YouTube', 'https://www.youtube.com', 'Entertainment'), bm('GitHub', 'https://github.com', 'Work'), bm('Notion', 'https://www.notion.so', 'Work'), bm('Gmail', 'https://mail.google.com', 'Personal')],
  add: b => set(s => ({ bookmarks: [...s.bookmarks, { ...b, id: uid(), createdAt: nowIso(), updatedAt: nowIso() }] })),
  update: (id, p) => set(s => ({ bookmarks: s.bookmarks.map(b => (b.id === id ? { ...b, ...p, updatedAt: nowIso() } : b)) })),
  remove: id => { tomb('bookmarks', id); set(s => ({ bookmarks: s.bookmarks.filter(b => b.id !== id) })); },
}));
export const faviconFor = (url: string) => { try { return `https://www.google.com/s2/favicons?domain=${new URL(url).hostname}&sz=64`; } catch { return ''; } };

/* ---------------- Habits ---------------- */
interface HabitsS {
  habits: Habit[];
  entries: HabitEntry[];
  add: (name: string, color: string, icon: string) => void;
  update: (id: string, p: Partial<Habit>) => void;
  remove: (id: string) => void;
  toggle: (habitId: string, date: string) => void;
}
export const useHabits = createPersisted<HabitsS>('habits', set => ({
  habits: [],
  entries: [],
  add: (name, color, icon) => set(s => ({ habits: [...s.habits, { id: uid(), name, color, icon, archived: false, createdAt: nowIso(), updatedAt: nowIso() }] })),
  update: (id, p) => set(s => ({ habits: s.habits.map(h => (h.id === id ? { ...h, ...p, updatedAt: nowIso() } : h)) })),
  remove: id => { tomb('habits', id); set(s => ({ habits: s.habits.filter(h => h.id !== id), entries: s.entries.filter(e => e.habitId !== id) })); },
  toggle: (habitId, date) => set(s => {
    const hit = s.entries.find(e => e.habitId === habitId && e.date === date);
    if (hit) { tomb('habit_entries', hit.id); return { entries: s.entries.filter(e => e !== hit) }; }
    return { entries: [...s.entries, { id: uid(), habitId, date }] };
  }),
}));
export function habitStreak(entries: HabitEntry[], habitId: string) {
  const set = new Set(entries.filter(e => e.habitId === habitId).map(e => e.date));
  const d = new Date(); let n = 0;
  const key = (x: Date) => `${x.getFullYear()}-${String(x.getMonth() + 1).padStart(2, '0')}-${String(x.getDate()).padStart(2, '0')}`;
  if (!set.has(key(d))) d.setDate(d.getDate() - 1);
  while (set.has(key(d))) { n++; d.setDate(d.getDate() - 1); }
  return n;
}

/* ---------------- Finance ---------------- */
export const EXPENSE_CATEGORIES = ['Groceries', 'Housing', 'Transport', 'Eating out', 'Shopping', 'Subscriptions', 'Health', 'Entertainment', 'Other'];
export const INCOME_CATEGORIES = ['Salary', 'Freelance', 'Gift', 'Refund', 'Other'];
interface FinanceS {
  transactions: Transaction[];
  budgets: Budget[];
  currency: string;
  add: (t: Omit<Transaction, 'id' | 'createdAt' | 'updatedAt'>) => void;
  update: (id: string, p: Partial<Transaction>) => void;
  remove: (id: string) => void;
  setBudget: (category: string, limit: number) => void;
  setCurrency: (c: string) => void;
}
export const useFinance = createPersisted<FinanceS>('finance', set => ({
  transactions: [],
  budgets: [],
  currency: 'EUR',
  add: t => set(s => ({ transactions: [{ ...t, id: uid(), createdAt: nowIso(), updatedAt: nowIso() }, ...s.transactions] })),
  update: (id, p) => set(s => ({ transactions: s.transactions.map(t => (t.id === id ? { ...t, ...p, updatedAt: nowIso() } : t)) })),
  remove: id => { tomb('expenses', id); set(s => ({ transactions: s.transactions.filter(t => t.id !== id) })); },
  setBudget: (category, limit) => set(s => ({ budgets: limit > 0 ? [...s.budgets.filter(b => b.category !== category), { category, limit }] : s.budgets.filter(b => b.category !== category) })),
  setCurrency: currency => set({ currency }),
}));

/* ---------------- Clipboard snippets ---------------- */
interface SnippetsS {
  snippets: Snippet[];
  add: (s: Omit<Snippet, 'id' | 'createdAt' | 'updatedAt'>) => void;
  update: (id: string, p: Partial<Snippet>) => void;
  remove: (id: string) => void;
}
export const useSnippets = createPersisted<SnippetsS>('snippets', set => ({
  snippets: [],
  add: x => set(s => ({ snippets: [{ ...x, id: uid(), createdAt: nowIso(), updatedAt: nowIso() }, ...s.snippets] })),
  update: (id, p) => set(s => ({ snippets: s.snippets.map(x => (x.id === id ? { ...x, ...p, updatedAt: nowIso() } : x)) })),
  remove: id => set(s => ({ snippets: s.snippets.filter(x => x.id !== id) })),
}));

/* ---------------- Alarms ---------------- */
interface AlarmsS {
  alarms: Alarm[];
  add: (time: string, label: string, days: number[]) => void;
  update: (id: string, p: Partial<Alarm>) => void;
  remove: (id: string) => void;
}
export const useAlarms = createPersisted<AlarmsS>('alarms', set => ({
  alarms: [],
  add: (time, label, days) => set(s => ({ alarms: [...s.alarms, { id: uid(), time, label, days, enabled: true, lastFired: null, createdAt: nowIso(), updatedAt: nowIso() }].sort((a, b) => a.time.localeCompare(b.time)) })),
  update: (id, p) => set(s => ({ alarms: s.alarms.map(a => (a.id === id ? { ...a, ...p, updatedAt: nowIso() } : a)) })),
  remove: id => set(s => ({ alarms: s.alarms.filter(a => a.id !== id) })),
}));

/* ---------------- Timers (countdown, stopwatch, pomodoro) ----------------
   Times are stored as absolute timestamps so they keep running across pages and reloads. */
export type PomoKind = 'focus' | 'short' | 'long';
interface TimersS {
  countdown: { duration: number; endsAt: number | null; remaining: number; label: string };
  stopwatch: { startedAt: number | null; elapsed: number; laps: number[] };
  pomo: { kind: PomoKind; endsAt: number | null; remaining: number; label: string; cycle: number };
  pomoDurations: Record<PomoKind, number>; // minutes
  sessions: PomodoroSession[];
  startCountdown: (ms?: number, label?: string) => void;
  pauseCountdown: () => void;
  resetCountdown: (ms?: number) => void;
  finishCountdown: () => void;
  startStopwatch: () => void;
  pauseStopwatch: () => void;
  lapStopwatch: () => void;
  resetStopwatch: () => void;
  setPomoKind: (k: PomoKind) => void;
  startPomo: () => void;
  pausePomo: () => void;
  resetPomo: () => void;
  completePomo: () => void;
  setPomoDurations: (d: Partial<Record<PomoKind, number>>) => void;
  setPomoLabel: (l: string) => void;
  clearSessions: () => void;
}
export const useTimers = createPersisted<TimersS>('timers', (set, get) => ({
  countdown: { duration: 5 * 60e3, endsAt: null, remaining: 5 * 60e3, label: '' },
  stopwatch: { startedAt: null, elapsed: 0, laps: [] },
  pomo: { kind: 'focus', endsAt: null, remaining: 25 * 60e3, label: '', cycle: 0 },
  pomoDurations: { focus: 25, short: 5, long: 15 },
  sessions: [],
  startCountdown: (ms, label) => set(s => {
    const remaining = ms ?? s.countdown.remaining;
    return { countdown: { duration: ms ?? s.countdown.duration, remaining, endsAt: Date.now() + remaining, label: label ?? s.countdown.label } };
  }),
  pauseCountdown: () => set(s => ({ countdown: { ...s.countdown, endsAt: null, remaining: Math.max(0, (s.countdown.endsAt ?? Date.now()) - Date.now()) } })),
  resetCountdown: ms => set(s => ({ countdown: { ...s.countdown, duration: ms ?? s.countdown.duration, remaining: ms ?? s.countdown.duration, endsAt: null } })),
  finishCountdown: () => set(s => ({ countdown: { ...s.countdown, endsAt: null, remaining: s.countdown.duration } })),
  startStopwatch: () => set(s => ({ stopwatch: { ...s.stopwatch, startedAt: Date.now() - s.stopwatch.elapsed } })),
  pauseStopwatch: () => set(s => ({ stopwatch: { ...s.stopwatch, startedAt: null, elapsed: s.stopwatch.startedAt ? Date.now() - s.stopwatch.startedAt : s.stopwatch.elapsed } })),
  lapStopwatch: () => set(s => ({ stopwatch: { ...s.stopwatch, laps: [s.stopwatch.startedAt ? Date.now() - s.stopwatch.startedAt : s.stopwatch.elapsed, ...s.stopwatch.laps] } })),
  resetStopwatch: () => set({ stopwatch: { startedAt: null, elapsed: 0, laps: [] } }),
  setPomoKind: kind => set(s => ({ pomo: { ...s.pomo, kind, endsAt: null, remaining: s.pomoDurations[kind] * 60e3 } })),
  startPomo: () => set(s => ({ pomo: { ...s.pomo, endsAt: Date.now() + s.pomo.remaining } })),
  pausePomo: () => set(s => ({ pomo: { ...s.pomo, endsAt: null, remaining: Math.max(0, (s.pomo.endsAt ?? Date.now()) - Date.now()) } })),
  resetPomo: () => set(s => ({ pomo: { ...s.pomo, endsAt: null, remaining: s.pomoDurations[s.pomo.kind] * 60e3 } })),
  completePomo: () => {
    const { pomo, pomoDurations } = get();
    const session: PomodoroSession = { id: uid(), kind: pomo.kind, minutes: pomoDurations[pomo.kind], completedAt: nowIso(), label: pomo.label };
    const cycle = pomo.kind === 'focus' ? pomo.cycle + 1 : pomo.cycle;
    const next: PomoKind = pomo.kind === 'focus' ? (cycle % 4 === 0 ? 'long' : 'short') : 'focus';
    set(s => ({ sessions: [session, ...s.sessions].slice(0, 500), pomo: { ...s.pomo, kind: next, cycle, endsAt: null, remaining: pomoDurations[next] * 60e3 } }));
  },
  setPomoDurations: d => set(s => {
    const pomoDurations = { ...s.pomoDurations, ...d };
    return { pomoDurations, pomo: s.pomo.endsAt ? s.pomo : { ...s.pomo, remaining: pomoDurations[s.pomo.kind] * 60e3 } };
  }),
  setPomoLabel: label => set(s => ({ pomo: { ...s.pomo, label } })),
  clearSessions: () => set({ sessions: [] }),
}));
