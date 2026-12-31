import { useCallback, useEffect, useRef, useState } from 'react';
import { useLocation, useNavigate, useOutlet } from 'react-router-dom';
import { AnimatePresence, motion } from 'framer-motion';
import { useSettings, useDockSettings } from '@/stores/settings';
import { cn } from '@/lib/utils';
import { useEffectiveBackground } from '@/stores/themeOverride';
import { BackgroundHover } from './BackgroundHover';
import { Sidebar, COLLAPSED_W, EXPANDED_W } from './Sidebar';
import { Dock, dockSpace } from './Dock';
import { usePrefersReducedMotion } from '@/app/useTheme';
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

const SECTION_ORDER = ['', 'calendar', 'tasks', 'notes', 'music', 'apps', 'settings'];
const PAGE_VARIANTS = {
  panorama: {
    enter: (d: number) => ({ x: d * 96, opacity: 0 }),
    center: { x: 0, opacity: 1 },
    exit: (d: number) => ({ x: d * -96, opacity: 0 }),
  },
  fade: { enter: { opacity: 0, y: 10 }, center: { opacity: 1, y: 0 }, exit: { opacity: 0, transition: { duration: 0.12 } } },
  none: { enter: { opacity: 1 }, center: { opacity: 1 }, exit: { opacity: 0, transition: { duration: 0 } } },
} as const;

export function AppShell() {
  const { sidebar, sidebarCollapsed, navLayout, contentWidth, pageTransition } = useSettings();
  const dockCfg = useDockSettings();
  const outlet = useOutlet();
  const reduced = usePrefersReducedMotion();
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
  const dock = navLayout === 'dock';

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
  useEffect(() => { document.documentElement.style.setProperty('--sb', mobile || topNav || dock ? '0px' : `${collapsed ? COLLAPSED_W : EXPANDED_W}px`); const sp = dock ? dockSpace(dockCfg, mobile) : { b: 0, l: 0, r: 0 }; const st = document.documentElement.style; st.setProperty('--dock', `${sp.b}px`); st.setProperty('--dock-l', `${sp.l}px`); st.setProperty('--dock-r', `${sp.r}px`); }, [mobile, collapsed, topNav, dock, dockCfg.style, dockCfg.position, dockCfg.autoHide, dockCfg.size, dockCfg.labels]);
  useEffect(() => setDrawer(false), [location.pathname]);

  // Panorama: pages slide in from the side you're moving towards (by position in the menu)
  const section = location.pathname.split('/')[1];
  // a new page starts at the top instead of keeping the previous page's scroll position
  useEffect(() => { document.getElementById('main')?.scrollTo({ top: 0 }); }, [section]);
  const idx = SECTION_ORDER.indexOf(section);
  const prevIdx = useRef(idx);
  const dirRef = useRef(1);
  const navigated = useRef(false); // no slide on the first page you open, only when switching
  if (prevIdx.current !== idx) { dirRef.current = idx >= prevIdx.current ? 1 : -1; prevIdx.current = idx; navigated.current = true; }
  const dir = dirRef.current;
  const mode = reduced ? 'fade' : pageTransition;
  // the background drifts a little too, slower than the page, for depth
  const firstRender = useRef(true);
  useEffect(() => {
    if (firstRender.current) { firstRender.current = false; return; }
    if (mode !== 'panorama') return;
    const ease = 'cubic-bezier(0.16, 1, 0.3, 1)';
    document.querySelectorAll<HTMLElement>('.ds-aurora, .ds-ambience, .ds-bg-live').forEach(el => el.animate([{ transform: `translateX(${dir * 40}px) scale(1.05)` }, { transform: 'none' }], { duration: 1100, easing: ease }));
    const body = document.body;
    const cs = getComputedStyle(body);
    if (cs.backgroundImage && cs.backgroundImage !== 'none') {
      const img = body.classList.contains('has-bg-image');
      body.animate([{ backgroundPosition: img ? `calc(50% + ${dir * 48}px) 50%` : `${dir * 36}px 0px` }, { backgroundPosition: img ? '50% 50%' : '0px 0px' }], { duration: 1100, easing: ease });
    }
  }, [idx]); // eslint-disable-line react-hooks/exhaustive-deps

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
      {background === 'aurora' && <div aria-hidden data-parallax="1.4" className="ds-aurora pointer-events-none fixed inset-0" />}
      {background === 'image' && <><div aria-hidden data-parallax="1" className="ds-bg-live pointer-events-none fixed -inset-[30px]" /><div aria-hidden className="ds-bg-dim pointer-events-none fixed inset-0" /></>}
      <MusicAmbience />
      <BackgroundHover kind={background} image={background === 'image' ? 'var(--app-bg-image)' : undefined} />
      <div className="relative z-[1] flex h-full overflow-hidden">
        <a href="#main" className="sr-only focus:not-sr-only focus:absolute focus:left-3 focus:top-3 focus:z-50 focus:rounded-md focus:bg-primary focus:px-3 focus:py-2 focus:text-primary-fg">Skip to content</a>
        {!mobile && !topNav && !dock && <Sidebar collapsed={collapsed} onToggle={toggleSidebar} />}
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
        <div className="flex min-w-0 flex-1 flex-col" style={{ paddingLeft: 'var(--dock-l, 0px)', paddingRight: 'var(--dock-r, 0px)' }}>
          <Topbar onMenu={() => setDrawer(true)} mobile={mobile} topNav={topNav} brand={dock} />
          <main id="main" className="relative min-h-0 flex-1 overflow-y-auto overflow-x-hidden px-4 pt-2 md:px-7" style={{ paddingBottom: 'calc(8rem + var(--dock, 0px))' }} tabIndex={-1}>
            <AnimatePresence mode={mode === 'panorama' ? 'popLayout' : 'sync'} initial={false} custom={dir}>
              <motion.div key={section} custom={dir} variants={PAGE_VARIANTS[mode]} initial="enter" animate="center" exit="exit"
                transition={mode === 'panorama' ? { x: { type: 'spring', stiffness: 260, damping: 32 }, opacity: { duration: 0.3 } } : { duration: 0.35, ease: [0.16, 1, 0.3, 1] }}
                className={cn('mx-auto flex w-full min-h-full flex-col', mode === 'panorama' && navigated.current && 'ds-pan', contentWidth === 'normal' ? 'max-w-[1200px]' : contentWidth === 'wide' ? 'max-w-[1600px]' : 'max-w-none')}
                style={{ '--dir': dir } as React.CSSProperties}>
                {outlet}
              </motion.div>
            </AnimatePresence>
          </main>
        </div>
        <MiniPlayer />
        {dock && <Dock compact={mobile} />}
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
