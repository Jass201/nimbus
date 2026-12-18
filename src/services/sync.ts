import { useEffect } from 'react';
import type { StoreApi, UseBoundStore } from 'zustand';
import { create } from 'zustand';
import { getSupabase, useSupabaseSession } from './supabase';
import { useCalendar } from '@/stores/calendar';
import { useTasks } from '@/stores/tasks';
import { useNotes } from '@/stores/notes';
import { useBookmarks, useHabits, useFinance } from '@/stores/utilities';
import { useDashboards } from '@/stores/dashboards';
import { useSettings } from '@/stores/settings';
import { useTombstones } from '@/stores/tombstones';
import type { Dashboard, WidgetInstance } from '@/types';

/* ------------------------------------------------------------------
   Local-first sync with Supabase.
   - The app always reads/writes the local stores.
   - When signed in: pull + merge (last write wins on updatedAt), then
     push local changes (debounced) and deletions (tombstones).
------------------------------------------------------------------- */

type Row = Record<string, unknown>;
const snake = (k: string) => k.replace(/[A-Z]/g, m => '_' + m.toLowerCase());
const camel = (k: string) => k.replace(/_([a-z])/g, (_, c: string) => c.toUpperCase());
const toRow = (o: object, userId: string): Row => {
  const r: Row = { user_id: userId };
  for (const [k, v] of Object.entries(o)) r[snake(k)] = v === undefined ? null : v;
  return r;
};
const fromRow = (r: Row): Row => {
  const o: Row = {};
  for (const [k, v] of Object.entries(r)) {
    if (k === 'user_id') continue;
    const ck = camel(k);
    o[ck] = typeof v === 'string' && /Time$/.test(ck) && /^\d\d:\d\d:\d\d$/.test(v) ? v.slice(0, 5) : v; // time columns come back as HH:mm:ss
  }
  return o;
};

interface Collection {
  table: string;
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  store: UseBoundStore<StoreApi<any>>;
  key: string;
  stamped: boolean; // has updatedAt
}
const COLLECTIONS: Collection[] = [
  { table: 'calendar_events', store: useCalendar, key: 'events', stamped: true },
  { table: 'task_lists', store: useTasks, key: 'lists', stamped: true },
  { table: 'tasks', store: useTasks, key: 'tasks', stamped: true },
  { table: 'note_folders', store: useNotes, key: 'folders', stamped: true },
  { table: 'note_tags', store: useNotes, key: 'tags', stamped: false },
  { table: 'notes', store: useNotes, key: 'notes', stamped: true },
  { table: 'bookmarks', store: useBookmarks, key: 'bookmarks', stamped: true },
  { table: 'habits', store: useHabits, key: 'habits', stamped: true },
  { table: 'habit_entries', store: useHabits, key: 'entries', stamped: false },
  { table: 'expenses', store: useFinance, key: 'transactions', stamped: true },
];

export type SyncStatus = 'off' | 'idle' | 'syncing' | 'error';
export const useSyncStatus = create<{ status: SyncStatus; lastSync: string | null; error: string | null; set: (p: Partial<{ status: SyncStatus; lastSync: string | null; error: string | null }>) => void }>(set => ({
  status: 'off', lastSync: null, error: null, set: p => set(p),
}));

const newer = (a?: string, b?: string) => new Date(a ?? 0).getTime() > new Date(b ?? 0).getTime();
let lastPush = 0;

async function pullAndMerge(userId: string) {
  const sb = await getSupabase(); if (!sb) return;
  const tombIds = new Set(useTombstones.getState().items.map(t => t.id));
  for (const c of COLLECTIONS) {
    const { data, error } = await sb.from(c.table).select('*');
    if (error) throw new Error(`${c.table}: ${error.message}`);
    const remote = (data ?? []).map(fromRow) as Row[];
    const local = c.store.getState()[c.key] as Row[];
    const byId = new Map<string, Row>(local.map(x => [x.id as string, x]));
    for (const r of remote) {
      const id = r.id as string;
      if (tombIds.has(id)) continue;
      const l = byId.get(id);
      if (!l || (c.stamped && newer(r.updatedAt as string, l.updatedAt as string))) byId.set(id, { ...l, ...r });
    }
    c.store.setState({ [c.key]: [...byId.values()] });
  }
  // dashboards + widgets
  const [{ data: ds, error: e1 }, { data: ws, error: e2 }] = await Promise.all([sb.from('dashboards').select('*'), sb.from('widgets').select('*').order('position')]);
  if (e1 || e2) throw new Error((e1 ?? e2)!.message);
  if (ds?.length) {
    const local = useDashboards.getState().dashboards;
    const merged = new Map(local.map(d => [d.id, d]));
    for (const r of ds) {
      const d = fromRow(r) as unknown as Dashboard;
      const l = merged.get(d.id);
      if (tombIds.has(d.id)) continue;
      if (!l || newer(d.updatedAt, l.updatedAt)) {
        const widgets = (ws ?? []).filter(w => w.dashboard_id === d.id).map(w => ({ id: w.id, type: w.type, w: w.w, h: w.h, minimized: w.minimized, settings: w.settings ?? {} })) as WidgetInstance[];
        merged.set(d.id, { ...d, widgets });
      }
    }
    useDashboards.setState({ dashboards: [...merged.values()] });
  }
  // preferences (no secrets) + profile
  const { data: pref } = await sb.from('user_preferences').select('data').eq('user_id', userId).maybeSingle();
  if (pref?.data) {
    const { spotifyClientId: _a, supabaseUrl: _b, supabaseAnonKey: _c, ...safe } = pref.data as Record<string, unknown>;
    useSettings.setState(safe);
  }
}

