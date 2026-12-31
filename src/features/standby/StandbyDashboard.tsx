import { useEffect, useMemo, useRef, useState } from 'react';
import { motion } from 'framer-motion';
import { format } from 'date-fns';
import { Music2 } from 'lucide-react';
import { useSettings, type StandbySettings } from '@/stores/settings';
import { useWeather, describeWeather } from '@/services/weather';
import { usePlayer } from '@/features/music/player';
import { YouTubeSlot } from '@/features/music/youtube/Surface';
import { PulseTasksWidget, PulseAgendaWidget, PulseHabitsWidget, PulseWeekWidget, PulseGaugeWidget, PulseActivityWidget, PulseMapWidget } from '@/features/widgets/pulse';
import type { WidgetInstance } from '@/types';
import { useStandby } from './Standby';

/* Standby "dashboard" layout: a big clock in the middle with tiles around it.
   The arrangement is chosen from the space available, so it works at any size:
   a ring on landscape screens, side columns on ultra-wide ones, rows above and below on
   portrait ones, and fewer tiles (or only the clock) when space runs out. */

export const STANDBY_TILES: { id: string; title: string }[] = [
  { id: 'tasks', title: 'Tasks done' },
  { id: 'agenda', title: 'Coming up' },
  { id: 'map', title: 'Around the world' },
  { id: 'week', title: 'Past 7 days' },
  { id: 'habits', title: 'Habits' },
  { id: 'gauge', title: 'Weekly score' },
  { id: 'activity', title: 'Recent activity' },
  { id: 'weather', title: 'Weather' },
];
export const DEFAULT_STANDBY_TILES = STANDBY_TILES.map(t => t.id);
const WIDE_TILES = new Set(['map', 'music']); // prefer the wider slots

interface Tpl { cols: string; rows: string; areas: string[]; order: string[]; wide: string[] }
const TEMPLATES: Record<string, Tpl> = {
  ring: { cols: '1fr 1.35fr 1fr', rows: '1fr 1.2fr 1fr', areas: ['a b c', 'd clock e', 'f g h'], order: ['d', 'e', 'a', 'c', 'f', 'h', 'b', 'g'], wide: ['g', 'b'] },
  ring6: { cols: '1fr 1.6fr 1fr', rows: '1fr 1fr 1fr', areas: ['a clock b', 'c clock d', 'e clock f'], order: ['a', 'b', 'c', 'd', 'e', 'f'], wide: [] },
  wide: { cols: '1fr 1fr 1.6fr 1fr 1fr', rows: '1fr 1fr', areas: ['a b clock c d', 'e f clock g h'], order: ['a', 'd', 'e', 'h', 'b', 'c', 'f', 'g'], wide: [] },
  sides4: { cols: '1fr 1.6fr 1fr', rows: '1fr 1fr', areas: ['a clock b', 'c clock d'], order: ['a', 'b', 'c', 'd'], wide: [] },
  band: { cols: '1fr 1.5fr 1fr', rows: '1fr', areas: ['a clock b'], order: ['a', 'b'], wide: [] },
  portrait: { cols: '1fr 1fr', rows: '1fr 1.15fr 1fr 1fr', areas: ['a b', 'clock clock', 'c d', 'g g'], order: ['a', 'b', 'c', 'd', 'g'], wide: ['g'] },
  portrait4: { cols: '1fr 1fr', rows: '1fr 1.2fr 1fr', areas: ['a b', 'clock clock', 'c d'], order: ['a', 'b', 'c', 'd'], wide: [] },
  portraitS: { cols: '1fr 1fr', rows: '1.4fr 1fr', areas: ['clock clock', 'a b'], order: ['a', 'b'], wide: [] },
  tiny: { cols: '1fr', rows: '1fr', areas: ['clock'], order: [], wide: [] },
};

function chooseTemplate(w: number, h: number, n: number) {
  const a = w / h;
  if (!n || w < 300 || h < 300) return 'tiny';
  if (a < 0.95) {
    if (w < 520) return h >= 560 ? 'portraitS' : 'tiny'; // phones: the clock with two tiles below
    return h >= 720 && n >= 5 ? 'portrait' : h >= 560 && n >= 3 ? 'portrait4' : 'portraitS';
  }
  if (w < 480 || h < 340) return 'tiny';
  if (w < 820 || h < 500) return 'band';
  if (a > 2.1) return n >= 7 ? 'wide' : n >= 3 ? 'sides4' : 'band';
  return n >= 7 ? 'ring' : n >= 5 ? 'ring6' : n >= 3 ? 'sides4' : 'band';
}

