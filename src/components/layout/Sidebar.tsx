import { useRef } from 'react';
import { NavLink, useNavigate } from 'react-router-dom';
import { ChevronsLeft, ChevronsRight, Plus, LayoutDashboard } from 'lucide-react';
import { motion } from 'framer-motion';
import { cn } from '@/lib/utils';
import { Tooltip } from '@/components/ui/misc';
import { useSettings } from '@/stores/settings';
import { useDashboards } from '@/stores/dashboards';
import { useSpotifyProfile } from '@/features/music/spotify/hooks';
import { NAV } from './nav';
import { Logo } from './Logo';

export function Sidebar({ collapsed, onNavigate, mobile }: { collapsed: boolean; onNavigate?: () => void; mobile?: boolean }) {
  const setSettings = useSettings(s => s.set);
  const name = useSettings(s => s.profileName);
  const emoji = useSettings(s => s.profileEmoji);
  const { dashboards, activeId, setActive } = useDashboards();
  const navigate = useNavigate();
  const profile = useSpotifyProfile();
  const navRef = useRef<HTMLElement>(null);

  // Arrow-key navigation between sidebar links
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

  return (
    <motion.aside
      initial={false}
      animate={{ width: collapsed ? 68 : 232 }}
      transition={{ type: 'spring', stiffness: 380, damping: 36 }}
      className={cn('flex h-full shrink-0 flex-col border-r border-border bg-sidebar', mobile && '!w-[260px]')}
      aria-label="Main navigation"
    >
      <div className={cn('flex h-16 items-center gap-2.5 px-4', collapsed && 'justify-center px-0')}>
        <Logo />
        {!collapsed && <span className="text-[15px] font-bold tracking-wide">DAYSPACE</span>}
      </div>

      <nav ref={navRef} onKeyDown={onKeyDown} className="flex flex-1 flex-col gap-0.5 overflow-y-auto px-3 pb-3">
        {NAV.filter(n => n.to !== '/settings').map(item => (
          <Tooltip key={item.to} content={item.label} side="right" disabled={!collapsed}>
            <NavLink to={item.to} end={item.to === '/'} data-nav onClick={onNavigate}
              className={({ isActive }) => cn('group relative flex h-10 items-center gap-3 rounded-lg px-3 text-[13.5px] font-medium text-muted transition-colors duration-200 hover:bg-hover hover:text-text',
                isActive && 'text-text', collapsed && 'justify-center px-0')}>
              {({ isActive }) => (<>
                {isActive && <motion.span layoutId={mobile ? 'nav-pill-m' : 'nav-pill'} className="absolute inset-0 rounded-lg bg-[color-mix(in_srgb,var(--primary)_16%,transparent)]" aria-hidden />}
                <item.icon className={cn('relative size-[18px] shrink-0 transition-[color,transform] duration-200 group-hover:scale-105', isActive && 'text-primary')} />
                {!collapsed && <span className="relative truncate">{item.label}</span>}
              </>)}
            </NavLink>
          </Tooltip>
        ))}

        <div className="my-3 h-px bg-border" />
        {!collapsed && (
          <div className="mb-1 flex items-center justify-between px-3">
            <span className="text-xs font-medium text-muted">Dashboards</span>
            <Tooltip content="New dashboard"><button className="rounded p-0.5 text-muted hover:bg-hover hover:text-text" aria-label="New dashboard"
              onClick={() => { navigate('/'); window.dispatchEvent(new CustomEvent('ds:new-dashboard')); onNavigate?.(); }}><Plus className="size-4" /></button></Tooltip>
          </div>
        )}
        {dashboards.map(d => (
          <Tooltip key={d.id} content={d.name} side="right" disabled={!collapsed}>
            <button data-nav onClick={() => { setActive(d.id); navigate('/'); onNavigate?.(); }}
              className={cn('flex h-9 items-center gap-3 rounded-lg px-3 text-[13px] text-muted transition-colors hover:bg-hover hover:text-text', d.id === activeId && 'text-text', collapsed && 'justify-center px-0')}>
              {collapsed ? <LayoutDashboard className="size-4" /> : <><span className={cn('size-1.5 rounded-full', d.id === activeId ? 'bg-primary' : 'bg-border')} /><span className="truncate">{d.name}</span></>}
            </button>
          </Tooltip>
        ))}

        <div className="mt-auto" />
        {(() => { const item = NAV[NAV.length - 1]; return (
          <Tooltip content={item.label} side="right" disabled={!collapsed}>
            <NavLink to={item.to} data-nav onClick={onNavigate}
              className={({ isActive }) => cn('flex h-10 items-center gap-3 rounded-lg px-3 text-[13.5px] font-medium text-muted hover:bg-hover hover:text-text', isActive && 'bg-[color-mix(in_srgb,var(--primary)_16%,transparent)] text-text', collapsed && 'justify-center px-0')}>
              <item.icon className="size-[18px] shrink-0" />{!collapsed && item.label}
            </NavLink>
          </Tooltip>
        ); })()}
      </nav>

      <div className={cn('flex items-center gap-2 border-t border-border p-3', collapsed && 'flex-col')}>
        <NavLink to="/settings/general" onClick={onNavigate} className={cn('flex min-w-0 flex-1 items-center gap-2.5 rounded-lg p-1.5 hover:bg-hover', collapsed && 'justify-center')} aria-label="Your profile">
          {profile.data?.images?.[0]?.url && !emoji
            ? <img src={profile.data.images[0].url} alt="" className="size-8 rounded-full object-cover" />
            : <span className="grid size-8 shrink-0 place-items-center rounded-full bg-elevated text-sm font-semibold">{emoji || initials}</span>}
          {!collapsed && (
            <span className="min-w-0">
              <span className="block truncate text-[13px] font-medium">{displayName}</span>
              <span className="block truncate text-[11px] text-muted">{profile.data ? (profile.data.product === 'premium' ? 'Spotify Premium' : 'Spotify connected') : 'Local profile'}</span>
            </span>
          )}
        </NavLink>
        {!mobile && (
          <Tooltip content={collapsed ? 'Expand sidebar' : 'Collapse sidebar'} side="right">
            <button onClick={() => setSettings({ sidebarCollapsed: !collapsed })} className="rounded-md p-1.5 text-muted hover:bg-hover hover:text-text" aria-label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}>
              {collapsed ? <ChevronsRight className="size-4" /> : <ChevronsLeft className="size-4" />}
            </button>
          </Tooltip>
        )}
      </div>
    </motion.aside>
  );
}
