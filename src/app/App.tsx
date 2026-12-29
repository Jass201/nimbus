import { lazy, Suspense } from 'react';
import { HashRouter, Navigate, Route, Routes } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { Toaster } from 'sonner';
import { CustomCursor } from '@/components/layout/CustomCursor';
import { useSettings, useDockSettings } from '@/stores/settings';
import { MotionConfig } from 'framer-motion';
import { TooltipProvider } from '@/components/ui/misc';
import { AppShell } from '@/components/layout/AppShell';
import { ErrorBoundary } from '@/components/layout/ErrorBoundary';
import { PageLoader } from '@/components/layout/Page';
import { useThemeEffect, usePrefersReducedMotion } from './useTheme';

const Overview = lazy(() => import('@/features/dashboard/OverviewPage'));
const CalendarPage = lazy(() => import('@/features/calendar/CalendarPage'));
const TasksPage = lazy(() => import('@/features/tasks/TasksPage'));
const NotesPage = lazy(() => import('@/features/notes/NotesPage'));
const MusicPage = lazy(() => import('@/features/music/MusicPage'));
const AppsPage = lazy(() => import('@/features/apps/AppsPage'));
const SettingsPage = lazy(() => import('@/features/settings/SettingsPage'));

const queryClient = new QueryClient({
  defaultOptions: { queries: { staleTime: 60_000, refetchOnWindowFocus: false, retry: (n, err) => n < 2 && !(err as { status?: number })?.status?.toString().startsWith('4') } },
});

export function App() {
  useThemeEffect();
  const reduced = usePrefersReducedMotion();
  const navLayout = useSettings(s => s.navLayout);
  const dockCfg = useDockSettings();
  const toastOffset = navLayout === 'dock' && dockCfg.position === 'bottom' && !dockCfg.autoHide ? 188 : 96;
  return (
    <MotionConfig reducedMotion={reduced ? 'always' : 'never'} transition={{ type: 'spring', stiffness: 520, damping: 42 }}>
    <QueryClientProvider client={queryClient}>
      <TooltipProvider delayDuration={300}>
        <HashRouter>
          <Routes>
            <Route element={<AppShell />}>
              <Route index element={<Lazy><Overview /></Lazy>} />
              <Route path="calendar" element={<Lazy><CalendarPage /></Lazy>} />
              <Route path="tasks/:section?" element={<Lazy><TasksPage /></Lazy>} />
              <Route path="notes" element={<Lazy><NotesPage /></Lazy>} />
              <Route path="music/*" element={<Lazy><MusicPage /></Lazy>} />
              <Route path="apps/:appId?" element={<Lazy><AppsPage /></Lazy>} />
              <Route path="settings/:section?" element={<Lazy><SettingsPage /></Lazy>} />
              <Route path="*" element={<Navigate to="/" replace />} />
            </Route>
          </Routes>
        </HashRouter>
        <CustomCursor />
      <Toaster theme="dark" position="bottom-right" offset={toastOffset} toastOptions={{ style: { background: 'var(--elevated)', border: '1px solid var(--border)', color: 'var(--text)' } }} />
      </TooltipProvider>
    </QueryClientProvider>
    </MotionConfig>
  );
}

function Lazy({ children }: { children: React.ReactNode }) {
  return <ErrorBoundary><Suspense fallback={<PageLoader />}>{children}</Suspense></ErrorBoundary>;
}
