import { useEffect, useMemo, useRef, useState } from 'react';
import { create } from 'zustand';
import { AnimatePresence, motion } from 'framer-motion';
import { format, addDays, startOfDay, differenceInMinutes } from 'date-fns';
import { CalendarDays, Music2 } from 'lucide-react';
import { useStoredImage } from '@/lib/useStoredImage';
import { useSettings, useStandbySettings, type StandbySettings } from '@/stores/settings';
import { useCalendar } from '@/stores/calendar';
import { useWeather, describeWeather } from '@/services/weather';
import { occurrencesBetween } from '@/features/calendar/recurrence';
import { usePlayer } from '@/features/music/player';
import { usePalette } from '@/features/music/color';
import { useTrackLyrics, useActiveLine } from '@/features/music/lrclib';
import { YouTubeSlot } from '@/features/music/youtube/Surface';
import { MusicAmbience } from '@/features/music/Ambience';
import { StandbyDashboard } from './StandbyDashboard';
import { StandbyToolbar } from './StandbyToolbar';
import { themeById } from '@/app/themes';
import { fmtTime } from '@/lib/date';
import { BackgroundHover } from '@/components/layout/BackgroundHover';
import { cn } from '@/lib/utils';

interface StandbyStore { active: boolean; since: number; start: () => void; stop: () => void }
export const useStandby = create<StandbyStore>(set => ({
  active: false,
  since: 0,
  start: () => set({ active: true, since: Date.now() }),
  stop: () => set({ active: false }),
}));
export const startStandby = () => useStandby.getState().start();

const ACTIVITY = ['pointermove', 'pointerdown', 'keydown', 'wheel', 'touchstart', 'scroll'] as const;

/** Starts standby after the configured idle time while this tab is visible. */
export function useIdleStandby() {
  const { enabled, idleMinutes } = useStandbySettings();
  useEffect(() => {
    if (!enabled) return;
    let last = Date.now();
    let overVideo = false;
    const bump = () => { last = Date.now(); };
    // Mouse movement over the YouTube video happens inside YouTube's frame, so the page never sees it.
    // Treat "pointer resting on the video" and "clicked into the video" as being active.
    const onOver = (e: MouseEvent) => { overVideo = !!(e.target as Element | null)?.closest?.('#ds-yt-host'); bump(); };
    const onBlur = () => { if (document.activeElement?.tagName === 'IFRAME') bump(); };
    ACTIVITY.forEach(e => addEventListener(e, bump, { passive: true, capture: true }));
    document.addEventListener('mouseover', onOver, true);
    addEventListener('blur', onBlur);
    document.addEventListener('visibilitychange', bump);
    const id = setInterval(() => {
      const st = useStandby.getState();
      if (st.active || document.hidden) return;
      if (overVideo || document.activeElement?.tagName === 'IFRAME') { bump(); return; }
      if (Date.now() - last >= idleMinutes * 60_000) st.start();
    }, 2000);
    return () => {
      clearInterval(id);
      ACTIVITY.forEach(e => removeEventListener(e, bump, { capture: true }));
      document.removeEventListener('mouseover', onOver, true);
      removeEventListener('blur', onBlur);
      document.removeEventListener('visibilitychange', bump);
    };
  }, [enabled, idleMinutes]);
}

function useClock(seconds: boolean) {
  const [now, setNow] = useState(() => new Date());
  useEffect(() => {
    const tick = () => setNow(new Date());
    const id = setInterval(tick, seconds ? 1000 : 5000);
    return () => clearInterval(id);
  }, [seconds]);
  return now;
}

export function Standby() {
  const active = useStandby(s => s.active);
  useEffect(() => { document.documentElement.classList.toggle('standby-on', active); }, [active]);
  return <AnimatePresence>{active && <StandbyScreen key="standby" />}</AnimatePresence>;
}

const EASE = [0.16, 1, 0.3, 1] as const;

type BgKind = 'plain' | 'black' | 'gradient' | 'aurora' | 'dots' | 'grid' | 'image' | 'artwork';

