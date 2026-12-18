import { useCallback, useEffect, useState } from 'react';
import { Outlet, useLocation, useNavigate } from 'react-router-dom';
import { AnimatePresence, motion } from 'framer-motion';
import { useSettings } from '@/stores/settings';
import { cn } from '@/lib/utils';
import { useEffectiveBackground } from '@/stores/themeOverride';
import { Sidebar, COLLAPSED_W, EXPANDED_W } from './Sidebar';
import { Topbar } from './Topbar';
import { CommandPalette } from './CommandPalette';
import { QuickCapture } from './QuickCapture';
import { MiniPlayer } from '@/features/music/MiniPlayer';
import { ExpandedPlayer } from '@/features/music/ExpandedPlayer';
import { PlayerProvider } from '@/features/music/player';
import { useScheduler } from '@/features/notifications/useScheduler';
import { useSyncEngine } from '@/services/sync';
import { useBackups } from '@/services/backup';
import { NAV } from './nav';
import { Standby, useIdleStandby } from '@/features/standby/Standby';
import { useDynamicColorSource } from '@/features/music/useDynamicColorSource';
import { YouTubeDock } from '@/features/music/youtube/Surface';
import { MusicAmbience } from '@/features/music/Ambience';

function useIsNarrow(px: number) {
  const [n, setN] = useState(() => matchMedia(`(max-width:${px}px)`).matches);
  useEffect(() => { const mq = matchMedia(`(max-width:${px}px)`); const f = () => setN(mq.matches); mq.addEventListener('change', f); return () => mq.removeEventListener('change', f); }, [px]);
  return n;
}

export function AppShell() {
  const { sidebar, sidebarCollapsed, navLayout, contentWidth } = useSettings();
  const background = useEffectiveBackground();
  const mobile = useIsNarrow(767);
  const tablet = useIsNarrow(1100);
  const [drawer, setDrawer] = useState(false);
  const location = useLocation();
  const navigate = useNavigate();
  useScheduler();
  useSyncEngine();
  useBackups();
  useIdleStandby();
  const topNav = navLayout === 'topbar' && !mobile;

  // In Auto mode a manual toggle holds until the window crosses the breakpoint again.
  const [autoOverride, setAutoOverride] = useState<boolean | null>(null);
  useEffect(() => setAutoOverride(null), [tablet, sidebar]);
  const collapsed = sidebar === 'collapsed' ? true : sidebar === 'auto' ? (autoOverride ?? tablet) : sidebarCollapsed;
  const toggleSidebar = useCallback(() => {
    const s = useSettings.getState();
    if (s.sidebar === 'auto') setAutoOverride(!collapsed);
    else s.set({ sidebar: 'expanded', sidebarCollapsed: !collapsed });
  }, [collapsed]);
  // Ctrl/⌘ + B toggles the sidebar; the command palette sends the same event
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => { if ((e.ctrlKey || e.metaKey) && !e.altKey && !e.shiftKey && e.key.toLowerCase() === 'b') { const el = e.target as HTMLElement; if (el.closest('.ProseMirror')) return; e.preventDefault(); toggleSidebar(); } };
    const onEvt = () => toggleSidebar();
    addEventListener('keydown', onKey); addEventListener('ds:toggle-sidebar', onEvt);
    return () => { removeEventListener('keydown', onKey); removeEventListener('ds:toggle-sidebar', onEvt); };
  }, [toggleSidebar]);
  // let fixed elements (mini player) know how wide the sidebar is
  useEffect(() => { document.documentElement.style.setProperty('--sb', mobile || topNav ? '0px' : `${collapsed ? COLLAPSED_W : EXPANDED_W}px`); }, [mobile, collapsed, topNav]);
  useEffect(() => setDrawer(false), [location.pathname]);

  // Alt+1…7 jumps between sections
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (!e.altKey || e.ctrlKey || e.metaKey) return;
      const item = NAV.find(n => n.key === e.key);
      if (item) { e.preventDefault(); navigate(item.to); }
    };
    addEventListener('keydown', onKey);
    return () => removeEventListener('keydown', onKey);
  }, [navigate]);

  return (
    <PlayerProvider>
      {background === 'aurora' && <div aria-hidden className="ds-aurora pointer-events-none fixed inset-0" />}
      <MusicAmbience />
      <div className="relative z-[1] flex h-full overflow-hidden">
        <a href="#main" className="sr-only focus:not-sr-only focus:absolute focus:left-3 focus:top-3 focus:z-50 focus:rounded-md focus:bg-primary focus:px-3 focus:py-2 focus:text-primary-fg">Skip to content</a>
        {!mobile && !topNav && <Sidebar collapsed={collapsed} onToggle={toggleSidebar} />}
        <AnimatePresence>
          {mobile && drawer && (
            <>
              <motion.div className="fixed inset-0 z-40 bg-black/50" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onClick={() => setDrawer(false)} />
              <motion.div className="fixed inset-y-0 left-0 z-50" initial={{ x: -290 }} animate={{ x: 0 }} exit={{ x: -290 }} transition={{ type: 'spring', stiffness: 400, damping: 40 }}>
                <Sidebar collapsed={false} mobile onNavigate={() => setDrawer(false)} />
              </motion.div>
            </>
          )}
        </AnimatePresence>
        <div className="flex min-w-0 flex-1 flex-col">
          <Topbar onMenu={() => setDrawer(true)} mobile={mobile} topNav={topNav} />
          <main id="main" className="min-h-0 flex-1 overflow-y-auto overflow-x-hidden px-4 pb-32 pt-2 md:px-7" tabIndex={-1}>
            <motion.div key={location.pathname.split('/')[1]} initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.35, ease: [0.16, 1, 0.3, 1] }} className={cn('mx-auto flex min-h-full flex-col', contentWidth === 'normal' ? 'max-w-[1200px]' : contentWidth === 'wide' ? 'max-w-[1600px]' : 'max-w-none')}>
              <Outlet />
            </motion.div>
          </main>
        </div>
        <MiniPlayer />
        <YouTubeDock />
        <ExpandedPlayer />
        <CommandPalette />
        <QuickCapture />
        <Standby />
        <DynamicColorSource />
      </div>
    </PlayerProvider>
  );
}

function DynamicColorSource() { useDynamicColorSource(); return null; }
