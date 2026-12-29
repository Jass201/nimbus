import { CountUp } from '@/components/ui/count-up';
import { cn } from '@/lib/utils';
import { useStoredImage } from '@/lib/useStoredImage';
import { usePlayer } from '@/features/music/player';
import { usePalette } from '@/features/music/color';
import { widgetImageKey } from './types';
import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { format, startOfWeek, isAfter } from 'date-fns';
import { Play, Pause, RotateCcw, MapPin, CloudOff, Globe } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Skeleton, Progress } from '@/components/ui/misc';
import { useSettings } from '@/stores/settings';
import { useTimers, useHabits, habitStreak } from '@/stores/utilities';
import { useTasks } from '@/stores/tasks';
import { useWeather, describeWeather } from '@/services/weather';
import { greeting, fmtTime } from '@/lib/date';
import { formatDuration } from '@/lib/utils';
import type { WidgetProps } from './types';

export function useNow(ms = 1000) {
  const [now, setNow] = useState(() => new Date());
  useEffect(() => { const id = setInterval(() => setNow(new Date()), ms); return () => clearInterval(id); }, [ms]);
  return now;
}

/* Greeting + digital clock, optionally as a banner */
export function GreetingWidget({ widget, settings }: WidgetProps<{ showSeconds?: boolean; showWeather?: boolean; showEmoji?: boolean; style?: string; image?: string; message?: string }>) {
  const now = useNow(1000);
  const name = useSettings(s => s.profileName);
  const tf = useSettings(s => s.timeFormat);
  const units = useSettings(s => s.weatherUnits);
  const w = useWeather();
  const { label, Icon } = describeWeather(w.data?.current.code ?? 0, w.data?.current.isDay);
  const style = settings.style ?? 'plain';
  const banner = style !== 'plain';
  const img = useStoredImage(style === 'image' && settings.image ? widgetImageKey(widget.id, 'image') : null, settings.image);
  const player = usePlayer();
  const art = player.state?.track?.album.images.at(-1)?.url;
  const pal = usePalette(style === 'album' ? art : undefined);
  const onImage = style === 'image' && img;
  const bg: React.CSSProperties | undefined =
    style === 'accent' ? { background: 'linear-gradient(120deg, color-mix(in srgb, var(--primary) 32%, var(--card)), color-mix(in srgb, var(--secondary) 22%, var(--card)) 60%, var(--card))' }
    : style === 'album' ? { background: `linear-gradient(120deg, ${pal.primary}, ${pal.secondary} 70%)` }
    : undefined;
  const lightText = onImage || style === 'album';

  return (
    <div className={cn('relative flex h-full flex-wrap items-center justify-between gap-4 overflow-hidden', banner && 'rounded-xl px-6', banner && !onImage && style !== 'aurora' && 'ds-card border border-border', lightText && 'text-white')} style={bg}>
      {style === 'aurora' && <div aria-hidden className="ds-aurora absolute inset-0 -z-0 rounded-xl" />}
      {onImage && <><img src={img} alt="" className="ds-kenburns absolute inset-0 -z-0 size-full object-cover" /><div className="absolute inset-0 bg-gradient-to-r from-black/60 via-black/30 to-transparent" /></>}
      <div className="relative min-w-0">
        <h2 className="text-2xl font-semibold tracking-tight md:text-[1.75rem]">{greeting(now.getHours())}{name ? <>, <span>{name}</span></> : ''} {settings.showEmoji !== false && <span aria-hidden>👋</span>}</h2>
        <p className={cn('mt-1 text-sm', lightText ? 'text-white/75' : 'text-muted')}>{settings.message || 'Here’s your day at a glance.'}</p>
      </div>
      <div className="relative flex items-center gap-5">
        <div className="text-right">
          <p className={cn('text-sm', lightText ? 'text-white/75' : 'text-muted')}>{format(now, 'EEE, MMM d')}</p>
          <p className="text-[2.1rem] font-semibold leading-none tracking-tight tnum">{format(now, tf === '24h' ? (settings.showSeconds ? 'HH:mm:ss' : 'HH:mm') : (settings.showSeconds ? 'h:mm:ss' : 'h:mm'))}{tf === '12h' && <span className="ml-1 text-base opacity-70">{format(now, 'a')}</span>}</p>
        </div>
        {settings.showWeather !== false && w.place && w.data && (
          <Link to="/apps/weather" className={cn('hidden items-center gap-3 rounded-xl border px-4 py-2.5 sm:flex', banner ? 'border-white/15 bg-black/15 hover:bg-black/25' : 'border-border bg-elevated hover:border-primary/40')} aria-label={`Weather: ${label}`}>
            <Icon className="size-8 text-warning" />
            <div><p className="text-xl font-semibold leading-tight tnum">{Math.round(w.data.current.temp)}°{units === 'celsius' ? 'C' : 'F'}</p><p className={cn('text-xs', lightText || banner ? 'opacity-75' : 'text-muted')}>{w.place.name}</p></div>
          </Link>
        )}
      </div>
    </div>
  );
}

