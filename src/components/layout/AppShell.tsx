import { useEffect, useState } from 'react';
import { Outlet, useLocation, useNavigate } from 'react-router-dom';
import { AnimatePresence, motion } from 'framer-motion';
import { useSettings } from '@/stores/settings';
import { Sidebar } from './Sidebar';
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

function useIsNarrow(px: number) {
  const [n, setN] = useState(() => matchMedia(`(max-width:${px}px)`).matches);
  useEffect(() => { const mq = matchMedia(`(max-width:${px}px)`); const f = () => setN(mq.matches); mq.addEventListener('change', f); return () => mq.removeEventListener('change', f); }, [px]);
  return n;
}

export function AppShell() {
  const { sidebar, sidebarCollapsed } = useSettings();
  const mobile = useIsNarrow(767);
  const tablet = useIsNarrow(1100);
  const [drawer, setDrawer] = useState(false);
  const location = useLocation();
  const navigate = useNavigate();
  useScheduler();
  useSyncEngine();
  useBackups();

  const collapsed = sidebar === 'collapsed' ? true : sidebar === 'auto' ? tablet : sidebarCollapsed;
  // let fixed elements (mini player) know how wide the sidebar is
  useEffect(() => { document.documentElement.style.setProperty('--sb', mobile ? '0px' : collapsed ? '68px' : '232px'); }, [mobile, collapsed]);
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
      <div className="relative z-[1] flex h-full overflow-hidden">
        <a href="#main" className="sr-only focus:not-sr-only focus:absolute focus:left-3 focus:top-3 focus:z-50 focus:rounded-md focus:bg-primary focus:px-3 focus:py-2 focus:text-primary-fg">Skip to content</a>
        {!mobile && <Sidebar collapsed={collapsed} />}
        <AnimatePresence>
          {mobile && drawer && (
            <>
              <motion.div className="fixed inset-0 z-40 bg-black/50" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onClick={() => setDrawer(false)} />
              <motion.div className="fixed inset-y-0 left-0 z-50" initial={{ x: -280 }} animate={{ x: 0 }} exit={{ x: -280 }} transition={{ type: 'spring', stiffness: 400, damping: 40 }}>
                <Sidebar collapsed={false} mobile onNavigate={() => setDrawer(false)} />
              </motion.div>
            </>
          )}
        </AnimatePresence>
        <div className="flex min-w-0 flex-1 flex-col">
          <Topbar onMenu={() => setDrawer(true)} mobile={mobile} />
          <main id="main" className="min-h-0 flex-1 overflow-y-auto overflow-x-hidden px-4 pb-32 pt-2 md:px-7" tabIndex={-1}>
            <motion.div key={location.pathname.split('/')[1]} initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.35, ease: [0.16, 1, 0.3, 1] }} className="mx-auto h-full max-w-[1600px]">
              <Outlet />
            </motion.div>
          </main>
        </div>
        <MiniPlayer />
        <ExpandedPlayer />
        <CommandPalette />
        <QuickCapture />
      </div>
    </PlayerProvider>
  );
}
