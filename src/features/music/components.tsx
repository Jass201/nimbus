import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Heart, Play, Pause, SkipBack, SkipForward, Shuffle, Repeat, Repeat1, Volume2, VolumeX, MonitorSpeaker, Laptop, Smartphone, Speaker, Music2, ListPlus, Check, RefreshCw, Plug, Search } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Popover, PopoverContent, PopoverTrigger, Slider, Tooltip, Spinner } from '@/components/ui/misc';
import { cn, formatDuration } from '@/lib/utils';
import { usePlayer, useProgress } from './player';
import { bestImage, useDevices, useIsSaved, useToggleSaved } from './spotify/hooks';
import { login, useSpotifyAuth } from './spotify/auth';
import { useSettings } from '@/stores/settings';
import type { SpImage, SpTrack } from './spotify/types';
import { toast } from 'sonner';

export function Artwork({ images, size = 48, className, alt = '', rounded = 'rounded-md' }: { images?: SpImage[] | null; size?: number; className?: string; alt?: string; rounded?: string }) {
  const src = bestImage(images, size * 2);
  return src
    ? <img key={src} src={src} alt={alt} loading="lazy" width={size} height={size} className={cn('ds-img shrink-0 object-cover bg-elevated', rounded, className)} style={{ width: size, height: size }} />
    : <div className={cn('grid shrink-0 place-items-center bg-elevated text-muted', rounded, className)} style={{ width: size, height: size }}><Music2 className="size-1/3" /></div>;
}

export function LikeButton({ uri, className }: { uri?: string; className?: string }) {
  const spotifyUri = uri?.startsWith('spotify:') ? uri : undefined;
  const saved = useIsSaved(spotifyUri);
  const toggle = useToggleSaved();
  if (!spotifyUri) return null;
  const uriS = spotifyUri;
  return (
    <Tooltip content={saved.data ? 'Remove from Liked Songs' : 'Save to Liked Songs'}>
      <Button variant="subtle" size="icon-sm" className={className} aria-pressed={!!saved.data} aria-label="Like"
        onClick={() => toggle.mutate({ uri: uriS, saved: !!saved.data }, { onError: e => toast.error((e as Error).message) })}>
        <Heart className={cn(saved.data && 'fill-primary text-primary')} />
      </Button>
    </Tooltip>
  );
}

export function TransportControls({ size = 'md', className }: { size?: 'sm' | 'md' | 'lg'; className?: string }) {
  const p = usePlayer();
  const s = p.state;
  const big = size === 'lg' ? 'size-14' : size === 'md' ? 'size-10' : 'size-9';
  return (
    <div className={cn('flex items-center gap-1.5', size === 'lg' && 'gap-4', className)}>
      {size !== 'sm' && <Tooltip content="Shuffle"><Button variant="subtle" size="icon-sm" aria-pressed={s?.shuffle} aria-label="Shuffle" onClick={() => p.setShuffle(!s?.shuffle)} className={cn(s?.shuffle && 'text-primary')}><Shuffle /></Button></Tooltip>}
      <Tooltip content="Previous"><Button variant="subtle" size="icon-sm" aria-label="Previous" onClick={p.previous}><SkipBack className="fill-current" /></Button></Tooltip>
      <Button aria-label={s?.isPlaying ? 'Pause' : 'Play'} onClick={p.togglePlay} className={cn('rounded-full p-0 bg-text text-bg hover:scale-105 hover:brightness-100 active:scale-95 transition-transform duration-200', big)}>
        {s?.isPlaying ? <Pause className={cn('fill-current', size === 'lg' && '!size-6')} /> : <Play className={cn('fill-current translate-x-px', size === 'lg' && '!size-6')} />}
      </Button>
      <Tooltip content="Next"><Button variant="subtle" size="icon-sm" aria-label="Next" onClick={p.next}><SkipForward className="fill-current" /></Button></Tooltip>
      {size !== 'sm' && (
        <Tooltip content={`Repeat: ${s?.repeat ?? 'off'}`}>
          <Button variant="subtle" size="icon-sm" aria-label="Repeat" onClick={p.cycleRepeat} className={cn(s?.repeat !== 'off' && 'text-primary')}>{s?.repeat === 'track' ? <Repeat1 /> : <Repeat />}</Button>
        </Tooltip>
      )}
    </div>
  );
}

