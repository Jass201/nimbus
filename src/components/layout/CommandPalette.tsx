import { startStandby } from '@/features/standby/Standby';
import { MusicPaletteResults } from '@/features/music/MusicPaletteResults';
import { MonitorPause, Palette } from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Command } from 'cmdk';
import * as D from '@radix-ui/react-dialog';
import { Plus, NotebookPen, CheckSquare, CalendarPlus, Sun, Moon, PanelLeft, Play, Pause, SkipForward, Target, LayoutDashboard, Search, ExternalLink, Zap } from 'lucide-react';
import { NAV } from './nav';
import { APPS } from '@/features/apps/registry';
import { useSettings } from '@/stores/settings';
import { useBookmarks, useTimers } from '@/stores/utilities';
import { useTasks } from '@/stores/tasks';
import { useNotes } from '@/stores/notes';
import { useCalendar } from '@/stores/calendar';
import { useDashboards } from '@/stores/dashboards';
import { usePlayer } from '@/features/music/player';
import { openCapture } from './Topbar';
import { fmtDate } from '@/lib/date';
import { Kbd } from '@/components/ui/misc';
import { Favicon } from '@/components/ui/favicon';

const groupCls = '[&_[cmdk-group-heading]]:px-3 [&_[cmdk-group-heading]]:pb-1 [&_[cmdk-group-heading]]:pt-3 [&_[cmdk-group-heading]]:text-[11px] [&_[cmdk-group-heading]]:font-medium [&_[cmdk-group-heading]]:text-muted';
const itemCls = 'flex cursor-pointer items-center gap-3 rounded-lg px-3 py-2 text-sm aria-selected:bg-hover data-[selected=true]:bg-hover [&>svg]:size-4 [&>svg]:text-muted';

