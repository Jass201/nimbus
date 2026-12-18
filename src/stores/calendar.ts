import { createPersisted } from './persist';
import { tomb } from './tombstones';
import { uid, nowIso } from '@/lib/utils';
import type { CalendarEvent, EventCategory } from '@/types';

export const DEFAULT_CATEGORIES: EventCategory[] = [
  { id: 'work', name: 'Work', color: '#729CF5' },
  { id: 'personal', name: 'Personal', color: '#9585F5' },
  { id: 'health', name: 'Health', color: '#75C99A' },
  { id: 'social', name: 'Social', color: '#E8B66D' },
  { id: 'important', name: 'Important', color: '#E87979' },
];

export type EventInput = Omit<CalendarEvent, 'id' | 'createdAt' | 'updatedAt'>;
interface S {
  events: CalendarEvent[];
  categories: EventCategory[];
  hiddenCategories: string[];
  addEvent: (e: EventInput) => CalendarEvent;
  updateEvent: (id: string, patch: Partial<CalendarEvent>) => void;
  deleteEvent: (id: string) => void;
  skipOccurrence: (id: string, startIso: string) => void;
  addCategory: (name: string, color: string) => void;
  updateCategory: (id: string, patch: Partial<EventCategory>) => void;
  deleteCategory: (id: string) => void;
  toggleCategory: (id: string) => void;
  importEvents: (list: CalendarEvent[]) => number;
}

export const useCalendar = createPersisted<S>('calendar', (set, get) => ({
  events: [],
  categories: DEFAULT_CATEGORIES,
  hiddenCategories: [],
  addEvent: e => { const ev = { ...e, id: uid(), createdAt: nowIso(), updatedAt: nowIso() }; set(s => ({ events: [...s.events, ev] })); return ev; },
  updateEvent: (id, patch) => set(s => ({ events: s.events.map(e => (e.id === id ? { ...e, ...patch, updatedAt: nowIso() } : e)) })),
  deleteEvent: id => { tomb('calendar_events', id); set(s => ({ events: s.events.filter(e => e.id !== id) })); },
  skipOccurrence: (id, startIso) => get().updateEvent(id, { exdates: [...(get().events.find(e => e.id === id)?.exdates ?? []), startIso] }),
  addCategory: (name, color) => set(s => ({ categories: [...s.categories, { id: uid(), name, color }] })),
  updateCategory: (id, patch) => set(s => ({ categories: s.categories.map(c => (c.id === id ? { ...c, ...patch } : c)) })),
  deleteCategory: id => set(s => ({ categories: s.categories.filter(c => c.id !== id), events: s.events.map(e => (e.categoryId === id ? { ...e, categoryId: null } : e)) })),
  toggleCategory: id => set(s => ({ hiddenCategories: s.hiddenCategories.includes(id) ? s.hiddenCategories.filter(x => x !== id) : [...s.hiddenCategories, id] })),
  importEvents: list => { set(s => ({ events: [...s.events, ...list] })); return list.length; },
}));

export const eventColor = (e: CalendarEvent, cats: EventCategory[]) => e.color || cats.find(c => c.id === e.categoryId)?.color || 'var(--primary)';
