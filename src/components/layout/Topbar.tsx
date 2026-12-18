import { NavLink, useLocation, useNavigate } from 'react-router-dom';
import { motion } from 'framer-motion';
import { ChevronLeft, ChevronRight, Menu, Search, Plus, Sun, Moon, MonitorPause } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Kbd, Tooltip } from '@/components/ui/misc';
import { useSettings } from '@/stores/settings';
import { cn, modKey } from '@/lib/utils';
import { startStandby } from '@/features/standby/Standby';
import { NotificationCenter } from './NotificationCenter';
import { Logo } from './Logo';
import { NAV } from './nav';
import { NavIcon } from './navIcons';

export const openPalette = () => window.dispatchEvent(new CustomEvent('ds:palette'));
export const openCapture = (kind?: 'task' | 'note' | 'reminder') => window.dispatchEvent(new CustomEvent('ds:capture', { detail: kind }));

/**
 * The bar sizes itself from the space it really has (a container query), not the window width:
 * labels, the full search box and secondary buttons appear and disappear as room allows.
 */
export function Topbar({ onMenu, mobile, topNav, brand }: { onMenu: () => void; mobile: boolean; topNav?: boolean; brand?: boolean }) {
  const navigate = useNavigate();
  const { pathname } = useLocation();
  const theme = useSettings(s => s.theme);
  const set = useSettings(s => s.set);
  const name = useSettings(s => s.profileName);
  const emoji = useSettings(s => s.profileEmoji);
  const menuIcons = useSettings(s => s.menuIcons);
  const isLight = theme === 'light' || (theme === 'system' && matchMedia('(prefers-color-scheme: light)').matches);
  const initials = (name || 'You').split(/\s+/).map(x => x[0]).join('').slice(0, 2).toUpperCase();

  return (
    <header className="@container shrink-0">
      <div className={cn('flex h-16 items-center gap-2 px-4 md:px-7', topNav && 'md:px-5')}>
        {mobile ? (
          <>
            <Button variant="ghost" size="icon-sm" onClick={onMenu} aria-label="Open navigation"><Menu /></Button>
            <Logo size={26} />
          </>
        ) : topNav ? (
          <nav className="flex min-w-0 items-center gap-3" aria-label="Main">
            <NavLink to="/" aria-label="DAYSPACE home" className="flex shrink-0 items-center gap-2"><Logo size={30} /><span className="hidden text-[15px] font-bold tracking-wide @min-[1400px]:inline">DAYSPACE</span></NavLink>
            <div className="flex items-center gap-0.5 rounded-xl border border-border bg-[color-mix(in_srgb,var(--elevated)_70%,transparent)] p-1">
              {NAV.filter(n => n.to !== '/settings').map(n => {
                const active = n.to === '/' ? pathname === '/' : pathname.startsWith(n.to);
                return (
                  <Tooltip key={n.to} content={<span className="flex items-center gap-2">{n.label}<Kbd>Alt {n.key}</Kbd></span>}>
                    <NavLink to={n.to} end={n.to === '/'} aria-label={n.label} aria-current={active ? 'page' : undefined}
                      className={cn('relative flex h-8 items-center gap-2 rounded-lg px-2.5 text-[13px] font-medium transition-colors duration-200 @min-[1080px]:px-3', active ? 'text-text' : 'text-muted hover:text-text')}>
                      {active && <motion.span layoutId="top-nav-pill" className="absolute inset-0 rounded-lg border border-border bg-card shadow-sm" transition={{ type: 'spring', stiffness: 500, damping: 40 }} aria-hidden />}
                      {menuIcons === 'minimal' ? <n.icon className={cn('relative size-4 shrink-0', active && 'text-primary')} /> : <NavIcon id={n.to} icon={n.icon} theme={menuIcons} size={20} active={active} className="relative" />}
                      <span className="relative hidden whitespace-nowrap @min-[1080px]:inline">{n.label}</span>
                    </NavLink>
                  </Tooltip>
                );
              })}
            </div>
          </nav>
        ) : (
          <div className="flex items-center gap-1">
            {brand && <NavLink to="/" aria-label="DAYSPACE home" className="mr-2 flex shrink-0 items-center gap-2"><Logo size={30} /><span className="hidden text-[15px] font-bold tracking-wide @min-[900px]:inline">DAYSPACE</span></NavLink>}
            <span className="hidden items-center gap-1 @min-[640px]:flex">
            <Tooltip content="Back"><Button variant="subtle" size="icon-sm" onClick={() => navigate(-1)} aria-label="Back"><ChevronLeft /></Button></Tooltip>
            <Tooltip content="Forward"><Button variant="subtle" size="icon-sm" onClick={() => navigate(1)} aria-label="Forward"><ChevronRight /></Button></Tooltip>
            </span>
          </div>
        )}

        {/* search: a full box when there's room, otherwise an icon */}
        <div className="flex min-w-0 flex-1 justify-center">
          <button onClick={openPalette} aria-label="Search or run a command"
            className={cn('group h-9 w-full max-w-md items-center gap-2 rounded-lg border border-border bg-card px-3 text-sm text-muted transition-colors hover:border-[color-mix(in_srgb,var(--muted)_50%,transparent)] hover:text-text', topNav ? 'hidden @min-[880px]:flex' : 'flex')}>
            <Search className="size-4 shrink-0" />
            <span className="flex-1 truncate text-left"><span className="@min-[560px]:hidden">Search</span><span className="hidden @min-[560px]:inline">Search or press {modKey} + K</span></span>
            <span className="hidden gap-1 @min-[700px]:flex"><Kbd>{modKey}</Kbd><Kbd>K</Kbd></span>
          </button>
        </div>

        <div className="flex shrink-0 items-center gap-0.5">
          {topNav && <Tooltip content={`Search (${modKey} K)`}><Button variant="subtle" size="icon-sm" className="@min-[880px]:hidden" onClick={openPalette} aria-label="Search"><Search /></Button></Tooltip>}
          <Tooltip content="Quick capture (Q)"><Button variant="subtle" size="icon-sm" onClick={() => openCapture()} aria-label="Quick capture"><Plus /></Button></Tooltip>
          <Tooltip content="Standby"><Button variant="subtle" size="icon-sm" className="hidden @min-[480px]:inline-flex" onClick={startStandby} aria-label="Start standby"><MonitorPause /></Button></Tooltip>
          <NotificationCenter />
          <Tooltip content={isLight ? 'Dark mode' : 'Light mode'}>
            <Button variant="subtle" size="icon-sm" onClick={() => set({ theme: isLight ? 'dark' : 'light' })} aria-label="Toggle theme">
              <motion.span key={isLight ? 'moon' : 'sun'} initial={{ rotate: -90, opacity: 0, scale: 0.6 }} animate={{ rotate: 0, opacity: 1, scale: 1 }} transition={{ type: 'spring', stiffness: 400, damping: 22 }} className="grid place-items-center">{isLight ? <Moon /> : <Sun />}</motion.span>
            </Button>
          </Tooltip>
          {topNav && (
            <Tooltip content="Settings">
              <NavLink to="/settings" aria-label="Settings" className={cn('ml-1.5 grid size-8 shrink-0 place-items-center rounded-full bg-[color-mix(in_srgb,var(--primary)_20%,var(--elevated))] text-xs font-semibold ring-offset-2 ring-offset-bg transition-shadow hover:ring-2 hover:ring-primary/50', pathname.startsWith('/settings') && 'ring-2 ring-primary')}>{emoji || initials}</NavLink>
            </Tooltip>
          )}
        </div>
      </div>
    </header>
  );
}