export function ProgressBar({ className, showTimes = true }: { className?: string; showTimes?: boolean }) {
  const p = usePlayer();
  const pos = useProgress();
  const dur = p.state?.track?.durationMs ?? 0;
  const [drag, setDrag] = useState<number | null>(null);
  return (
    <div className={cn('flex w-full items-center gap-2 text-[11px] text-muted tnum', className)}>
      {showTimes && <span className="w-9 text-right">{formatDuration(drag ?? pos)}</span>}
      <Slider value={[drag ?? pos]} max={Math.max(1, dur)} step={1000} onValueChange={([v]) => setDrag(v)} onValueCommit={([v]) => { setDrag(null); p.seek(v); }} aria-label="Seek" disabled={!dur} />
      {showTimes && <span className="w-9">{formatDuration(dur)}</span>}
    </div>
  );
}

export function VolumeControl({ className }: { className?: string }) {
  const p = usePlayer();
  const [local, setLocal] = useState<number | null>(null);
  const v = local ?? p.state?.volume ?? 0;
  const disabled = !p.state?.device?.supportsVolume;
  return (
    <div className={cn('flex w-32 items-center gap-2', className)}>
      <Tooltip content={disabled ? 'This device does not allow volume control' : v ? 'Mute' : 'Unmute'}>
        <Button variant="subtle" size="icon-sm" disabled={disabled} aria-label="Mute" onClick={() => p.setVolume(v ? 0 : 60)}>{v ? <Volume2 /> : <VolumeX />}</Button>
      </Tooltip>
      <Slider value={[v]} max={100} step={1} disabled={disabled} onValueChange={([x]) => setLocal(x)} onValueCommit={([x]) => { setLocal(null); p.setVolume(x); }} aria-label="Volume" />
    </div>
  );
}

const deviceIcon = (type: string) => (/smartphone|phone/i.test(type) ? Smartphone : /speaker|cast|avr|tv/i.test(type) ? Speaker : Laptop);

export function DevicePicker({ className }: { className?: string }) {
  const p = usePlayer();
  const [open, setOpen] = useState(false);
  const devices = useDevices(open && p.provider === 'spotify');
  if (p.provider !== 'spotify') return null;
  const active = p.state?.device;
  return (
    <Popover open={open} onOpenChange={setOpen}>
      <Tooltip content={active ? `Playing on ${active.name}` : 'Choose a device'}>
        <PopoverTrigger asChild>
          <Button variant="subtle" size="icon-sm" aria-label="Playback devices" className={cn(active && !active.isThisBrowser && 'text-primary', className)}><MonitorSpeaker /></Button>
        </PopoverTrigger>
      </Tooltip>
      <PopoverContent className="w-72 p-2" side="top">
        <div className="flex items-center justify-between px-2 pb-2 pt-1">
          <span className="text-sm font-semibold">Connect to a device</span>
          <Button variant="subtle" size="icon-xs" aria-label="Refresh devices" onClick={() => devices.refetch()}>{devices.isFetching ? <Spinner className="size-3" /> : <RefreshCw />}</Button>
        </div>
        {p.sdkStatus === 'ready' && p.sdkDeviceId && !(devices.data?.devices ?? []).some(d => d.id === p.sdkDeviceId) && (
          <DeviceRow name="This browser (DAYSPACE)" type="Computer" active={!!active?.isThisBrowser} onClick={() => { p.playHere(); setOpen(false); }} />
        )}
        {(devices.data?.devices ?? []).map(d => (
          <DeviceRow key={d.id ?? d.name} name={d.id === p.sdkDeviceId ? 'This browser (DAYSPACE)' : d.name} type={d.type} active={d.is_active} restricted={d.is_restricted}
            onClick={() => { if (d.id) { p.transfer(d.id, true); setOpen(false); } }} />
        ))}
        {devices.isSuccess && !devices.data?.devices.length && p.sdkStatus !== 'ready' && <p className="px-2 py-3 text-xs text-muted">No devices found. Open Spotify on your phone, computer or speaker, then refresh.</p>}
        {p.sdkError && <p className="mt-1 rounded-md bg-elevated px-2 py-2 text-[11px] text-muted">{p.sdkError}</p>}
      </PopoverContent>
    </Popover>
  );
}
function DeviceRow({ name, type, active, restricted, onClick }: { name: string; type: string; active: boolean; restricted?: boolean; onClick: () => void }) {
  const Icon = deviceIcon(type);
  return (
    <button onClick={onClick} disabled={restricted} className={cn('flex w-full items-center gap-3 rounded-lg px-2 py-2 text-left text-sm hover:bg-hover disabled:opacity-50', active && 'text-primary')}>
      <Icon className="size-4 shrink-0" />
      <span className="min-w-0 flex-1"><span className="block truncate">{name}</span><span className="block text-[11px] text-muted">{active ? 'Currently playing' : restricted ? 'Cannot be controlled' : type}</span></span>
      {active && <Check className="size-4" />}
    </button>
  );
}

