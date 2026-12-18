import { useEffect, useMemo, useRef, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import FullCalendar from '@fullcalendar/react';
import dayGridPlugin from '@fullcalendar/daygrid';
import timeGridPlugin from '@fullcalendar/timegrid';
import interactionPlugin from '@fullcalendar/interaction';
import listPlugin from '@fullcalendar/list';
import rrulePlugin from '@fullcalendar/rrule';
import type { EventClickArg, EventDropArg, DateSelectArg, EventInput, DatesSetArg } from '@fullcalendar/core';
import type { EventResizeDoneArg } from '@fullcalendar/interaction';
import { format, addDays, startOfDay } from 'date-fns';
import { ChevronLeft, ChevronRight, Plus, Search, Upload, Download, MoreHorizontal, Pencil, Trash2, CalendarDays } from 'lucide-react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { Input, Field } from '@/components/ui/input';
import { Card, Checkbox, Segmented, Tooltip } from '@/components/ui/misc';
import { Dialog, DialogContent, DialogFooter } from '@/components/ui/dialog';
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from '@/components/ui/menu';
import { useCalendar, eventColor } from '@/stores/calendar';
import { useSettings } from '@/stores/settings';
import { useTasks } from '@/stores/tasks';
import { downloadFile } from '@/lib/utils';
import { fmtTime, fmtDate } from '@/lib/date';
import { EventDialog, type DraftEvent } from './EventDialog';
import { occurrencesBetween } from './recurrence';
import { parseICS, toICS } from './ics';
import type { CalendarEvent, EventCategory } from '@/types';

type View = 'timeGridDay' | 'timeGridWeek' | 'dayGridMonth' | 'listWeek';
const VIEW_PARAM: Record<string, View> = { day: 'timeGridDay', week: 'timeGridWeek', month: 'dayGridMonth', agenda: 'listWeek' };
const RR_DAYS = ['mo', 'tu', 'we', 'th', 'fr', 'sa', 'su'];
const localStr = (iso: string) => format(new Date(iso), "yyyy-MM-dd'T'HH:mm:ss");

export default function CalendarPage() {
  const ref = useRef<FullCalendar>(null);
  const [params, setParams] = useSearchParams();
  const { events, categories, hiddenCategories, toggleCategory, updateEvent, importEvents } = useCalendar();
  const weekStart = useSettings(s => s.weekStart);
  const timeFormat = useSettings(s => s.timeFormat);
  const tasks = useTasks(s => s.tasks);
  const [view, setView] = useState<View>(() => (window.innerWidth < 768 ? 'timeGridDay' : VIEW_PARAM[params.get('view') ?? ''] ?? 'timeGridWeek'));
  const [title, setTitle] = useState('');
  const [q, setQ] = useState('');
  const [showTasks, setShowTasks] = useState(true);
  const [dialog, setDialog] = useState<{ event?: CalendarEvent | null; draft?: DraftEvent | null; occ?: string | null } | null>(null);
  const [catDialog, setCatDialog] = useState<EventCategory | 'new' | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);

  // deep links: ?new=1, ?event=id, ?date=yyyy-mm-dd&view=day
  useEffect(() => {
    const api = ref.current?.getApi();
    if (params.get('date')) api?.gotoDate(params.get('date')!);
    if (params.get('view') && VIEW_PARAM[params.get('view')!]) { api?.changeView(VIEW_PARAM[params.get('view')!]); setView(VIEW_PARAM[params.get('view')!]); }
    if (params.get('new')) { const s = new Date(); s.setMinutes(0, 0, 0); s.setHours(s.getHours() + 1); setDialog({ draft: { start: s, end: new Date(s.getTime() + 3600e3), allDay: false } }); }
    const evId = params.get('event');
    if (evId) { const ev = events.find(e => e.id === evId); if (ev) { api?.gotoDate(ev.start); setDialog({ event: ev }); } }
    if ([...params.keys()].length) setParams({}, { replace: true });
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  const query = q.trim().toLowerCase();
  const fcEvents = useMemo<EventInput[]>(() => {
    const list: EventInput[] = events
      .filter(e => !hiddenCategories.includes(e.categoryId ?? '__none'))
      .filter(e => !query || `${e.title} ${e.location} ${e.description}`.toLowerCase().includes(query))
      .map(e => {
        const color = eventColor(e, categories);
        const base: EventInput = { id: e.id, title: e.title, allDay: e.allDay, backgroundColor: `color-mix(in srgb, ${color} 28%, var(--card))`, borderColor: color, textColor: 'var(--text)', extendedProps: { color, location: e.location } };
        if (!e.recurrence) return { ...base, start: e.start, end: e.end };
        const r = e.recurrence;
        return {
          ...base,
          rrule: { freq: r.freq, interval: r.interval, byweekday: r.freq === 'weekly' && r.byWeekday?.length ? r.byWeekday.map(i => RR_DAYS[i]) : undefined, dtstart: e.allDay ? format(new Date(e.start), 'yyyy-MM-dd') : localStr(e.start), until: r.until ?? undefined, count: r.count ?? undefined },
          duration: e.allDay ? { days: Math.max(1, Math.round((+new Date(e.end) - +new Date(e.start)) / 864e5)) } : { milliseconds: +new Date(e.end) - +new Date(e.start) },
          exdate: e.exdates.map(x => (e.allDay ? format(new Date(x), 'yyyy-MM-dd') : localStr(x))),
        };
      });
    if (showTasks) tasks.filter(t => t.dueDate && t.status !== 'done' && (!query || t.title.toLowerCase().includes(query))).forEach(t => list.push({
      id: `task:${t.id}`, title: `☐ ${t.title}`, start: t.dueTime ? `${t.dueDate}T${t.dueTime}` : t.dueDate!, allDay: !t.dueTime, editable: false,
      backgroundColor: 'transparent', borderColor: 'var(--border)', textColor: 'var(--muted)', extendedProps: { task: t.id },
    }));
    return list;
  }, [events, categories, hiddenCategories, query, tasks, showTasks]);

  const findOccurrenceStart = (ev: CalendarEvent, start: Date | null) => (ev.recurrence && start ? start.toISOString() : null);

  const onEventClick = (a: EventClickArg) => {
    a.jsEvent.preventDefault();
    if (a.event.extendedProps.task) { location.hash = `#/tasks/all?task=${a.event.extendedProps.task}`; return; }
    const ev = events.find(e => e.id === a.event.id);
    if (ev) setDialog({ event: ev, occ: findOccurrenceStart(ev, a.event.start) });
  };
  const applyMove = (id: string, deltaMs: number, endDeltaMs: number, allDay?: boolean) => {
    const ev = events.find(e => e.id === id); if (!ev) return;
    updateEvent(id, { start: new Date(+new Date(ev.start) + deltaMs).toISOString(), end: new Date(+new Date(ev.end) + endDeltaMs).toISOString(), ...(allDay !== undefined ? { allDay } : {}) });
  };
  const onDrop = (a: EventDropArg) => {
    const ev = events.find(e => e.id === a.event.id); if (!ev) return a.revert();
    const d = a.delta.milliseconds + a.delta.days * 864e5 + a.delta.months * 30 * 864e5;
    if (a.event.allDay !== ev.allDay) {
      // moved between all-day row and time grid
      const s = a.event.start!, e = a.event.end ?? new Date(s.getTime() + (a.event.allDay ? 864e5 : 3600e3));
      updateEvent(ev.id, { start: s.toISOString(), end: e.toISOString(), allDay: a.event.allDay });
    } else applyMove(ev.id, d, d);
    toast(ev.recurrence ? 'Moved the whole series' : 'Event moved', { action: { label: 'Undo', onClick: () => updateEvent(ev.id, { start: ev.start, end: ev.end, allDay: ev.allDay }) } });
  };
  const onResize = (a: EventResizeDoneArg) => {
    const ev = events.find(e => e.id === a.event.id); if (!ev) return a.revert();
    applyMove(ev.id, a.startDelta.milliseconds + a.startDelta.days * 864e5, a.endDelta.milliseconds + a.endDelta.days * 864e5);
  };
  const onSelect = (a: DateSelectArg) => { setDialog({ draft: { start: a.start, end: a.end, allDay: a.allDay } }); ref.current?.getApi().unselect(); };
  const api = () => ref.current?.getApi();
  const changeView = (v: View) => { setView(v); api()?.changeView(v); };

  const upcoming = useMemo(() => occurrencesBetween(events, startOfDay(new Date()), addDays(new Date(), 14)).filter(o => o.end > new Date()).slice(0, 6), [events]);

  const onImport = async (f: File) => {
    try {
      const list = parseICS(await f.text());
      if (!list.length) return toast.error('No events found in that file');
      importEvents(list.map(e => ({ ...e, categoryId: categories[0]?.id ?? null })));
      toast.success(`Imported ${list.length} event${list.length > 1 ? 's' : ''}`);
    } catch { toast.error('Could not read that .ics file'); }
  };

  return (
    <div className="flex h-full min-h-[640px] flex-col gap-4 lg:flex-row">
      <aside className="flex shrink-0 flex-col gap-4 lg:w-64">
        <Button onClick={() => { const s = new Date(); s.setMinutes(0, 0, 0); s.setHours(s.getHours() + 1); setDialog({ draft: { start: s, end: new Date(s.getTime() + 3600e3), allDay: false } }); }}><Plus /> New event</Button>
        <div className="relative"><Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted" /><Input value={q} onChange={e => setQ(e.target.value)} placeholder="Search events" className="pl-9" aria-label="Search events" /></div>
        <Card className="p-3">
          <div className="mb-2 flex items-center justify-between"><span className="text-xs font-medium text-muted">Categories</span><Tooltip content="Add category"><Button variant="subtle" size="icon-xs" onClick={() => setCatDialog('new')} aria-label="Add category"><Plus /></Button></Tooltip></div>
          <ul className="flex flex-col gap-0.5">
            {categories.map(c => (
              <li key={c.id} className="group flex items-center gap-2 rounded-md px-1 py-1 hover:bg-hover">
                <Checkbox checked={!hiddenCategories.includes(c.id)} onCheckedChange={() => toggleCategory(c.id)} style={{ borderColor: c.color, background: hiddenCategories.includes(c.id) ? undefined : c.color }} aria-label={`Show ${c.name}`} />
                <span className="flex-1 truncate text-[13px]">{c.name}</span>
                <button onClick={() => setCatDialog(c)} className="rounded p-0.5 text-muted opacity-0 hover:text-text group-hover:opacity-100 focus:opacity-100" aria-label={`Edit ${c.name}`}><Pencil className="size-3" /></button>
              </li>
            ))}
            <li className="flex items-center gap-2 rounded-md px-1 py-1"><Checkbox checked={!hiddenCategories.includes('__none')} onCheckedChange={() => toggleCategory('__none')} aria-label="Show uncategorised" /><span className="text-[13px] text-muted">Uncategorised</span></li>
            <li className="flex items-center gap-2 rounded-md px-1 py-1"><Checkbox checked={showTasks} onCheckedChange={v => setShowTasks(!!v)} aria-label="Show tasks with due dates" /><span className="text-[13px] text-muted">Tasks with due dates</span></li>
          </ul>
        </Card>
        <Card className="hidden p-3 lg:block">
          <span className="text-xs font-medium text-muted">Coming up</span>
          {upcoming.length === 0 ? <p className="mt-2 text-xs text-muted">Nothing in the next two weeks.</p> : (
            <ul className="mt-2 flex flex-col gap-2">
              {upcoming.map(o => (
                <li key={o.event.id + o.start.toISOString()}><button onClick={() => { api()?.gotoDate(o.start); setDialog({ event: o.event, occ: findOccurrenceStart(o.event, o.start) }); }} className="flex w-full gap-2 text-left">
                  <span className="mt-1 size-2 shrink-0 rounded-full" style={{ background: eventColor(o.event, categories) }} />
                  <span className="min-w-0"><span className="block truncate text-[13px]">{o.event.title}</span><span className="block text-[11px] text-muted">{fmtDate(o.start, { relative: true })}{!o.event.allDay && ` · ${fmtTime(o.start)}`}</span></span>
                </button></li>
              ))}
            </ul>
          )}
        </Card>
      </aside>

      <Card className="flex min-h-[600px] min-w-0 flex-1 flex-col overflow-hidden">
        <div className="flex flex-wrap items-center gap-2 border-b border-border px-4 py-3">
          <h1 className="mr-2 text-lg font-semibold">{title}</h1>
          <div className="flex items-center">
            <Button variant="subtle" size="icon-sm" onClick={() => api()?.prev()} aria-label="Previous"><ChevronLeft /></Button>
            <Button variant="secondary" size="sm" onClick={() => api()?.today()}>Today</Button>
            <Button variant="subtle" size="icon-sm" onClick={() => api()?.next()} aria-label="Next"><ChevronRight /></Button>
          </div>
          <div className="ml-auto flex items-center gap-2">
            <Segmented<View> value={view} onChange={changeView} size="xs" options={[{ value: 'timeGridDay', label: 'Day' }, { value: 'timeGridWeek', label: 'Week' }, { value: 'dayGridMonth', label: 'Month' }, { value: 'listWeek', label: 'Agenda' }]} />
            <DropdownMenu>
              <DropdownMenuTrigger asChild><Button variant="subtle" size="icon-sm" aria-label="Calendar options"><MoreHorizontal /></Button></DropdownMenuTrigger>
              <DropdownMenuContent>
                <DropdownMenuItem onSelect={() => fileRef.current?.click()}><Download /> Import .ics</DropdownMenuItem>
                <DropdownMenuItem disabled={!events.length} onSelect={() => downloadFile(`dayspace-calendar-${format(new Date(), 'yyyy-MM-dd')}.ics`, toICS(events), 'text/calendar')}><Upload /> Export .ics</DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
            <input ref={fileRef} type="file" accept=".ics,text/calendar" hidden onChange={e => { const f = e.target.files?.[0]; if (f) onImport(f); e.target.value = ''; }} />
          </div>
        </div>
        <div className="min-h-0 flex-1 p-2">
          <FullCalendar
            ref={ref}
            plugins={[dayGridPlugin, timeGridPlugin, interactionPlugin, listPlugin, rrulePlugin]}
            initialView={view}
            headerToolbar={false}
            height="100%"
            firstDay={weekStart}
            nowIndicator
            editable
            selectable
            selectMirror
            dayMaxEvents={3}
            scrollTime="07:30:00"
            slotLabelFormat={{ hour: 'numeric', minute: '2-digit', hour12: timeFormat === '12h' }}
            eventTimeFormat={{ hour: 'numeric', minute: '2-digit', hour12: timeFormat === '12h' }}
            events={fcEvents}
            datesSet={(a: DatesSetArg) => setTitle(a.view.title)}
            eventClick={onEventClick}
            eventDrop={onDrop}
            eventResize={onResize}
            select={onSelect}
            noEventsContent={() => <div className="flex flex-col items-center gap-2 py-10 text-muted"><CalendarDays className="size-6" />No events in this period</div>}
            eventDidMount={info => { info.el.style.borderLeft = `3px solid ${info.event.extendedProps.color ?? 'var(--border)'}`; info.el.title = [info.event.title, info.event.extendedProps.location].filter(Boolean).join(' · '); }}
          />
        </div>
      </Card>

      <EventDialog open={!!dialog} onOpenChange={o => !o && setDialog(null)} event={dialog?.event} draft={dialog?.draft} occurrenceStart={dialog?.occ} />
      <CategoryDialog value={catDialog} onClose={() => setCatDialog(null)} />
    </div>
  );
}

function CategoryDialog({ value, onClose }: { value: EventCategory | 'new' | null; onClose: () => void }) {
  const { addCategory, updateCategory, deleteCategory } = useCalendar();
  const [name, setName] = useState('');
  const [color, setColor] = useState('#9585F5');
  useEffect(() => { if (value && value !== 'new') { setName(value.name); setColor(value.color); } else { setName(''); setColor('#9585F5'); } }, [value]);
  return (
    <Dialog open={!!value} onOpenChange={o => !o && onClose()}>
      <DialogContent title={value === 'new' ? 'New category' : 'Edit category'}>
        <form onSubmit={e => { e.preventDefault(); if (!name.trim()) return; value === 'new' ? addCategory(name.trim(), color) : value && updateCategory(value.id, { name: name.trim(), color }); onClose(); }} className="flex flex-col gap-4">
          <Field label="Name"><Input autoFocus value={name} onChange={e => setName(e.target.value)} /></Field>
          <Field label="Colour"><input type="color" value={color} onChange={e => setColor(e.target.value)} className="h-9 w-16 cursor-pointer rounded-md border border-border bg-elevated" /></Field>
          <DialogFooter className="justify-between">
            {value && value !== 'new' ? <Button type="button" variant="ghost" className="text-danger" onClick={() => { deleteCategory(value.id); onClose(); }}><Trash2 /> Delete</Button> : <span />}
            <Button type="submit">Save</Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
