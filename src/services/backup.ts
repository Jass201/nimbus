import { useEffect } from 'react';
import { get as idbGet, set as idbSet } from 'idb-keyval';
import { STORAGE_PREFIX } from '@/stores/persist';

/* Full JSON export/import of every persisted store, plus automatic daily local snapshots. */
export interface BackupFile { app: 'dayspace'; version: 1; exportedAt: string; data: Record<string, unknown>; }
export interface Snapshot { id: string; at: string; size: number; data: Record<string, unknown>; }
const SECRET_KEYS = ['supabase-auth', 'spotify-auth'];

export function collectData(): Record<string, unknown> {
  const out: Record<string, unknown> = {};
  for (let i = 0; i < localStorage.length; i++) {
    const k = localStorage.key(i)!;
    if (!k.startsWith(STORAGE_PREFIX) || SECRET_KEYS.some(s => k.includes(s))) continue;
    try { out[k.slice(STORAGE_PREFIX.length)] = JSON.parse(localStorage.getItem(k)!); } catch { /* skip */ }
  }
  return out;
}
export const exportBackup = (): BackupFile => ({ app: 'dayspace', version: 1, exportedAt: new Date().toISOString(), data: collectData() });

export function restoreData(data: Record<string, unknown>) {
  for (const [k, v] of Object.entries(data)) {
    if (SECRET_KEYS.some(s => k.includes(s))) continue;
    localStorage.setItem(STORAGE_PREFIX + k, JSON.stringify(v));
  }
}

export async function listSnapshots(): Promise<Snapshot[]> { return (await idbGet<Snapshot[]>('snapshots')) ?? []; }
export async function takeSnapshot() {
  const data = collectData();
  const snap: Snapshot = { id: crypto.randomUUID(), at: new Date().toISOString(), size: JSON.stringify(data).length, data };
  const all = [snap, ...(await listSnapshots())].slice(0, 7);
  await idbSet('snapshots', all);
  return snap;
}
export async function deleteSnapshot(id: string) { await idbSet('snapshots', (await listSnapshots()).filter(s => s.id !== id)); }

/** Takes one automatic snapshot per day (kept for 7 days). */
export function useBackups() {
  useEffect(() => {
    const t = setTimeout(async () => {
      const latest = (await listSnapshots())[0];
      if (!latest || Date.now() - new Date(latest.at).getTime() > 20 * 3600e3) await takeSnapshot();
    }, 5000);
    return () => clearTimeout(t);
  }, []);
}
