import { useMemo, useState, useEffect, useRef } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { addDays, addMonths, eachDayOfInterval, endOfMonth, endOfWeek, format, isSameDay, isSameMonth, startOfDay, startOfMonth, startOfWeek, subMonths } from 'date-fns';
import { ChevronLeft, ChevronRight, Plus, CalendarX2, CheckCircle2, ExternalLink, FilePlus2 } from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';
import { Button } from '@/components/ui/button';
import { Checkbox, EmptyState, Progress } from '@/components/ui/misc';
import { useCalendar, eventColor } from '@/stores/calendar';
import { useTasks } from '@/stores/tasks';
import { useNotes } from '@/stores/notes';
import { useSettings } from '@/stores/settings';
import { occurrencesBetween } from '@/features/calendar/recurrence';
import { fmtTime, todayYmd, fmtDate } from '@/lib/date';
import { cn, debounce } from '@/lib/utils';
import type { WidgetProps } from './types';

/* Mini month calendar */
export function CalendarWidget() {
  const [month, setMonth] = useState(() => startOfMonth(new Date()));
  const weekStart = useSettings(s => s.weekStart);
  const events = useCalendar(s => s.events);
  const navigate = useNavigate();
  const days = eachDayOfInterval({ start: startOfWeek(month, { weekStartsOn: weekStart }), end: endOfWeek(endOfMonth(month), { weekStartsOn: weekStart }) });
  const busy = useMemo(() => {
    const set = new Set<string>();
    occurrencesBetween(events, days[0], addDays(days[days.length - 1], 1)).forEach(o => set.add(format(o.start, 'yyyy-MM-dd')));
    return set;
  }, [events, month]); // eslint-disable-line react-hooks/exhaustive-deps
  return (
    <div className="flex h-full flex-col">
      <div className="mb-1 flex items-center justify-between">
        <span className="text-sm font-medium">{format(month, 'MMMM yyyy')}</span>
        <div className="flex"><Button variant="subtle" size="icon-xs" onClick={() => setMonth(subMonths(month, 1))} aria-label="Previous month"><ChevronLeft /></Button><Button variant="subtle" size="icon-xs" onClick={() => setMonth(addMonths(month, 1))} aria-label="Next month"><ChevronRight /></Button></div>
      </div>
      <div className="grid flex-1 grid-cols-7 content-start gap-y-0.5 text-center text-xs">
        {days.slice(0, 7).map(d => <span key={d.toString()} className="py-1 text-[10px] font-medium uppercase text-muted">{format(d, 'EEEEE')}</span>)}
        {days.map(d => {
          const k = format(d, 'yyyy-MM-dd'), today = isSameDay(d, new Date());
          return (
            <button key={k} onClick={() => navigate(`/calendar?date=${k}&view=day`)} className={cn('relative mx-auto grid size-7 place-items-center rounded-full tnum hover:bg-hover', !isSameMonth(d, month) && 'text-muted/50', today && 'bg-primary font-semibold text-primary-fg hover:bg-primary')} aria-label={format(d, 'PPPP')}>
              {format(d, 'd')}{busy.has(k) && !today && <span className="absolute bottom-0.5 size-1 rounded-full bg-primary" />}
            </button>
          );
        })}
      </div>
    </div>
  );
}

/* Today's schedule / upcoming events */
export function UpcomingWidget({ settings }: WidgetProps<{ days?: string }>) {
  const events = useCalendar(s => s.events);
  const cats = useCalendar(s => s.categories);
  const n = Number(settings.days ?? 1);
  const list = useMemo(() => {
    const now = new Date();
    return occurrencesBetween(events, startOfDay(now), addDays(startOfDay(now), n)).filter(o => o.end >= now || o.event.allDay);
  }, [events, n]);
  if (!list.length) return <EmptyState icon={CalendarX2} title={n === 1 ? 'Nothing else today' : 'Nothing coming up'} action={<Button size="xs" variant="secondary" asChild><Link to="/calendar?new=1"><Plus /> Add event</Link></Button>} className="h-full py-2" />;
  return (
    <ul className="ds-stagger flex h-full flex-col overflow-y-auto">
      {list.map(o => (
        <li key={o.event.id + o.start.toISOString()}>
          <Link to={`/calendar?event=${o.event.id}`} className="flex items-center gap-3 border-b border-border py-2 text-[13px] last:border-0 hover:bg-hover">
            <span className="w-14 shrink-0 text-muted tnum">{o.event.allDay ? 'All day' : fmtTime(o.start)}</span>
            <span className="size-2 shrink-0 rounded-full" style={{ background: eventColor(o.event, cats) }} />
            <span className="min-w-0 flex-1 truncate">{o.event.title}</span>
            {n > 1 && <span className="text-[11px] text-muted">{fmtDate(o.start, { relative: true })}</span>}
          </Link>
        </li>
      ))}
    </ul>
  );
}

