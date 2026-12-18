import { useEffect, useState } from 'react';
import { Link, NavLink, Route, Routes, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { Play, Search, Link2, ListMusic, Heart, History, LogIn, ExternalLink, House, Shuffle, ListPlus, KeyRound } from 'lucide-react';
import { formatDistanceToNow } from 'date-fns';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Card, EmptyState, Skeleton, Spinner } from '@/components/ui/misc';
import { cn } from '@/lib/utils';
import { usePlayer } from '../player';
import { googleLogin, useGoogleClientId, useGoogleStatus } from './auth';
import { useYtLikesId, useYtPlaylistItems, useYtPlaylists, useYtSearch, type YtVideo } from './api';
import { useYtHistory } from './history';
import { parseYouTubeLink, thumb } from './util';
import { ytTitleCache } from './player';
import { useLocalYtSearch } from './localSearch';
import { MusicSearchBar } from '../components';

export function YouTubeMusicNav() {
  return (
    <nav className="flex gap-1 rounded-lg bg-elevated p-1" aria-label="YouTube Music sections">
      {([['/music', 'Home', House], ['/music/search', 'Search', Search]] as const).map(([to, label, Icon]) => (
        <NavLink key={to} to={to} end className={({ isActive }) => cn('flex items-center gap-1.5 rounded-md px-3 py-1.5 text-[13px] font-medium text-muted transition-colors hover:text-text', isActive && 'bg-card text-text')}><Icon className="size-4" />{label}</NavLink>
      ))}
    </nav>
  );
}

export function YouTubeMusicPage() {
  return (
    <Routes>
      <Route index element={<Home />} />
      <Route path="search" element={<SearchView />} />
      <Route path="yt/:id" element={<PlaylistView />} />
      <Route path="*" element={<Home />} />
    </Routes>
  );
}

/** Play a remembered list of videos and tell the player their titles. */
function usePlayVideos() {
  const p = usePlayer();
  return (list: YtVideo[], index = 0) => {
    ytTitleCache.remember(list);
    p.playYouTube?.({ videoIds: list.map(v => v.id), index });
  };
}

function LinkPlayer() {
  const p = usePlayer();
  const [v, setV] = useState('');
  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    const parsed = parseYouTubeLink(v);
    if (!parsed) { toast.error('That doesn’t look like a YouTube or YouTube Music link.'); return; }
    if (parsed.listId && !parsed.listId.startsWith('RD')) p.playYouTube?.({ listId: parsed.listId });
    else if (parsed.videoId) p.playYouTube?.({ videoIds: [parsed.videoId] });
    else if (parsed.listId) p.playYouTube?.({ listId: parsed.listId });
    setV('');
  };
  return (
    <form onSubmit={submit} className="flex gap-2">
      <div className="relative flex-1"><Link2 className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted" /><Input value={v} onChange={e => setV(e.target.value)} placeholder="Paste a YouTube or YouTube Music link (song, video or playlist)" className="pl-9" aria-label="YouTube link" /></div>
      <Button type="submit" disabled={!v.trim()}><Play /> Play</Button>
    </form>
  );
}

function ConnectGoogle() {
  const clientId = useGoogleClientId();
  const status = useGoogleStatus();
  const [busy, setBusy] = useState(false);
  const signIn = async () => { setBusy(true); try { await googleLogin(); toast.success('Signed in to YouTube'); } catch (e) { toast.error((e as Error).message); } finally { setBusy(false); } };
  return (
    <Card className="flex flex-col gap-3 p-5 sm:flex-row sm:items-center">
      <div className="grid size-11 shrink-0 place-items-center rounded-xl bg-[#ff0033]/15 text-[#ff0033]"><ListMusic className="size-5" /></div>
      <div className="min-w-0 flex-1">
        <p className="font-semibold">{status === 'expired' ? 'Your Google session ended' : 'See your playlists and search'}</p>
        <p className="text-sm text-muted">{clientId
          ? 'Sign in with Google to browse your YouTube Music playlists, liked songs and search. You can play links without signing in.'
          : 'To browse your playlists and search, add a Google OAuth client ID in Settings (it takes a few minutes). Playing links works right away.'}</p>
      </div>
      {clientId
        ? <Button onClick={signIn} disabled={busy}>{busy ? <Spinner /> : <LogIn />} {status === 'expired' ? 'Sign in again' : 'Sign in with Google'}</Button>
        : <Button variant="secondary" asChild><Link to="/settings/integrations"><KeyRound /> Set up</Link></Button>}
    </Card>
  );
}

