import { useEffect, useId, useRef } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { Maximize2, Minus } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Tooltip } from '@/components/ui/misc';
import { cn } from '@/lib/utils';
import { usePlayer, useExpandedPlayer } from '../player';
import { useYtSurface } from './player';

/** A place where the YouTube video can show. The highest z wins when several are on screen. */
export function YouTubeSlot({ z, className }: { z: number; className?: string }) {
  const ref = useRef<HTMLDivElement>(null);
  const id = useId();
  useEffect(() => {
    const el = ref.current; if (!el) return;
    useYtSurface.getState().add({ id, el, z });
    return () => useYtSurface.getState().remove(id);
  }, [id, z]);
  return <div ref={ref} className={cn('bg-black', className)} aria-hidden />;
}

/** Small floating video card shown while YouTube music is loaded. */
export function YouTubeDock() {
  const p = usePlayer();
  const hidden = useYtSurface(s => s.hidden);
  const setHidden = useYtSurface(s => s.setHidden);
  const expanded = useExpandedPlayer(s => s.open);
  // another, bigger place is already showing the video (music page panel, full player, standby)
  const elsewhere = useYtSurface(s => s.slots.some(x => x.z > 35));
  const show = p.provider === 'youtube' && !!p.state?.track && !hidden && !expanded && !elsewhere;
  return (
    <AnimatePresence>
      {show && (
        <motion.div key="yt-dock" initial={{ opacity: 0, y: 16, scale: 0.96 }} animate={{ opacity: 1, y: 0, scale: 1 }} exit={{ opacity: 0, y: 16, scale: 0.96 }} transition={{ type: 'spring', stiffness: 320, damping: 30 }}
          className="fixed bottom-[calc(92px+var(--dock,0px))] right-[calc(12px+var(--dock-r,0px))] z-[34] w-[min(356px,calc(100vw-24px))] overflow-hidden rounded-xl border border-border bg-card shadow-2xl shadow-black/40">
          <div className="flex h-8 items-center gap-1 px-2 text-[11px] text-muted">
            <span className="mr-auto truncate">YouTube</span>
            <Tooltip content="Open full player"><Button variant="subtle" size="icon-xs" aria-label="Open full player" onClick={() => useExpandedPlayer.getState().set({ open: true })}><Maximize2 /></Button></Tooltip>
            <Tooltip content="Hide video (pauses)"><Button variant="subtle" size="icon-xs" aria-label="Hide video" onClick={() => setHidden(true)}><Minus /></Button></Tooltip>
          </div>
          {/* 16:9 at 356 px wide gives 200 px height: YouTube's minimum player size */}
          <YouTubeSlot z={35} className="aspect-video w-full min-h-[200px]" />
        </motion.div>
      )}
    </AnimatePresence>
  );
}
