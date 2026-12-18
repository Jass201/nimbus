import { useEffect, useMemo, useState } from 'react';
import { NavLink, Route, Routes, useParams, Link, useNavigate, useSearchParams } from 'react-router-dom';
import { motion } from 'framer-motion';
import { Search, Play, Heart, Clock, Shuffle, ChevronRight, Music2, Library, House } from 'lucide-react';
import { formatDistanceToNow } from 'date-fns';
import { PageHeader } from '@/components/layout/Page';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { EmptyState, Skeleton, Segmented } from '@/components/ui/misc';
import { cn, formatDuration } from '@/lib/utils';
import { greeting } from '@/lib/date';
import { useSettings } from '@/stores/settings';
import { usePlayer, useExpandedPlayer } from './player';
import { usePalette } from './color';
import { bestImage, useAlbum, useArtist, usePlaylist, usePlaylistItems, usePlaylists, useRecentlyPlayed, useSavedAlbums, useSavedTracks, useSearch, useSpotifyConnected, useSpotifyProfile, useTop } from './spotify/hooks';
import { MusicSearchBar, MusicServiceSwitch, Artwork, ConnectSpotify, MediaCard, TrackRow, TransportControls, ProgressBar, LikeButton, DeviceLabel } from './components';
import type { SpTrack } from './spotify/types';
import { YouTubeMusicPage, YouTubeMusicNav } from './youtube/YouTubeMusicPage';
import { YouTubeSlot } from './youtube/Surface';
import { useMediaQuery } from '@/lib/useMediaQuery';

export default function MusicPage() {
  const provider = useSettings(s => s.musicProvider);
  return provider === 'youtube' ? <YouTubeMusic /> : <SpotifyMusic />;
}

function YouTubeMusic() {
  return (
    <div className="flex flex-col gap-5">
      <PageHeader title="Music" subtitle="Playing with YouTube" actions={<div className="flex flex-wrap items-center gap-2"><YouTubeMusicNav /><MusicServiceSwitch /></div>} />
      <div className="grid gap-6 xl:grid-cols-[minmax(0,1fr)_360px]">
        <div className="min-w-0"><YouTubeMusicPage /></div>
        <NowPlayingCard />
      </div>
    </div>
  );
}

function SpotifyMusic() {
  const connected = useSpotifyConnected();
  return (
    <div className="flex flex-col gap-5">
      <PageHeader title="Music" subtitle="Powered by Spotify" actions={<div className="flex flex-wrap items-center gap-2">{connected && (
        <nav className="flex gap-1 rounded-lg bg-elevated p-1" aria-label="Music sections">
          {[['/music', 'Home', House], ['/music/search', 'Search', Search], ['/music/library', 'Your Library', Library]].map(([to, label, Icon]) => {
            const I = Icon as typeof House;
            return <NavLink key={to as string} to={to as string} end className={({ isActive }) => cn('relative flex items-center gap-1.5 rounded-md px-3 py-1.5 text-[13px] font-medium text-muted transition-colors hover:text-text', isActive && 'text-text')}>{({ isActive }) => <>{isActive && <motion.span layoutId="music-tab" className="absolute inset-0 rounded-md bg-card shadow-sm" aria-hidden />}<I className="relative size-3.5" /><span className="relative">{label as string}</span></>}</NavLink>;
          })}
        </nav>
      )}<MusicServiceSwitch /></div>} />
      {!connected ? <ConnectSpotify /> : (
        <div className="grid gap-6 xl:grid-cols-[minmax(0,1fr)_360px]">
          <div className="min-w-0">
            <Routes>
              <Route index element={<MusicHome />} />
              <Route path="search" element={<SearchView />} />
              <Route path="library" element={<LibraryView />} />
              <Route path="liked" element={<LikedView />} />
              <Route path="history" element={<HistoryView />} />
              <Route path="playlist/:id" element={<PlaylistView />} />
              <Route path="album/:id" element={<AlbumView />} />
              <Route path="artist/:id" element={<ArtistView />} />
            </Routes>
          </div>
          <NowPlayingCard />
        </div>
      )}
    </div>
  );
}

