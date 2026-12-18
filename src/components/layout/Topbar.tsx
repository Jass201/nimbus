import { NavLink, useLocation, useNavigate } from 'react-router-dom';
import { motion } from 'framer-motion';
import { NAV } from './nav';
import { startStandby } from '@/features/standby/Standby';
import { cn } from '@/lib/utils';
import { ChevronLeft, ChevronRight, Menu, Search, Plus, Sun, Moon, MonitorPause } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Kbd, Tooltip } from '@/components/ui/misc';
import { useSettings } from '@/stores/settings';
import { modKey } from '@/lib/utils';
import { NotificationCenter } from './NotificationCenter';
import { Logo } from './Logo';

const NAV_SETTINGS = NAV.find(n => n.to === '/settings')!.icon;

export const openPalette = () => window.dispatchEvent(new CustomEvent('ds:palette'));
export const openCapture = (kind?: 'task' | 'note' | 'reminder') => window.dispatchEvent(new CustomEvent('ds:capture', { detail: kind }));

export function Topbar({ onMenu, mobile, topNav }: { onMenu: () => void; mobile: boolean; topNav?: boolean }) {
  const navigate = useNavigate();
  const { pathname } = useLocation();
  const theme = useSettings(s => s.theme);
  const set = useSettings(s => s.set);
  const isLight = theme === 'light' || (theme === 'system' && matchMedia('(prefers-color-scheme: light)').matches);

  return (
    <header className="flex h-16 shrink-0 items-center gap-2 px-4 md:px-7">
      {mobile ? (
        <>
          <Button variant="ghost" size="icon-sm" onClick={onMenu} aria-label="Open navigation"><Menu /></Button>
          <Logo size={26} />
        </>
      ) : topNav ? (
        <nav className="flex min-w-0 items-center gap-1" aria-label="Main">
          <Logo size={26} />
          <div className="ml-3 flex items-center gap-0.5">
            {NAV.filter(n => n.to !== '/settings').map(n => {
              const active = n.to === '/' ? pathname === '/' : pathname.startsWith(n.to);
              return (
                <Tooltip key={n.to} content={n.label}>
                  <NavLink to={n.to} end={n.to === '/'} className={cn('relative flex h-9 items-center gap-2 rounded-lg px-3 text-[13px] font-medium transition-colors', active ? 'text-text' : 'text-muted hover:text-text')} aria-label={n.label}>
                    {active && <motion.span layoutId="top-nav-pill" className="absolute inset-0 rounded-lg bg-hover" aria-hidden />}
                    <n.icon className="relative size-4" /><span className="relative hidden xl:inline">{n.label}</span>
                  </NavLink>
                </Tooltip>
              );
            })}
          </div>
        </nav>
      ) : (
        <div className="flex items-center gap-1">
          <Tooltip content="Back"><Button variant="subtle" size="icon-sm" onClick={() => navigate(-1)} aria-label="Back"><ChevronLeft /></Button></Tooltip>
          <Tooltip content="Forward"><Button variant="subtle" size="icon-sm" onClick={() => navigate(1)} aria-label="Forward"><ChevronRight /></Button></Tooltip>
        </div>
      )}

      <button onClick={openPalette} className="mx-auto flex h-9 w-full max-w-md items-center gap-2 rounded-lg border border-border bg-card px-3 text-sm text-muted transition-colors hover:border-[color-mix(in_srgb,var(--muted)_50%,transparent)]" aria-label="Search or run a command">
        <Search className="size-4 shrink-0" /><span className="flex-1 truncate text-left"><span className="sm:hidden">Search</span><span className="hidden sm:inline">Search or press {modKey} + K</span></span>
        <span className="hidden sm:flex gap-1"><Kbd>{modKey}</Kbd><Kbd>K</Kbd></span>
      </button>

      <div className="flex items-center gap-1">
        <Tooltip content="Quick capture (Q)"><Button variant="subtle" size="icon-sm" onClick={() => openCapture()} aria-label="Quick capture"><Plus /></Button></Tooltip>
        <Tooltip content="Standby"><Button variant="subtle" size="icon-sm" onClick={startStandby} aria-label="Start standby"><MonitorPause /></Button></Tooltip>
        <NotificationCenter />
        <Tooltip content={isLight ? 'Dark mode' : 'Light mode'}>
          <Button variant="subtle" size="icon-sm" onClick={() => set({ theme: isLight ? 'dark' : 'light' })} aria-label="Toggle theme">{isLight ? <Moon /> : <Sun />}</Button>
        </Tooltip>
        {topNav && <Tooltip content="Settings"><Button variant="subtle" size="icon-sm" onClick={() => navigate('/settings')} aria-label="Settings" className={cn(pathname.startsWith('/settings') && 'text-text bg-hover')}><NAV_SETTINGS className="size-4" /></Button></Tooltip>}
      </div>
    </header>
  );
}