function StandbyBackground({ cfg, art }: { cfg: StandbySettings; art?: string }) {
  const appBg = useSettings(s => s.background);
  const appDim = useSettings(s => s.bgDim);
  const kind: BgKind = cfg.background === 'app' ? appBg : cfg.background === 'theme' ? 'plain' : cfg.background;
  const imgKey = kind !== 'image' ? null : cfg.background === 'app' ? 'background-image' : 'standby-image';
  const img = useStoredImage(imgKey);
  const palette = usePalette(kind === 'artwork' ? art : undefined);
  const dim = cfg.background === 'app' ? appDim : cfg.imageDim;
  const still = !cfg.motion && 'ds-still';

  if (cfg.background === 'app' && kind !== 'image') return <><AppKindBackground kind={kind} still={still} /><MusicAmbience className="absolute inset-0" /></>;
  if (kind === 'aurora') return <div aria-hidden data-parallax="1.4" className={cn('ds-aurora absolute inset-0', still)} />;
  if (kind === 'gradient' || kind === 'dots' || kind === 'grid') return <div aria-hidden className={cn('absolute inset-0 bg-bg', `ds-bg-${kind}`)} />;
  if (kind === 'black') return <div aria-hidden className="absolute inset-0 bg-black" />;
  if (kind === 'image') {
    return (
      <div aria-hidden className={cn('absolute inset-0 overflow-hidden bg-black', still)}>
        {img && <motion.img data-parallax="1" src={img} alt="" className="ds-kenburns absolute -inset-[30px] size-[calc(100%+60px)] max-w-none object-cover" initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ duration: 1.2 }} />}
        <div className="absolute inset-0" style={{ background: `rgb(0 0 0 / ${dim / 100})` }} />
        {cfg.background === 'app' && <MusicAmbience className="absolute inset-0" />}
      </div>
    );
  }
  if (kind === 'artwork' && palette) {
    return (
      <motion.div aria-hidden key={art} className="absolute inset-0" initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ duration: 1.5 }}
        style={{ background: `radial-gradient(80vmax 60vmax at 20% 10%, color-mix(in srgb, ${palette.primary} 45%, transparent), transparent 70%), radial-gradient(70vmax 60vmax at 90% 100%, color-mix(in srgb, ${palette.secondary} 35%, transparent), transparent 70%), #0b0b0e` }} />
    );
  }
  return <div aria-hidden className="absolute inset-0 bg-bg" />;
}

/** The background's mouse light inside standby (the image itself only drifts there, since it slowly zooms). */
function StandbyHover({ cfg }: { cfg: StandbySettings }) {
  const appBg = useSettings(s => s.background);
  const kind: BgKind = cfg.background === 'app' ? appBg : cfg.background === 'theme' ? 'plain' : cfg.background;
  return <BackgroundHover contained kind={kind === 'image' ? 'artwork' : kind} />;
}

function AppKindBackground({ kind, still }: { kind: BgKind; still: string | false }) {
  if (kind === 'aurora') return <div aria-hidden data-parallax="1.4" className={cn('ds-aurora absolute inset-0', still)} />;
  if (kind === 'gradient' || kind === 'dots' || kind === 'grid') return <div aria-hidden className={cn('absolute inset-0 bg-bg', `ds-bg-${kind}`)} />;
  return <div aria-hidden className="absolute inset-0 bg-bg" />;
}

/** Whether the chosen background is dark regardless of theme (for text colour). */
function useDarkBackdrop(cfg: StandbySettings) {
  const appBg = useSettings(s => s.background);
  const kind = cfg.background === 'app' ? appBg : cfg.background;
  return kind === 'black' || kind === 'image' || kind === 'artwork';
}

