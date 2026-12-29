import { AnimatePresence, motion } from 'framer-motion';
import { Settings2, X, ChevronUp, ChevronDown } from 'lucide-react';
import { Switch, Slider } from '@/components/ui/misc';
import { cn } from '@/lib/utils';
import { useSettings, useStandbySettings, type StandbySettings } from '@/stores/settings';
import { STANDBY_TILES } from './StandbyDashboard';

/** Shown when you move the mouse in standby: customize it live, or leave. Everything here keeps standby open. */
export function StandbyToolbar({ visible, panel, setPanel, onExit }: { visible: boolean; panel: boolean; setPanel: (v: boolean) => void; onExit: () => void }) {
  return (
    <div data-standby-ui className="pointer-events-none absolute right-[clamp(10px,2vmin,28px)] top-[clamp(10px,2vmin,28px)] z-[120] flex flex-col items-end gap-2">
      <AnimatePresence>
        {visible && (
          <motion.div key="bar" initial={{ opacity: 0, y: -8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -8 }} transition={{ duration: 0.2 }}
            className="pointer-events-auto flex gap-1 rounded-xl border border-border bg-[color-mix(in_srgb,var(--card)_92%,transparent)] p-1 shadow-xl backdrop-blur-md">
            <button type="button" onClick={() => setPanel(!panel)} aria-expanded={panel} aria-label="Customize standby"
              className={cn('flex h-8 items-center gap-1.5 rounded-lg px-2.5 text-[13px] font-medium transition-colors hover:bg-[var(--hover)]', panel && 'bg-[var(--hover)]')}>
              <Settings2 className="size-4" /> Customize
            </button>
            <button type="button" onClick={onExit} aria-label="Exit standby" className="flex h-8 items-center gap-1.5 rounded-lg px-2.5 text-[13px] font-medium transition-colors hover:bg-[var(--hover)]">
              <X className="size-4" /> Exit
            </button>
          </motion.div>
        )}
      </AnimatePresence>
      <AnimatePresence>
        {panel && <CustomizePanel key="panel" />}
      </AnimatePresence>
    </div>
  );
}

function CustomizePanel() {
  const cfg = useStandbySettings();
  const setAll = useSettings(s => s.set);
  const set = (p: Partial<StandbySettings>) => setAll({ standby: { ...cfg, ...p } });
  const seg = <T extends string>(value: T, options: [T, string][], onChange: (v: T) => void, label: string) => (
    <div role="radiogroup" aria-label={label} className="flex rounded-lg bg-[color-mix(in_srgb,var(--text)_8%,transparent)] p-0.5">
      {options.map(([v, l]) => (
        <button key={v} type="button" role="radio" aria-checked={value === v} onClick={() => onChange(v)}
          className={cn('flex-1 rounded-md px-2 py-1 text-xs font-medium transition-colors', value === v ? 'bg-[var(--card)] shadow-sm' : 'opacity-70 hover:opacity-100')}>{l}</button>
      ))}
    </div>
  );
  const tiles = cfg.tiles;
  const move = (i: number, d: number) => { const n = [...tiles]; const j = i + d; if (j < 0 || j >= n.length) return; [n[i], n[j]] = [n[j], n[i]]; set({ tiles: n }); };
  const row = 'flex flex-col gap-1.5';
  return (
    <motion.div initial={{ opacity: 0, y: -6, scale: 0.98 }} animate={{ opacity: 1, y: 0, scale: 1 }} exit={{ opacity: 0, y: -6, scale: 0.98 }} transition={{ duration: 0.18 }}
      role="dialog" aria-label="Customize standby"
      className="pointer-events-auto flex max-h-[min(78vh,640px)] w-[min(92vw,340px)] select-text flex-col gap-4 overflow-y-auto rounded-2xl border border-border bg-[var(--card)] p-4 text-[13px] shadow-2xl">
      <div className={row}><span className="font-medium">Layout</span>{seg(cfg.layout, [['dashboard', 'Dashboard'], ['clock', 'Clock']], v => set({ layout: v }), 'Standby layout')}</div>
      <div className={row}><span className="font-medium">Clock</span>{seg(cfg.clock, [['digital', 'Digital'], ['analog', 'Analog'], ['minimal', 'Minimal']], v => set({ clock: v }), 'Clock style')}</div>
      <label className="flex items-center justify-between">Seconds<Switch checked={cfg.showSeconds} onCheckedChange={v => set({ showSeconds: v })} /></label>
      <label className="flex items-center justify-between">Date<Switch checked={cfg.showDate} onCheckedChange={v => set({ showDate: v })} /></label>
      <div className={row}><span className="flex justify-between font-medium">Brightness<span className="font-normal opacity-70">{cfg.brightness}%</span></span><Slider value={[cfg.brightness]} min={20} max={100} step={5} onValueChange={([v]) => set({ brightness: v })} aria-label="Standby brightness" /></div>
      {cfg.layout === 'dashboard' && (
        <>
          <div className={row}><span className="font-medium">Tile colours</span>{seg(cfg.tileTheme, [['pulse', 'Pulse'], ['app', 'Same as app']], v => set({ tileTheme: v }), 'Tile colours')}</div>
          <div className={row}>
            <span className="font-medium">Tiles</span>
            <ul className="flex flex-col gap-0.5" aria-label="Standby tiles">
              {tiles.map((id, i) => (
                <li key={id} className="flex items-center gap-1 rounded-md px-1 py-0.5 hover:bg-[var(--hover)]">
                  <span className="flex-1 truncate">{STANDBY_TILES.find(t => t.id === id)?.title ?? id}</span>
                  <button type="button" className="rounded p-1 opacity-60 hover:opacity-100 disabled:opacity-20" disabled={i === 0} onClick={() => move(i, -1)} aria-label="Move up"><ChevronUp className="size-3.5" /></button>
                  <button type="button" className="rounded p-1 opacity-60 hover:opacity-100 disabled:opacity-20" disabled={i === tiles.length - 1} onClick={() => move(i, 1)} aria-label="Move down"><ChevronDown className="size-3.5" /></button>
                  <Switch checked aria-label={`Show ${STANDBY_TILES.find(t => t.id === id)?.title}`} onCheckedChange={() => set({ tiles: tiles.filter(x => x !== id) })} />
                </li>
              ))}
              {STANDBY_TILES.filter(t => !tiles.includes(t.id)).map(t => (
                <li key={t.id} className="flex items-center gap-1 rounded-md px-1 py-0.5 opacity-60 hover:bg-[var(--hover)]">
                  <span className="flex-1 truncate">{t.title}</span>
                  <Switch checked={false} aria-label={`Show ${t.title}`} onCheckedChange={() => set({ tiles: [...tiles, t.id] })} />
                </li>
              ))}
            </ul>
          </div>
        </>
      )}
      <p className="text-xs opacity-60">Changes apply right away. Click empty space or press Esc to leave standby.</p>
    </motion.div>
  );
}