export function DeviceLabel({ className }: { className?: string }) {
  const d = usePlayer().state?.device;
  if (!d) return null;
  return <span className={cn('inline-flex items-center gap-1 text-[11px]', d.isThisBrowser ? 'text-muted' : 'text-primary', className)}><MonitorSpeaker className="size-3" />{d.isThisBrowser ? 'Playing in this browser' : `Playing on ${d.name}`}</span>;
}

export function TrackRow({ track, index, onPlay, active, addedAt }: { track: SpTrack; index?: number; onPlay: () => void; active?: boolean; addedAt?: string }) {
  const p = usePlayer();
  const playing = active && p.state?.isPlaying;
  return (
    <div className={cn('group grid grid-cols-[28px_1fr_auto] items-center gap-3 rounded-lg px-2 py-1.5 hover:bg-hover md:grid-cols-[28px_1.4fr_1fr_auto]', active && 'text-primary')} onDoubleClick={onPlay}>
      <button onClick={onPlay} className="grid size-7 place-items-center text-xs text-muted tnum" aria-label={`Play ${track.name}`}>
        <span className="group-hover:hidden">{playing ? <span className="text-primary">♪</span> : index != null ? index + 1 : ''}</span>
        <Play className="hidden size-3.5 fill-current text-text group-hover:block" />
      </button>
      <div className="flex min-w-0 items-center gap-3">
        <Artwork images={track.album?.images} size={36} />
        <div className="min-w-0">
          <p className={cn('truncate text-[13px] font-medium', active ? 'text-primary' : 'text-text')}>{track.name}</p>
          <p className="truncate text-xs text-muted">{track.artists.map((a, i) => <span key={a.id ?? i}>{i > 0 && ', '}<Link to={`/music/artist/${a.id}`} className="hover:underline">{a.name}</Link></span>)}</p>
        </div>
      </div>
      <Link to={`/music/album/${track.album?.id}`} className="hidden truncate text-xs text-muted hover:underline md:block">{track.album?.name}{addedAt && <span className="sr-only"> added {addedAt}</span>}</Link>
      <div className="flex items-center gap-1">
        <Tooltip content="Add to queue"><Button variant="subtle" size="icon-xs" className="opacity-0 group-hover:opacity-100 focus:opacity-100" aria-label="Add to queue" onClick={() => p.addToQueue(track.uri)}><ListPlus /></Button></Tooltip>
        <span className="w-10 text-right text-xs text-muted tnum">{formatDuration(track.duration_ms)}</span>
      </div>
    </div>
  );
}

export function MediaCard({ to, images, title, subtitle, onPlay, round }: { to: string; images?: SpImage[] | null; title: string; subtitle?: string; onPlay?: () => void; round?: boolean }) {
  return (
    <div className="group relative w-full min-w-0 rounded-xl p-2 transition-colors duration-200 hover:bg-hover">
      <Link to={to} className="block">
        <div className="relative aspect-square w-full overflow-hidden rounded-lg bg-elevated">
          {bestImage(images, 300) ? <img src={bestImage(images, 300)} alt="" loading="lazy" className={cn('ds-img size-full object-cover transition-transform duration-500 ease-out group-hover:scale-[1.04]', round && 'rounded-full')} /> : <div className="grid size-full place-items-center text-muted"><Music2 className="size-8" /></div>}
        </div>
        <p className="mt-2 truncate text-[13px] font-medium">{title}</p>
        {subtitle && <p className="truncate text-xs text-muted">{subtitle}</p>}
      </Link>
      {onPlay && (
        <button onClick={onPlay} aria-label={`Play ${title}`} className="absolute right-4 top-[calc(100%-6.2rem)] grid size-10 translate-y-2 place-items-center rounded-full bg-primary text-primary-fg opacity-0 shadow-lg transition-all group-hover:translate-y-0 group-hover:opacity-100 focus:translate-y-0 focus:opacity-100">
          <Play className="size-4 fill-current translate-x-px" />
        </button>
      )}
    </div>
  );
}

