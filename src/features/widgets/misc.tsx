import { Link } from 'react-router-dom';
import { format, subDays, startOfMonth, isAfter } from 'date-fns';
import { Plus, Copy, AlarmClock, Flame, Wallet, ClipboardList } from 'lucide-react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { EmptyState, Switch, Progress } from '@/components/ui/misc';
import { Favicon } from '@/components/ui/favicon';
import { useBookmarks, useHabits, useFinance, useAlarms, useSnippets } from '@/stores/utilities';
import { usePlayer } from '@/features/music/player';
import { usePalette } from '@/features/music/color';
import { bestImage } from '@/features/music/spotify/hooks';
import { Artwork, ConnectSpotify, LikeButton, ProgressBar, TransportControls, DeviceLabel } from '@/features/music/components';
import { fmtTime, ymd } from '@/lib/date';
import { cn } from '@/lib/utils';
import type { WidgetProps } from './types';

/* Spotify player */
export function MusicWidget({ widget }: WidgetProps) {
  const p = usePlayer();
  const t = p.state?.track;
  const pal = usePalette(bestImage(t?.album.images, 300));
  if (!p.connected && p.provider === 'spotify') return <div className="grid h-full place-items-center"><ConnectSpotify compact /></div>;
  const big = widget.w >= 5;
  return (
    <div className="relative flex h-full items-center gap-4 overflow-hidden rounded-lg">
      <div className="pointer-events-none absolute -inset-4 opacity-40 transition-[background] duration-1000" style={{ background: `radial-gradient(circle at 15% 50%, ${pal.primary}, transparent 65%)` }} />
      {big && <Artwork images={t?.album.images} size={Math.min(110, widget.h * 34)} rounded="rounded-xl" className="relative shadow-lg" />}
      <div className="relative flex min-w-0 flex-1 flex-col gap-1.5">
        <div className="flex items-start justify-between gap-2">
          <div className="min-w-0"><p className="truncate font-semibold">{t?.name ?? 'Nothing playing'}</p><p className="truncate text-xs text-muted">{t?.artists.map(a => a.name).join(', ') ?? <Link to="/music" className="text-primary">Browse music</Link>}</p></div>
          <LikeButton uri={t?.uri} />
        </div>
        <TransportControls size={widget.w >= 4 ? 'md' : 'sm'} />
        <ProgressBar />
        {widget.h >= 4 && <DeviceLabel />}
      </div>
    </div>
  );
}

/* Bookmarks */
export function BookmarksWidget({ settings }: WidgetProps<{ category?: string }>) {
  const all = useBookmarks(s => s.bookmarks);
  const list = all.filter(b => (settings.category ? b.category === settings.category : b.favorite)).slice(0, 12);
  return (
    <div className="flex h-full flex-col">
      <div className="grid flex-1 grid-cols-[repeat(auto-fill,minmax(52px,1fr))] content-start gap-2">
        {list.map(b => (
          <a key={b.id} href={b.url} target="_blank" rel="noopener noreferrer" title={b.title} className="group flex flex-col items-center gap-1 rounded-lg p-1.5 hover:bg-hover">
            <span className="grid size-9 place-items-center rounded-lg bg-elevated text-lg"><Favicon url={b.url} title={b.title} icon={b.icon} /></span>
            <span className="w-full truncate text-center text-[10px] text-muted group-hover:text-text">{b.title}</span>
          </a>
        ))}
        <Link to="/apps/bookmarks" className="flex flex-col items-center gap-1 rounded-lg p-1.5 text-muted hover:bg-hover hover:text-text" aria-label="Manage bookmarks"><span className="grid size-9 place-items-center rounded-lg border border-dashed border-border"><Plus className="size-4" /></span><span className="text-[10px]">Add</span></Link>
      </div>
    </div>
  );
}

