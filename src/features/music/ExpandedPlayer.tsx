import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { AnimatePresence, motion } from 'framer-motion';
import { ChevronDown, ListMusic, Mic2, Info, Pencil, Trash2, Music2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Textarea } from '@/components/ui/input';
import { EmptyState, Spinner } from '@/components/ui/misc';
import { cn, formatDuration } from '@/lib/utils';
import { usePlayer, useExpandedPlayer } from './player';
import { usePalette } from './color';
import { useLyrics } from './lyrics';
import { useTrackLyrics, useActiveLine } from './lrclib';
import { bestImage, useQueue } from './spotify/hooks';
import { YouTubeSlot } from './youtube/Surface';
import { thumb } from './youtube/util';
import { Artwork, DeviceLabel, DevicePicker, LikeButton, ProgressBar, TransportControls, VolumeControl, ConnectSpotify } from './components';

export function ExpandedPlayer() {
  const { open, tab, set } = useExpandedPlayer();
  const p = usePlayer();
  const t = p.state?.track;
  const art = bestImage(t?.album.images, 600);
  const palette = usePalette(art);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && set({ open: false });
    addEventListener('keydown', onKey);
    return () => removeEventListener('keydown', onKey);
  }, [open, set]);

  return (
    <AnimatePresence>
      {open && (
        <motion.div role="dialog" aria-modal="true" aria-label="Now playing" className="fixed inset-0 z-50 overflow-hidden text-white"
          initial={{ opacity: 0, y: 40 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: 40 }} transition={{ type: 'spring', stiffness: 300, damping: 34 }}>
          {/* dynamic artwork background, animates between tracks */}
          <motion.div className="absolute inset-0" animate={{ background: `linear-gradient(160deg, ${palette.primary} 0%, ${palette.secondary} 55%, #0d0d10 100%)` }} transition={{ duration: 1.2 }} />
          {art && <motion.img key={art} src={art} alt="" aria-hidden className="absolute inset-0 size-full scale-125 object-cover opacity-25 blur-3xl" initial={{ opacity: 0 }} animate={{ opacity: 0.25 }} transition={{ duration: 1 }} />}
          <div className="absolute inset-0 bg-gradient-to-b from-black/10 via-black/30 to-black/70" />

          <div className="relative flex h-full flex-col">
            <div className="flex items-center justify-between px-5 py-4">
              <Button variant="ghost" size="icon-sm" className="text-white hover:bg-white/10" onClick={() => set({ open: false })} aria-label="Close player"><ChevronDown /></Button>
              <span className="text-xs font-medium uppercase tracking-widest text-white/70">Now playing</span>
              <Button variant="ghost" size="sm" className="text-white hover:bg-white/10" asChild><Link to="/music" onClick={() => set({ open: false })}>Music</Link></Button>
            </div>

            {!p.connected ? <div className="m-auto w-full max-w-md px-4"><ConnectSpotify /></div> : (
              <div className="grid min-h-0 flex-1 gap-8 overflow-y-auto px-6 pb-8 lg:grid-cols-[minmax(0,1fr)_minmax(0,440px)] lg:px-14">
                <div className="flex flex-col items-center justify-center gap-6">
                  {p.provider === 'youtube' && t ? (
                    <div className="w-full max-w-[min(640px,100%)] overflow-hidden rounded-2xl shadow-2xl shadow-black/50"><YouTubeSlot z={60} className="aspect-video w-full min-h-[200px]" /></div>
                  ) : (
                  <motion.div key={t?.id} initial={{ scale: 0.94, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} transition={{ duration: 0.4 }}
                    className="aspect-square w-full max-w-[min(420px,48vh)] overflow-hidden rounded-2xl shadow-2xl shadow-black/50">
                    {art ? <img src={art} alt={t?.album.name ?? ''} className="size-full object-cover" /> : <div className="grid size-full place-items-center bg-white/10"><Music2 className="size-16 text-white/40" /></div>}
                  </motion.div>
                  )}
                  <div className="w-full max-w-[420px]">
                    <div className="flex items-start justify-between gap-3">
                      <div className="min-w-0">
                        <h2 className="truncate text-2xl font-bold">{t?.name ?? 'Nothing playing'}</h2>
                        <p className="truncate text-white/70">{t?.artists.map(a => a.name).join(', ')}</p>
                        {t && <p className="truncate text-sm text-white/50">{t.album.name}</p>}
                      </div>
                      <LikeButton uri={t?.uri} className="text-white/80 hover:text-white hover:bg-white/10" />
                    </div>
                    <ProgressBar className="mt-4 text-white/70 [&_.bg-border]:bg-white/20" />
                    <TransportControls size="lg" className="mt-3 justify-center [&_button]:text-white/80" />
                    <div className="mt-4 flex items-center justify-between text-white/80">
                      <DeviceLabel className="!text-white/70" />
                      <div className="flex items-center"><VolumeControl className="[&_.bg-border]:bg-white/20" /><DevicePicker className="text-white/80" /></div>
                    </div>
                  </div>
                </div>

                <div className="flex min-h-[420px] flex-col overflow-hidden rounded-2xl bg-black/25 backdrop-blur-md">
                  <div className="flex gap-1 p-2">
                    {([['queue', 'Queue', ListMusic], ['lyrics', 'Lyrics', Mic2], ['details', 'Details', Info]] as const).map(([k, label, Icon]) => (
                      <button key={k} type="button" aria-pressed={tab === k} onClick={() => set({ tab: k })} className={cn('relative flex flex-1 items-center justify-center gap-2 rounded-lg py-2 text-sm font-medium transition-colors duration-200', tab === k ? 'text-white' : 'text-white/60 hover:text-white')}>
                        {tab === k && <motion.span layoutId="xp-tab" className="absolute inset-0 rounded-lg bg-white/15" aria-hidden />}
                        <Icon className="relative size-4" /><span className="relative">{label}</span>
                      </button>
                    ))}
                  </div>
                  <AnimatePresence mode="wait">
                    <motion.div key={tab} initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -4 }} transition={{ duration: 0.18 }} className="min-h-0 flex-1 overflow-y-auto px-3 pb-3">
                      {tab === 'queue' && <QueuePanel />}
                      {tab === 'lyrics' && <LyricsPanel />}
                      {tab === 'details' && <DetailsPanel />}
                    </motion.div>
                  </AnimatePresence>
                </div>
              </div>
            )}
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}

function QueuePanel() {
  const p = usePlayer();
  const q = useQueue(p.provider === 'spotify');
  if (p.provider === 'youtube') return <YouTubeQueue />;
  if (q.isLoading) return <div className="grid h-40 place-items-center"><Spinner className="text-white/70" /></div>;
  if (q.error) return <p className="p-4 text-sm text-white/70">{(q.error as Error).message}</p>;
  const cur = q.data?.currently_playing;
  const items = q.data?.queue ?? [];
  return (
    <div className="flex flex-col gap-1 text-white">
      {cur && <><p className="px-2 pt-2 text-xs font-medium uppercase tracking-wider text-white/50">Now playing</p><QRow t={cur} active /></>}
      <p className="px-2 pt-3 text-xs font-medium uppercase tracking-wider text-white/50">Next up</p>
      {items.length === 0 ? <p className="px-2 py-4 text-sm text-white/60">The queue is empty. Add tracks with the “Add to queue” button on any song.</p> :
        items.slice(0, 30).map((t, i) => <QRow key={`${t.id}-${i}`} t={t} onClick={() => p.next()} hint={i === 0 ? 'Skip to this' : undefined} />)}
    </div>
  );
}
function QRow({ t, active, onClick, hint }: { t: { name: string; artists: { name: string }[]; album?: { images: { url: string }[] }; duration_ms: number }; active?: boolean; onClick?: () => void; hint?: string }) {
  return (
    <button onClick={onClick} disabled={!onClick || !hint} title={hint} className={cn('flex items-center gap-3 rounded-lg px-2 py-1.5 text-left hover:bg-white/10 disabled:cursor-default', active && 'bg-white/10')}>
      <Artwork images={t.album?.images} size={40} />
      <span className="min-w-0 flex-1"><span className={cn('block truncate text-sm font-medium', active && 'text-[var(--primary)]')}>{t.name}</span><span className="block truncate text-xs text-white/60">{t.artists.map(a => a.name).join(', ')}</span></span>
      <span className="text-xs text-white/50 tnum">{formatDuration(t.duration_ms)}</span>
    </button>
  );
}

function LyricsPanel() {
  const p = usePlayer();
  const t = p.state?.track;
  const { set, remove } = useLyrics();
  const ly = useTrackLyrics(t);
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState('');
  const activeIdx = useActiveLine(ly.parsed?.lines, ly.parsed?.synced);
  const listRef = useRef<HTMLDivElement>(null);
  const [follow, setFollow] = useState(true);
  useEffect(() => { if (follow) listRef.current?.querySelector('[data-active="true"]')?.scrollIntoView({ block: 'center', behavior: 'smooth' }); }, [activeIdx, follow]);
  useEffect(() => { setEditing(false); setFollow(true); }, [t?.id]);

  if (!t) return <EmptyState icon={Mic2} title="Nothing playing" className="text-white/70 [&_div]:bg-white/10" />;
  if (editing) return (
    <div className="flex h-full flex-col gap-2 p-2">
      <p className="text-xs text-white/60">Lyrics for <b className="text-white">{t.name}</b>. Plain text works; LRC lines like <code>[01:23.45] text</code> enable synced highlighting. Your version is saved on this device and used instead of online lyrics.</p>
      <Textarea autoFocus value={draft} onChange={e => setDraft(e.target.value)} className="min-h-72 flex-1 border-white/15 bg-black/30 text-white" aria-label="Lyrics" />
      <div className="flex justify-end gap-2">
        <Button variant="ghost" size="sm" className="text-white hover:bg-white/10" onClick={() => setEditing(false)}>Cancel</Button>
        <Button size="sm" onClick={() => { draft.trim() ? set(t.id, draft) : remove(t.id); setEditing(false); }}>Save lyrics</Button>
      </div>
    </div>
  );
  if (ly.loading) return <div className="flex flex-col items-center gap-3 py-16 text-sm text-white/70"><Spinner />Finding lyrics…</div>;
  if (!ly.parsed) {
    const title = ly.instrumental ? 'Instrumental' : ly.error ? 'Couldn’t load lyrics' : !ly.online ? 'Online lyrics are off' : 'No lyrics found';
    const body = ly.instrumental ? 'This track has no lyrics.' : ly.error ? ly.error : !ly.online ? 'Turn on online lyrics in Settings → Integrations, or add your own.' : 'LRCLIB doesn’t have lyrics for this song yet. You can add your own; they’re saved on this device.';
    return (
      <div className="flex flex-col items-center gap-3 px-6 py-14 text-center text-white">
        <Mic2 className="size-8 text-white/40" />
        <p className="font-medium">{title}</p>
        <p className="max-w-xs text-sm text-white/60">{body}</p>
        {!ly.instrumental && <Button size="sm" onClick={() => { setDraft(''); setEditing(true); }}><Pencil /> Add lyrics</Button>}
      </div>
    );
  }
  const synced = ly.parsed.synced;
  return (
    <div className="relative">
      <div className="sticky top-0 z-10 flex items-center justify-end gap-1 bg-gradient-to-b from-black/40 to-transparent p-1">
        <span className="mr-auto flex items-center gap-2 text-[10px] uppercase tracking-wider text-white/60">
          <span className="rounded bg-white/10 px-2 py-0.5">{synced ? 'Synced' : 'Not synced'}</span>
          {ly.source === 'lrclib' ? <a href="https://lrclib.net" target="_blank" rel="noopener noreferrer" className="normal-case tracking-normal hover:text-white hover:underline">Lyrics from LRCLIB</a> : <span className="normal-case tracking-normal">Your lyrics</span>}
        </span>
        {synced && !follow && <Button variant="ghost" size="xs" className="text-white/80 hover:bg-white/10" onClick={() => setFollow(true)}>Follow along</Button>}
        <Button variant="ghost" size="icon-xs" className="text-white/70 hover:bg-white/10" aria-label="Edit lyrics" onClick={() => { setDraft(ly.text ?? ''); setEditing(true); }}><Pencil /></Button>
        {ly.source === 'manual' && <Button variant="ghost" size="icon-xs" className="text-white/70 hover:bg-white/10" aria-label="Remove your lyrics" onClick={() => remove(t.id)}><Trash2 /></Button>}
      </div>
      <div ref={listRef} className="flex flex-col gap-1 px-1 pb-24 pt-2" onWheel={() => setFollow(false)} onTouchMove={() => setFollow(false)}>
        {ly.parsed.lines.map((l, i) => {
          const active = i === activeIdx;
          const cls = cn('w-full rounded-lg px-2 py-1 text-left text-xl font-bold leading-snug transition-[color,transform,opacity,filter] duration-500 origin-left',
            !synced ? 'text-white/85' : active ? 'scale-[1.03] text-white' : i < activeIdx ? 'text-white/35' : 'text-white/50 blur-[0.3px]');
          return synced && l.time != null ? (
            <button key={i} type="button" data-active={active} onClick={() => { p.seek(l.time!); setFollow(true); }} className={cn(cls, 'hover:bg-white/5 hover:text-white/90')}>{l.text || '♪'}</button>
          ) : <p key={i} className={cls}>{l.text || '\u00a0'}</p>;
        })}
      </div>
    </div>
  );
}

function YouTubeQueue() {
  const p = usePlayer();
  const list = p.queue ?? [];
  const idx = p.queueIndex ?? 0;
  if (!list.length) return <p className="p-4 text-sm text-white/70">Nothing queued.</p>;
  return (
    <div className="flex flex-col gap-1 text-white">
      <p className="px-2 pt-2 text-xs font-medium uppercase tracking-wider text-white/50">Up next · {list.length} in this list</p>
      {list.slice(0, 200).map((v, i) => (
        <button key={`${v.id}-${i}`} type="button" onClick={() => p.playAt?.(i)} className={cn('flex items-center gap-3 rounded-lg px-2 py-1.5 text-left hover:bg-white/10', i === idx && 'bg-white/10')}>
          <img src={v.image ?? thumb(v.id, 'mq')} alt="" className="h-9 w-16 shrink-0 rounded object-cover" loading="lazy" />
          <span className="min-w-0 flex-1"><span className={cn('block truncate text-sm font-medium', i === idx && 'text-[var(--primary)]')}>{v.name || (i === idx ? p.state?.track?.name : `Item ${i + 1}`)}</span>{v.artist && <span className="block truncate text-xs text-white/60">{v.artist}</span>}</span>
        </button>
      ))}
    </div>
  );
}

function DetailsPanel() {
  const p = usePlayer();
  const t = p.state?.track;
  if (!t) return <EmptyState icon={Info} title="Nothing playing" />;
  const rows: [string, React.ReactNode][] = [
    ['Track', t.name],
    ['Artists', p.provider === 'youtube' ? t.artists.map(a => a.name).join(', ') : t.artists.map((a, i) => <span key={a.id ?? i}>{i > 0 && ', '}<Link className="hover:underline" to={`/music/artist/${a.id}`} onClick={() => useExpandedPlayer.getState().set({ open: false })}>{a.name}</Link></span>)],
    ...(p.provider === 'spotify' ? [['Album', <Link className="hover:underline" to={`/music/album/${t.album.id}`} onClick={() => useExpandedPlayer.getState().set({ open: false })}>{t.album.name}</Link>] as [string, React.ReactNode]] : []),
    ['Duration', formatDuration(t.durationMs)],
    ['Device', p.state?.device ? `${p.state.device.isThisBrowser ? 'This browser' : p.state.device.name} (${p.state.device.type})` : '—'],
    ['Shuffle', p.state?.shuffle ? 'On' : 'Off'],
    ['Repeat', p.state?.repeat ?? 'off'],
  ];
  return (
    <dl className="flex flex-col gap-1 p-2 text-sm text-white">
      {rows.map(([k, v]) => <div key={k} className="grid grid-cols-[100px_1fr] gap-3 rounded-lg px-2 py-2 hover:bg-white/5"><dt className="text-white/50">{k}</dt><dd className="min-w-0 truncate">{v}</dd></div>)}
      {p.provider === 'youtube'
        ? <a className="mt-2 px-2 text-xs text-white/60 hover:text-white hover:underline" href={`https://music.youtube.com/watch?v=${t.id}`} target="_blank" rel="noopener noreferrer">Open in YouTube Music ↗</a>
        : <a className="mt-2 px-2 text-xs text-white/60 hover:text-white hover:underline" href={`https://open.spotify.com/track/${t.id}`} target="_blank" rel="noopener noreferrer">Open in Spotify ↗</a>}
    </dl>
  );
}