/** Which tile goes in which slot. Wide tiles take wide slots first, then everything fills in priority order. */
function assign(tpl: Tpl, tiles: string[]) {
  const out = new Map<string, string>();
  const free = [...tpl.order];
  const rest: string[] = [];
  for (const t of tiles) {
    const w = WIDE_TILES.has(t) ? tpl.wide.find(s => free.includes(s)) : undefined;
    if (w) { out.set(t, w); free.splice(free.indexOf(w), 1); } else rest.push(t);
  }
  for (const t of rest) { const s = free.shift(); if (!s) break; out.set(t, s); }
  return out;
}

const fake = (id: string): WidgetInstance => ({ id: `standby-${id}`, type: 'pulse-tasks', w: 1, h: 1, minimized: false, settings: {} });
const noop = () => {};

export function StandbyDashboard({ cfg, clock, animated }: { cfg: StandbySettings; clock: React.ReactNode; animated: boolean }) {
  const ref = useRef<HTMLDivElement>(null);
  const [size, setSize] = useState({ w: 0, h: 0 });
  const player = usePlayer();
  useEffect(() => {
    const el = ref.current; if (!el) return;
    const ro = new ResizeObserver(([e]) => setSize({ w: e.contentRect.width, h: e.contentRect.height }));
    ro.observe(el); return () => ro.disconnect();
  }, []);

  const playing = !!player.state?.track && cfg.showMusic;
  const tiles = useMemo(() => [...(playing ? ['music'] : []), ...(cfg.tiles ?? DEFAULT_STANDBY_TILES)], [playing, cfg.tiles]);
  const name = chooseTemplate(size.w, size.h, tiles.length);
  const tpl = TEMPLATES[name];
  const placed = assign(tpl, tiles);
  const ytVideo = player.provider === 'youtube' && !!player.state?.track;
  const videoPlaced = ytVideo && placed.has('music');

  return (
    <div ref={ref} className="relative h-full w-full" data-layout={name}>
      {size.w > 0 && (
        <div className="grid h-full w-full" style={{ gridTemplateColumns: tpl.cols, gridTemplateRows: tpl.rows, gridTemplateAreas: tpl.areas.map(a => `"${a}"`).join(' '), gap: 'clamp(8px, 1.4vmin, 22px)' }}>
          <div style={{ gridArea: 'clock' }} className="flex min-h-0 min-w-0 flex-col items-center justify-center text-center [container-type:size]">{clock}</div>
          {[...placed.entries()].map(([id, slot], i) => (
            <Tile key={id} id={id} slot={slot} index={i} animated={animated} />
          ))}
        </div>
      )}
      {/* YouTube's player has to stay visible while it plays: if no tile could hold it, show it in a corner */}
      {ytVideo && !videoPlaced && <div className="absolute bottom-0 right-0 w-[min(356px,calc(100vw-48px))] overflow-hidden rounded-xl shadow-2xl"><YouTubeSlot z={110} className="aspect-video w-full min-h-[200px]" /></div>}
    </div>
  );
}

function Tile({ id, slot, index, animated }: { id: string; slot: string; index: number; animated: boolean }) {
  const title = id === 'music' ? 'Now playing' : STANDBY_TILES.find(t => t.id === id)?.title ?? id;
  return (
    <motion.section aria-label={title} style={{ gridArea: slot }} data-standby-ui
      // opening something from a tile (an event, a task) leaves standby so you land on it
      onClick={e => { if ((e.target as Element).closest('button, a')) setTimeout(() => useStandby.getState().stop(), 0); }}
      className="ds-tile flex min-h-0 min-w-0 flex-col overflow-hidden rounded-[clamp(12px,1.5vmin,22px)] border border-border bg-card [container-type:size]"
      initial={animated ? { opacity: 0, y: 18, scale: 0.97 } : false} animate={{ opacity: 1, y: 0, scale: 1 }}
      exit={animated ? { opacity: 0, transition: { duration: 0.25 } } : undefined}
      transition={{ delay: animated ? 0.35 + index * 0.07 : 0, duration: 0.7, ease: [0.16, 1, 0.3, 1] }}>
      <h3 className="shrink-0 truncate px-[clamp(12px,5cqmin,28px)] pt-[clamp(10px,4.5cqmin,26px)] text-[clamp(12px,min(5.5cqw,9cqh),24px)] font-bold tracking-tight">{title}</h3>
      <div className="min-h-0 flex-1 px-[clamp(12px,5cqmin,28px)] pb-[clamp(10px,4.5cqmin,26px)] pt-[clamp(4px,2cqmin,12px)]">
        <TileBody id={id} />
      </div>
    </motion.section>
  );
}

