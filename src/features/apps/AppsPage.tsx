import { lazy, Suspense } from 'react';
import { Link, useParams } from 'react-router-dom';
import { ArrowLeft } from 'lucide-react';
import { PageHeader, PageLoader } from '@/components/layout/Page';
import { Button } from '@/components/ui/button';
import { ErrorBoundary } from '@/components/layout/ErrorBoundary';
import { APPS, type AppId } from './registry';

const VIEWS: Record<AppId, React.LazyExoticComponent<React.ComponentType>> = {
  weather: lazy(() => import('./WeatherApp')),
  clock: lazy(() => import('./time').then(m => ({ default: m.ClockApp }))),
  alarms: lazy(() => import('./time').then(m => ({ default: m.AlarmsApp }))),
  timer: lazy(() => import('./time').then(m => ({ default: m.TimerApp }))),
  pomodoro: lazy(() => import('./time').then(m => ({ default: m.PomodoroApp }))),
  calculator: lazy(() => import('./CalculatorApp')),
  bookmarks: lazy(() => import('./collections').then(m => ({ default: m.BookmarksApp }))),
  clipboard: lazy(() => import('./collections').then(m => ({ default: m.ClipboardApp }))),
  habits: lazy(() => import('./collections').then(m => ({ default: m.HabitsApp }))),
  finance: lazy(() => import('./FinanceApp')),
};

export default function AppsPage() {
  const { appId } = useParams();
  const app = APPS.find(a => a.id === appId);
  if (!app) {
    return (
      <div>
        <PageHeader title="Applications" subtitle="Everyday utilities, all working together." />
        <div className="ds-stagger grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
          {APPS.map(a => (
            <Link key={a.id} to={`/apps/${a.id}`} className="ds-card group flex flex-col gap-3 rounded-xl border border-border bg-card p-4 transition-[border-color,transform,box-shadow] duration-300 hover:-translate-y-1 hover:border-[color-mix(in_srgb,var(--primary)_45%,transparent)] hover:shadow-lg hover:shadow-black/10">
              <span className="grid size-11 place-items-center rounded-xl transition-transform group-hover:scale-105" style={{ background: `color-mix(in srgb, ${a.color} 18%, transparent)`, color: a.color }}><a.icon className="size-5" /></span>
              <span><span className="block text-sm font-semibold">{a.name}</span><span className="block text-xs text-muted">{a.description}</span></span>
            </Link>
          ))}
        </div>
      </div>
    );
  }
  const View = VIEWS[app.id];
  return (
    <div>
      <PageHeader title={<span className="flex items-center gap-3"><Button variant="subtle" size="icon-sm" asChild aria-label="All applications"><Link to="/apps"><ArrowLeft /></Link></Button><span className="grid size-9 place-items-center rounded-lg" style={{ background: `color-mix(in srgb, ${app.color} 18%, transparent)`, color: app.color }}><app.icon className="size-5" /></span>{app.name}</span>} subtitle={app.description} />
      <ErrorBoundary><Suspense fallback={<PageLoader />}><View /></Suspense></ErrorBoundary>
    </div>
  );
}
