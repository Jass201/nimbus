import { useEffect, useRef, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { AnimatePresence, motion, useMotionValue, useSpring, useTransform, useAnimationControls, type MotionValue } from 'framer-motion';
import { format } from 'date-fns';
import { cn } from '@/lib/utils';
import { usePrefersReducedMotion } from '@/app/useTheme';
import { useSettings, useDockSettings, type DockSettings } from '@/stores/settings';
import { useDashboards } from '@/stores/dashboards';
import { startStandby } from '@/features/standby/Standby';
import { useNow } from '@/features/widgets/basic';
import { openCapture, openPalette } from './Topbar';
import { dashboardColor } from './Sidebar';
import { Logo } from './Logo';
import { NavIcon, dockItem, type NavItemDef } from './navIcons';

/* A customizable dock: macOS (floating, magnifying), Windows (edge-to-edge taskbar with a start
   button and clock) or Minimal (a slim pill). Bottom, left or right, optionally auto-hiding. */

type Side = DockSettings['position'];

/** Space the page should keep free for the dock, per edge. */
export function dockSpace(cfg: DockSettings, mobile: boolean) {
  const none = { b: 0, l: 0, r: 0 };
  if (mobile) return { ...none, b: 84 };
  if (cfg.autoHide) return none;
  const t = cfg.style === 'windows' ? Math.max(48, Math.round(cfg.size * 0.9) + 10)
    : cfg.style === 'minimal' ? Math.round(cfg.size * 0.8) + 18 + 14
    : cfg.size + 22 + 18 + (cfg.labels === 'always' && cfg.position === 'bottom' ? 14 : 0);
  return { ...none, [cfg.position === 'bottom' ? 'b' : cfg.position === 'left' ? 'l' : 'r']: t };
}

interface Entry extends NavItemDef { active?: boolean; color?: string; letter?: string; onSelect: () => void }

function useEntries(cfg: DockSettings) {
  const navigate = useNavigate();
  const { pathname } = useLocation();
  const set = useSettings(s => s.set);
  const theme = useSettings(s => s.theme);
  const { dashboards, activeId, setActive } = useDashboards();
  const isActive = (to?: string) => !!to && (to === '/' ? pathname === '/' : pathname.startsWith(to));
  const action = (it: NavItemDef) => () => {
    if (it.to) { navigate(it.to); return; }
    if (it.id === 'search') { openPalette(); return; }
    if (it.id === 'capture') { openCapture(); return; }
    if (it.id === 'standby') { setTimeout(startStandby, 120); return; }
    if (it.id === 'theme') { const light = theme === 'light' || (theme === 'system' && matchMedia('(prefers-color-scheme: light)').matches); set({ theme: light ? 'dark' : 'light' }); }
  };
  const list: (Entry | 'divider')[] = [];
  const pushDivider = () => { if (list.length && list[list.length - 1] !== 'divider') list.push('divider'); };
  for (const id of cfg.items) {
    if (id === 'divider') { pushDivider(); continue; }
    const it = dockItem(id);
    if (it) list.push({ ...it, active: isActive(it.to), onSelect: action(it) });
  }
  if (cfg.dashboards && dashboards.length) {
    pushDivider();
    for (const d of dashboards) list.push({ id: `dash:${d.id}`, label: d.name, icon: undefined as never, color: dashboardColor(d), letter: d.name.trim()[0]?.toUpperCase() ?? '•', active: pathname === '/' && d.id === activeId, onSelect: () => { setActive(d.id); navigate('/'); } });
  }
  while (list[list.length - 1] === 'divider') list.pop();
  return list;
}

export function Dock({ compact }: { compact?: boolean }) {
  const cfg = useDockSettings();
  const reduced = usePrefersReducedMotion();
  const entries = useEntries(cfg);
  const side: Side = compact ? 'bottom' : cfg.position;
  const vertical = side !== 'bottom';
  const style = compact ? 'mac' : cfg.style;
  const windows = style === 'windows';

  // auto-hide: tucked away until the pointer reaches that screen edge
  const autoHide = cfg.autoHide && !compact;
  const [shown, setShown] = useState(!autoHide);
  const hideTimer = useRef<ReturnType<typeof setTimeout>>(undefined);
  useEffect(() => { setShown(!autoHide); }, [autoHide]);
  const reveal = () => { clearTimeout(hideTimer.current); setShown(true); };
  const conceal = () => { if (!autoHide) return; clearTimeout(hideTimer.current); hideTimer.current = setTimeout(() => setShown(false), 650); };
  useEffect(() => () => clearTimeout(hideTimer.current), []);

  const hiddenOffset = side === 'bottom' ? { y: '115%', x: 0 } : side === 'left' ? { x: '-115%', y: 0 } : { x: '115%', y: 0 };
  const wrapper = cn('pointer-events-none fixed z-40 flex',
    side === 'bottom' && 'inset-x-0 bottom-0 justify-center',
    side === 'left' && 'inset-y-0 left-0 items-center',
    side === 'right' && 'inset-y-0 right-0 items-center',
    !windows && (side === 'bottom' ? 'px-2 pb-3' : side === 'left' ? 'pl-3' : 'pr-3'));

  return (
    <>
      {autoHide && (
        <div aria-hidden data-dock-hotzone onMouseEnter={reveal} onMouseLeave={conceal} className={cn('fixed z-40', side === 'bottom' && 'inset-x-0 bottom-0 h-2', side === 'left' && 'inset-y-0 left-0 w-2', side === 'right' && 'inset-y-0 right-0 w-2')} />
      )}
      <div className={wrapper}>
        <motion.div
          className={cn('pointer-events-auto', windows && (vertical ? 'h-full' : 'w-full'))}
          initial={{ ...hiddenOffset, opacity: 0 }}
          animate={shown ? { x: 0, y: 0, opacity: 1 } : { ...hiddenOffset, opacity: 0.6 }}
          transition={{ type: 'spring', stiffness: 320, damping: 32 }}
          onMouseEnter={reveal}
          onMouseLeave={conceal}
          onFocusCapture={reveal}
          onBlurCapture={conceal}
          data-dock-shown={shown}
        >
          {windows
            ? <WindowsBar cfg={cfg} entries={entries} vertical={vertical} side={side} />
            : <FloatingDock cfg={cfg} entries={entries} vertical={vertical} side={side} style={style} compact={compact} magnify={!compact && !reduced && style === 'mac' && cfg.magnify > 0} />}
        </motion.div>
      </div>
    </>
  );
}

/* ---------------- macOS / Minimal ---------------- */
function FloatingDock({ cfg, entries, vertical, side, style, compact, magnify }: { cfg: DockSettings; entries: (Entry | 'divider')[]; vertical: boolean; side: Side; style: 'mac' | 'minimal'; compact?: boolean; magnify: boolean }) {
  const pointer = useMotionValue(Infinity);
  const minimal = style === 'minimal';
  const base = compact ? 40 : minimal ? Math.round(cfg.size * 0.8) : cfg.size;
  const thickness = minimal ? base + 18 : base + 22;
  return (
    <motion.nav
      aria-label="Dock"
      onMouseMove={e => magnify && pointer.set(vertical ? e.clientY : e.clientX)}
      onMouseLeave={() => pointer.set(Infinity)}
      style={vertical ? { width: thickness } : { height: thickness }}
      className={cn('flex gap-1.5 overflow-visible border border-border bg-[color-mix(in_srgb,var(--card)_88%,transparent)] shadow-2xl shadow-black/40 backdrop-blur-md',
        vertical ? 'flex-col py-2.5' : 'px-2.5',
        minimal ? 'items-center rounded-full p-2' : cn('rounded-[22px]', side === 'bottom' ? 'items-end pb-2' : side === 'left' ? 'items-start pl-2' : 'items-end pr-2'),
        compact && 'max-w-[calc(100vw-16px)] gap-1 overflow-x-auto')}
    >
      {entries.map((e, i) => e === 'divider'
        ? <span key={`d${i}`} aria-hidden className={cn('shrink-0 self-center bg-border', vertical ? 'my-1 h-px w-8' : 'mx-1 h-8 w-px')} />
        : <MacTile key={e.id} entry={e} cfg={cfg} base={base} pointer={pointer} magnify={magnify} vertical={vertical} side={side} minimal={minimal} compact={compact} />)}
    </motion.nav>
  );
}

function MacTile({ entry, cfg, base, pointer, magnify, vertical, side, minimal, compact }: { entry: Entry; cfg: DockSettings; base: number; pointer: MotionValue<number>; magnify: boolean; vertical: boolean; side: Side; minimal: boolean; compact?: boolean }) {
  const ref = useRef<HTMLButtonElement>(null);
  const peak = base * (1 + (cfg.magnify / 100) * 0.75);
  const dist = useTransform(pointer, p => { const r = ref.current?.getBoundingClientRect(); return r ? p - (vertical ? r.top + r.height / 2 : r.left + r.width / 2) : Infinity; });
  const target = useTransform(dist, [-base * 3.4, 0, base * 3.4], [base, magnify ? peak : base, base]);
  const size = useSpring(target, { mass: 0.12, stiffness: 180, damping: 14 });
  const [hover, setHover] = useState(false);
  const bounce = useAnimationControls();
  const theme = cfg.iconTheme;
  const showLabel = cfg.labels === 'always' && !vertical && !compact;
  const showTip = cfg.labels === 'hover' && !compact;
  const tipPos = side === 'bottom' ? '-top-9 left-1/2 -translate-x-1/2' : side === 'left' ? 'left-[calc(100%+12px)] top-1/2 -translate-y-1/2' : 'right-[calc(100%+12px)] top-1/2 -translate-y-1/2';
  const jump = side === 'bottom' ? { y: [0, -14, 0, -5, 0] } : side === 'left' ? { x: [0, 12, 0, 4, 0] } : { x: [0, -12, 0, -4, 0] };
  const tileless = theme === 'minimal' || theme === 'tinted';

  return (
    <div className={cn('relative flex shrink-0 items-center', vertical ? (side === 'left' ? 'flex-row' : 'flex-row-reverse') : 'flex-col')}>
      <AnimatePresence>
        {hover && showTip && (
          <motion.span initial={{ opacity: 0, scale: 0.9 }} animate={{ opacity: 1, scale: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.12 }}
            className={cn('pointer-events-none absolute z-10 whitespace-nowrap rounded-md border border-border bg-elevated px-2 py-1 text-xs font-medium text-text shadow-lg', tipPos)} role="presentation">{entry.label}</motion.span>
        )}
      </AnimatePresence>
      {vertical && <Indicator kind={cfg.indicator} active={entry.active} vertical />}
      <motion.button ref={ref} type="button" aria-label={entry.label} aria-current={entry.active ? 'page' : undefined}
        onMouseEnter={() => setHover(true)} onMouseLeave={() => setHover(false)} onFocus={() => setHover(true)} onBlur={() => setHover(false)}
        onClick={() => { entry.onSelect(); if (!minimal) bounce.start({ ...jump, transition: { duration: 0.6, ease: 'easeOut' } }); }}
        animate={bounce} style={{ width: size, height: size }} whileTap={{ scale: 0.92 }}
        className={cn('relative grid place-items-center rounded-[28%] outline-none focus-visible:ring-2 focus-visible:ring-[var(--ring)]', (minimal || tileless) && 'rounded-full transition-colors hover:bg-hover', (minimal || tileless) && entry.active && 'bg-hover')}>
        <NavIcon id={entry.id} icon={entry.icon} theme={theme} size={minimal && !tileless ? '82%' : '100%'} active={entry.active} color={entry.color} letter={entry.letter} className={theme === 'minimal' && !entry.active ? 'text-muted' : undefined} />
      </motion.button>
      {!vertical && <Indicator kind={cfg.indicator} active={entry.active} />}
      {showLabel && <span className="mt-0.5 max-w-[64px] truncate text-[10px] text-muted">{entry.label}</span>}
    </div>
  );
}

function Indicator({ kind, active, vertical }: { kind: DockSettings['indicator']; active?: boolean; vertical?: boolean }) {
  if (kind === 'none') return null;
  return <span aria-hidden className={cn('shrink-0 rounded-full transition-all duration-300', kind === 'dot' ? 'size-1' : vertical ? 'h-4 w-[3px]' : 'h-[3px] w-4', vertical ? 'mx-0.5' : 'mt-1', active ? (kind === 'line' ? 'bg-primary opacity-100' : 'bg-text opacity-80') : 'opacity-0')} />;
}

/* ---------------- Windows taskbar ---------------- */
function WindowsBar({ cfg, entries, vertical, side }: { cfg: DockSettings; entries: (Entry | 'divider')[]; vertical: boolean; side: Side }) {
  const btn = Math.max(40, Math.round(cfg.size * 0.9));
  const icon = Math.round(btn * 0.6);
  const thick = Math.max(48, btn + 10);
  const now = useNow(15_000);
  const tf = useSettings(s => s.timeFormat);
  const navigate = useNavigate();
  const items = entries.filter((e): e is Entry => e !== 'divider');
  const theme = cfg.iconTheme;
  const indicator = (active?: boolean) => {
    if (cfg.indicator === 'none') return null;
    const dot = cfg.indicator === 'dot';
    return <span aria-hidden className={cn('absolute rounded-full bg-primary transition-all duration-300',
      vertical ? cn('top-1/2 -translate-y-1/2', side === 'left' ? 'left-0.5' : 'right-0.5', dot ? 'size-1.5' : 'w-[3px]', !dot && (active ? 'h-4' : 'h-0')) : cn('bottom-0.5 left-1/2 -translate-x-1/2', dot ? 'size-1.5' : 'h-[3px]', !dot && (active ? 'w-4' : 'w-0')),
      !active && 'opacity-0')} />;
  };

  return (
    <nav aria-label="Dock" style={vertical ? { width: thick } : { height: thick }}
      className={cn('flex items-center gap-1 border-border bg-[color-mix(in_srgb,var(--card)_94%,transparent)] backdrop-blur-md',
        vertical ? 'h-full flex-col py-2' : 'w-full px-3',
        side === 'bottom' ? 'border-t' : side === 'left' ? 'border-r' : 'border-l')}>
      <div className={cn('flex min-h-0 min-w-0 flex-1 items-center gap-1', vertical && 'flex-col', cfg.align === 'center' ? 'justify-center' : 'justify-start')}>
        <WinButton label="Start" size={btn} onClick={openPalette}><Logo size={icon} /></WinButton>
        {items.map(e => (
          <WinButton key={e.id} label={e.label} size={btn} active={e.active} onClick={e.onSelect} indicator={indicator(e.active)}>
            <NavIcon id={e.id} icon={e.icon} theme={theme} size={icon} active={e.active} color={e.color} letter={e.letter} className={theme === 'minimal' && !e.active ? 'text-muted' : undefined} />
          </WinButton>
        ))}
      </div>
      {cfg.showClock && (
        <button type="button" onClick={() => navigate('/calendar')} aria-label={`${format(now, 'EEEE d MMMM')}, open calendar`}
          className={cn('shrink-0 rounded-md px-2 py-1 text-[11px] leading-tight text-text transition-colors hover:bg-hover', vertical ? 'text-center' : 'text-right')}>
          <span className="block tnum">{format(now, tf === '24h' ? 'HH:mm' : 'h:mm a')}</span>
          <span className="block text-muted tnum">{format(now, vertical ? 'd/M' : 'd-M-yyyy')}</span>
        </button>
      )}
    </nav>
  );
}

function WinButton({ label, size, active, onClick, indicator, children }: { label: string; size: number; active?: boolean; onClick: () => void; indicator?: React.ReactNode; children: React.ReactNode }) {
  return (
    <motion.button type="button" title={label} aria-label={label} aria-current={active ? 'page' : undefined} onClick={onClick} whileTap={{ scale: 0.9 }}
      style={{ width: size, height: size }}
      className={cn('relative grid shrink-0 place-items-center rounded-md outline-none transition-colors hover:bg-hover focus-visible:ring-2 focus-visible:ring-[var(--ring)]', active && 'bg-hover')}>
      {children}
      {indicator}
    </motion.button>
  );
}