/* ---------------- Now playing side card with dynamic artwork colours ---------------- */
function NowPlayingCard() {
  const p = usePlayer();
  const t = p.state?.track;
  const art = bestImage(t?.album.images, 600);
  const pal = usePalette(art);
  const open = useExpandedPlayer(s => s.set);
  const wide = useMediaQuery('(min-width: 1280px)');
  const videoHere = p.provider === 'youtube' && !!t && wide;
  return (
    <motion.aside animate={{ background: `linear-gradient(170deg, ${pal.primary}, ${pal.secondary} 70%, #121216)` }} transition={{ duration: 1.1 }}
      className="sticky top-2 hidden h-fit overflow-hidden rounded-2xl border border-white/5 p-5 text-white xl:block">
      {videoHere ? <div className="overflow-hidden rounded-xl shadow-xl shadow-black/40"><YouTubeSlot z={40} className="aspect-video w-full min-h-[200px]" /></div> : (
      <button onClick={() => open({ open: true })} className="block w-full overflow-hidden rounded-xl shadow-xl shadow-black/40" aria-label="Open expanded player">
        {art ? <motion.img key={art} initial={{ opacity: 0 }} animate={{ opacity: 1 }} src={art} alt="" className="aspect-square w-full object-cover" /> : <div className="grid aspect-square place-items-center bg-white/10"><Music2 className="size-12 text-white/40" /></div>}
      </button>
      )}
      <div className="mt-4 flex items-start justify-between gap-2">
        <div className="min-w-0"><p className="truncate text-lg font-semibold">{t?.name ?? 'Nothing playing'}</p><p className="truncate text-sm text-white/70">{t?.artists.map(a => a.name).join(', ') ?? 'Start something from your library'}</p></div>
        <LikeButton uri={t?.uri} className="text-white/80 hover:bg-white/10" />
      </div>
      <ProgressBar className="mt-3 text-white/70 [&_.bg-border]:bg-white/20" />
      <TransportControls className="mt-2 justify-center [&_button]:text-white/80" />
      <div className="mt-3 flex items-center justify-between">
        <DeviceLabel className="!text-white/70" />
        <Button size="xs" variant="ghost" className="text-white/80 hover:bg-white/10" onClick={() => open({ open: true, tab: 'queue' })}>Queue & lyrics</Button>
      </div>
    </motion.aside>
  );
}

function Shelf({ title, to, children, loading, error }: { title: string; to?: string; children: React.ReactNode; loading?: boolean; error?: unknown }) {
  return (
    <section className="mb-8">
      <div className="mb-2 flex items-center justify-between"><h2 className="text-lg font-semibold">{title}</h2>{to && <Link to={to} className="flex items-center gap-0.5 text-xs text-muted hover:text-text">See all <ChevronRight className="size-3.5" /></Link>}</div>
      {error ? <p className="rounded-lg bg-elevated px-3 py-3 text-xs text-muted">{(error as Error).message}</p>
        : loading ? <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">{Array.from({ length: 5 }).map((_, i) => <Skeleton key={i} className="aspect-[0.8]" />)}</div>
          : children}
    </section>
  );
}
const grid = 'ds-stagger grid grid-cols-2 gap-1 sm:grid-cols-3 lg:grid-cols-4 2xl:grid-cols-5';

