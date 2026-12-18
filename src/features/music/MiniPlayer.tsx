import { Link } from 'react-router-dom';
import { motion, AnimatePresence } from 'framer-motion';
import { Maximize2, Music2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Tooltip } from '@/components/ui/misc';
import { cn } from '@/lib/utils';
import { usePlayer, useExpandedPlayer, useProgress } from './player';
import { useYtSurface } from './youtube/player';
import { Artwork, ConnectSpotify, DeviceLabel, DevicePicker, LikeButton, ProgressBar, TransportControls, VolumeControl } from './components';

/** Persistent bottom player, visible on every page. */
export function MiniPlayer() {
  const p = usePlayer();
  const expand = useExpandedPlayer(s => s.set);
  const t = p.state?.track;
  const pos = useProgress(1000);
  const pct = t ? (pos / t.durationMs) * 100 : 0;

  return (
    <div className="pointer-events-none fixed inset-x-0 bottom-[var(--dock,0px)] z-30 flex justify-center px-3 pb-3 md:pl-[calc(var(--sb,0px)+var(--dock-l,0px)+12px)] md:pr-[calc(var(--dock-r,0px)+12px)]">
      <motion.div initial={{ y: 80, opacity: 0 }} animate={{ y: 0, opacity: 1 }} transition={{ type: 'spring', stiffness: 260, damping: 30, delay: 0.15 }} className="pointer-events-auto relative w-full max-w-5xl overflow-hidden rounded-2xl border border-border bg-[color-mix(in_srgb,var(--card)_94%,transparent)] shadow-2xl shadow-black/40 backdrop-blur">
        {/* thin progress line on mobile */}
        <div className="absolute inset-x-0 top-0 h-0.5 bg-border md:hidden"><div className="h-full bg-primary transition-[width] duration-1000 ease-linear" style={{ width: `${pct}%` }} /></div>
        {!p.connected ? (
          <div className="flex items-center gap-3 px-4 py-3">
            <div className="grid size-10 place-items-center rounded-lg bg-elevated text-muted"><Music2 className="size-5" /></div>
            <div className="min-w-0 flex-1"><p className="text-sm font-medium">Music</p><p className="truncate text-xs text-muted">Connect Spotify to play and control your music from anywhere in DAYSPACE.</p></div>
            <ConnectSpotify compact />
          </div>
        ) : (
          <div className="grid grid-cols-[1fr_auto] items-center gap-3 px-3 py-2.5 md:grid-cols-[minmax(0,1fr)_minmax(0,1.3fr)_minmax(0,1fr)] md:px-4">
            <div className="flex min-w-0 items-center gap-3">
              <button onClick={() => expand({ open: true })} aria-label="Open expanded player" className="shrink-0 transition-transform duration-200 hover:scale-105"><AnimatePresence mode="wait"><motion.span key={t?.id ?? 'none'} className="block" initial={{ opacity: 0, scale: 0.9 }} animate={{ opacity: 1, scale: 1 }} exit={{ opacity: 0, scale: 0.9 }} transition={{ duration: 0.2 }}><Artwork images={t?.album.images} size={44} /></motion.span></AnimatePresence></button>
              <motion.div key={t?.id ?? 'none'} className="min-w-0" initial={{ opacity: 0, x: -6 }} animate={{ opacity: 1, x: 0 }} transition={{ duration: 0.25 }}>
                <p className="truncate text-[13px] font-medium">{t?.name ?? (p.loading ? 'Loading…' : 'Nothing playing')}</p>
                {t ? <p className="truncate text-xs text-muted">{t.artists.map(a => a.name).join(', ')}</p> : <p className="truncate text-xs text-muted">Pick something on the <Link to="/music" className="text-primary hover:underline">Music</Link> page{p.provider === 'spotify' ? ' or open Spotify on a device' : ''}</p>}
                {p.provider === 'spotify' ? <DeviceLabel className="hidden md:inline-flex" /> : t && <YouTubeShowVideo />}
              </motion.div>
              <LikeButton uri={t?.uri} className="hidden sm:inline-flex" />
            </div>
            <div className="hidden flex-col items-center gap-1 md:flex">
              <TransportControls size="sm" />
              <ProgressBar className="max-w-md" />
            </div>
            <div className="flex items-center justify-end gap-1">
              <TransportControls size="sm" className="md:hidden" />
              <DevicePicker className="hidden md:inline-flex" />
              <VolumeControl className={cn('hidden lg:flex')} />
              <Tooltip content="Expand player"><Button variant="subtle" size="icon-sm" className="hidden md:inline-flex" onClick={() => expand({ open: true })} aria-label="Expand player"><Maximize2 /></Button></Tooltip>
            </div>
          </div>
        )}
      </motion.div>
    </div>
  );
}

/** With YouTube, the video card can be hidden (which pauses); this brings it back. */
function YouTubeShowVideo() {
  const hidden = useYtSurface(s => s.hidden);
  const set = useYtSurface(s => s.setHidden);
  return <span className="hidden items-center gap-1 text-[11px] text-muted md:inline-flex">YouTube{hidden && <> · <button type="button" className="text-primary hover:underline" onClick={() => set(false)}>Show video</button></>}</span>;
}
