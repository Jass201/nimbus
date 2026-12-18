import { useEffect, useState } from 'react';
import { Command } from 'cmdk';
import { Music2, Search, Play } from 'lucide-react';
import { usePlayer } from './player';
import { bestImage, useSearch } from './spotify/hooks';
import { useLocalYtSearch } from './youtube/localSearch';
import { ytTitleCache } from './youtube/player';
import { thumb } from './youtube/util';

/** Music results inside the command palette for whichever service is active. */
export function MusicPaletteResults({ query, run, navigate, itemCls, groupCls }: { query: string; run: (fn: () => void) => void; navigate: (to: string) => void; itemCls: string; groupCls: string }) {
  const p = usePlayer();
  const [debounced, setDebounced] = useState('');
  useEffect(() => { const t = setTimeout(() => setDebounced(query), 300); return () => clearTimeout(t); }, [query]);
  const spotifyOn = p.provider === 'spotify' && p.connected;
  const sp = useSearch(spotifyOn ? debounced : '', 'track');
  const local = useLocalYtSearch(p.provider === 'youtube' ? query : '', 5);
  if (query.length < 2) return null;

  const songs = spotifyOn ? (sp.data?.tracks?.items ?? []).slice(0, 5) : [];
  const label = p.provider === 'youtube' ? 'YouTube' : 'Spotify';
  const v = (s: string) => `music ${query} ${s}`; // keep cmdk from filtering these out

  return (
    <Command.Group heading={`Music · ${label}`} className={groupCls}>
      {songs.map(t => (
        <Command.Item key={t.id} className={itemCls} value={v(`${t.name} ${t.id}`)} onSelect={() => run(() => p.playTracks(songs.map(s => s.uri), t.uri))}>
          {bestImage(t.album?.images, 64) ? <img src={bestImage(t.album?.images, 64)} alt="" className="size-6 rounded object-cover" /> : <Music2 />}
          <span className="min-w-0 truncate">{t.name}</span><span className="ml-auto truncate text-xs text-muted">{t.artists.map(a => a.name).join(', ')}</span>
        </Command.Item>
      ))}
      {spotifyOn && sp.isFetching && !songs.length && <Command.Item disabled className={itemCls} value={v('loading')}><Music2 /> Searching Spotify…</Command.Item>}
      {local.map((s, i) => (
        <Command.Item key={s.id} className={itemCls} value={v(`${s.name} ${s.artist} ${s.id}`)} onSelect={() => run(() => { ytTitleCache.remember(local); p.playYouTube?.({ videoIds: local.map(x => x.id), index: i }); })}>
          <img src={s.image ?? thumb(s.id, 'mq')} alt="" className="h-6 w-10 rounded object-cover" />
          <span className="min-w-0 truncate">{s.name}</span><span className="ml-auto truncate text-xs text-muted">{s.artist}</span>
        </Command.Item>
      ))}
      <Command.Item className={itemCls} value={v('search all')} onSelect={() => run(() => navigate(`/music/search?q=${encodeURIComponent(query)}`))}>
        {p.provider === 'youtube' ? <Search /> : <Play />} Search {label} for “{query}”
      </Command.Item>
    </Command.Group>
  );
}