function MusicHome() {
  const me = useSpotifyProfile();
  const name = useSettings(s => s.profileName) || me.data?.display_name?.split(' ')[0];
  const recent = useRecentlyPlayed(30);
  const playlists = usePlaylists();
  const albums = useSavedAlbums();
  const topArtists = useTop('artists', 'medium_term', 10);
  const topTracks = useTop('tracks', 'short_term', 20);
  const p = usePlayer();

  // de-duplicate recently played by album
  const recentAlbums = useMemo(() => {
    const seen = new Set<string>();
    return (recent.data?.items ?? []).filter(i => i.track?.album && !seen.has(i.track.album.id) && seen.add(i.track.album.id)).slice(0, 10);
  }, [recent.data]);

  return (
    <div>
      <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
        <h2 className="text-2xl font-semibold">{greeting()}{name ? `, ${name}` : ''}</h2>
        <MusicSearchBar className="w-full max-w-md" />
      </div>
      <Shelf title="Recently played" to="/music/history" loading={recent.isLoading} error={recent.error}>
        {recentAlbums.length ? <div className={grid}>{recentAlbums.map(i => <MediaCard key={i.track.album.id} to={`/music/album/${i.track.album.id}`} images={i.track.album.images} title={i.track.album.name} subtitle={i.track.artists.map(a => a.name).join(', ')} onPlay={() => p.playContext(i.track.album.uri, { uri: i.track.uri })} />)}</div>
          : <EmptyState icon={Clock} title="No listening history yet" />}
      </Shelf>
      <Shelf title="Your playlists" to="/music/library" loading={playlists.isLoading} error={playlists.error}>
        <div className={grid}>
          <MediaCard to="/music/liked" title="Liked Songs" subtitle="Your favourite tracks" images={null} />
          {(playlists.data?.items ?? []).filter(Boolean).slice(0, 9).map(pl => <MediaCard key={pl.id} to={`/music/playlist/${pl.id}`} images={pl.images} title={pl.name} subtitle={`By ${pl.owner.display_name ?? pl.owner.id}`} onPlay={() => p.playContext(pl.uri)} />)}
        </div>
      </Shelf>
      <Shelf title="Your top tracks lately" loading={topTracks.isLoading} error={topTracks.error}>
        <div className="flex flex-col">{(topTracks.data?.items ?? []).slice(0, 8).map((t, i) => <TrackRow key={t.id} track={t} index={i} active={p.state?.track?.id === t.id} onPlay={() => p.playTracks(topTracks.data!.items.map(x => x.uri), t.uri)} />)}</div>
      </Shelf>
      <Shelf title="Top artists" loading={topArtists.isLoading} error={topArtists.error}>
        <div className={grid}>{(topArtists.data?.items ?? []).map(a => <MediaCard key={a.id} round to={`/music/artist/${a.id}`} images={a.images} title={a.name} subtitle="Artist" onPlay={() => p.playContext(a.uri)} />)}</div>
      </Shelf>
      <Shelf title="Saved albums" to="/music/library" loading={albums.isLoading} error={albums.error}>
        {albums.data?.items.length ? <div className={grid}>{albums.data.items.slice(0, 10).map(({ album }) => <MediaCard key={album.id} to={`/music/album/${album.id}`} images={album.images} title={album.name} subtitle={album.artists.map(a => a.name).join(', ')} onPlay={() => p.playContext(album.uri)} />)}</div> : <EmptyState icon={Library} title="No saved albums" />}
      </Shelf>
      <ForYou artistNames={(topArtists.data?.items ?? []).slice(0, 3).map(a => a.name)} />
    </div>
  );
}

/** Spotify's recommendations endpoint isn't available to new apps, so this builds picks from your top artists via search. */
function ForYou({ artistNames }: { artistNames: string[] }) {
  const [i, setI] = useState(0);
  const artist = artistNames[i];
  const res = useSearch(artist ? `artist:"${artist}"` : '', 'track');
  const p = usePlayer();
  if (!artistNames.length) return null;
  const tracks = res.data?.tracks?.items ?? [];
  return (
    <Shelf title="More from artists you love" loading={res.isLoading} error={res.error}>
      <Segmented value={String(i)} onChange={v => setI(+v)} options={artistNames.map((n, k) => ({ value: String(k), label: n }))} className="mb-3" size="xs" />
      <div className="flex flex-col">{tracks.map((t, k) => <TrackRow key={t.id} track={t} index={k} active={p.state?.track?.id === t.id} onPlay={() => p.playTracks(tracks.map(x => x.uri), t.uri)} />)}</div>
    </Shelf>
  );
}

