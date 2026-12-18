import { useNavigate } from 'react-router-dom';
import { ChevronLeft, ChevronRight, Menu, Search, Plus, Sun, Moon } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Kbd, Tooltip } from '@/components/ui/misc';
import { useSettings } from '@/stores/settings';
import { modKey } from '@/lib/utils';
import { NotificationCenter } from './NotificationCenter';
import { Logo } from './Logo';

export const openPalette = () => window.dispatchEvent(new CustomEvent('ds:palette'));
export const openCapture = (kind?: 'task' | 'note' | 'reminder') => window.dispatchEvent(new CustomEvent('ds:capture', { detail: kind }));

export function Topbar({ onMenu, mobile }: { onMenu: () => void; mobile: boolean }) {
  const navigate = useNavigate();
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
        <NotificationCenter />
        <Tooltip content={isLight ? 'Dark mode' : 'Light mode'}>
          <Button variant="subtle" size="icon-sm" onClick={() => set({ theme: isLight ? 'dark' : 'light' })} aria-label="Toggle theme">{isLight ? <Moon /> : <Sun />}</Button>
        </Tooltip>
      </div>
    </header>
  );
}
