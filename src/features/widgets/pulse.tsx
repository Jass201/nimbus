import { useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { motion } from 'framer-motion';
import { addDays, differenceInCalendarDays, endOfDay, endOfWeek, format, formatDistanceToNowStrict, isSameDay, startOfDay, startOfWeek, subDays } from 'date-fns';
import { CalendarDays, CheckCircle2, StickyNote, Flame, MapPin } from 'lucide-react';
import { geoNaturalEarth1, geoPath } from 'd3-geo';
import type { FeatureCollection, MultiLineString, Feature } from 'geojson';
import { useSettings } from '@/stores/settings';
import { useTasks } from '@/stores/tasks';
import { useNotes } from '@/stores/notes';
import { useCalendar } from '@/stores/calendar';
import { useHabits, useTimers } from '@/stores/utilities';
import { useWeather } from '@/services/weather';
import { occurrencesBetween } from '@/features/calendar/recurrence';
import { fmtTime } from '@/lib/date';
import { cn } from '@/lib/utils';
import { usePrefersReducedMotion } from '@/app/useTheme';
import { ZONES, timeIn } from '@/lib/zones';
import { useNow } from './basic';
import { useCountUp, CountUp } from '@/components/ui/count-up';
import type { WidgetProps } from './types';

/* "Pulse" tiles: very large numbers, small units, and green/red change against an earlier period,
   in the style of a wall dashboard. All figures come from your own data in DAYSPACE. */

/** 12 400 → ['12.4', 'K'] */
function compact(n: number): [string, string] {
  const a = Math.abs(n);
  if (a >= 1e6) return [(n / 1e6).toFixed(1).replace(/\.0$/, ''), 'M'];
  if (a >= 1e4) return [(n / 1e3).toFixed(1).replace(/\.0$/, ''), 'K'];
  if (a >= 1e3) return [(n / 1e3).toFixed(1).replace(/\.0$/, ''), 'K'];
  return [String(Number.isInteger(n) ? n : +n.toFixed(1)), ''];
}

function Big({ value, unit, size = 'xl' }: { value: string; unit?: string; size?: 'xl' | 'lg' | 'md' }) {
  // scale with the tile's width and height, whichever is tighter
  const cls = size === 'xl' ? 'text-[clamp(34px,min(24cqw,15cqh),104px)]' : size === 'lg' ? 'text-[clamp(28px,min(17cqw,10.5cqh),92px)]' : 'text-[clamp(26px,min(15cqw,24cqh),64px)]';
  return (
    <p className={cn('flex items-baseline font-semibold leading-[0.95] tracking-[-0.035em] tnum', cls)}>
      {value}{unit && <span className="ml-0.5 text-[0.42em] font-semibold tracking-normal">{unit}</span>}
    </p>
  );
}

export function Delta({ value, unit = '', label }: { value: number; unit?: string; label: string }) {
  const up = value > 0, down = value < 0;
  const [v, u] = compact(Math.abs(value));
  return (
    <p className="mt-1.5 flex items-center gap-1.5 text-[clamp(12px,min(5.2cqw,7cqh),22px)] leading-tight">
      {up && <svg viewBox="0 0 10 8" className="size-[0.7em] shrink-0" style={{ fill: 'var(--up)' }} aria-label="up"><path d="M5 0l5 8H0z" /></svg>}
      {down && <svg viewBox="0 0 10 8" className="size-[0.7em] shrink-0" style={{ fill: 'var(--down)' }} aria-label="down"><path d="M5 8L0 0h10z" /></svg>}
      <span className="font-medium tnum" style={{ color: up ? 'var(--up)' : down ? 'var(--down)' : 'var(--muted)' }}>{up || down ? `${v}${u}${unit}` : 'Same'}</span>
      <span className="text-muted">{label}</span>
    </p>
  );
}

function Stat({ value, label, delta, deltaLabel, size, unit }: { value: number; label: string; delta?: number; deltaLabel?: string; size?: 'xl' | 'lg' | 'md'; unit?: string }) {
  const anim = useCountUp(value);
  const [v, u] = compact(Number.isInteger(value) ? Math.round(anim) : Math.round(anim * 10) / 10);
  return (
    <div className="min-w-0">
      <Big value={v} unit={u + (unit ?? '')} size={size} />
      <p className="mt-1 truncate text-[clamp(13px,min(6cqw,8cqh),24px)] text-text/90">{label}</p>
      {delta !== undefined && <Delta value={delta} label={deltaLabel ?? ''} />}
    </div>
  );
}

const Box = ({ children, className }: { children: React.ReactNode; className?: string }) => <div className={cn('h-full overflow-hidden [container-type:size]', className)}>{children}</div>;

/* ---------------- Tasks done (like "Sales") ---------------- */
export function PulseTasksWidget() {
  const tasks = useTasks(s => s.tasks);
  const weekStartsOn = useSettings(s => s.weekStart);
  useNow(60_000);
  const now = new Date();
  const done = tasks.filter(t => t.completedAt).map(t => new Date(t.completedAt!));
  const between = (a: Date, b: Date) => done.filter(d => d >= a && d <= b).length;
  const ws = startOfWeek(now, { weekStartsOn });
  const week = between(ws, now);
  const lastWeekSoFar = between(subDays(ws, 7), subDays(now, 7));
  const today = between(startOfDay(now), now);
  const yesterday = between(startOfDay(subDays(now, 1)), endOfDay(subDays(now, 1)));
  return (
    <Box>
      {/* drops "yesterday", then "today", as the tile gets shorter; becomes a row when it's wide */}
      <div className="pulse-tasks h-full gap-4 py-1">
        <Stat value={week} label={`task${week === 1 ? '' : 's'} done this week`} delta={week - lastWeekSoFar} deltaLabel="vs last week" />
        <div className="pt-t"><Stat value={today} label="today" size="lg" /></div>
        <div className="pt-y"><Stat value={yesterday} label="yesterday" size="lg" /></div>
      </div>
    </Box>
  );
}

/* ---------------- Coming up (like "Biggest deals") ---------------- */
export function PulseAgendaWidget({ settings }: WidgetProps<{ days?: number }>) {
  const events = useCalendar(s => s.events);
  const tasks = useTasks(s => s.tasks);
  const navigate = useNavigate();
  useNow(60_000);
  const rows = useMemo(() => {
    const now = new Date();
    const end = addDays(startOfDay(now), settings.days ?? 14);
    const ev = occurrencesBetween(events, startOfDay(now), end).filter(o => o.end > now).map(o => ({ key: `e${o.event.id}${+o.start}`, title: o.event.title, at: o.start, allDay: o.event.allDay, kind: 'event' as const, id: o.event.id }));
    const td = tasks.filter(t => t.status !== 'done' && t.dueDate).map(t => {
      const at = new Date(`${t.dueDate}T${t.dueTime ?? '23:59'}`);
      return { key: `t${t.id}`, title: t.title, at, allDay: !t.dueTime, kind: 'task' as const, id: t.id, overdue: at < now };
    }).filter(t => t.at <= end);
    return [...ev, ...td].sort((a, b) => +a.at - +b.at).slice(0, 12);
  }, [events, tasks, settings.days]);
  if (!rows.length) return <Box className="grid place-items-center text-center text-sm text-muted">Nothing planned for the next {settings.days ?? 14} days.</Box>;
  const when = (r: (typeof rows)[number]) => {
    const d = differenceInCalendarDays(r.at, new Date());
    if ('overdue' in r && r.overdue) return 'Overdue';
    if (d === 0) return r.allDay ? 'Today' : fmtTime(r.at);
    if (d === 1) return r.allDay ? 'Tomorrow' : `Tmrw ${fmtTime(r.at)}`;
    return format(r.at, d < 7 ? 'EEE' : 'd MMM') + (r.allDay ? '' : ` ${fmtTime(r.at)}`);
  };
  return (
    <Box className="overflow-hidden [mask-image:linear-gradient(to_bottom,black_88%,transparent)]">
      <ul className="flex flex-col">
        {rows.map(r => (
          <li key={r.key}>
            <button type="button" onClick={() => navigate(r.kind === 'event' ? `/calendar?event=${r.id}` : '/tasks')}
              className="flex w-full items-center justify-between gap-3 border-b border-border/70 py-[clamp(10px,3.2cqw,16px)] text-left text-[clamp(14px,4.6cqw,20px)] transition-colors hover:text-primary">
              <span className="truncate">{r.title || 'Untitled'}</span>
              <span className={cn('shrink-0 tnum', 'overdue' in r && r.overdue ? 'text-[color:var(--down)]' : 'text-text/90')}>{when(r)}</span>
            </button>
          </li>
        ))}
      </ul>
    </Box>
  );
}

/* ---------------- Habits (like "Social followers") ---------------- */
export function PulseHabitsWidget() {
  const { habits, entries } = useHabits();
  const navigate = useNavigate();
  const weekStartsOn = useSettings(s => s.weekStart);
  useNow(60_000);
  const active = habits.filter(h => !h.archived);
  if (!active.length) return <Box className="flex flex-col items-center justify-center gap-2 text-center text-sm text-muted"><Flame className="size-6" />No habits yet.<button type="button" className="text-primary hover:underline" onClick={() => navigate('/apps/habits')}>Add one</button></Box>;
  const now = new Date();
  const key = (d: Date) => format(d, 'yyyy-MM-dd');
  const on = (d: Date) => entries.filter(e => e.date === key(d) && active.some(h => h.id === e.habitId)).length;
  const range = (a: Date, b: Date) => entries.filter(e => e.date >= key(a) && e.date <= key(b) && active.some(h => h.id === e.habitId)).length;
  const ws = startOfWeek(now, { weekStartsOn });
  const week = range(ws, now), lastWeek = range(subDays(ws, 7), subDays(now, 7));
  return (
    <Box className="grid h-full grid-cols-2 items-center gap-4">
      <Stat value={on(now)} size="md" label={`of ${active.length} done today`} delta={on(now) - on(subDays(now, 1))} deltaLabel="v yday" />
      <Stat value={week} size="md" label="this week" delta={week - lastWeek} deltaLabel="v last wk" />
    </Box>
  );
}

/* ---------------- Past 7 days (like "Website") ---------------- */
export function PulseWeekWidget() {
  const tasks = useTasks(s => s.tasks);
  const sessions = useTimers(s => s.sessions);
  useNow(60_000);
  const now = new Date();
  const a = subDays(now, 7), b = subDays(now, 14);
  const doneIn = (x: Date, y: Date) => tasks.filter(t => t.completedAt && new Date(t.completedAt) > x && new Date(t.completedAt) <= y).length;
  const focusIn = (x: Date, y: Date) => sessions.filter(s => s.kind === 'focus' && new Date(s.completedAt) > x && new Date(s.completedAt) <= y).reduce((n, s) => n + s.minutes, 0);
  const d1 = doneIn(a, now), d0 = doneIn(b, a);
  const f1 = focusIn(a, now), f0 = focusIn(b, a);
  const asHours = f1 >= 60;
  return (
    <Box className="grid h-full grid-cols-2 items-center gap-6">
      <Stat value={d1} size="lg" label="Tasks done" delta={d1 - d0} deltaLabel="vs last week" />
      <Stat value={asHours ? Math.round(f1 / 6) / 10 : f1} unit={asHours ? 'h' : 'm'} size="lg" label="Focus time" delta={asHours ? Math.round((f1 - f0) / 6) / 10 : f1 - f0} deltaLabel="vs last week" />
    </Box>
  );
}

/* ---------------- Gauge (like "NPS") ---------------- */
export function PulseGaugeWidget({ settings }: WidgetProps<{ metric?: string; goal?: number }>) {
  const tasks = useTasks(s => s.tasks);
  const { habits, entries } = useHabits();
  const sessions = useTimers(s => s.sessions);
  const weekStartsOn = useSettings(s => s.weekStart);
  const now = useNow(60_000);
  const metric = settings.metric ?? 'completion';

  const score = (ws: Date) => {
    const we = endOfWeek(ws, { weekStartsOn });
    const due = tasks.filter(t => t.dueDate && new Date(`${t.dueDate}T12:00`) >= ws && new Date(`${t.dueDate}T12:00`) <= we);
    return due.length ? Math.round((due.filter(t => t.status === 'done').length / due.length) * 100) : null;
  };
  let value = 0, marker: number | null = null, caption = '';
  if (metric === 'completion') {
    const ws = startOfWeek(now, { weekStartsOn });
    value = score(ws) ?? 0; marker = score(subDays(ws, 7)); caption = marker !== null ? 'Red mark: last week' : 'Tasks due this week that are done';
  } else if (metric === 'habits') {
    const active = habits.filter(h => !h.archived);
    const k = format(now, 'yyyy-MM-dd'), y = format(subDays(now, 1), 'yyyy-MM-dd');
    const pct = (d: string) => (active.length ? Math.round((entries.filter(e => e.date === d && active.some(h => h.id === e.habitId)).length / active.length) * 100) : 0);
    value = pct(k); marker = pct(y); caption = 'Red mark: yesterday';
  } else if (metric === 'focus') {
    const goal = settings.goal || 120;
    const mins = sessions.filter(s => s.kind === 'focus' && isSameDay(new Date(s.completedAt), now)).reduce((n, s) => n + s.minutes, 0);
    value = Math.min(100, Math.round((mins / goal) * 100)); caption = `${mins} of ${goal} focus minutes`;
  } else {
    value = Math.round(((now.getTime() - startOfDay(now).getTime()) / 864e5) * 100); caption = 'of the day has passed';
  }
  const color = value >= 60 ? 'var(--up)' : value >= 30 ? 'var(--warning)' : 'var(--down)';
  // arc from 200° to -20° (a slightly open half circle, like a car gauge)
  const R = 80, cx = 100, cy = 96, start = 200, sweep = 220;
  const pt = (pct: number) => { const a = ((start - (sweep * pct) / 100) * Math.PI) / 180; return [cx + R * Math.cos(a), cy - R * Math.sin(a)] as const; };
  const arc = (from: number, to: number) => { const [x1, y1] = pt(from), [x2, y2] = pt(to); return `M ${x1} ${y1} A ${R} ${R} 0 ${(to - from) * sweep / 100 > 180 ? 1 : 0} 1 ${x2} ${y2}`; };
  const [nx, ny] = pt(value);
  return (
    <Box className="flex flex-col items-center justify-center">
      <svg viewBox="0 0 200 150" className="w-full max-w-[300px]" role="img" aria-label={`${value} out of 100`}>
        <path d={arc(0, 100)} fill="none" stroke="color-mix(in srgb, var(--text) 16%, transparent)" strokeWidth="26" />
        <motion.path d={arc(0, Math.max(0.5, value))} fill="none" stroke={color} strokeWidth="26" initial={{ pathLength: 0 }} animate={{ pathLength: 1 }} transition={{ duration: 1.1, ease: [0.16, 1, 0.3, 1] }} />
        {marker !== null && (() => { const [a1, b1] = pt(marker); const k = (R + 14) / R, k2 = (R - 14) / R; return <line x1={cx + (a1 - cx) * k2} y1={cy + (b1 - cy) * k2} x2={cx + (a1 - cx) * k} y2={cy + (b1 - cy) * k} stroke="var(--down)" strokeWidth="2.5" />; })()}
        <motion.line x1={cx} y1={cy} x2={nx} y2={ny} stroke="var(--text)" strokeWidth="5" strokeLinecap="round" initial={{ x2: cx - R + 4, y2: cy }} animate={{ x2: nx, y2: ny }} transition={{ type: 'spring', stiffness: 80, damping: 12 }} />
        <circle cx={cx} cy={cy} r="11" fill="var(--text)" />
        <text x={pt(0)[0]} y={cy + 44} textAnchor="middle" fontSize="12" fill="var(--text)" opacity="0.85">0</text>
        <text x={pt(100)[0]} y={cy + 44} textAnchor="middle" fontSize="12" fill="var(--text)" opacity="0.85">100</text>
      </svg>
      <p className="-mt-8 text-[clamp(32px,15cqw,64px)] font-semibold leading-none tracking-tight tnum"><CountUp value={value} />{metric !== 'completion' && <span className="text-[0.45em]">%</span>}</p>
      <p className="mt-1 text-center text-xs text-muted">{caption}</p>
    </Box>
  );
}

/* ---------------- Recent activity (like "Recent feedback") ---------------- */
export function PulseActivityWidget() {
  const tasks = useTasks(s => s.tasks);
  const notes = useNotes(s => s.notes);
  const events = useCalendar(s => s.events);
  useNow(60_000);
  const items = useMemo(() => [
    ...tasks.filter(t => t.completedAt).map(t => ({ key: `t${t.id}`, at: new Date(t.completedAt!), text: t.title, verb: 'Completed', icon: CheckCircle2, color: 'var(--up)' })),
    ...notes.filter(n => !n.deletedAt).map(n => ({ key: `n${n.id}`, at: new Date(n.updatedAt), text: n.title || 'Untitled note', verb: 'Edited', icon: StickyNote, color: 'var(--warning)' })),
    ...events.map(e => ({ key: `e${e.id}`, at: new Date(e.updatedAt), text: e.title, verb: 'Planned', icon: CalendarDays, color: 'var(--secondary)' })),
  ].sort((a, b) => +b.at - +a.at).slice(0, 8), [tasks, notes, events]);
  if (!items.length) return <Box className="grid place-items-center text-sm text-muted">Your recent activity shows up here.</Box>;
  return (
    <Box className="overflow-hidden [mask-image:linear-gradient(to_bottom,black_82%,transparent)]">
      <ul className="flex flex-col">
        {items.map(it => (
          <li key={it.key} className="flex items-center gap-3 border-b border-border/70 py-3 last:border-0">
            <span className="grid size-9 shrink-0 place-items-center rounded-full" style={{ background: `color-mix(in srgb, ${it.color} 22%, transparent)`, color: it.color }}><it.icon className="size-4" /></span>
            <span className="min-w-0">
              <span className="block truncate text-[15px]">{it.text}</span>
              <span className="block text-xs text-muted">{it.verb} · {formatDistanceToNowStrict(it.at, { addSuffix: true })}</span>
            </span>
          </li>
        ))}
      </ul>
    </Box>
  );
}

/* ---------------- Around the world (like "Active users") ---------------- */
type Geo = { land: Feature | FeatureCollection; borders: MultiLineString };
let geoCache: Promise<Geo> | null = null;
function loadGeo() {
  if (!geoCache) geoCache = Promise.all([import('topojson-client'), import('world-atlas/countries-110m.json')]).then(([tc, w]) => {
    const topo = ((w as { default?: unknown }).default ?? w) as Parameters<typeof tc.feature>[0] & { objects: Record<string, never> };
    return { land: tc.feature(topo, topo.objects.land) as Feature | FeatureCollection, borders: tc.mesh(topo, topo.objects.countries, (a, b) => a !== b) as MultiLineString };
  });
  return geoCache;
}

export function PulseMapWidget({ settings }: WidgetProps<{ cities?: string[]; clocks?: boolean; labels?: boolean }>) {
  const ref = useRef<HTMLDivElement>(null);
  const [size, setSize] = useState({ w: 0, h: 0 });
  const [geo, setGeo] = useState<Geo | null>(null);
  const now = useNow(30_000);
  const clocks = useSettings(s => s.worldClocks);
  const h24 = useSettings(s => s.timeFormat) === '24h';
  const reduced = usePrefersReducedMotion();
  const weather = useWeather();
  useEffect(() => { loadGeo().then(setGeo).catch(() => {}); }, []);
  useEffect(() => {
    const el = ref.current; if (!el) return;
    const ro = new ResizeObserver(([e]) => setSize({ w: e.contentRect.width, h: e.contentRect.height }));
    ro.observe(el); return () => ro.disconnect();
  }, []);

  const proj = useMemo(() => {
    if (!size.w || !size.h) return null;
    // fit the inhabited world (skip most of Antarctica)
    return geoNaturalEarth1().fitSize([size.w, size.h], { type: 'MultiPoint', coordinates: [[-170, 76], [180, -48], [-180, -48], [180, 76]] });
  }, [size]);
  const path = useMemo(() => (proj ? geoPath(proj) : null), [proj]);

  const tzs = [...new Set([...(settings.cities ?? DEFAULT_CITIES), ...(settings.clocks !== false ? clocks.map(c => c.tz) : [])])].filter(z => ZONES[z]);
  const dots = tzs.map(z => ({ key: z, name: clocks.find(c => c.tz === z)?.label || ZONES[z].name, at: ZONES[z].at, time: timeIn(z, now, h24), you: false }));
  if (weather.place) dots.unshift({ key: 'you', name: weather.place.name, at: [weather.place.lat, weather.place.lon], time: timeIn(Intl.DateTimeFormat().resolvedOptions().timeZone, now, h24), you: true });
  const showLabels = settings.labels !== false && size.w > 420;
  // place labels greedily: right of the dot, else left, else skip (so nearby cities don't overlap)
  const labels = useMemo(() => {
    const out = new Map<string, 'start' | 'end'>();
    if (!proj || !showLabels) return out;
    const boxes: [number, number, number, number][] = [];
    for (const d of dots) {
      const p = proj([d.at[1], d.at[0]]); if (!p) continue;
      const w = (d.you ? d.name.length + 6 : d.name.length) * 7.2 + d.time.length * 6.5 + 14, h = 16;
      const tryBox = (anchor: 'start' | 'end') => { const x = anchor === 'start' ? p[0] + 9 : p[0] - 9 - w; return [x, p[1] - 10, x + w, p[1] - 10 + h] as [number, number, number, number]; };
      for (const anchor of (p[0] + w + 12 > size.w ? ['end', 'start'] : ['start', 'end']) as ('start' | 'end')[]) {
        const b = tryBox(anchor);
        if (b[0] < 2 || b[2] > size.w - 2) continue;
        if (boxes.some(o => b[0] < o[2] && b[2] > o[0] && b[1] < o[3] && b[3] > o[1])) continue;
        boxes.push(b); out.set(d.key, anchor); break;
      }
    }
    return out;
  }, [proj, showLabels, dots.map(d => d.key + d.time).join()]);

  return (
    <div ref={ref} className="relative h-full w-full">
      {proj && path && geo && (
        <svg width={size.w} height={size.h} className="absolute inset-0" role="img" aria-label={`World map with ${dots.length} places`}>
          <motion.path d={path(geo.land as never) ?? ''} fill="color-mix(in srgb, var(--text) 24%, var(--card))" initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ duration: 0.8 }} />
          <path d={path(geo.borders) ?? ''} fill="none" stroke="var(--card)" strokeWidth="0.7" strokeOpacity="0.9" />
          {dots.map((d, i) => {
            const p = proj([d.at[1], d.at[0]]); if (!p) return null;
            const c = d.you ? 'var(--primary)' : '#2fc8f5';
            return (
              <g key={d.key}>
                {!reduced && <circle cx={p[0]} cy={p[1]} r="4" fill="none" stroke={c} strokeWidth="1.5"><animate attributeName="r" values="4;16" dur="2.6s" begin={`${(i * 0.37) % 2.6}s`} repeatCount="indefinite" /><animate attributeName="opacity" values="0.8;0" dur="2.6s" begin={`${(i * 0.37) % 2.6}s`} repeatCount="indefinite" /></circle>}
                <circle cx={p[0]} cy={p[1]} r={d.you ? 5.5 : 4} fill={c} stroke="var(--card)" strokeWidth="1.5" />
                {labels.has(d.key) && (
                  <text x={labels.get(d.key) === 'start' ? p[0] + 9 : p[0] - 9} y={p[1] + 4} textAnchor={labels.get(d.key)} fontSize="12" fill="var(--text)" style={{ paintOrder: 'stroke', stroke: 'var(--card)', strokeWidth: 3, strokeLinejoin: 'round' }}>
                    <tspan fontWeight="600">{d.you ? `${d.name} (you)` : d.name}</tspan><tspan dx="5" opacity="0.75">{d.time}</tspan>
                  </text>
                )}
              </g>
            );
          })}
        </svg>
      )}
      {!dots.length && <p className="absolute bottom-2 left-2 flex items-center gap-1.5 text-xs text-muted"><MapPin className="size-3.5" />Pick cities in this widget’s settings</p>}
    </div>
  );
}
export const DEFAULT_CITIES = ['America/Los_Angeles', 'America/New_York', 'Europe/London', 'Asia/Dubai', 'Asia/Tokyo', 'Australia/Sydney'];