function StandbyScreen() {
  const cfg = useStandbySettings();
  const timeFormat = useSettings(s => s.timeFormat);
  const stop = useStandby(s => s.stop);
  const since = useStandby(s => s.since);
  const now = useClock(cfg.showSeconds || cfg.clock === 'analog');
  const ref = useRef<HTMLDivElement>(null);
  const [shift, setShift] = useState({ x: 0, y: 0 });

  // Standby stays while you look around or use the tiles. It ends when you click empty space
  // (anything that isn't a tile or a control) or press Esc. Moving the mouse just shows the cursor
  // and the toolbar for a few seconds. A short grace period ignores the click that opened it.
  const [chrome, setChrome] = useState(false);
  const [panel, setPanel] = useState(false);
  const chromeTimer = useRef<ReturnType<typeof setTimeout>>(undefined);
  useEffect(() => {
    const ready = () => Date.now() - since > 700;
    const interactive = (el: EventTarget | null) => !!(el as Element | null)?.closest?.('[data-standby-ui], #ds-yt-host');
    const down = (e: PointerEvent) => {
      if (!ready() || interactive(e.target)) return;
      e.preventDefault(); e.stopPropagation(); stop();
    };
    const key = (e: KeyboardEvent) => {
      if (!ready()) return;
      if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); if (panel) setPanel(false); else stop(); return; }
      // keys are free to use inside the toolbar and the customize panel
      if (interactive(document.activeElement)) return;
      if (['Tab', 'Shift', 'Control', 'Alt', 'Meta'].includes(e.key)) { showChrome(); return; }
      e.preventDefault(); e.stopPropagation(); stop();
    };
    const showChrome = () => { setChrome(true); clearTimeout(chromeTimer.current); chromeTimer.current = setTimeout(() => setChrome(false), 3000); };
    let origin: { x: number; y: number } | null = null;
    const move = (e: PointerEvent) => {
      if (!origin) { origin = { x: e.clientX, y: e.clientY }; return; }
      if (Math.hypot(e.clientX - origin.x, e.clientY - origin.y) > 6) showChrome();
    };
    addEventListener('pointerdown', down, { capture: true });
    addEventListener('keydown', key, { capture: true });
    addEventListener('pointermove', move, { capture: true });
    ref.current?.focus();
    return () => {
      removeEventListener('pointerdown', down, { capture: true });
      removeEventListener('keydown', key, { capture: true });
      removeEventListener('pointermove', move, { capture: true });
      clearTimeout(chromeTimer.current);
    };
  }, [since, stop, panel]);

  // Keep the screen on (only when the user turned this on; no permission prompt is involved).
  useEffect(() => {
    if (!cfg.keepAwake || !('wakeLock' in navigator)) return;
    let lock: WakeLockSentinel | null = null;
    let cancelled = false;
    const acquire = () => navigator.wakeLock.request('screen').then(l => { if (cancelled) l.release(); else lock = l; }).catch(() => {});
    acquire();
    const onVis = () => { if (!document.hidden) acquire(); };
    document.addEventListener('visibilitychange', onVis);
    return () => { cancelled = true; lock?.release().catch(() => {}); document.removeEventListener('visibilitychange', onVis); };
  }, [cfg.keepAwake]);

  // Burn-in protection: drift the content a little every minute.
  useEffect(() => {
    const id = setInterval(() => setShift({ x: Math.round((Math.random() - 0.5) * 36), y: Math.round((Math.random() - 0.5) * 28) }), 60_000);
    return () => clearInterval(id);
  }, []);

  const player = usePlayer();
  const track = player.state?.track ?? null;
  const art = track?.album.images[0]?.url;
  const darkBg = useDarkBackdrop(cfg);
  const isLightUi = !darkBg && document.documentElement.classList.contains('light');
  const animated = cfg.motion;
  const time = timeFormat === '12h' ? format(now, 'h:mm') : format(now, 'HH:mm');
  // YouTube's player must stay visible while it plays and nothing may cover or dim it
  const ytVideo = player.provider === 'youtube' && !!track;
  const dashboardLayout = cfg.layout === 'dashboard';
  const featured = ytVideo && cfg.video !== 'corner' && !dashboardLayout;
  // the dashboard layout can bring its own (Pulse) colours, only inside standby
  const tileVars = dashboardLayout && cfg.tileTheme === 'pulse' ? (() => { const s = themeById('pulse')[isLightUi ? 'light' : 'dark']; return { '--bg': s.bg, '--card': s.card, '--elevated': s.elevated, '--border': s.border, '--text': s.text, '--muted': s.muted, color: s.text } as React.CSSProperties; })() : undefined;
  const clockFace = (big: boolean) => (
    <motion.div className="flex flex-col items-center gap-[clamp(8px,3cqh,24px)] text-center"
      initial={animated ? { opacity: 0, scale: 0.94, y: 18, filter: 'blur(14px)' } : { opacity: 0 }}
      animate={{ opacity: 1, scale: 1, y: 0, filter: 'blur(0px)' }}
      exit={animated ? { opacity: 0, scale: 1.04, filter: 'blur(8px)', transition: { duration: 0.35, ease: EASE } } : { opacity: 0 }}
      transition={{ delay: 0.2, duration: 1, ease: EASE }}>
      {cfg.clock === 'analog' ? (
        <AnalogClock now={now} seconds={cfg.showSeconds} animated={animated} className={big ? 'size-[min(86cqw,70cqh)]' : undefined} />
      ) : (
        <div className={cn('flex items-baseline font-light leading-none tracking-tight tnum', big ? (cfg.clock === 'minimal' ? 'text-[min(22cqw,40cqh)] opacity-80' : 'text-[min(30cqw,52cqh)]') : cfg.clock === 'minimal' ? 'text-[clamp(56px,11vw,120px)] opacity-80' : featured ? 'text-[clamp(64px,10vw,170px)]' : 'text-[clamp(84px,19vw,220px)]')} aria-label={`Time ${time}`}>
          <RollingText text={time} animated={animated} />
          {cfg.showSeconds && <span className={cn('ml-3 text-[0.28em]', darkBg ? 'text-white/55' : 'text-muted')}><RollingText text={format(now, 'ss')} animated={animated} /></span>}
          {timeFormat === '12h' && <span className={cn('ml-3 text-[0.2em] font-medium uppercase', darkBg ? 'text-white/55' : 'text-muted')}>{format(now, 'a')}</span>}
        </div>
      )}
      {cfg.showDate && (
        <motion.p className={cn('font-medium', big ? 'text-[clamp(14px,min(4.4cqw,7cqh),34px)]' : cfg.clock === 'minimal' ? 'text-base' : 'text-lg md:text-xl', darkBg ? 'text-white/70' : 'text-muted')}
          initial={animated ? { opacity: 0, y: 10 } : false} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.55, duration: 0.8, ease: EASE }}>
          {format(now, 'EEEE, d MMMM')}
        </motion.p>
      )}
      {cfg.showLyrics && <StandbyLyric track={track} darkBg={darkBg} />}
      {!big && <InfoRow cfg={cfg} track={track} art={art} isPlaying={!!player.state?.isPlaying} darkBg={darkBg} animated={animated} />}
    </motion.div>
  );


  return (
    <motion.div
      ref={ref}
      tabIndex={-1}
      role="dialog"
      aria-modal="true"
      aria-label="Standby"
      className={cn('ds-standby-root fixed inset-0 z-[100] select-none overflow-hidden outline-none', !chrome && !panel && 'cursor-none', darkBg && !tileVars && 'text-[#f1f1f5]')}
      style={tileVars}
      data-hide-cursor={!chrome && !panel ? '' : undefined}
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0, transition: { duration: 0.45, ease: EASE } }}
      transition={{ duration: 0.9, ease: EASE }}
    >
      <motion.div className="absolute inset-0" initial={animated ? { scale: 1.08 } : false} animate={{ scale: 1 }} exit={animated ? { scale: 1.04, transition: { duration: 0.45, ease: EASE } } : undefined} transition={{ duration: 1.6, ease: EASE }}>
        <StandbyBackground cfg={cfg} art={art} />
      </motion.div>
      <StandbyHover cfg={cfg} />
      {dashboardLayout ? (
        <div className="relative h-full p-[clamp(10px,2.2vmin,40px)] pb-[clamp(24px,4vmin,56px)]" style={{ opacity: cfg.brightness / 100 }}>
          <div className="ds-standby-shift h-full" style={{ transform: `translate(${shift.x / 3}px, ${shift.y / 3}px)` }}>
            <StandbyDashboard cfg={cfg} clock={clockFace(true)} animated={animated} />
          </div>
          <p className={cn('ds-standby-hint absolute inset-x-0 bottom-[clamp(4px,1.2vmin,16px)] text-center text-xs', darkBg ? 'text-white/50' : 'text-muted')}>Click empty space or press Esc to return</p>
        </div>
      ) : (
      <div className="relative flex h-full flex-col items-center justify-center p-8" style={{ opacity: cfg.brightness / 100 }}>
        <div className={cn('ds-standby-shift', featured && 'flex w-full max-w-[1500px] flex-col items-center gap-10 lg:flex-row lg:justify-center lg:gap-16')} style={{ transform: `translate(${shift.x}px, ${shift.y}px)` }}>
          {featured && (
            <motion.div className="w-[min(88vw,620px)] shrink-0 overflow-hidden rounded-2xl shadow-2xl shadow-black/50 lg:w-[min(48vw,820px)]"
              initial={animated ? { opacity: 0, x: -24, scale: 0.96 } : false} animate={{ opacity: 1, x: 0, scale: 1 }} exit={animated ? { opacity: 0, scale: 0.97, transition: { duration: 0.3 } } : undefined}
              transition={{ delay: 0.15, duration: 0.9, ease: EASE }}>
              <YouTubeSlot z={110} className="aspect-video w-full min-h-[200px]" />
            </motion.div>
          )}
          {clockFace(false)}
        </div>
        <p className={cn('ds-standby-hint absolute bottom-8 text-xs', darkBg ? 'text-white/50' : 'text-muted')}>Click empty space or press Esc to return</p>
      </div>
      )}
      <StandbyToolbar visible={chrome || panel} panel={panel} setPanel={setPanel} onExit={stop} />
      {/* YouTube's player has to stay visible while it plays */}
      {ytVideo && !featured && !dashboardLayout && <div className="absolute bottom-6 right-6 w-[min(356px,calc(100vw-48px))] overflow-hidden rounded-xl shadow-2xl"><YouTubeSlot z={110} className="aspect-video w-full min-h-[200px]" /></div>}
    </motion.div>
  );
}

