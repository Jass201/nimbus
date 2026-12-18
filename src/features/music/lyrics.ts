import { createPersisted } from '@/stores/persist';

/* Spotify's Web API has no lyrics endpoint and scraping is not allowed, so lyrics are added by
   the user. Plain text or LRC ([mm:ss.xx] line) are both supported; LRC enables synced highlighting. */
interface S { byTrack: Record<string, string>; set: (trackId: string, text: string) => void; remove: (trackId: string) => void; }
export const useLyrics = createPersisted<S>('lyrics', set => ({
  byTrack: {},
  set: (id, text) => set(s => ({ byTrack: { ...s.byTrack, [id]: text } })),
  remove: id => set(s => { const n = { ...s.byTrack }; delete n[id]; return { byTrack: n }; }),
}));

export interface LyricLine { time: number | null; text: string; }
export function parseLyrics(text: string): { lines: LyricLine[]; synced: boolean } {
  const lines: LyricLine[] = [];
  let synced = false;
  for (const raw of text.split(/\r?\n/)) {
    const stamps = [...raw.matchAll(/\[(\d{1,2}):(\d{2})(?:[.:](\d{1,3}))?\]/g)];
    const content = raw.replace(/\[[^\]]*\]/g, '').trim();
    if (stamps.length) {
      synced = true;
      for (const m of stamps) lines.push({ time: (+m[1] * 60 + +m[2]) * 1000 + (m[3] ? +m[3].padEnd(3, '0') : 0), text: content });
    } else if (!/^\[\w+:.*\]$/.test(raw.trim())) lines.push({ time: null, text: content });
  }
  if (synced) lines.sort((a, b) => (a.time ?? 0) - (b.time ?? 0));
  return { lines, synced };
}