/* Habit tracker — last 7 days */
export function HabitsWidget() {
  const { habits, entries, toggle } = useHabits();
  const days = Array.from({ length: 7 }, (_, i) => subDays(new Date(), 6 - i));
  const active = habits.filter(h => !h.archived);
  if (!active.length) return <EmptyState icon={Flame} title="No habits yet" action={<Button size="xs" variant="secondary" asChild><Link to="/apps/habits"><Plus /> Create habit</Link></Button>} className="h-full py-2" />;
  return (
    <div className="flex h-full flex-col gap-2 overflow-y-auto">
      <div className="grid grid-cols-[minmax(0,1fr)_repeat(7,22px)] gap-1 text-center text-[10px] text-muted"><span />{days.map(d => <span key={d.toString()}>{format(d, 'EEEEE')}</span>)}</div>
      {active.map(h => (
        <div key={h.id} className="grid grid-cols-[minmax(0,1fr)_repeat(7,22px)] items-center gap-1">
          <span className="truncate text-[13px]">{h.icon} {h.name}</span>
          {days.map(d => {
            const k = ymd(d), on = entries.some(e => e.habitId === h.id && e.date === k);
            return <button key={k} onClick={() => toggle(h.id, k)} aria-pressed={on} aria-label={`${h.name} ${format(d, 'EEEE')}`} className={cn('mx-auto size-5 rounded-full border transition-[background-color,border-color,transform] duration-200 hover:scale-110 active:scale-90', on ? 'border-transparent' : 'border-border hover:border-muted')} style={on ? { background: h.color } : undefined} />;
          })}
        </div>
      ))}
    </div>
  );
}

/* Finance summary for this month */
export function FinanceWidget() {
  const { transactions, budgets, currency } = useFinance();
  const fmt = (n: number) => new Intl.NumberFormat(undefined, { style: 'currency', currency, maximumFractionDigits: 0 }).format(n);
  const month = transactions.filter(t => isAfter(new Date(t.date + 'T12:00'), subDays(startOfMonth(new Date()), 1)));
  const spent = month.filter(t => t.type === 'expense').reduce((a, t) => a + t.amount, 0);
  const income = month.filter(t => t.type === 'income').reduce((a, t) => a + t.amount, 0);
  const budget = budgets.reduce((a, b) => a + b.limit, 0);
  if (!transactions.length) return <EmptyState icon={Wallet} title="No transactions yet" action={<Button size="xs" variant="secondary" asChild><Link to="/apps/finance"><Plus /> Add one</Link></Button>} className="h-full py-2" />;
  return (
    <Link to="/apps/finance" className="flex h-full flex-col justify-between gap-2">
      <div className="grid grid-cols-2 gap-2">
        <div><p className="text-[11px] text-muted">Spent this month</p><p className="text-lg font-semibold tnum">{fmt(spent)}</p></div>
        <div><p className="text-[11px] text-muted">Income</p><p className="text-lg font-semibold text-success tnum">{fmt(income)}</p></div>
      </div>
      {budget > 0 && <div><div className="mb-1 flex justify-between text-[11px] text-muted"><span>Budget</span><span>{Math.round((spent / budget) * 100)}%</span></div><Progress value={(spent / budget) * 100} color={spent > budget ? 'var(--danger)' : undefined} /></div>}
    </Link>
  );
}

/* Alarms */
export function AlarmsWidget() {
  const { alarms, update } = useAlarms();
  if (!alarms.length) return <EmptyState icon={AlarmClock} title="No alarms" action={<Button size="xs" variant="secondary" asChild><Link to="/apps/alarms"><Plus /> New alarm</Link></Button>} className="h-full py-2" />;
  return (
    <ul className="flex h-full flex-col gap-1 overflow-y-auto">
      {alarms.map(a => <li key={a.id} className="flex items-center justify-between rounded-lg px-2 py-1 hover:bg-hover"><span><span className={cn('text-lg font-semibold tnum', !a.enabled && 'text-muted')}>{fmtTime(a.time)}</span> <span className="text-xs text-muted">{a.label}</span></span><Switch checked={a.enabled} onCheckedChange={v => update(a.id, { enabled: v })} aria-label={`Toggle ${a.label || 'alarm'}`} /></li>)}
    </ul>
  );
}

/* Clipboard snippets */
export function ClipboardWidget() {
  const snippets = useSnippets(s => s.snippets);
  if (!snippets.length) return <EmptyState icon={ClipboardList} title="No snippets" action={<Button size="xs" variant="secondary" asChild><Link to="/apps/clipboard"><Plus /> Save one</Link></Button>} className="h-full py-2" />;
  return (
    <ul className="flex h-full flex-col gap-1 overflow-y-auto">
      {snippets.slice(0, 8).map(s => (
        <li key={s.id} className="group flex items-center gap-2 rounded-lg px-2 py-1.5 hover:bg-hover">
          <span className="min-w-0 flex-1"><span className="block truncate text-[13px] font-medium">{s.title}</span><span className="block truncate text-[11px] text-muted">{s.content}</span></span>
          <Button variant="subtle" size="icon-xs" aria-label={`Copy ${s.title}`} onClick={() => navigator.clipboard.writeText(s.content).then(() => toast.success('Copied'), () => toast.error('Clipboard access denied'))}><Copy /></Button>
        </li>
      ))}
    </ul>
  );
}