/** The lyric line being sung right now (synced lyrics only). */
function StandbyLyric({ track, darkBg }: { track: Parameters<typeof useTrackLyrics>[0]; darkBg: boolean }) {
  const ly = useTrackLyrics(track);
  const idx = useActiveLine(ly.parsed?.lines, ly.parsed?.synced);
  const line = idx >= 0 ? ly.parsed!.lines[idx].text : '';
  if (!ly.parsed?.synced) return null;
  return (
    <div className="relative h-9 w-[min(80vw,46rem)] overflow-hidden" aria-live="off">
      <AnimatePresence mode="popLayout" initial={false}>
        <motion.p key={idx} className={cn('absolute inset-x-0 truncate text-xl font-semibold md:text-2xl', darkBg ? 'text-white/85' : 'text-text/85')}
          initial={{ y: 24, opacity: 0, filter: 'blur(4px)' }} animate={{ y: 0, opacity: 1, filter: 'blur(0px)' }} exit={{ y: -24, opacity: 0, filter: 'blur(4px)' }} transition={{ duration: 0.5, ease: EASE }}>
          {line || '♪'}
        </motion.p>
      </AnimatePresence>
    </div>
  );
}

/** Digits roll upwards when they change; the colon breathes slowly. */
function RollingText({ text, animated }: { text: string; animated: boolean }) {
  if (!animated) return <span>{text}</span>;
  return (
    <span className="inline-flex" aria-hidden>
      {[...text].map((ch, i) => ch === ':' ? (
        <motion.span key={`sep${i}`} className="px-[0.02em]" animate={{ opacity: [1, 0.35, 1] }} transition={{ duration: 2, repeat: Infinity, ease: 'easeInOut' }}>:</motion.span>
      ) : (
        <span key={i} className="relative inline-block overflow-hidden py-[0.08em] -my-[0.08em]">
          <AnimatePresence mode="popLayout" initial={false}>
            <motion.span key={ch} className="inline-block" initial={{ y: '90%', opacity: 0, filter: 'blur(6px)' }} animate={{ y: '0%', opacity: 1, filter: 'blur(0px)' }} exit={{ y: '-90%', opacity: 0, filter: 'blur(6px)' }} transition={{ type: 'spring', stiffness: 170, damping: 24 }}>{ch}</motion.span>
          </AnimatePresence>
        </span>
      ))}
    </span>
  );
}