/* Today's tasks */
export function TasksWidget({ settings }: WidgetProps<{ scope?: string; hideDone?: boolean }>) {
  const { tasks, addTask, toggleTask } = useTasks();
  const [title, setTitle] = useState('');
  const today = todayYmd();
  const scope = settings.scope ?? 'today';
  const shown = tasks.filter(t => scope === 'all' ? true : scope === 'inbox' ? t.listId === null : t.dueDate !== null && t.dueDate <= today).filter(t => !settings.hideDone || t.status !== 'done' || t.completedAt?.startsWith(today))
    .sort((a, b) => (a.status === 'done' ? 1 : 0) - (b.status === 'done' ? 1 : 0) || a.order - b.order);
  const done = shown.filter(t => t.status === 'done').length;
  return (
    <div className="flex h-full flex-col gap-2">
      <div><p className="text-xs text-muted">{done} of {shown.length} completed</p><Progress value={shown.length ? (done / shown.length) * 100 : 0} className="mt-1.5" /></div>
      <ul className="-mx-1 flex-1 overflow-y-auto">
        {shown.length === 0 && <li className="flex flex-col items-center gap-1 py-4 text-center text-xs text-muted"><CheckCircle2 className="size-5" />{scope === 'today' ? 'Nothing due today' : 'No tasks'}</li>}
        <AnimatePresence initial={false}>
          {shown.map(t => (
            <motion.li key={t.id} layout="position" initial={{ opacity: 0, y: -4 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, height: 0 }} transition={{ duration: 0.22 }} className="flex items-center gap-2.5 rounded-md px-1 py-1.5 transition-colors hover:bg-hover">
              <Checkbox checked={t.status === 'done'} onCheckedChange={() => toggleTask(t.id)} aria-label={`Complete ${t.title}`} />
              <Link to={`/tasks/all?task=${t.id}`} className={cn('min-w-0 flex-1 truncate text-[13px] transition-colors duration-300', t.status === 'done' && 'text-muted line-through')}>{t.title}</Link>
              {t.priority === 'high' && <span className="size-1.5 rounded-full bg-danger" />}
            </motion.li>
          ))}
        </AnimatePresence>
      </ul>
      <form onSubmit={e => { e.preventDefault(); if (title.trim()) { addTask({ title: title.trim(), dueDate: scope === 'today' ? today : null }); setTitle(''); } }} className="flex items-center gap-2 border-t border-border pt-2">
        <Plus className="size-4 text-muted" /><input value={title} onChange={e => setTitle(e.target.value)} placeholder="Add a task" className="flex-1 bg-transparent text-[13px] outline-none placeholder:text-muted" aria-label="New task" />
      </form>
    </div>
  );
}

/* Quick note — edits a real note in the Notes app */
const toHtml = (t: string) => t.split('\n').map(l => `<p>${l.replace(/&/g, '&amp;').replace(/</g, '&lt;') || '<br>'}</p>`).join('');
const toText = (h: string) => { const d = document.createElement('div'); d.innerHTML = h.replace(/<\/p>/g, '\n').replace(/<br\s*\/?>/g, ''); return (d.textContent ?? '').replace(/\n$/, ''); };

export function QuickNoteWidget({ settings, setSettings }: WidgetProps<{ noteId?: string }>) {
  const note = useNotes(s => s.notes.find(n => n.id === settings.noteId && !n.deletedAt));
  const { addNote, updateNote } = useNotes.getState();
  const [text, setText] = useState(() => (note ? toText(note.content) : ''));
  const [saved, setSaved] = useState(true);
  const save = useRef(debounce((id: string | undefined, value: string) => {
    if (!value.trim() && !id) return;
    if (id) updateNote(id, { content: toHtml(value), preview: value.slice(0, 140) });
    else { const n = addNote({ title: 'Quick note', content: toHtml(value), preview: value.slice(0, 140) }); setSettings({ noteId: n.id }); }
    setSaved(true);
  }, 600)).current;
  useEffect(() => () => save.cancel(), [save]);
  return (
    <div className="flex h-full flex-col gap-2">
      <textarea value={text} onChange={e => { setText(e.target.value); setSaved(false); save(note?.id, e.target.value); }} placeholder="Write something down…"
        className="min-h-0 flex-1 resize-none rounded-lg border border-border bg-elevated p-3 text-[13px] outline-none placeholder:text-muted focus:border-primary/60" aria-label="Quick note" />
      <div className="flex items-center gap-1 text-[11px] text-muted">
        <span>{saved ? (note ? 'Saved to Notes' : 'Not saved yet') : 'Saving…'}</span>
        <span className="ml-auto" />
        {note && <Button variant="subtle" size="icon-xs" asChild aria-label="Open in Notes"><Link to={`/notes?note=${note.id}`}><ExternalLink /></Link></Button>}
        <Button variant="subtle" size="icon-xs" aria-label="Start a new quick note" disabled={!text.trim()} onClick={() => { setSettings({ noteId: undefined }); setText(''); setSaved(true); }}><FilePlus2 /></Button>
      </div>
    </div>
  );
}
