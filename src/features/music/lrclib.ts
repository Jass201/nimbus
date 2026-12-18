import { useMemo } from 'react';
import { useQuery } from '@tanstack/react-query';
import { get as idbGet, set as idbSet } from 'idb-keyval';
import { useSettings } from '@/stores/settings';
import { useLyrics, parseLyrics, type LyricLine } from './lyrics';
import { useProgress } from './player';
import type { NowPlaying } from './spotify/types';

/* Lyrics come from LRCLIB (https://lrclib.net), a free and open lyrics database with a public API.
   Spotify itself offers no lyrics to third-party apps, and nothing here touches Spotify for lyrics.
   Only the song title, artist, album and length are sent, and only when "Online lyrics" is on. */

const API = 'https://lrclib.net/api';
const HEADERS = { 'Lrclib-Client': 'DAYSPACE (https://github.com/Jass201/nimbus)' };

type Track = NonNullable<NowPlaying['track']>;
export interface LrclibResult { id: number; synced: string | null; plain: string | null; instrumental: boolean; }
interface Raw { id: number; duration?: number; syncedLyrics: string | null; plainLyrics: string | null; instrumental: boolean; }

const toResult = (r: Raw): LrclibResult => ({ id: r.id, synced: r.syncedLyrics, plain: r.plainLyrics, instrumental: r.instrumental });

async function call(path: string, params: Record<string, string>) {
  const url = `${API}${path}?${new URLSearchParams(params)}`;
  // The identifying header is recommended by LRCLIB; if a browser or network blocks it, retry without it.
  const res = await fetch(url, { headers: HEADERS }).catch(() => fetch(url));
  if (res.status === 404) return null;
  if (res.status === 429) throw new Error('Too many lyric lookups right now. Try again in a minute.');
  if (!res.ok) throw new Error(`Lyrics service error (${res.status})`);
  return res.json();
}

export async function fetchLyrics(t: Track): Promise<LrclibResult | null> {
  const cacheKey = `lyrics-cache:${t.id}`;
  const cached = await idbGet<LrclibResult>(cacheKey).catch(() => undefined);
  if (cached) return cached;

  const artist = t.artists[0]?.name ?? '';
  const seconds = Math.round(t.durationMs / 1000);
  let found: LrclibResult | null = null;

  const exact = (await call('/get', { track_name: t.name, artist_name: artist, ...(t.album.name ? { album_name: t.album.name } : {}), duration: String(seconds) })) as Raw | null;
  if (exact) found = toResult(exact);
  else {
    // fall back to a search and pick the closest match by length, preferring synced lyrics
    const list = ((await call('/search', { track_name: t.name, artist_name: artist })) ?? []) as Raw[];
    const close = list.filter(r => r.duration == null || Math.abs(r.duration - seconds) <= 4);
    const pick = close.find(r => r.syncedLyrics) ?? close.find(r => r.plainLyrics || r.instrumental);
    if (pick) found = toResult(pick);
  }
  if (found) idbSet(cacheKey, found).catch(() => {});
  return found;
}

export type LyricsSource = 'manual' | 'lrclib' | null;

/** Lyrics for a track: your own (if you added them) first, otherwise LRCLIB. */
export function useTrackLyrics(track: Track | null | undefined) {
  const manual = useLyrics(s => (track ? s.byTrack[track.id] : undefined));
  const online = useSettings(s => s.onlineLyrics);
  const q = useQuery({
    queryKey: ['lyrics', track?.id],
    queryFn: () => fetchLyrics(track!),
    enabled: !!track && online && !manual,
    staleTime: Infinity,
    gcTime: 60 * 60e3,
    retry: 1,
  });
  const remoteText = q.data ? (q.data.synced || q.data.plain) : null;
  const text = manual ?? (online ? remoteText : null);
  const parsed = useMemo(() => (text ? parseLyrics(text) : null), [text]);
  return {
    text,
    parsed,
    source: (manual ? 'manual' : text ? 'lrclib' : null) as LyricsSource,
    loading: !!track && online && !manual && q.isLoading,
    instrumental: !manual && !!q.data?.instrumental,
    error: !manual && q.isError ? (q.error as Error).message : null,
    online,
  };
}

/** Index of the line being sung right now (synced lyrics only). */
export function useActiveLine(lines: LyricLine[] | undefined, synced: boolean | undefined, lead = 250) {
  const pos = useProgress(250);
  if (!lines || !synced) return -1;
  let idx = -1;
  for (let i = 0; i < lines.length; i++) { const t = lines[i].time; if (t != null && t <= pos + lead) idx = i; else if (t != null) break; }
  return idx;
}
