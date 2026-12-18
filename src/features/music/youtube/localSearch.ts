import { useMemo } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { useYtHistory } from './history';
import { thumb } from './util';
import type { YtVideo } from './api';

/** Matches every word of the query against song names and artists. */
export const matches = (q: string, ...fields: string[]) => {
  const words = q.toLowerCase().split(/\s+/).filter(Boolean);
  const hay = fields.join(' ').toLowerCase();
  return words.length > 0 && words.every(w => hay.includes(w));
};

/** Searches what's already on this device: songs played here, and playlists you've opened (no quota used). */
export function useLocalYtSearch(q: string, limit = 30): YtVideo[] {
  const history = useYtHistory(s => s.items);
  const qc = useQueryClient();
  return useMemo(() => {
    if (q.trim().length < 2) return [];
    const seen = new Set<string>();
    const out: YtVideo[] = [];
    const add = (v: YtVideo) => { if (!seen.has(v.id) && matches(q, v.name, v.artist)) { seen.add(v.id); out.push(v); } };
    history.forEach(h => add({ id: h.id, name: h.name, artist: h.artist, image: thumb(h.id, 'mq') }));
    for (const [, data] of qc.getQueriesData<YtVideo[]>({ queryKey: ['yt', 'items'] })) data?.forEach(add);
    for (const [, data] of qc.getQueriesData<YtVideo[]>({ queryKey: ['yt', 'search'] })) data?.forEach(add);
    return out.slice(0, limit);
  }, [q, history, qc, limit]);
}