function InfoRow({ cfg, track, art, isPlaying, darkBg, animated }: { cfg: StandbySettings; track: { id?: string; name: string; artists: { name: string }[] } | null; art?: string; isPlaying: boolean; darkBg: boolean; animated: boolean }) {
  const weather = useWeather();
  const events = useCalendar(s => s.events);
  const minute = Math.floor(Date.now() / 60_000);
  const next = useMemo(() => {
    const now = new Date();
    return occurrencesBetween(events, startOfDay(now), addDays(startOfDay(now), 2)).filter(o => !o.event.allDay && o.end > now).sort((a, b) => +a.start - +b.start)[0] ?? null;
  }, [events, minute]);

  const chip = cn('flex max-w-[22rem] items-center gap-3 rounded-2xl px-4 py-2.5 text-left text-sm', darkBg ? 'bg-white/[0.07]' : 'bg-card/70');
  const sub = darkBg ? 'text-white/60' : 'text-muted';
  const items: { key: string; node: React.ReactNode }[] = [];

  if (cfg.showWeather && weather.data) {
    const { label, Icon } = describeWeather(weather.data.current.code, weather.data.current.isDay);
    items.push({ key: 'w', node: <><Icon className="size-6 shrink-0 text-warning" /><div><p className="font-medium tnum">{Math.round(weather.data.current.temp)}°</p><p className={cn('text-xs', sub)}>{label}</p></div></> });
  }
  if (cfg.showEvents && next) {
    const mins = differenceInMinutes(next.start, new Date());
    const when = mins <= 0 ? 'Now' : mins < 60 ? `In ${mins} min` : fmtTime(next.start);
    items.push({ key: `e${next.event.id}`, node: <><CalendarDays className="size-5 shrink-0 text-primary" /><div className="min-w-0"><p className="truncate font-medium">{next.event.title}</p><p className={cn('text-xs', sub)}>{when}</p></div></> });
  }
  if (cfg.showMusic && track) {
    items.push({ key: `m${track.id ?? track.name}`, node: (
      <>
        {art ? <img src={art} alt="" className="size-10 shrink-0 rounded-lg object-cover" /> : <Music2 className="size-5 shrink-0 text-primary" />}
        <div className="min-w-0"><p className="truncate font-medium">{track.name}</p><p className={cn('truncate text-xs', sub)}>{track.artists.map(a => a.name).join(', ')}{!isPlaying && ' · Paused'}</p></div>
        {isPlaying && animated && <Equalizer />}
      </>
    ) });
  }
  if (!items.length) return null;
  return (
    <div className="mt-4 flex flex-wrap items-center justify-center gap-3">
      <AnimatePresence mode="popLayout">
        {items.map((it, i) => (
          <motion.div key={it.key} layout={animated} className={chip}
            initial={animated ? { opacity: 0, y: 14, scale: 0.96 } : false} animate={{ opacity: 1, y: 0, scale: 1 }} exit={{ opacity: 0, scale: 0.96, transition: { duration: 0.25 } }}
            transition={{ delay: animated ? 0.7 + i * 0.12 : 0, duration: 0.7, ease: EASE }}>
            {it.node}
          </motion.div>
        ))}
      </AnimatePresence>
    </div>
  );
}

