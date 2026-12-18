import { useEffect, useRef, useState } from 'react';
import { NavLink, useLocation, useNavigate } from 'react-router-dom';
import { PanelLeftClose, PanelLeftOpen, Plus } from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';
import { cn, isMac } from '@/lib/utils';
import { Tooltip, Kbd } from '@/components/ui/misc';
import { useSettings, ACCENTS } from '@/stores/settings';
import { useDashboards } from '@/stores/dashboards';
import { useSpotifyProfile } from '@/features/music/spotify/hooks';
import { NAV } from './nav';
import { Logo } from './Logo';
import { NavIcon } from './navIcons';

export const EXPANDED_W = 240;
export const COLLAPSED_W = 72;

/** A stable colour per dashboard: its own accent, or one picked from its id. */
export function dashboardColor(d: { id: string; look?: { accent?: string | null } }) {
  if (d.look?.accent) return d.look.accent;
  let h = 0; for (const c of d.id) h = (h * 31 + c.charCodeAt(0)) >>> 0;
  return ACCENTS[h % ACCENTS.length];
}

interface Props { collapsed: boolean; onToggle?: () => void; onNavigate?: () => void; mobile?: boolean }

/**
 * Main navigation. When collapsed it shows icons only; resting the pointer on it for a moment
 * slides it open over the page (without moving the page), and it closes again when you leave.
 */
export function Sidebar({ collapsed, onToggle, onNavigate, mobile }: Props) {
  const peekEnabled = useSettings(s => s.sidebarPeek);
  const [peek, setPeek] = useState(false);
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  const location = useLocation();
  useEffect(() => { setPeek(false); }, [location.pathname, collapsed]);

  const open = !collapsed || peek;
  const enter = () => { if (!collapsed || mobile || !peekEnabled) return; clearTimeout(timer.current); timer.current = setTimeout(() => setPeek(true), 280); };
  const leave = () => { clearTimeout(timer.current); if (peek) timer.current = setTimeout(() => setPeek(false), 180); };
  useEffect(() => () => clearTimeout(timer.current), []);

  if (mobile) return <aside aria-label="Main navigation" className="flex h-full w-[272px] flex-col border-r border-border bg-sidebar shadow-2xl"><SidebarBody open onNavigate={onNavigate} mobile /></aside>;

  return (
    // the outer box reserves space in the layout; the panel inside can grow over the page when peeking
    <motion.div className="relative z-40 h-full shrink-0" initial={false} animate={{ width: collapsed ? COLLAPSED_W : EXPANDED_W }} transition={{ type: 'spring', stiffness: 400, damping: 38 }}>
      <motion.aside
        aria-label="Main navigation"
        onMouseEnter={enter}
        onMouseLeave={leave}
        initial={false}
        animate={{ width: open ? EXPANDED_W : COLLAPSED_W }}
        transition={{ type: 'spring', stiffness: 420, damping: 38 }}
        className={cn('absolute inset-y-0 left-0 flex flex-col overflow-hidden border-r border-border bg-sidebar transition-shadow duration-300', peek && collapsed && 'shadow-2xl shadow-black/40')}
      >
        <SidebarBody open={open} onToggle={onToggle} onNavigate={onNavigate} collapsedPinned={collapsed} />
      </motion.aside>
    </motion.div>
  );
}

