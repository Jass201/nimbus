import { useRef, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { AnimatePresence, motion, useMotionValue, useSpring, useTransform, useAnimationControls, type MotionValue } from 'framer-motion';
import { Search, MonitorPause, type LucideIcon } from 'lucide-react';
import { cn } from '@/lib/utils';
import { usePrefersReducedMotion } from '@/app/useTheme';
import { startStandby } from '@/features/standby/Standby';
import { NAV } from './nav';
import { openPalette } from './Topbar';

/* An Apple-style dock: colourful tiles that magnify under the pointer, bounce when opened,
   and show a dot under the section that's open. On touch screens it's a plain tab bar. */

const TILE: Record<string, [string, string]> = {
  '/': ['#8b7cf6', '#5b4bd6'],
  '/calendar': ['#ff6b6b', '#e0384f'],
  '/tasks': ['#4cd38a', '#1fa463'],
  '/notes': ['#ffc94d', '#f59e0b'],
  '/music': ['#ff5fa2', '#d6336c'],
  '/apps': ['#5aa9ff', '#2f6fe0'],
  '/settings': ['#a3a7b5', '#6b7080'],
  search: ['#7dd3fc', '#0ea5e9'],
  standby: ['#3b3f4d', '#1e2029'],
};

export const DOCK_SPACE = 92; // px reserved at the bottom of the page

interface ItemDef { id: string; label: string; icon: LucideIcon; active?: boolean; onSelect: () => void }

export function Dock({ compact }: { compact?: boolean }) {
  const navigate = useNavigate();
  const { pathname } = useLocation();
  const reduced = usePrefersReducedMotion();
  const mouseX = useMotionValue(Infinity);
  const magnify = !compact && !reduced;

  const sections: ItemDef[] = NAV.filter(n => n.to !== '/settings').map(n => ({
    id: n.to, label: n.label, icon: n.icon,
    active: n.to === '/' ? pathname === '/' : pathname.startsWith(n.to),
    onSelect: () => navigate(n.to),
  }));
  const settings = NAV.find(n => n.to === '/settings')!;
  const extras: ItemDef[] = [
    { id: 'search', label: 'Search', icon: Search, onSelect: openPalette },
    ...(compact ? [] : [{ id: 'standby', label: 'Standby', icon: MonitorPause, onSelect: () => setTimeout(startStandby, 120) }]),
    { id: '/settings', label: 'Settings', icon: settings.icon, active: pathname.startsWith('/settings'), onSelect: () => navigate('/settings') },
  ];

  return (
    <div className="pointer-events-none fixed inset-x-0 bottom-0 z-40 flex justify-center px-2 pb-3">
      <motion.nav
        aria-label="Dock"
        onMouseMove={e => magnify && mouseX.set(e.clientX)}
        onMouseLeave={() => mouseX.set(Infinity)}
        initial={{ y: 90, opacity: 0 }}
        animate={{ y: 0, opacity: 1 }}
        transition={{ type: 'spring', stiffness: 260, damping: 26, delay: 0.1 }}
        className={cn('pointer-events-auto flex h-[68px] items-end gap-1.5 overflow-visible rounded-[22px] border border-border bg-[color-mix(in_srgb,var(--card)_88%,transparent)] px-2.5 pb-2 pt-2 shadow-2xl shadow-black/40 backdrop-blur-md', compact && 'max-w-full gap-1 overflow-x-auto px-2')}
      >
        {sections.map(it => <DockItem key={it.id} item={it} mouseX={mouseX} magnify={magnify} compact={compact} />)}
        <span className="mx-1 mb-1 h-9 w-px shrink-0 self-center bg-border" aria-hidden />
        {extras.map(it => <DockItem key={it.id} item={it} mouseX={mouseX} magnify={magnify} compact={compact} />)}
      </motion.nav>
    </div>
  );
}

function DockItem({ item, mouseX, magnify, compact }: { item: ItemDef; mouseX: MotionValue<number>; magnify: boolean; compact?: boolean }) {
  const ref = useRef<HTMLButtonElement>(null);
  const base = compact ? 40 : 46;
  const distance = useTransform(mouseX, x => {
    const r = ref.current?.getBoundingClientRect();
    return r ? x - (r.left + r.width / 2) : Infinity;
  });
  const target = useTransform(distance, [-160, 0, 160], [base, magnify ? 74 : base, base]);
  const size = useSpring(target, { mass: 0.12, stiffness: 180, damping: 14 });
  const iconSize = useTransform(size, s => s * 0.46);
  const [hover, setHover] = useState(false);
  const bounce = useAnimationControls();
  const [from, to] = TILE[item.id] ?? ['#888', '#555'];

  return (
    <div className="relative flex shrink-0 flex-col items-center">
      <AnimatePresence>
        {hover && !compact && (
          <motion.span initial={{ opacity: 0, y: 6, x: '-50%' }} animate={{ opacity: 1, y: 0, x: '-50%' }} exit={{ opacity: 0, y: 4, x: '-50%' }} transition={{ duration: 0.14 }}
            className="pointer-events-none absolute -top-9 left-1/2 whitespace-nowrap rounded-md border border-border bg-elevated px-2 py-1 text-xs font-medium shadow-lg" role="presentation">
            {item.label}
          </motion.span>
        )}
      </AnimatePresence>
      <motion.button
        ref={ref}
        type="button"
        aria-label={item.label}
        aria-current={item.active ? 'page' : undefined}
        onMouseEnter={() => setHover(true)}
        onMouseLeave={() => setHover(false)}
        onFocus={() => setHover(true)}
        onBlur={() => setHover(false)}
        onClick={() => { item.onSelect(); bounce.start({ y: [0, -14, 0, -5, 0], transition: { duration: 0.6, ease: 'easeOut' } }); }}
        animate={bounce}
        style={{ width: size, height: size }}
        whileTap={{ scale: 0.92 }}
        className="relative grid place-items-center rounded-[28%] text-white shadow-[inset_0_1px_0_rgb(255_255_255/0.25),0_4px_12px_-4px_rgb(0_0_0/0.5)] outline-none focus-visible:ring-2 focus-visible:ring-[var(--ring)]"
      >
        <span className="absolute inset-0 -z-0 rounded-[28%]" style={{ background: `linear-gradient(160deg, ${from}, ${to})` }} aria-hidden />
        <motion.span className="relative grid place-items-center" style={{ width: iconSize, height: iconSize }}>
          <item.icon className="size-full drop-shadow-[0_1px_1px_rgb(0_0_0/0.25)]" strokeWidth={2.2} />
        </motion.span>
      </motion.button>
      <span className={cn('mt-1 size-1 rounded-full transition-opacity duration-300', item.active ? 'bg-text opacity-80' : 'opacity-0')} aria-hidden />
    </div>
  );
}