/** Small decorative bars that show music is playing. */
function Equalizer() {
  return (
    <span className="ml-1 flex h-4 shrink-0 items-end gap-[3px]" aria-hidden>
      {[0, 1, 2].map(i => (
        <motion.span key={i} className="w-[3px] rounded-full bg-primary" animate={{ height: ['30%', '100%', '45%', '80%', '30%'] }} transition={{ duration: 1.2 + i * 0.25, repeat: Infinity, ease: 'easeInOut', delay: i * 0.15 }} />
      ))}
    </span>
  );
}

function AnalogClock({ now, seconds, animated, className }: { now: Date; seconds: boolean; animated: boolean; className?: string }) {
  // Continuous angles so CSS transitions never spin backwards at the top of the dial.
  const total = now.getHours() * 3600 + now.getMinutes() * 60 + now.getSeconds();
  const hand = (deg: number, transition: string): React.CSSProperties => ({ transform: `rotate(${deg}deg)`, transformOrigin: '100px 100px', transition: animated ? transition : undefined });
  return (
    <svg viewBox="0 0 200 200" className={className ?? 'size-[min(60vw,52vh)]'} role="img" aria-label={`Time ${format(now, 'HH:mm')}`}>
      <motion.circle cx="100" cy="100" r="96" fill="none" stroke="currentColor" strokeOpacity="0.12" strokeWidth="1.5"
        initial={animated ? { pathLength: 0 } : false} animate={{ pathLength: 1 }} transition={{ duration: 1.4, ease: EASE, delay: 0.2 }} />
      {Array.from({ length: 60 }, (_, i) => (
        <motion.line key={i} x1="100" y1={i % 5 ? 8 : 6} x2="100" y2={i % 5 ? 11 : 17} stroke="currentColor" strokeOpacity={i % 5 ? 0.25 : 0.7} strokeWidth={i % 5 ? 1 : 2.2} strokeLinecap="round" transform={`rotate(${i * 6} 100 100)`}
          initial={animated ? { opacity: 0 } : false} animate={{ opacity: 1 }} transition={{ delay: 0.3 + i * 0.012, duration: 0.4 }} />
      ))}
      <line x1="100" y1="100" x2="100" y2="52" stroke="currentColor" strokeWidth="5" strokeLinecap="round" style={hand(total / 120, 'transform 1s linear')} />
      <line x1="100" y1="100" x2="100" y2="28" stroke="currentColor" strokeWidth="3" strokeLinecap="round" style={hand(total / 10, 'transform 1s linear')} />
      {seconds && <line x1="100" y1="114" x2="100" y2="22" stroke="var(--primary)" strokeWidth="1.4" strokeLinecap="round" style={hand(total * 6, 'transform 0.45s cubic-bezier(0.34, 1.8, 0.64, 1)')} />}
      <circle cx="100" cy="100" r="4.5" fill="var(--primary)" />
    </svg>
  );
}