function SearchView() {
  const [params, setParams] = useSearchParams();
  const [q, setQ] = useState(() => params.get('q') ?? '');
  const [debounced, setDebounced] = useState(q);
  useEffect(() => { const t = setTimeout(() => { setDebounced(q); setParams(q.trim() ? { q: q.trim() } : {}, { replace: true }); }, 350); return () => clearTimeout(t); }, [q, setParams]);
  // a new search from elsewhere (search bar, command palette) while this page is open
  const urlQ = params.get('q') ?? '';
  useEffect(() => { setQ(cur => (cur.trim() === urlQ ? cur : urlQ)); }, [urlQ]);
  const res = useSearch(debounced);
  const p = usePlayer();
  const tracks = res.data?.tracks?.items ?? [];
  return (
    <div>
      <div className="relative mb-5 max-w-xl">
        <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted" />
        <Input autoFocus value={q} onChange={e => setQ(e.target.value)} placeholder="What do you want to listen to?" className="h-11 pl-9" aria-label="Search Spotify" />
      </div>
      {!debounced.trim() ? <EmptyState icon={Search} title="Search Spotify" description="Songs, artists, albums and playlists. Up to 10 results per type." />
        : res.isLoading ? <div className="flex flex-col gap-2">{Array.from({ length: 6 }).map((_, i) => <Skeleton key={i} className="h-12" />)}</div>
          : res.error ? <p className="text-sm text-danger">{(res.error as Error).message}</p> : (
            <>
              <Shelf title="Songs">{tracks.length ? tracks.map((t, i) => <TrackRow key={t.id} track={t} index={i} active={p.state?.track?.id === t.id} onPlay={() => p.playTracks(tracks.map(x => x.uri), t.uri)} />) : <p className="text-sm text-muted">No songs found.</p>}</Shelf>
              {!!res.data?.artists?.items.length && <Shelf title="Artists"><div className={grid}>{res.data.artists.items.map(a => <MediaCard key={a.id} round to={`/music/artist/${a.id}`} images={a.images} title={a.name} subtitle="Artist" />)}</div></Shelf>}
              {!!res.data?.albums?.items.length && <Shelf title="Albums"><div className={grid}>{res.data.albums.items.map(a => <MediaCard key={a.id} to={`/music/album/${a.id}`} images={a.images} title={a.name} subtitle={a.artists.map(x => x.name).join(', ')} onPlay={() => p.playContext(a.uri)} />)}</div></Shelf>}
              {!!res.data?.playlists?.items.filter(Boolean).length && <Shelf title="Playlists"><div className={grid}>{res.data.playlists.items.filter(Boolean).map(pl => <MediaCard key={pl!.id} to={`/music/playlist/${pl!.id}`} images={pl!.images} title={pl!.name} subtitle={pl!.owner.display_name} onPlay={() => p.playContext(pl!.uri)} />)}</div></Shelf>}
            </>
          )}
    </div>
  );
}

function LibraryView() {
  const [tab, setTab] = useState<'playlists' | 'albums'>('playlists');
  const playlists = usePlaylists();
  const albums = useSavedAlbums();
  const p = usePlayer();
  return (
    <div>
      <Segmented value={tab} onChange={setTab} options={[{ value: 'playlists', label: 'Playlists' }, { value: 'albums', label: 'Albums' }]} className="mb-4" />
      {tab === 'playlists' ? (
        <Shelf title="Playlists" loading={playlists.isLoading} error={playlists.error}>
          <div className={grid}>
            <MediaCard to="/music/liked" title="Liked Songs" subtitle="Your favourite tracks" images={null} />
            {(playlists.data?.items ?? []).filter(Boolean).map(pl => <MediaCard key={pl.id} to={`/music/playlist/${pl.id}`} images={pl.images} title={pl.name} subtitle={`${pl.items?.total ?? pl.tracks?.total ?? 0} tracks`} onPlay={() => p.playContext(pl.uri)} />)}
          </div>
        </Shelf>
      ) : (
        <Shelf title="Albums" loading={albums.isLoading} error={albums.error}>
          <div className={grid}>{(albums.data?.items ?? []).map(({ album }) => <MediaCard key={album.id} to={`/music/album/${album.id}`} images={album.images} title={album.name} subtitle={album.artists.map(a => a.name).join(', ')} onPlay={() => p.playContext(album.uri)} />)}</div>
        </Shelf>
      )}
    </div>
  );
}

function CollectionHeader({ images, kind, title, subtitle, onPlay, onShuffle }: { images?: { url: string }[] | null; kind: string; title: string; subtitle?: React.ReactNode; onPlay: () => void; onShuffle?: () => void }) {
  const pal = usePalette(bestImage(images, 300));
  return (
    <motion.div animate={{ background: `linear-gradient(180deg, ${pal.primary}, transparent)` }} transition={{ duration: 1 }} className="-mx-2 mb-4 flex flex-col gap-5 rounded-2xl p-5 text-white sm:flex-row sm:items-end">
      <Artwork images={images} size={168} rounded="rounded-xl" className="shadow-2xl shadow-black/40" />
      <div className="min-w-0">
        <p className="text-xs font-medium uppercase tracking-wider text-white/70">{kind}</p>
        <h2 className="mt-1 line-clamp-2 text-3xl font-bold">{title}</h2>
        {subtitle && <div className="mt-1 text-sm text-white/70">{subtitle}</div>}
        <div className="mt-4 flex gap-2">
          <Button onClick={onPlay} className="rounded-full"><Play className="fill-current" /> Play</Button>
          {onShuffle && <Button variant="secondary" onClick={onShuffle} className="rounded-full"><Shuffle /> Shuffle</Button>}
        </div>
      </div>
    </motion.div>
  );
}