function Home() {
  const status = useGoogleStatus();
  const history = useYtHistory(s => s.items);
  const play = usePlayVideos();
  const playlists = useYtPlaylists();
  const likesId = useYtLikesId();
  return (
    <div className="flex flex-col gap-6">
      <MusicSearchBar placeholder={status === 'connected' ? 'Search songs on YouTube and in your library' : 'Search songs you’ve played'} />
      <LinkPlayer />
      {status !== 'connected' && <ConnectGoogle />}
      {status === 'connected' && (
        <section>
          <h2 className="mb-3 text-base font-semibold">Your playlists</h2>
          {playlists.isLoading ? <div className="grid grid-cols-2 gap-3 sm:grid-cols-4 xl:grid-cols-5">{Array.from({ length: 5 }, (_, i) => <Skeleton key={i} className="aspect-video" />)}</div>
            : playlists.error ? <p className="text-sm text-danger">{(playlists.error as Error).message}</p>
            : (
              <div className="ds-stagger grid grid-cols-2 gap-3 sm:grid-cols-4 xl:grid-cols-5">
                {likesId.data && <PlaylistCard id={likesId.data} title="Liked videos" subtitle="Your likes" icon={Heart} />}
                {(playlists.data ?? []).map(pl => <PlaylistCard key={pl.id} id={pl.id} title={pl.title} subtitle={`${pl.count} items`} image={pl.image} />)}
                {!playlists.data?.length && !likesId.data && <p className="col-span-full text-sm text-muted">No playlists on this Google account yet.</p>}
              </div>
            )}
        </section>
      )}
      <section>
        <div className="mb-3 flex items-center justify-between"><h2 className="text-base font-semibold">Played here recently</h2>{history.length > 0 && <Button size="xs" variant="ghost" onClick={() => useYtHistory.getState().clear()}>Clear</Button>}</div>
        {history.length === 0 ? <EmptyState icon={History} title="Nothing yet" description="Songs you play with YouTube in DAYSPACE show up here." />
          : <VideoList list={history.map(h => ({ id: h.id, name: h.name, artist: h.artist, image: thumb(h.id, 'mq') }))} onPlay={i => play(history.map(h => ({ id: h.id, name: h.name, artist: h.artist })), i)} meta={i => formatDistanceToNow(new Date(history[i].at), { addSuffix: true })} />}
      </section>
      <p className="text-xs text-muted">Music plays with YouTube’s own player, which stays visible in a small video card while it plays. YouTube Music Premium perks such as no ads depend on being signed in to YouTube in this browser.</p>
    </div>
  );
}

function PlaylistCard({ id, title, subtitle, image, icon: Icon }: { id: string; title: string; subtitle: string; image?: string; icon?: React.ComponentType<{ className?: string }> }) {
  const p = usePlayer();
  return (
    <div className="group relative">
      <Link to={`/music/yt/${id}`} className="block">
        <div className="relative aspect-video overflow-hidden rounded-lg bg-elevated">
          {image ? <img src={image} alt="" className="size-full object-cover transition-transform duration-300 group-hover:scale-105" loading="lazy" /> : <div className="grid size-full place-items-center bg-gradient-to-br from-primary/40 to-secondary/30">{Icon ? <Icon className="size-8 fill-current text-white/90" /> : <ListMusic className="size-8 text-white/80" />}</div>}
        </div>
        <p className="mt-2 truncate text-sm font-medium">{title}</p>
        <p className="truncate text-xs text-muted">{subtitle}</p>
      </Link>
      <Button size="icon-sm" aria-label={`Play ${title}`} onClick={() => p.playYouTube?.({ listId: id })} className="absolute right-2 top-[calc((100%-2.75rem)*0.5)] translate-y-2 rounded-full opacity-0 shadow-lg transition-all group-hover:translate-y-0 group-hover:opacity-100 focus:opacity-100"><Play className="fill-current" /></Button>
    </div>
  );
}

function VideoList({ list, onPlay, meta }: { list: YtVideo[]; onPlay: (i: number) => void; meta?: (i: number) => string }) {
  const p = usePlayer();
  const current = p.state?.track?.id;
  return (
    <ul className="ds-stagger flex flex-col">
      {list.map((v, i) => (
        <li key={`${v.id}-${i}`} className={cn('group flex items-center gap-3 rounded-lg px-2 py-1.5 hover:bg-hover', current === v.id && 'bg-hover')}>
          <button type="button" onClick={() => onPlay(i)} className="relative shrink-0 overflow-hidden rounded-md" aria-label={`Play ${v.name}`}>
            <img src={v.image ?? thumb(v.id, 'mq')} alt="" className="h-10 w-[71px] object-cover" loading="lazy" />
            <span className="absolute inset-0 grid place-items-center bg-black/40 opacity-0 transition-opacity group-hover:opacity-100"><Play className="size-4 fill-white text-white" /></span>
          </button>
          <button type="button" onClick={() => onPlay(i)} className="min-w-0 flex-1 text-left">
            <p className={cn('truncate text-sm font-medium', current === v.id && 'text-primary')}>{v.name}</p>
            <p className="truncate text-xs text-muted">{v.artist}</p>
          </button>
          {meta && <span className="hidden text-xs text-muted sm:block">{meta(i)}</span>}
          <Button variant="subtle" size="icon-xs" aria-label={`Add ${v.name} to queue`} className="opacity-0 group-hover:opacity-100 focus:opacity-100" disabled={!p.state?.track} onClick={() => { ytTitleCache.remember([v]); p.addToQueue(`youtube:video:${v.id}`); }}><ListPlus /></Button>
          <a href={`https://music.youtube.com/watch?v=${v.id}`} target="_blank" rel="noopener noreferrer" aria-label={`Open ${v.name} on YouTube Music`} className="hidden rounded p-1 text-muted hover:text-text group-hover:block"><ExternalLink className="size-3.5" /></a>
        </li>
      ))}
    </ul>
  );
}