/* Weather */
export function WeatherWidget({ widget }: WidgetProps) {
  const w = useWeather();
  const units = useSettings(s => s.weatherUnits);
  if (!w.place) return <div className="flex h-full flex-col items-center justify-center gap-2 text-center"><MapPin className="size-5 text-muted" /><p className="text-xs text-muted">Set your location to see the weather</p><Button size="xs" variant="secondary" asChild><Link to="/apps/weather">Set location</Link></Button></div>;
  if (w.isLoading) return <Skeleton className="h-full" />;
  if (w.error || !w.data) return <div className="flex h-full flex-col items-center justify-center gap-1 text-center text-xs text-muted"><CloudOff className="size-5" />Weather unavailable<Button size="xs" variant="ghost" onClick={() => w.refetch()}>Retry</Button></div>;
  const { label, Icon } = describeWeather(w.data.current.code, w.data.current.isDay);
  const d = w.data.daily[0];
  const wide = widget.w >= 4;
  return (
    <Link to="/apps/weather" className="flex h-full flex-col justify-between gap-2">
      <div className="flex items-center gap-3">
        <Icon className="size-10 shrink-0 text-warning" />
        <div><p className="text-2xl font-semibold leading-none tnum">{Math.round(w.data.current.temp)}°{units === 'celsius' ? 'C' : 'F'}</p><p className="mt-1 text-xs text-muted">{label}</p></div>
      </div>
      <p className="text-xs text-muted">H: {Math.round(d.max)}° · L: {Math.round(d.min)}° <span className="block truncate">{w.place.name}</span></p>
      {wide && widget.h >= 4 && (
        <div className="grid grid-cols-5 gap-1 border-t border-border pt-2">
          {w.data.daily.slice(1, 6).map(x => { const D = describeWeather(x.code).Icon; return <div key={x.date} className="text-center text-[11px] text-muted"><p>{format(new Date(x.date + 'T12:00'), 'EEE')}</p><D className="mx-auto my-1 size-4 text-text" /><p className="text-text tnum">{Math.round(x.max)}°</p></div>; })}
        </div>
      )}
    </Link>
  );
}