/** Shown wherever music is used but Spotify isn't connected yet. Every button here does something real. */
export function ConnectSpotify({ compact }: { compact?: boolean }) {
  const clientId = useSettings(s => s.spotifyClientId);
  const { error, expired } = useSpotifyAuth();
  const go = () => login().catch(e => toast.error((e as Error).message));
  if (compact) {
    return clientId
      ? <Button size="sm" onClick={go}><Plug /> {expired ? 'Reconnect Spotify' : 'Connect Spotify'}</Button>
      : <Button size="sm" variant="secondary" asChild><Link to="/settings/integrations"><Plug /> Set up Spotify</Link></Button>;
  }
  return (
    <div className="ds-card flex flex-col items-center gap-3 rounded-xl border border-border bg-card px-6 py-12 text-center">
      <div className="grid size-12 place-items-center rounded-2xl bg-[#1DB954]/15 text-[#1DB954]"><Music2 className="size-6" /></div>
      <h2 className="text-lg font-semibold">{expired ? 'Reconnect Spotify' : 'Connect your Spotify account'}</h2>
      <p className="max-w-md text-sm text-muted">Browse your playlists, see what's playing on any device, control playback and, with Premium, play music right in this browser.</p>
      {error && <p className="max-w-md rounded-md bg-danger/10 px-3 py-2 text-xs text-danger">{error}</p>}
      {clientId ? <Button onClick={go}><Plug /> {expired ? 'Reconnect' : 'Connect Spotify'}</Button> : (
        <>
          <p className="max-w-md text-xs text-muted">First add your Spotify app's Client ID. It takes about two minutes.</p>
          <Button asChild><Link to="/settings/integrations">Set up Spotify</Link></Button>
        </>
      )}
    </div>
  );
}

/** Switch between Spotify and YouTube Music. */
export function MusicServiceSwitch({ className }: { className?: string }) {
  const provider = useSettings(s => s.musicProvider);
  const set = useSettings(s => s.set);
  return (
    <div role="radiogroup" aria-label="Music service" className={cn('inline-flex items-center gap-0.5 rounded-lg border border-border bg-elevated p-0.5', className)}>
      {([['spotify', 'Spotify', '#1ed760'], ['youtube', 'YouTube Music', '#ff0033']] as const).map(([v, label, color]) => (
        <button key={v} type="button" role="radio" aria-checked={provider === v} onClick={() => set({ musicProvider: v })}
          className={cn('relative flex items-center gap-1.5 rounded-md px-3 py-1.5 text-[13px] font-medium transition-colors', provider === v ? 'bg-card text-text shadow-sm' : 'text-muted hover:text-text')}>
          <span className="size-2 rounded-full" style={{ background: color }} />{label}
        </button>
      ))}
    </div>
  );
}

/** Search box that opens the music search page with the query. */
export function MusicSearchBar({ className, placeholder = 'Search songs, artists and albums' }: { className?: string; placeholder?: string }) {
  const navigate = useNavigate();
  const [q, setQ] = useState('');
  return (
    <form role="search" className={cn('relative', className)} onSubmit={e => { e.preventDefault(); if (q.trim()) navigate(`/music/search?q=${encodeURIComponent(q.trim())}`); }}>
      <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted" />
      <Input value={q} onChange={e => setQ(e.target.value)} placeholder={placeholder} className="h-11 pl-9 pr-20" aria-label="Search music" />
      <Button type="submit" size="xs" variant="secondary" className="absolute right-2 top-1/2 -translate-y-1/2" disabled={!q.trim()}>Search</Button>
    </form>
  );
}