function TileBody({ id }: { id: string }) {
  const p = { widget: fake(id), settings: {}, setSettings: noop };
  switch (id) {
    case 'tasks': return <PulseTasksWidget />;
    case 'agenda': return <PulseAgendaWidget {...p} />;
    case 'habits': return <PulseHabitsWidget />;
    case 'week': return <PulseWeekWidget />;
    case 'gauge': return <PulseGaugeWidget {...p} />;
    case 'activity': return <PulseActivityWidget />;
    case 'map': return <PulseMapWidget {...p} />;
    case 'weather': return <WeatherTile />;
    case 'music': return <MusicTile />;
    default: return null;
  }
}

function WeatherTile() {
  const w = useWeather();
  const units = useSettings(s => s.weatherUnits);
  if (!w.place) return <div className="grid h-full place-items-center text-center text-sm text-muted">Set a location in the Weather app.</div>;
  if (!w.data) return <div className="grid h-full place-items-center text-sm text-muted">{w.error ? 'Weather unavailable' : 'Loading…'}</div>;
  const { label, Icon } = describeWeather(w.data.current.code, w.data.current.isDay);
  const today = w.data.daily[0];
  return (
    <div className="flex h-full flex-col justify-center gap-[2cqh] [container-type:size]">
      <div className="flex items-center gap-[4cqw]">
        <p className="text-[clamp(34px,min(26cqw,38cqh),120px)] font-semibold leading-none tracking-[-0.04em] tnum">{Math.round(w.data.current.temp)}°<span className="text-[0.35em] font-medium text-muted">{units === 'celsius' ? 'C' : 'F'}</span></p>
        <Icon className="size-[clamp(28px,min(18cqw,26cqh),96px)] shrink-0 text-warning" />
      </div>
      <p className="truncate text-[clamp(13px,min(6cqw,9cqh),24px)]">{label} · {w.place.name}</p>
      {today && <p className="text-[clamp(12px,min(5cqw,7cqh),20px)] text-muted tnum">H {Math.round(today.max)}° · L {Math.round(today.min)}°</p>}
    </div>
  );
}

function MusicTile() {
  const p = usePlayer();
  const t = p.state?.track;
  if (!t) return null;
  const art = t.album.images[0]?.url;
  if (p.provider === 'youtube') {
    return (
      <div className="flex h-full flex-col items-center justify-center gap-2">
        <div className="w-full max-w-[calc((100cqh-48px)*16/9)] overflow-hidden rounded-lg"><YouTubeSlot z={110} className="aspect-video w-full min-h-[200px]" /></div>
        <p className="w-full truncate text-center text-sm"><b>{t.name}</b> · <span className="text-muted">{t.artists.map(a => a.name).join(', ')}</span></p>
      </div>
    );
  }
  return (
    <div className="flex h-full items-center gap-[5cqw] [container-type:size]">
      {art ? <img src={art} alt="" className="aspect-square h-[min(90cqh,42cqw)] shrink-0 rounded-xl object-cover shadow-lg" /> : <Music2 className="size-12 text-muted" />}
      <div className="min-w-0">
        <p className="line-clamp-2 text-[clamp(16px,min(7cqw,14cqh),34px)] font-bold leading-tight">{t.name}</p>
        <p className="mt-1 truncate text-[clamp(13px,min(5cqw,9cqh),22px)] text-muted">{t.artists.map(a => a.name).join(', ')}</p>
        <p className="mt-2 text-xs text-muted">{p.state?.isPlaying ? 'Playing' : 'Paused'} · {format(new Date(), 'HH:mm')}</p>
      </div>
    </div>
  );
}