function SidebarBody({ open, onToggle, onNavigate, mobile, collapsedPinned }: { open: boolean; onToggle?: () => void; onNavigate?: () => void; mobile?: boolean; collapsedPinned?: boolean }) {
  const name = useSettings(s => s.profileName);
  const menuIcons = useSettings(s => s.menuIcons);
  const emoji = useSettings(s => s.profileEmoji);
  const { dashboards, activeId, setActive } = useDashboards();
  const navigate = useNavigate();
  const { pathname } = useLocation();
  const profile = useSpotifyProfile();
  const navRef = useRef<HTMLElement>(null);
  const onOverview = pathname === '/';

  // Arrow keys move between items
  const onKeyDown = (e: React.KeyboardEvent) => {
    if (e.key !== 'ArrowDown' && e.key !== 'ArrowUp') return;
    const links = [...(navRef.current?.querySelectorAll<HTMLElement>('[data-nav]') ?? [])];
    const i = links.indexOf(document.activeElement as HTMLElement);
    if (i < 0) return;
    e.preventDefault();
    links[(i + (e.key === 'ArrowDown' ? 1 : -1) + links.length) % links.length]?.focus();
  };

  const displayName = name || profile.data?.display_name || 'You';
  const initials = displayName.split(/\s+/).map(x => x[0]).join('').slice(0, 2).toUpperCase();
  const label = (text: string) => (
    <AnimatePresence initial={false}>
      {open && <motion.span key="l" className="relative min-w-0 flex-1 truncate text-left" initial={{ opacity: 0, x: -4 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, transition: { duration: 0.08 } }} transition={{ duration: 0.18, delay: 0.04 }}>{text}</motion.span>}
    </AnimatePresence>
  );
  const pillId = mobile ? 'nav-pill-m' : 'nav-pill';
  const itemCls = 'group relative flex h-9 shrink-0 items-center gap-3 rounded-lg px-[15px] text-[13.5px] font-medium text-muted outline-none transition-colors duration-200 hover:text-text focus-visible:ring-2 focus-visible:ring-[var(--ring)]';

  return (
    <>
      {/* brand + collapse */}
      <div className="flex h-16 shrink-0 items-center gap-2.5 px-5">
        <Logo size={32} />
        {open && <motion.span initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="truncate text-[15px] font-bold tracking-wide">DAYSPACE</motion.span>}
        {open && onToggle && (
          <Tooltip content={<span className="flex items-center gap-2">{collapsedPinned ? 'Keep open' : 'Collapse'} <Kbd>{isMac ? '⌘' : 'Ctrl'}</Kbd><Kbd>B</Kbd></span>} side="right">
            <button type="button" onClick={onToggle} aria-label={collapsedPinned ? 'Keep sidebar open' : 'Collapse sidebar'} className="ml-auto rounded-md p-1.5 text-muted transition-colors hover:bg-hover hover:text-text">
              {collapsedPinned ? <PanelLeftOpen className="size-4" /> : <PanelLeftClose className="size-4" />}
            </button>
          </Tooltip>
        )}
      </div>

      <nav ref={navRef} onKeyDown={onKeyDown} className="flex min-h-0 flex-1 flex-col gap-0.5 overflow-y-auto overflow-x-hidden px-3 pb-3" aria-label="Sections">
        {NAV.filter(n => n.to !== '/settings').map(item => {
          const isActive = item.to === '/' ? pathname === '/' : pathname.startsWith(item.to);
          return (
            <Tooltip key={item.to} content={<span className="flex items-center gap-2">{item.label}<Kbd>Alt {item.key}</Kbd></span>} side="right" disabled={open}>
              <NavLink to={item.to} end={item.to === '/'} data-nav onClick={onNavigate} aria-current={isActive ? 'page' : undefined} className={cn(itemCls, isActive ? 'text-text' : 'hover:bg-hover')}>
                {isActive && <motion.span layoutId={pillId} className="absolute inset-0 rounded-lg bg-[color-mix(in_srgb,var(--primary)_14%,transparent)]" transition={{ type: 'spring', stiffness: 500, damping: 40 }} aria-hidden>
                  <span className="absolute left-0 top-1/2 h-4 w-[3px] -translate-y-1/2 rounded-r-full bg-primary" />
                </motion.span>}
                {menuIcons === 'minimal' ? <item.icon className={cn('relative size-[18px] shrink-0 transition-[color,transform] duration-200 group-hover:scale-105', isActive && 'text-primary')} /> : <NavIcon id={item.to} icon={item.icon} theme={menuIcons} size={22} active={isActive} className="relative -mx-0.5 transition-transform duration-200 group-hover:scale-110" />}
                {label(item.label)}
                {open && <span className="relative hidden text-[10px] text-transparent transition-colors group-hover:text-muted lg:block" aria-hidden>Alt {item.key}</span>}
              </NavLink>
            </Tooltip>
          );
        })}

        {/* dashboards */}
        <div className={cn('mb-1 mt-5 flex h-5 shrink-0 items-center px-[15px]', !open && 'justify-center px-0')}>
          {open ? (
            <>
              <span className="text-[11px] font-semibold uppercase tracking-wider text-muted/80">Dashboards</span>
              <Tooltip content="New dashboard"><button type="button" className="ml-auto rounded p-0.5 text-muted hover:bg-hover hover:text-text" aria-label="New dashboard" onClick={() => { navigate('/'); window.dispatchEvent(new CustomEvent('ds:new-dashboard')); onNavigate?.(); }}><Plus className="size-3.5" /></button></Tooltip>
            </>
          ) : <span className="h-px w-6 bg-border" />}
        </div>
        {dashboards.map(d => {
          const active = onOverview && d.id === activeId;
          const color = dashboardColor(d);
          return (
            <Tooltip key={d.id} content={d.name} side="right" disabled={open}>
              <button type="button" data-nav aria-current={active ? 'page' : undefined} onClick={() => { setActive(d.id); navigate('/'); onNavigate?.(); }}
                className={cn(itemCls, 'h-8 text-[13px]', active ? 'text-text' : 'hover:bg-hover')}>
                {active && <motion.span layoutId={`${pillId}-dash`} className="absolute inset-0 rounded-lg bg-hover" aria-hidden />}
                <span className={cn('relative grid size-[18px] shrink-0 place-items-center rounded-[5px] text-[10px] font-bold transition-transform group-hover:scale-105', !active && 'opacity-80')} style={{ background: `color-mix(in srgb, ${color} 22%, transparent)`, color }}>{d.name.trim()[0]?.toUpperCase() ?? '•'}</span>
                {label(d.name)}
              </button>
            </Tooltip>
          );
        })}

        <div className="mt-auto" />
        {(() => { const item = NAV[NAV.length - 1]; const isActive = pathname.startsWith('/settings'); return (
          <Tooltip content={item.label} side="right" disabled={open}>
            <NavLink to={item.to} data-nav onClick={onNavigate} aria-current={isActive ? 'page' : undefined} className={cn(itemCls, 'mt-3', isActive ? 'text-text' : 'hover:bg-hover')}>
              {isActive && <motion.span layoutId={pillId} className="absolute inset-0 rounded-lg bg-[color-mix(in_srgb,var(--primary)_14%,transparent)]" aria-hidden><span className="absolute left-0 top-1/2 h-4 w-[3px] -translate-y-1/2 rounded-r-full bg-primary" /></motion.span>}
              {menuIcons === 'minimal' ? <item.icon className={cn('relative size-[18px] shrink-0 transition-transform duration-300 group-hover:rotate-45', isActive && 'text-primary')} /> : <NavIcon id={item.to} icon={item.icon} theme={menuIcons} size={22} active={isActive} className="relative -mx-0.5" />}
              {label(item.label)}
            </NavLink>
          </Tooltip>
        ); })()}
      </nav>

      {/* profile */}
      <div className="shrink-0 border-t border-border p-3">
        <NavLink to="/settings/general" onClick={onNavigate} className="flex items-center gap-2.5 rounded-lg p-1.5 transition-colors hover:bg-hover" aria-label="Your profile">
          {profile.data?.images?.[0]?.url && !emoji
            ? <img src={profile.data.images[0].url} alt="" className="size-8 shrink-0 rounded-full object-cover" />
            : <span className="grid size-8 shrink-0 place-items-center rounded-full bg-[color-mix(in_srgb,var(--primary)_20%,var(--elevated))] text-sm font-semibold">{emoji || initials}</span>}
          {open && (
            <motion.span className="min-w-0" initial={{ opacity: 0 }} animate={{ opacity: 1 }}>
              <span className="block truncate text-[13px] font-medium">{displayName}</span>
              <span className="block truncate text-[11px] text-muted">{profile.data ? (profile.data.product === 'premium' ? 'Spotify Premium' : 'Spotify connected') : 'Local profile'}</span>
            </motion.span>
          )}
        </NavLink>
        {!open && onToggle && (
          <Tooltip content={<span className="flex items-center gap-2">Expand <Kbd>{isMac ? '⌘' : 'Ctrl'}</Kbd><Kbd>B</Kbd></span>} side="right">
            <button type="button" onClick={onToggle} aria-label="Expand sidebar" className="mx-auto mt-1 grid size-8 place-items-center rounded-md text-muted hover:bg-hover hover:text-text"><PanelLeftOpen className="size-4" /></button>
          </Tooltip>
        )}
      </div>
    </>
  );
}