/* Focus timer (shares state with the Pomodoro app) */
export function FocusWidget() {
  const { pomo, pomoDurations, startPomo, pausePomo, resetPomo } = useTimers();
  useNow(1000);
  const remaining = pomo.endsAt ? Math.max(0, pomo.endsAt - Date.now()) : pomo.remaining;
  const total = pomoDurations[pomo.kind] * 60e3;
  const pct = 1 - remaining / total;
  const R = 44, C = 2 * Math.PI * R;
  return (
    <div className="flex h-full flex-col items-center justify-center gap-2">
      <div className="relative size-28 max-h-full">
        <svg viewBox="0 0 100 100" className="size-full -rotate-90"><circle cx="50" cy="50" r={R} fill="none" stroke="var(--border)" strokeWidth="6" /><circle cx="50" cy="50" r={R} fill="none" stroke="var(--primary)" strokeWidth="6" strokeLinecap="round" strokeDasharray={C} strokeDashoffset={C * (1 - pct)} className="transition-[stroke-dashoffset] duration-1000 ease-linear" /></svg>
        <div className="absolute inset-0 grid place-content-center text-center"><span className="text-xl font-semibold tnum">{formatDuration(remaining)}</span><span className="text-[11px] capitalize text-muted">{pomo.kind === 'focus' ? 'Focus' : pomo.kind === 'short' ? 'Short break' : 'Long break'}</span></div>
      </div>
      <div className="flex gap-1">
        <Button size="icon-xs" onClick={pomo.endsAt ? pausePomo : startPomo} aria-label={pomo.endsAt ? 'Pause' : 'Start'}>{pomo.endsAt ? <Pause /> : <Play />}</Button>
        <Button size="icon-xs" variant="secondary" onClick={resetPomo} aria-label="Reset"><RotateCcw /></Button>
      </div>
    </div>
  );
}

/* World clock */
export function WorldClockWidget() {
  const now = useNow(15000);
  const clocks = useSettings(s => s.worldClocks);
  const local = Intl.DateTimeFormat().resolvedOptions().timeZone;
  const all = [{ id: 'local', tz: local, label: 'Local' }, ...clocks];
  const tf = useSettings(s => s.timeFormat);
  return (
    <div className="flex h-full flex-col gap-1 overflow-y-auto">
      {all.map(c => {
        const t = new Intl.DateTimeFormat(undefined, { timeZone: c.tz, hour: '2-digit', minute: '2-digit', hour12: tf === '12h' }).format(now);
        const day = new Intl.DateTimeFormat(undefined, { timeZone: c.tz, weekday: 'short' }).format(now);
        return <div key={c.id} className="flex items-center justify-between rounded-lg px-2 py-1.5 hover:bg-hover"><span className="min-w-0"><span className="block truncate text-[13px] font-medium">{c.label}</span><span className="block truncate text-[11px] text-muted">{day} · {c.tz.split('/').pop()?.replace(/_/g, ' ')}</span></span><span className="text-lg font-semibold tnum">{t}</span></div>;
      })}
      {clocks.length === 0 && <Link to="/apps/clock" className="mt-auto flex items-center gap-1.5 px-2 text-xs text-primary hover:underline"><Globe className="size-3.5" /> Add time zones</Link>}
    </div>
  );
}

/* Statistics */
export function StatsWidget() {
  const tasks = useTasks(s => s.tasks);
  const sessions = useTimers(s => s.sessions);
  const { habits, entries } = useHabits();
  const weekStart = startOfWeek(new Date(), { weekStartsOn: useSettings.getState().weekStart });
  const doneWeek = tasks.filter(t => t.completedAt && isAfter(new Date(t.completedAt), weekStart)).length;
  const rate = tasks.length ? Math.round((tasks.filter(t => t.status === 'done').length / tasks.length) * 100) : 0;
  const focusToday = sessions.filter(s => s.kind === 'focus' && new Date(s.completedAt).toDateString() === new Date().toDateString()).reduce((a, s) => a + s.minutes, 0);
  const best = Math.max(0, ...habits.map(h => habitStreak(entries, h.id)));
  const stats = [['Done this week', doneWeek, ''], ['Completion', rate, '%'], ['Focus today', focusToday, 'm'], ['Best streak', best, 'd']] as const;
  return (
    <div className="flex h-full flex-col gap-3">
      <div className="grid flex-1 grid-cols-2 gap-2">
        {stats.map(([k, v, u]) => <div key={k} className="rounded-lg bg-elevated p-2.5"><p className="text-lg font-semibold tnum"><CountUp value={v} />{u}</p><p className="text-[11px] text-muted">{k}</p></div>)}
      </div>
      <Progress value={rate} />
    </div>
  );
}

export { fmtTime };