export function CommandPalette() {
  const [open, setOpen] = useState(false);
  const [q, setQ] = useState('');
  const navigate = useNavigate();
  const settings = useSettings();
  const bookmarks = useBookmarks(s => s.bookmarks);
  const tasks = useTasks(s => s.tasks);
  const notes = useNotes(s => s.notes);
  const events = useCalendar(s => s.events);
  const { dashboards, setActive } = useDashboards();
  const player = usePlayer();
  const startPomo = useTimers(s => s.startPomo);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') { e.preventDefault(); setOpen(o => !o); }
      const typing = /INPUT|TEXTAREA|SELECT/.test((e.target as HTMLElement)?.tagName) || (e.target as HTMLElement)?.isContentEditable;
      if (!typing && !e.ctrlKey && !e.metaKey && !e.altKey && e.key.toLowerCase() === 'q') { e.preventDefault(); openCapture(); }
    };
    const onOpen = () => setOpen(true);
    addEventListener('keydown', onKey);
    addEventListener('ds:palette', onOpen);
    return () => { removeEventListener('keydown', onKey); removeEventListener('ds:palette', onOpen); };
  }, []);
  useEffect(() => { if (!open) setQ(''); }, [open]);

  const run = (fn: () => void) => { setOpen(false); setTimeout(fn, 10); };
  const query = q.trim().toLowerCase();
  const found = useMemo(() => query.length < 2 ? null : {
    tasks: tasks.filter(t => t.title.toLowerCase().includes(query)).slice(0, 5),
    notes: notes.filter(n => !n.deletedAt && (n.title.toLowerCase().includes(query) || n.preview.toLowerCase().includes(query))).slice(0, 5),
    events: events.filter(e => e.title.toLowerCase().includes(query)).slice(0, 5),
  }, [query, tasks, notes, events]);

  return (
    <D.Root open={open} onOpenChange={setOpen}>
      <D.Portal>
        <D.Overlay className="ds-overlay fixed inset-0 z-[60] bg-black/50" />
        <D.Content className="ds-dialog fixed left-1/2 top-[12vh] z-[61] w-[calc(100vw-24px)] max-w-xl -translate-x-1/2 overflow-hidden rounded-xl border border-border bg-card shadow-2xl shadow-black/50" aria-describedby={undefined}>
          <D.Title className="sr-only">Command palette</D.Title>
          <Command label="Command palette" loop>
            <div className="flex items-center gap-2 border-b border-border px-4">
              <Search className="size-4 text-muted" />
              <Command.Input value={q} onValueChange={setQ} autoFocus placeholder="Search pages, apps, notes, tasks, bookmarks…" className="h-12 flex-1 bg-transparent text-sm outline-none placeholder:text-muted" />
              <Kbd>Esc</Kbd>
            </div>
            <Command.List className="max-h-[60vh] overflow-y-auto p-2">
              <Command.Empty className="py-8 text-center text-sm text-muted">No results for “{q}”.</Command.Empty>

              <Command.Group heading="Create" className={groupCls}>
                <Command.Item className={itemCls} onSelect={() => run(() => openCapture('task'))}><CheckSquare /> New task</Command.Item>
                <Command.Item className={itemCls} onSelect={() => run(() => { const n = useNotes.getState().addNote(); navigate(`/notes?note=${n.id}`); })}><NotebookPen /> New note</Command.Item>
                <Command.Item className={itemCls} onSelect={() => run(() => { navigate('/calendar?new=1'); })}><CalendarPlus /> New event</Command.Item>
                <Command.Item className={itemCls} onSelect={() => run(() => openCapture('reminder'))}><Plus /> New reminder</Command.Item>
              </Command.Group>

              <Command.Group heading="Navigate" className={groupCls}>
                {NAV.map(n => <Command.Item key={n.to} className={itemCls} value={`go ${n.label}`} onSelect={() => run(() => navigate(n.to))}><n.icon /> {n.label}<span className="ml-auto"><Kbd>Alt {n.key}</Kbd></span></Command.Item>)}
                {dashboards.map(d => <Command.Item key={d.id} className={itemCls} value={`dashboard ${d.name}`} onSelect={() => run(() => { setActive(d.id); navigate('/'); })}><LayoutDashboard /> Dashboard: {d.name}</Command.Item>)}
              </Command.Group>

              <Command.Group heading="Applications" className={groupCls}>
                {APPS.map(a => <Command.Item key={a.id} className={itemCls} value={`app ${a.name} ${a.description}`} onSelect={() => run(() => navigate(`/apps/${a.id}`))}><a.icon /> {a.name}<span className="ml-auto truncate text-xs text-muted">{a.description}</span></Command.Item>)}
              </Command.Group>

              <Command.Group heading="Quick actions" className={groupCls}>
                <Command.Item className={itemCls} onSelect={() => run(() => settings.set({ theme: settings.theme === 'light' ? 'dark' : 'light' }))}>{settings.theme === 'light' ? <Moon /> : <Sun />} Toggle light / dark mode</Command.Item>
                <Command.Item className={itemCls} onSelect={() => run(() => settings.set({ sidebarCollapsed: !settings.sidebarCollapsed }))}><PanelLeft /> Toggle sidebar</Command.Item>
                <Command.Item className={itemCls} onSelect={() => run(() => { startPomo(); navigate('/apps/pomodoro'); })}><Target /> Start focus session</Command.Item>
                {player.connected && <>
                  <Command.Item className={itemCls} onSelect={() => run(() => player.togglePlay())}>{player.state?.isPlaying ? <Pause /> : <Play />} {player.state?.isPlaying ? 'Pause music' : 'Play music'}</Command.Item>
                  <Command.Item className={itemCls} onSelect={() => run(() => player.next())}><SkipForward /> Next track</Command.Item>
                </>}
                <Command.Item className={itemCls} onSelect={() => run(() => openCapture())}><Zap /> Quick capture</Command.Item>
                <Command.Item className={itemCls} value="standby screensaver clock" onSelect={() => run(() => setTimeout(startStandby, 150))}><MonitorPause /> Start standby</Command.Item>
                <Command.Item className={itemCls} value="change theme appearance" onSelect={() => run(() => navigate('/settings/appearance'))}><Palette /> Change theme</Command.Item>
              </Command.Group>

              <Command.Group heading="Bookmarks" className={groupCls}>
                {bookmarks.map(b => (
                  <Command.Item key={b.id} className={itemCls} value={`bookmark ${b.title} ${b.url} ${b.category}`} onSelect={() => run(() => window.open(b.url, '_blank', 'noopener'))}>
                    <span className="grid w-4 place-items-center [&_img]:size-4"><Favicon url={b.url} title={b.title} icon={b.icon} /></span> {b.title}
                    <ExternalLink className="ml-auto" />
                  </Command.Item>
                ))}
              </Command.Group>

              <MusicPaletteResults query={q.trim()} run={run} navigate={navigate} itemCls={itemCls} groupCls={groupCls} />
              {found && (
                <>
                  {found.tasks.length > 0 && <Command.Group heading="Tasks" className={groupCls}>{found.tasks.map(t => <Command.Item key={t.id} className={itemCls} value={`task ${t.title} ${t.id}`} onSelect={() => run(() => navigate(`/tasks/all?task=${t.id}`))}><CheckSquare /> {t.title}{t.dueDate && <span className="ml-auto text-xs text-muted">{fmtDate(t.dueDate, { relative: true })}</span>}</Command.Item>)}</Command.Group>}
                  {found.notes.length > 0 && <Command.Group heading="Notes" className={groupCls}>{found.notes.map(n => <Command.Item key={n.id} className={itemCls} value={`note ${n.title} ${n.preview} ${n.id}`} onSelect={() => run(() => navigate(`/notes?note=${n.id}`))}><NotebookPen /> {n.title || 'Untitled'}</Command.Item>)}</Command.Group>}
                  {found.events.length > 0 && <Command.Group heading="Events" className={groupCls}>{found.events.map(e => <Command.Item key={e.id} className={itemCls} value={`event ${e.title} ${e.id}`} onSelect={() => run(() => navigate(`/calendar?event=${e.id}`))}><CalendarPlus /> {e.title}<span className="ml-auto text-xs text-muted">{fmtDate(e.start)}</span></Command.Item>)}</Command.Group>}
                </>
              )}
            </Command.List>
          </Command>
        </D.Content>
      </D.Portal>
    </D.Root>
  );
}