async function push(userId: string, full = false) {
  const sb = await getSupabase(); if (!sb) return;
  const since = full ? 0 : lastPush;
  const started = Date.now();
  for (const c of COLLECTIONS) {
    const items = (c.store.getState()[c.key] as Row[]).filter(x => full || !c.stamped || new Date(x.updatedAt as string).getTime() > since);
    if (!items.length) continue;
    const { error } = await sb.from(c.table).upsert(items.map(x => toRow(x, userId)), { onConflict: c.table === 'task_lists' || c.table === 'note_folders' ? 'user_id,id' : 'id' });
    if (error) throw new Error(`${c.table}: ${error.message}`);
  }
  const dashes = useDashboards.getState().dashboards.filter(d => full || new Date(d.updatedAt).getTime() > since);
  if (dashes.length) {
    const { error } = await sb.from('dashboards').upsert(dashes.map(({ widgets: _w, ...d }) => toRow(d, userId)));
    if (error) throw new Error(`dashboards: ${error.message}`);
    for (const d of dashes) {
      await sb.from('widgets').delete().eq('dashboard_id', d.id).not('id', 'in', `(${d.widgets.map(w => w.id).join(',') || '00000000-0000-0000-0000-000000000000'})`);
      const { error: we } = await sb.from('widgets').upsert(d.widgets.map((w, i) => ({ id: w.id, user_id: userId, dashboard_id: d.id, type: w.type, position: i, w: w.w, h: w.h, minimized: w.minimized, settings: w.settings })));
      if (we) throw new Error(`widgets: ${we.message}`);
    }
  }
  // deletions
  const tombs = useTombstones.getState().items;
  if (tombs.length) {
    const byTable = new Map<string, string[]>();
    tombs.forEach(t => byTable.set(t.table, [...(byTable.get(t.table) ?? []), t.id]));
    for (const [table, ids] of byTable) {
      const { error } = await sb.from(table).delete().in('id', ids);
      if (error) throw new Error(`${table}: ${error.message}`);
    }
    useTombstones.getState().clear(tombs.map(t => t.id));
  }
  const { spotifyClientId: _a, supabaseUrl: _b, supabaseAnonKey: _c, set: _s, reset: _r, ...prefs } = useSettings.getState();
  await sb.from('user_preferences').upsert({ user_id: userId, data: prefs, updated_at: new Date().toISOString() });
  await sb.from('profiles').upsert({ id: userId, display_name: prefs.profileName, avatar_emoji: prefs.profileEmoji, updated_at: new Date().toISOString() });
  lastPush = started;
}

export async function syncNow(full = false) {
  const sb = await getSupabase(); if (!sb) return;
  const { data } = await sb.auth.getUser();
  if (!data.user) return;
  const st = useSyncStatus.getState();
  st.set({ status: 'syncing', error: null });
  try {
    await pullAndMerge(data.user.id);
    await push(data.user.id, full);
    st.set({ status: 'idle', lastSync: new Date().toISOString() });
  } catch (e) {
    st.set({ status: 'error', error: (e as Error).message });
  }
}

/** Mount once: pulls on sign-in and pushes local edits while signed in. */
export function useSyncEngine() {
  const { session } = useSupabaseSession();
  const userId = session?.user.id;
  useEffect(() => {
    if (!userId) { useSyncStatus.getState().set({ status: 'off' }); return; }
    syncNow(true);
    let timer: ReturnType<typeof setTimeout> | undefined;
    const schedule = () => {
      clearTimeout(timer);
      timer = setTimeout(async () => {
        useSyncStatus.getState().set({ status: 'syncing' });
        try { await push(userId); useSyncStatus.getState().set({ status: 'idle', lastSync: new Date().toISOString(), error: null }); }
        catch (e) { useSyncStatus.getState().set({ status: 'error', error: (e as Error).message }); }
      }, 2000);
    };
    const stores = [...new Set([...COLLECTIONS.map(c => c.store), useDashboards, useTombstones, useSettings])];
    const unsubs = stores.map(s => s.subscribe(schedule));
    return () => { clearTimeout(timer); unsubs.forEach(u => u()); };
  }, [userId]);
}