function TrackList({ tracks, onPlay, hasMore, loadMore, loading }: { tracks: SpTrack[]; onPlay: (t: SpTrack) => void; hasMore?: boolean; loadMore?: () => void; loading?: boolean }) {
  const p = usePlayer();
  return (
    <div>
      <div className="mb-1 hidden grid-cols-[28px_1.4fr_1fr_auto] gap-3 border-b border-border px-2 pb-2 text-xs text-muted md:grid"><span>#</span><span>Title</span><span>Album</span><Clock className="mr-2 size-3.5 justify-self-end" /></div>
      {tracks.map((t, i) => <TrackRow key={`${t.id}-${i}`} track={t} index={i} active={p.state?.track?.id === t.id} onPlay={() => onPlay(t)} />)}
      {loading && <div className="mt-2 flex flex-col gap-2">{Array.from({ length: 4 }).map((_, i) => <Skeleton key={i} className="h-11" />)}</div>}
      {hasMore && !loading && <Button variant="secondary" size="sm" className="mt-3" onClick={loadMore}>Load more</Button>}
    </div>
  );
}

function LikedView() {
  const liked = useSavedTracks();
  const p = usePlayer();
  const tracks = (liked.data?.pages ?? []).flatMap(pg => pg.items.map(i => i.track));
  return (
    <div>
      <div className="-mx-2 mb-4 flex items-end gap-5 rounded-2xl bg-gradient-to-b from-primary/40 to-transparent p-5">
        <div className="grid size-[140px] place-items-center rounded-xl bg-gradient-to-br from-primary to-secondary shadow-xl"><Heart className="size-12 fill-white text-white" /></div>
        <div><p className="text-xs uppercase tracking-wider text-muted">Playlist</p><h2 className="text-3xl font-bold">Liked Songs</h2><p className="text-sm text-muted">{liked.data?.pages[0]?.total ?? '…'} songs</p>
          <Button className="mt-3 rounded-full" disabled={!tracks.length} onClick={() => p.playTracks(tracks.map(t => t.uri))}><Play className="fill-current" /> Play</Button></div>
      </div>
      {liked.error ? <p className="text-sm text-danger">{(liked.error as Error).message}</p> :
        <TrackList tracks={tracks} loading={liked.isLoading || liked.isFetchingNextPage} hasMore={liked.hasNextPage} loadMore={() => liked.fetchNextPage()} onPlay={t => p.playTracks(tracks.map(x => x.uri), t.uri)} />}
    </div>
  );
}

function PlaylistView() {
  const { id } = useParams();
  const pl = usePlaylist(id);
  const items = usePlaylistItems(id);
  const p = usePlayer();
  const tracks = (items.data?.pages ?? []).flatMap(pg => pg.items.map(i => i.item ?? i.track).filter((t): t is SpTrack => !!t && t.type !== 'episode' && !!t.id));
  if (pl.error) return <EmptyState icon={Music2} title="Couldn't open this playlist" description={(pl.error as Error).message} />;
  return (
    <div>
      {pl.isLoading ? <Skeleton className="mb-4 h-48" /> : pl.data && (
        <CollectionHeader images={pl.data.images} kind="Playlist" title={pl.data.name} subtitle={<>{pl.data.owner.display_name} · {pl.data.items?.total ?? pl.data.tracks?.total ?? tracks.length} songs</>}
          onPlay={() => p.playContext(pl.data!.uri)} onShuffle={async () => { await p.setShuffle(true); p.playContext(pl.data!.uri); }} />
      )}
      {items.error ? <p className="rounded-lg bg-elevated p-3 text-sm text-muted">{(items.error as Error).message} Spotify only lets Development Mode apps read the tracks of playlists you own or collaborate on.</p> :
        <TrackList tracks={tracks} loading={items.isLoading || items.isFetchingNextPage} hasMore={items.hasNextPage} loadMore={() => items.fetchNextPage()} onPlay={t => p.playContext(pl.data!.uri, { uri: t.uri })} />}
    </div>
  );
}

