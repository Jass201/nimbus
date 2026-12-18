import { useEffect, useMemo, useRef, useState } from 'react';
import { create } from 'zustand';
import { AnimatePresence, motion } from 'framer-motion';
import { format, addDays, startOfDay, differenceInMinutes } from 'date-fns';
import { CalendarDays, Music2 } from 'lucide-react';
import { useSettings } from '@/stores/settings';
import { useCalendar } from '@/stores/calendar';
import { useWeather, describeWeather } from '@/services/weather';
import { occurrencesBetween } from '@/features/calendar/recurrence';
import { usePlayer } from '@/features/music/player';
import { usePalette } from '@/features/music/color';
import { fmtTime } from '@/lib/date';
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
  const { enabled, idleMinutes } = useSettings(s => s.standby);
  useEffect(() => {
    if (!enabled) return;
    let last = Date.now();
    const bump = () => { last = Date.now(); };
    ACTIVITY.forEach(e => addEventListener(e, bump, { passive: true, capture: true }));
    document.addEventListener('visibilitychange', bump);
    const id = setInterval(() => {
      const st = useStandby.getState();
      if (st.active || document.hidden) return;
      if (Date.now() - last >= idleMinutes * 60_000) st.start();
    }, 2000);
    return () => {
      clearInterval(id);
      ACTIVITY.forEach(e => removeEventListener(e, bump, { capture: true }));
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
  return <AnimatePresence>{active && <StandbyScreen key="standby" />}</AnimatePresence>;
}

function StandbyScreen() {
  const cfg = useSettings(s => s.standby);
  const timeFormat = useSettings(s => s.timeFormat);
  const stop = useStandby(s => s.stop);
  const since = useStandby(s => s.since);
  const now = useClock(cfg.showSeconds || cfg.clock === 'analog');
  const ref = useRef<HTMLDivElement>(null);
  const [shift, setShift] = useState({ x: 0, y: 0 });

  // Leave on any real input. A short grace period stops the click that opened it from closing it.
  useEffect(() => {
    let origin: { x: number; y: number } | null = null;
    const ready = () => Date.now() - since > 700;
    const leave = (e: Event) => { if (!ready()) return; e.preventDefault(); e.stopPropagation(); stop(); };
    const move = (e: PointerEvent) => {
      if (!origin) { origin = { x: e.clientX, y: e.clientY }; return; }
      if (Math.hypot(e.clientX - origin.x, e.clientY - origin.y) > 12 && ready()) stop();
    };
    addEventListener('keydown', leave, { capture: true });
    addEventListener('pointerdown', leave, { capture: true });
    addEventListener('wheel', leave, { capture: true, passive: false });
    addEventListener('touchstart', leave, { capture: true, passive: false });
    addEventListener('pointermove', move, { capture: true });
    ref.current?.focus();
    return () => {
      removeEventListener('keydown', leave, { capture: true });
      removeEventListener('pointerdown', leave, { capture: true });
      removeEventListener('wheel', leave, { capture: true });
      removeEventListener('touchstart', leave, { capture: true });
      removeEventListener('pointermove', move, { capture: true });
    };
  }, [since, stop]);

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
  const palette = usePalette(cfg.background === 'artwork' ? art : undefined);

  const bgStyle: React.CSSProperties =
    cfg.background === 'black' ? { background: '#000' }
    : cfg.background === 'artwork' && palette ? { background: `radial-gradient(80vmax 60vmax at 20% 10%, color-mix(in srgb, ${palette.primary} 45%, transparent), transparent 70%), radial-gradient(70vmax 60vmax at 90% 100%, color-mix(in srgb, ${palette.secondary} 35%, transparent), transparent 70%), #0b0b0e` }
    : { background: 'var(--bg)' };
  const darkBg = cfg.background === 'black' || cfg.background === 'artwork';

  const time = timeFormat === '12h' ? format(now, 'h:mm') : format(now, 'HH:mm');

  return (
    <motion.div
      ref={ref}
      tabIndex={-1}
      role="dialog"
      aria-modal="true"
      aria-label="Standby"
      className={cn('fixed inset-0 z-[100] cursor-none select-none outline-none', cfg.background === 'aurora' && 'ds-aurora', darkBg && 'text-[#f1f1f5]')}
      style={cfg.background === 'aurora' ? undefined : bgStyle}
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      transition={{ duration: 0.6, ease: [0.16, 1, 0.3, 1] }}
    >
      <div className="relative flex h-full flex-col items-center justify-center p-8" style={{ opacity: cfg.brightness / 100 }}>
        <div className="ds-standby-shift" style={{ transform: `translate(${shift.x}px, ${shift.y}px)` }}>
        <motion.div
          className="flex flex-col items-center gap-6 text-center"
          initial={{ y: 16, opacity: 0 }}
          animate={{ y: 0, opacity: 1 }}
          transition={{ delay: 0.15, duration: 0.7, ease: [0.16, 1, 0.3, 1] }}
        >
          {cfg.clock === 'analog' ? (
            <AnalogClock now={now} seconds={cfg.showSeconds} />
          ) : (
            <div className={cn('flex items-baseline font-light leading-none tracking-tight tnum', cfg.clock === 'minimal' ? 'text-[clamp(56px,11vw,120px)] opacity-80' : 'text-[clamp(84px,19vw,220px)]')} aria-label={`Time ${time}`}>
              <span>{time}</span>
              {cfg.showSeconds && <span className="ml-3 text-[0.28em] text-muted">{format(now, 'ss')}</span>}
              {timeFormat === '12h' && <span className="ml-3 text-[0.2em] font-medium uppercase text-muted">{format(now, 'a')}</span>}
            </div>
          )}
          {cfg.showDate && <p className={cn('font-medium', cfg.clock === 'minimal' ? 'text-base text-muted' : 'text-lg md:text-xl', darkBg ? 'text-white/70' : 'text-muted')}>{format(now, 'EEEE, d MMMM')}</p>}
          <InfoRow cfg={cfg} track={track} art={art} isPlaying={!!player.state?.isPlaying} darkBg={darkBg} />
        </motion.div>
        </div>
        <p className={cn('ds-standby-hint absolute bottom-8 text-xs', darkBg ? 'text-white/50' : 'text-muted')}>Move the mouse or press any key to return</p>
      </div>
    </motion.div>
  );
}

function InfoRow({ cfg, track, art, isPlaying, darkBg }: { cfg: ReturnType<typeof useSettings.getState>['standby']; track: { name: string; artists: { name: string }[] } | null; art?: string; isPlaying: boolean; darkBg: boolean }) {
  const weather = useWeather();
  const events = useCalendar(s => s.events);
  const next = useMemo(() => {
    const now = new Date();
    return occurrencesBetween(events, startOfDay(now), addDays(startOfDay(now), 2)).filter(o => !o.event.allDay && o.end > now).sort((a, b) => +a.start - +b.start)[0] ?? null;
  }, [events, Math.floor(Date.now() / 60_000)]);

  const chip = cn('flex max-w-[22rem] items-center gap-3 rounded-2xl px-4 py-2.5 text-left text-sm', darkBg ? 'bg-white/[0.06]' : 'bg-card/70');
  const sub = darkBg ? 'text-white/60' : 'text-muted';
  const items: React.ReactNode[] = [];

  if (cfg.showWeather && weather.data) {
    const { label, Icon } = describeWeather(weather.data.current.code, weather.data.current.isDay);
    items.push(<div key="w" className={chip}><Icon className="size-6 shrink-0 text-warning" /><div><p className="font-medium tnum">{Math.round(weather.data.current.temp)}°</p><p className={cn('text-xs', sub)}>{label}</p></div></div>);
  }
  if (cfg.showEvents && next) {
    const mins = differenceInMinutes(next.start, new Date());
    const when = mins <= 0 ? 'Now' : mins < 60 ? `In ${mins} min` : fmtTime(next.start);
    items.push(<div key="e" className={chip}><CalendarDays className="size-5 shrink-0 text-primary" /><div className="min-w-0"><p className="truncate font-medium">{next.event.title}</p><p className={cn('text-xs', sub)}>{when}</p></div></div>);
  }
  if (cfg.showMusic && track) {
    items.push(
      <div key="m" className={chip}>
        {art ? <img src={art} alt="" className="size-10 shrink-0 rounded-lg object-cover" /> : <Music2 className="size-5 shrink-0 text-primary" />}
        <div className="min-w-0"><p className="truncate font-medium">{track.name}</p><p className={cn('truncate text-xs', sub)}>{track.artists.map(a => a.name).join(', ')}{!isPlaying && ' · Paused'}</p></div>
      </div>,
    );
  }
  if (!items.length) return null;
  return <div className="mt-4 flex flex-wrap items-center justify-center gap-3">{items}</div>;
}

function AnalogClock({ now, seconds }: { now: Date; seconds: boolean }) {
  const h = now.getHours() % 12, m = now.getMinutes(), sec = now.getSeconds();
  const hourDeg = h * 30 + m * 0.5;
  const minDeg = m * 6 + sec * 0.1;
  return (
    <svg viewBox="0 0 200 200" className="size-[min(60vw,52vh)]" role="img" aria-label={`Time ${format(now, 'HH:mm')}`}>
      <circle cx="100" cy="100" r="96" fill="none" stroke="currentColor" strokeOpacity="0.12" strokeWidth="1.5" />
      {Array.from({ length: 60 }, (_, i) => (
        <line key={i} x1="100" y1={i % 5 ? 8 : 6} x2="100" y2={i % 5 ? 11 : 17} stroke="currentColor" strokeOpacity={i % 5 ? 0.25 : 0.7} strokeWidth={i % 5 ? 1 : 2.2} strokeLinecap="round" transform={`rotate(${i * 6} 100 100)`} />
      ))}
      <line x1="100" y1="100" x2="100" y2="52" stroke="currentColor" strokeWidth="5" strokeLinecap="round" transform={`rotate(${hourDeg} 100 100)`} />
      <line x1="100" y1="100" x2="100" y2="28" stroke="currentColor" strokeWidth="3" strokeLinecap="round" transform={`rotate(${minDeg} 100 100)`} />
      {seconds && <line x1="100" y1="114" x2="100" y2="22" stroke="var(--primary)" strokeWidth="1.4" strokeLinecap="round" transform={`rotate(${sec * 6} 100 100)`} />}
      <circle cx="100" cy="100" r="4.5" fill="var(--primary)" />
    </svg>
  );
}
