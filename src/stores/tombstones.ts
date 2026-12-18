import { createPersisted } from './persist';

/** Remembers deletions so the Supabase sync can delete rows remotely. */
interface Tomb { table: string; id: string; at: string; }
interface S { items: Tomb[]; add: (table: string, id: string) => void; clear: (ids: string[]) => void; }
export const useTombstones = createPersisted<S>('tombstones', set => ({
  items: [],
  add: (table, id) => set(s => ({ items: [...s.items.filter(t => t.id !== id), { table, id, at: new Date().toISOString() }].slice(-2000) })),
  clear: ids => set(s => ({ items: s.items.filter(t => !ids.includes(t.id)) })),
}));
export const tomb = (table: string, id: string) => useTombstones.getState().add(table, id);