function AlbumView() {
  const { id } = useParams();
  const al = useAlbum(id);
  const p = usePlayer();
  if (al.error) return <EmptyState icon={Music2} title="Couldn't open this album" description={(al.error as Error).message} />;
  if (al.isLoading || !al.data) return <Skeleton className="h-64" />;
  const a = al.data;
  const tracks = (a.tracks?.items ?? []).map(t => ({ ...t, album: a }));
  return (
    <div>
      <CollectionHeader images={a.images} kind={a.album_type ?? 'Album'} title={a.name} subtitle={<>{a.artists.map((x, i) => <span key={x.id}>{i > 0 && ', '}<Link to={`/music/artist/${x.id}`} className="hover:underline">{x.name}</Link></span>)} · {a.release_date?.slice(0, 4)} · {a.total_tracks} songs · {formatDuration(tracks.reduce((s, t) => s + t.duration_ms, 0))}</>}
        onPlay={() => p.playContext(a.uri)} onShuffle={async () => { await p.setShuffle(true); p.playContext(a.uri); }} />
      <TrackList tracks={tracks} onPlay={t => p.playContext(a.uri, { uri: t.uri })} />
    </div>
  );
}

function ArtistView() {
  const { id } = useParams();
  const ar = useArtist(id);
  const res = useSearch(ar.data ? `artist:"${ar.data.name}"` : '', 'track,album');
  const p = usePlayer();
  const navigate = useNavigate();
  if (ar.error) return <EmptyState icon={Music2} title="Couldn't open this artist" description={(ar.error as Error).message} />;
  if (ar.isLoading || !ar.data) return <Skeleton className="h-64" />;
  const tracks = (res.data?.tracks?.items ?? []).filter(t => t.artists.some(a => a.id === id));
  return (
    <div>
      <CollectionHeader images={ar.data.images} kind="Artist" title={ar.data.name} subtitle={ar.data.genres?.slice(0, 3).join(' · ')} onPlay={() => p.playContext(ar.data!.uri)} />
      <Shelf title="Popular songs" loading={res.isLoading} error={res.error}>
        {tracks.length ? <TrackList tracks={tracks} onPlay={t => p.playTracks(tracks.map(x => x.uri), t.uri)} /> : <p className="text-sm text-muted">No songs found.</p>}
      </Shelf>
      {!!res.data?.albums?.items.length && <Shelf title="Albums"><div className={grid}>{res.data.albums.items.filter(al => al.artists.some(a => a.id === id)).map(al => <MediaCard key={al.id} to={`/music/album/${al.id}`} images={al.images} title={al.name} subtitle={al.release_date?.slice(0, 4)} onPlay={() => p.playContext(al.uri)} />)}</div></Shelf>}
      <Button variant="link" onClick={() => navigate(-1)}>Back</Button>
      <RecentFootnote />
    </div>
  );
}

function RecentFootnote() {
  const recent = useRecentlyPlayed(5);
  const last = recent.data?.items[0];
  if (!last) return null;
  return <p className="mt-6 text-xs text-muted">Last played: {last.track.name} · {formatDistanceToNow(new Date(last.played_at), { addSuffix: true })}</p>;
}

function HistoryView() {
  const recent = useRecentlyPlayed(50);
  const p = usePlayer();
  const items = recent.data?.items ?? [];
  return (
    <Shelf title="Listening history" loading={recent.isLoading} error={recent.error}>
      {!items.length ? <EmptyState icon={Clock} title="No listening history yet" /> : (
        <div className="flex flex-col">
          {items.map((i, k) => (
            <div key={`${i.played_at}-${k}`} className="flex items-center gap-3 rounded-lg px-2 py-1.5 hover:bg-hover">
              <button onClick={() => p.playTracks([i.track.uri])} aria-label={`Play ${i.track.name}`}><Artwork images={i.track.album.images} size={40} /></button>
              <div className="min-w-0 flex-1">
                <p className="truncate text-[13px] font-medium">{i.track.name}</p>
                <p className="truncate text-xs text-muted">{i.track.artists.map((a, j) => <span key={a.id}>{j > 0 && ', '}<Link to={`/music/artist/${a.id}`} className="hover:underline">{a.name}</Link></span>)} · <Link to={`/music/album/${i.track.album.id}`} className="hover:underline">{i.track.album.name}</Link></p>
              </div>
              <span className="shrink-0 text-xs text-muted" title={new Date(i.played_at).toLocaleString()}>{formatDistanceToNow(new Date(i.played_at), { addSuffix: true })}</span>
            </div>
          ))}
        </div>
      )}
    </Shelf>
  );
}
