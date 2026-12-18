import { Search, MonitorPause, Plus, SunMoon, type LucideIcon } from 'lucide-react';
import { cn } from '@/lib/utils';
import { NAV } from './nav';

/** How navigation icons are drawn. */
export type IconTheme = 'colorful' | 'accent' | 'tinted' | 'mono' | 'minimal';

/** Signature colours per item, used by the colourful and tinted themes. */
export const ITEM_COLORS: Record<string, [string, string]> = {
  '/': ['#8b7cf6', '#5b4bd6'],
  '/calendar': ['#ff6b6b', '#e0384f'],
  '/tasks': ['#4cd38a', '#1fa463'],
  '/notes': ['#ffc94d', '#f59e0b'],
  '/music': ['#ff5fa2', '#d6336c'],
  '/apps': ['#5aa9ff', '#2f6fe0'],
  '/settings': ['#a3a7b5', '#6b7080'],
  search: ['#7dd3fc', '#0ea5e9'],
  standby: ['#5b6072', '#2a2d38'],
  capture: ['#fb923c', '#ea580c'],
  theme: ['#facc15', '#a16207'],
};

export interface NavItemDef { id: string; label: string; icon: LucideIcon; to?: string }

/** Everything that can go in the dock. 'divider' is a movable separator. */
export const DOCK_ITEMS: NavItemDef[] = [
  ...NAV.filter(n => n.to !== '/settings').map(n => ({ id: n.to, label: n.label, icon: n.icon, to: n.to })),
  { id: 'search', label: 'Search', icon: Search },
  { id: 'capture', label: 'Quick capture', icon: Plus },
  { id: 'standby', label: 'Standby', icon: MonitorPause },
  { id: 'theme', label: 'Light / dark', icon: SunMoon },
  { id: '/settings', label: 'Settings', icon: NAV.find(n => n.to === '/settings')!.icon, to: '/settings' },
];
export const DEFAULT_DOCK_ORDER = ['/', '/calendar', '/tasks', '/notes', '/music', '/apps', 'divider', 'search', 'standby', '/settings'];
export const dockItem = (id: string) => DOCK_ITEMS.find(i => i.id === id);

/**
 * An item's icon in the chosen theme. `size` is the tile size in px; for 'minimal' and 'tinted'
 * there is no tile and the glyph is drawn on its own.
 */
export function NavIcon({ id, icon: Icon, theme, size, active, color, letter, className }: { id: string; icon?: LucideIcon; theme: IconTheme; size: number | string; active?: boolean; color?: string; letter?: string; className?: string }) {
  const [from, to] = color ? [color, color] : ITEM_COLORS[id] ?? ['#8b8fa0', '#5d6170'];
  const glyph = letter
    ? <span className="text-[48cqh] font-bold leading-none">{letter}</span>
    : Icon && <Icon className="size-[46%]" strokeWidth={theme === 'minimal' || theme === 'tinted' ? 2 : 2.2} />;
  const box = { width: size, height: size } as React.CSSProperties;

  if (theme === 'minimal' || theme === 'tinted') {
    return (
      <span className={cn('relative grid shrink-0 place-items-center transition-colors [container-type:size]', theme === 'minimal' && (active ? 'text-primary' : 'text-current'), className)} style={{ ...box, color: theme === 'tinted' ? from : undefined }}>
        {Icon && !letter ? <Icon className="size-[62%]" strokeWidth={2} /> : glyph}
      </span>
    );
  }
  const bg = theme === 'colorful' ? `linear-gradient(160deg, ${from}, ${to})`
    : theme === 'accent' ? 'linear-gradient(160deg, color-mix(in srgb, var(--primary) 92%, white), color-mix(in srgb, var(--primary) 70%, var(--secondary)))'
    : 'linear-gradient(160deg, color-mix(in srgb, var(--elevated) 70%, var(--text) 8%), var(--elevated))';
  return (
    <span className={cn('relative grid shrink-0 place-items-center rounded-[28%] [container-type:size] shadow-[inset_0_1px_0_rgb(255_255_255/0.22),0_3px_10px_-4px_rgb(0_0_0/0.5)]', theme === 'mono' ? (active ? 'text-primary' : 'text-text') : theme === 'accent' ? 'text-primary-fg' : 'text-white', className)} style={{ ...box, background: bg }}>
      <span className="grid size-full place-items-center drop-shadow-[0_1px_1px_rgb(0_0_0/0.2)]">{glyph}</span>
    </span>
  );
}