function PlaylistView() {
  const { id } = useParams();
  const items = useYtPlaylistItems(id);
  const playlists = useYtPlaylists();
  const likesId = useYtLikesId();
  const p = usePlayer();
  const play = usePlayVideos();
  const status = useGoogleStatus();
  const navigate = useNavigate();
  const meta = playlists.data?.find(x => x.id === id);
  const title = id === likesId.data ? 'Liked videos' : meta?.title ?? 'Playlist';
  if (status !== 'connected') return <ConnectGoogle />;
  return (
    <div className="flex flex-col gap-4">
      <button type="button" onClick={() => navigate('/music')} className="self-start text-xs text-muted hover:text-text">← YouTube Music</button>
      <div className="flex flex-wrap items-end gap-4">
        <div className="aspect-video w-48 overflow-hidden rounded-xl bg-elevated">{meta?.image ? <img src={meta.image} alt="" className="size-full object-cover" /> : <div className="grid size-full place-items-center bg-gradient-to-br from-primary/40 to-secondary/30"><ListMusic className="size-8 text-white/80" /></div>}</div>
        <div className="min-w-0 flex-1">
          <h2 className="truncate text-2xl font-bold">{title}</h2>
          <p className="text-sm text-muted">{items.data ? `${items.data.length} songs` : '…'}{meta && ` · ${meta.owner}`}</p>
          <div className="mt-3 flex gap-2">
            <Button onClick={() => p.playYouTube?.({ listId: id })} disabled={!items.data?.length}><Play className="fill-current" /> Play</Button>
            <Button variant="secondary" disabled={!items.data?.length} onClick={() => { if (!items.data) return; const order = [...items.data].sort(() => Math.random() - 0.5); play(order); }}><Shuffle /> Shuffle</Button>
          </div>
        </div>
      </div>
      {items.isLoading ? <div className="flex flex-col gap-2">{Array.from({ length: 6 }, (_, i) => <Skeleton key={i} className="h-12" />)}</div>
        : items.error ? <p className="text-sm text-danger">{(items.error as Error).message}</p>
        : !items.data?.length ? <EmptyState icon={ListMusic} title="This playlist is empty" />
        : <VideoList list={items.data} onPlay={i => (id ? p.playYouTube?.({ listId: id, index: i }) : play(items.data!, i))} />}
    </div>
  );
}

function SearchView() {
  const status = useGoogleStatus();
  const [params, setParams] = useSearchParams();
  const initial = params.get('q') ?? '';
  const [q, setQ] = useState(initial);
  const [submitted, setSubmitted] = useState(initial);
  const online = useYtSearch(status === 'connected' ? submitted : '');
  const local = useLocalYtSearch(q);
  const play = usePlayVideos();
  const urlQ = params.get('q') ?? '';
  useEffect(() => { setQ(cur => (cur.trim() === urlQ ? cur : urlQ)); setSubmitted(urlQ); }, [urlQ]);
  const submit = (e: React.FormEvent) => { e.preventDefault(); setSubmitted(q.trim()); setParams(q.trim() ? { q: q.trim() } : {}, { replace: true }); };
  return (
    <div className="flex flex-col gap-5">
      <form role="search" onSubmit={submit} className="flex gap-2">
        <div className="relative flex-1"><Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted" /><Input autoFocus value={q} onChange={e => setQ(e.target.value)} placeholder="Search songs and artists" className="h-11 pl-9" aria-label="Search YouTube" /></div>
        <Button type="submit" className="h-11" disabled={q.trim().length < 2}>Search</Button>
      </form>
      {q.trim().length >= 2 && (
        <section>
          <h2 className="mb-2 text-sm font-semibold">In your library</h2>
          {local.length ? <VideoList list={local} onPlay={i => play(local, i)} /> : <p className="text-xs text-muted">No matches in songs you’ve played or playlists you’ve opened.</p>}
        </section>
      )}
      <section>
        <h2 className="mb-2 text-sm font-semibold">On YouTube</h2>
        {status !== 'connected' ? <ConnectGoogle />
          : !submitted ? <p className="text-xs text-muted">Press Enter to search YouTube. Each search uses part of your Google project’s daily quota (about 100 searches a day); library matches above are free.</p>
          : online.isLoading ? <div className="flex flex-col gap-2">{Array.from({ length: 6 }, (_, i) => <Skeleton key={i} className="h-12" />)}</div>
          : online.error ? <p className="text-sm text-danger">{(online.error as Error).message}</p>
          : !online.data?.length ? <EmptyState icon={Search} title="No results" />
          : <VideoList list={online.data} onPlay={i => play(online.data!, i)} />}
      </section>
    </div>
  );
}
