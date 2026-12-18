import { useEffect, useMemo, useState } from 'react';
import { NavLink, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { DndContext, KeyboardSensor, PointerSensor, closestCenter, useSensor, useSensors, type DragEndEvent } from '@dnd-kit/core';
import { SortableContext, arrayMove, sortableKeyboardCoordinates, useSortable, verticalListSortingStrategy } from '@dnd-kit/sortable';
import { CSS } from '@dnd-kit/utilities';
import { motion, AnimatePresence } from 'framer-motion';
import { addDays, isAfter, startOfWeek, subDays, format } from 'date-fns';
import { Inbox, Sun, CalendarRange, AlertCircle, CheckCircle2, ListTodo, Plus, Search, GripVertical, Flag, Trash2, CalendarPlus, X, Repeat, Bell, Tag, MoreHorizontal, Pencil, CheckSquare, ChevronDown } from 'lucide-react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { Input, Textarea, Field } from '@/components/ui/input';
import { Card, Checkbox, EmptyState, Progress, Select, Badge } from '@/components/ui/misc';
import { Dialog, DialogContent, DialogFooter } from '@/components/ui/dialog';
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from '@/components/ui/menu';
import { useTasks } from '@/stores/tasks';
import { useCalendar } from '@/stores/calendar';
import { useSettings } from '@/stores/settings';
import { cn, uid } from '@/lib/utils';
import { fmtDate, fmtTime, todayYmd } from '@/lib/date';
import type { Priority, Task } from '@/types';

const PRIORITY: Record<Priority, { label: string; color: string }> = { none: { label: 'No priority', color: 'var(--muted)' }, low: { label: 'Low', color: 'var(--secondary)' }, medium: { label: 'Medium', color: 'var(--warning)' }, high: { label: 'High', color: 'var(--danger)' } };
const SECTIONS = [
  { id: 'inbox', label: 'Inbox', icon: Inbox },
  { id: 'today', label: 'Today', icon: Sun },
  { id: 'upcoming', label: 'Upcoming', icon: CalendarRange },
  { id: 'overdue', label: 'Overdue', icon: AlertCircle },
  { id: 'completed', label: 'Completed', icon: CheckCircle2 },
  { id: 'all', label: 'All tasks', icon: ListTodo },
] as const;
type Group = 'none' | 'priority' | 'list' | 'due';

function useMediaQuery(q: string) {
  const [m, setM] = useState(() => matchMedia(q).matches);
  useEffect(() => { const mq = matchMedia(q); const f = () => setM(mq.matches); mq.addEventListener('change', f); return () => mq.removeEventListener('change', f); }, [q]);
  return m;
}

function filterFor(section: string, t: Task, today: string) {
  switch (section) {
    case 'inbox': return t.listId === null && t.status !== 'done';
    case 'today': return t.status !== 'done' && !!t.dueDate && t.dueDate <= today;
    case 'upcoming': return t.status !== 'done' && !!t.dueDate && t.dueDate > today;
    case 'overdue': return t.status !== 'done' && !!t.dueDate && t.dueDate < today;
    case 'completed': return t.status === 'done';
    case 'all': return true;
    default: return section.startsWith('list-') ? t.listId === section.slice(5) : true;
  }
}

export default function TasksPage() {
  const { section = 'inbox' } = useParams();
  const [params, setParams] = useSearchParams();
  const navigate = useNavigate();
  const { tasks, lists, addTask, reorder, addList, deleteList, updateList } = useTasks();
  const [q, setQ] = useState('');
  const [debounced, setDebounced] = useState('');
  const [group, setGroup] = useState<Group>('none');
  const [priorityFilter, setPriorityFilter] = useState<'all' | Priority>('all');
  const [newTitle, setNewTitle] = useState('');
  const [listDialog, setListDialog] = useState<{ id?: string; name: string; color: string } | null>(null);
  const selectedId = params.get('task');
  const selected = tasks.find(t => t.id === selectedId) ?? null;
  const today = todayYmd();
  useEffect(() => { const t = setTimeout(() => setDebounced(q.trim().toLowerCase()), 200); return () => clearTimeout(t); }, [q]);

  const counts = useMemo(() => Object.fromEntries([...SECTIONS.map(s => s.id), ...lists.map(l => `list-${l.id}`)].map(id => [id, tasks.filter(t => filterFor(id, t, today) && (id === 'completed' || id === 'all' || t.status !== 'done')).length])), [tasks, lists, today]);

  const visible = useMemo(() => tasks
    .filter(t => filterFor(section, t, today))
    .filter(t => priorityFilter === 'all' || t.priority === priorityFilter)
    .filter(t => !debounced || `${t.title} ${t.description} ${t.tags.join(' ')} ${t.category}`.toLowerCase().includes(debounced))
    .sort((a, b) => (a.status === 'done' ? 1 : 0) - (b.status === 'done' ? 1 : 0) || (section === 'upcoming' ? (a.dueDate ?? '').localeCompare(b.dueDate ?? '') : 0) || a.order - b.order), [tasks, section, today, priorityFilter, debounced]);

  const groups = useMemo(() => {
    if (group === 'none') return [{ key: 'all', label: '', items: visible }];
    const keyOf = (t: Task) => group === 'priority' ? t.priority : group === 'list' ? (t.listId ?? 'inbox') : !t.dueDate ? 'none' : t.dueDate < today ? 'overdue' : t.dueDate === today ? 'today' : t.dueDate <= format(addDays(new Date(), 7), 'yyyy-MM-dd') ? 'week' : 'later';
    const order = group === 'priority' ? ['high', 'medium', 'low', 'none'] : group === 'list' ? ['inbox', ...lists.map(l => l.id)] : ['overdue', 'today', 'week', 'later', 'none'];
    const label = (k: string) => group === 'priority' ? PRIORITY[k as Priority].label : group === 'list' ? (k === 'inbox' ? 'Inbox' : lists.find(l => l.id === k)?.name ?? '') : ({ overdue: 'Overdue', today: 'Today', week: 'Next 7 days', later: 'Later', none: 'No date' } as Record<string, string>)[k];
    return order.map(k => ({ key: k, label: label(k), items: visible.filter(t => keyOf(t) === k) })).filter(g => g.items.length);
  }, [visible, group, lists, today]);

  const sensors = useSensors(useSensor(PointerSensor, { activationConstraint: { distance: 5 } }), useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates }));
  const onDragEnd = (e: DragEndEvent) => {
    if (!e.over || e.active.id === e.over.id) return;
    const ids = visible.map(t => t.id);
    reorder(arrayMove(ids, ids.indexOf(String(e.active.id)), ids.indexOf(String(e.over.id))));
  };

  const list = section.startsWith('list-') ? lists.find(l => `list-${l.id}` === section) : null;
  const title = list?.name ?? SECTIONS.find(s => s.id === section)?.label ?? 'Tasks';
  const done = visible.filter(t => t.status === 'done').length;
  const open = (id: string | null) => setParams(id ? { task: id } : {}, { replace: true });

  const add = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newTitle.trim()) return;
    // natural shortcuts: "!" high priority, "#tag"
    let title = newTitle.trim(); let priority: Priority = 'none';
    if (/(^|\s)!!?(\s|$)/.test(title)) { priority = 'high'; title = title.replace(/(^|\s)!!?(\s|$)/, ' ').trim(); }
    const tags = [...title.matchAll(/#([\w-]+)/g)].map(m => m[1]); title = title.replace(/#[\w-]+/g, '').trim() || newTitle.trim();
    addTask({ title, priority, tags, listId: list?.id ?? null, dueDate: section === 'today' ? today : section === 'upcoming' ? format(addDays(new Date(), 1), 'yyyy-MM-dd') : null });
    setNewTitle('');
  };

  return (
    <div className="flex min-h-[600px] flex-1 flex-col gap-4 lg:flex-row">
      {/* sections */}
      <aside className="shrink-0 lg:w-56">
        <nav className="flex gap-1 overflow-x-auto pb-1 lg:flex-col lg:overflow-visible" aria-label="Task sections">
          {SECTIONS.map(s => (
            <NavLink key={s.id} to={`/tasks/${s.id}`} className={({ isActive }) => cn('relative flex shrink-0 items-center gap-2.5 rounded-lg px-3 py-2 text-[13px] text-muted transition-colors hover:bg-hover hover:text-text', (isActive || (section === s.id)) && 'text-text', s.id === 'overdue' && counts.overdue > 0 && 'text-danger')}>
              {section === s.id && <motion.span layoutId="task-section" className="absolute inset-0 rounded-lg bg-[color-mix(in_srgb,var(--primary)_14%,transparent)]" aria-hidden />}
              <s.icon className="relative size-4" /><span className="relative flex-1">{s.label}</span><span className="relative text-xs text-muted tnum">{counts[s.id] || ''}</span>
            </NavLink>
          ))}
        </nav>
        <div className="mt-4 hidden items-center justify-between px-3 lg:flex"><span className="text-xs font-medium text-muted">Projects</span><Button variant="subtle" size="icon-xs" aria-label="New project" onClick={() => setListDialog({ name: '', color: '#729CF5' })}><Plus /></Button></div>
        <nav className="mt-1 hidden flex-col gap-0.5 lg:flex" aria-label="Projects">
          {lists.map(l => (
            <div key={l.id} className="group flex items-center">
              <NavLink to={`/tasks/list-${l.id}`} className={({ isActive }) => cn('flex flex-1 items-center gap-2.5 rounded-lg px-3 py-2 text-[13px] text-muted hover:bg-hover hover:text-text', isActive && 'bg-hover text-text')}>
                <span className="size-2.5 rounded-full" style={{ background: l.color }} /><span className="flex-1 truncate">{l.name}</span><span className="text-xs tnum">{counts[`list-${l.id}`] || ''}</span>
              </NavLink>
              <DropdownMenu>
                <DropdownMenuTrigger asChild><Button variant="subtle" size="icon-xs" className="opacity-0 group-hover:opacity-100 focus:opacity-100" aria-label={`${l.name} options`}><MoreHorizontal /></Button></DropdownMenuTrigger>
                <DropdownMenuContent>
                  <DropdownMenuItem onSelect={() => setListDialog({ id: l.id, name: l.name, color: l.color })}><Pencil /> Edit</DropdownMenuItem>
                  <DropdownMenuItem danger onSelect={() => { deleteList(l.id); if (section === `list-${l.id}`) navigate('/tasks/inbox'); toast('Project deleted; its tasks moved to Inbox'); }}><Trash2 /> Delete</DropdownMenuItem>
                </DropdownMenuContent>
              </DropdownMenu>
            </div>
          ))}
        </nav>
        <TaskStats />
      </aside>

      {/* list */}
      <Card className="flex min-w-0 flex-1 flex-col">
        <div className="border-b border-border p-4">
          <div className="flex flex-wrap items-center gap-2">
            <h1 className="mr-auto flex items-center gap-2 text-xl font-semibold">{list && <span className="size-3 rounded-full" style={{ background: list.color }} />}{title}</h1>
            <div className="relative"><Search className="pointer-events-none absolute left-2.5 top-1/2 size-3.5 -translate-y-1/2 text-muted" /><Input value={q} onChange={e => setQ(e.target.value)} placeholder="Search" className="h-8 w-40 pl-8 text-[13px]" aria-label="Search tasks" /></div>
            <Select value={priorityFilter} onValueChange={v => setPriorityFilter(v as 'all' | Priority)} className="h-8 w-36 text-[13px]" ariaLabel="Filter by priority" options={[{ value: 'all', label: 'All priorities' }, ...(['high', 'medium', 'low', 'none'] as Priority[]).map(p => ({ value: p, label: PRIORITY[p].label }))]} />
            <Select value={group} onValueChange={v => setGroup(v as Group)} className="h-8 w-36 text-[13px]" ariaLabel="Group tasks" options={[{ value: 'none', label: 'No grouping' }, { value: 'due', label: 'Group by date' }, { value: 'priority', label: 'Group by priority' }, { value: 'list', label: 'Group by project' }]} />
          </div>
          {visible.length > 0 && <div className="mt-3"><p className="mb-1.5 text-xs text-muted">{done} of {visible.length} completed</p><Progress value={(done / visible.length) * 100} /></div>}
        </div>

        <div className="min-h-0 flex-1 overflow-y-auto p-2">
          {visible.length === 0 ? <EmptyState icon={CheckSquare} title={debounced ? 'No matching tasks' : section === 'completed' ? 'Nothing completed yet' : 'All clear'} description={debounced ? undefined : 'Add a task below. Tip: type ! for high priority and #tag for tags.'} /> : (
            <DndContext sensors={sensors} collisionDetection={closestCenter} onDragEnd={onDragEnd}>
              <SortableContext items={visible.map(t => t.id)} strategy={verticalListSortingStrategy}>
                {groups.map(g => (
                  <div key={g.key} className="mb-2">
                    {g.label && <p className="px-2 pb-1 pt-2 text-xs font-medium text-muted">{g.label} <span className="tnum">· {g.items.length}</span></p>}
                    <AnimatePresence initial={false}>
                      {g.items.map(t => (
                        <motion.div key={t.id} layout="position" initial={{ opacity: 0, height: 0 }} animate={{ opacity: 1, height: 'auto' }} exit={{ opacity: 0, height: 0, transition: { duration: 0.18 } }} transition={{ duration: 0.25, ease: [0.16, 1, 0.3, 1] }} className="overflow-hidden">
                          <TaskRow task={t} selected={t.id === selectedId} onOpen={() => open(t.id)} sortable={group === 'none'} />
                        </motion.div>
                      ))}
                    </AnimatePresence>
                  </div>
                ))}
              </SortableContext>
            </DndContext>
          )}
        </div>
        {section !== 'completed' && (
          <form onSubmit={add} className="flex items-center gap-2 border-t border-border px-4 py-3">
            <Plus className="size-4 text-muted" />
            <input value={newTitle} onChange={e => setNewTitle(e.target.value)} placeholder={`Add a task${list ? ` to ${list.name}` : section === 'today' ? ' for today' : ''}`} className="flex-1 bg-transparent text-sm outline-none placeholder:text-muted" aria-label="New task title" />
            {newTitle && <Button size="xs" type="submit">Add</Button>}
          </form>
        )}
      </Card>

      {/* detail */}
      {selected && <TaskDetail key={selected.id} task={selected} onClose={() => open(null)} />}

      <Dialog open={!!listDialog} onOpenChange={o => !o && setListDialog(null)}>
        <DialogContent title={listDialog?.id ? 'Edit project' : 'New project'}>
          <form onSubmit={e => { e.preventDefault(); if (!listDialog?.name.trim()) return; if (listDialog.id) updateList(listDialog.id, { name: listDialog.name.trim(), color: listDialog.color }); else { const l = addList(listDialog.name.trim(), listDialog.color); navigate(`/tasks/list-${l.id}`); } setListDialog(null); }} className="flex flex-col gap-4">
            <Field label="Name"><Input autoFocus value={listDialog?.name ?? ''} onChange={e => setListDialog(d => d && { ...d, name: e.target.value })} placeholder="Side project" /></Field>
            <Field label="Colour"><input type="color" value={listDialog?.color ?? '#729CF5'} onChange={e => setListDialog(d => d && { ...d, color: e.target.value })} className="h-9 w-16 cursor-pointer rounded-md border border-border bg-elevated" /></Field>
            <DialogFooter><Button type="submit">Save</Button></DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}

function TaskRow({ task, selected, onOpen, sortable }: { task: Task; selected: boolean; onOpen: () => void; sortable: boolean }) {
  const { attributes, listeners, setNodeRef, setActivatorNodeRef, transform, transition, isDragging } = useSortable({ id: task.id, disabled: !sortable });
  const toggleTask = useTasks(s => s.toggleTask);
  const lists = useTasks(s => s.lists);
  const list = lists.find(l => l.id === task.listId);
  const today = todayYmd();
  const doneSubs = task.subtasks.filter(s => s.done).length;
  return (
    <div ref={setNodeRef} style={{ transform: CSS.Transform.toString(transform), transition }} className={cn('group flex items-center gap-2 rounded-lg px-2 py-2 transition-colors duration-150 hover:bg-hover', selected && 'bg-hover', isDragging && 'z-10 bg-elevated shadow-lg ring-1 ring-primary/30')}>
      {sortable && <button ref={setActivatorNodeRef} {...attributes} {...listeners} className="cursor-grab touch-none text-muted opacity-0 group-hover:opacity-100 focus:opacity-100" aria-label={`Reorder ${task.title}`}><GripVertical className="size-4" /></button>}
      <Checkbox checked={task.status === 'done'} onCheckedChange={() => { toggleTask(task.id); if (task.status !== 'done' && task.recurrence !== 'none') toast('Next occurrence scheduled'); }} aria-label={`Mark ${task.title} as ${task.status === 'done' ? 'not done' : 'done'}`} style={task.priority !== 'none' && task.status !== 'done' ? { borderColor: PRIORITY[task.priority].color } : undefined} />
      <button onClick={onOpen} className="flex min-w-0 flex-1 items-center gap-2 text-left">
        <span className="min-w-0 flex-1">
          <span className={cn('block truncate text-[13.5px] transition-colors duration-300', task.status === 'done' && 'text-muted line-through decoration-muted/60')}>{task.title}</span>
          {(task.dueDate || task.subtasks.length > 0 || task.tags.length > 0) && (
            <span className="mt-0.5 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[11px] text-muted">
              {task.dueDate && <span className={cn(task.status !== 'done' && task.dueDate < today && 'text-danger', task.dueDate === today && 'text-primary')}>{fmtDate(task.dueDate, { relative: true })}{task.dueTime && ` ${fmtTime(task.dueTime)}`}</span>}
              {task.recurrence !== 'none' && <Repeat className="size-3" />}
              {task.reminderMinutes != null && <Bell className="size-3" />}
              {task.subtasks.length > 0 && <span>{doneSubs}/{task.subtasks.length}</span>}
              {task.tags.map(t => <span key={t}>#{t}</span>)}
            </span>
          )}
        </span>
        {list && <Badge color={list.color} className="hidden sm:inline-flex">{list.name}</Badge>}
        {task.priority !== 'none' && <Flag className="size-3.5 shrink-0" style={{ color: PRIORITY[task.priority].color }} aria-label={`${PRIORITY[task.priority].label} priority`} />}
      </button>
    </div>
  );
}

function TaskDetail({ task, onClose }: { task: Task; onClose: () => void }) {
  const { updateTask, deleteTask, lists } = useTasks();
  const addEvent = useCalendar(s => s.addEvent);
  const navigate = useNavigate();
  const [sub, setSub] = useState('');
  const [tag, setTag] = useState('');
  const u = (p: Partial<Task>) => updateTask(task.id, p);
  const wide = useMediaQuery('(min-width: 1280px)');

  const toEvent = () => {
    const date = task.dueDate ?? todayYmd();
    const start = task.dueTime ? new Date(`${date}T${task.dueTime}`) : new Date(`${date}T00:00`);
    const ev = addEvent({ title: task.title, start: start.toISOString(), end: new Date(start.getTime() + (task.dueTime ? 3600e3 : 864e5)).toISOString(), allDay: !task.dueTime, categoryId: 'work', color: null, description: task.description, location: '', recurrence: null, exdates: [], reminderMinutes: task.reminderMinutes, taskId: task.id });
    toast.success('Added to calendar', { action: { label: 'Open', onClick: () => navigate(`/calendar?event=${ev.id}`) } });
  };

  const panel = (
    <div className="flex flex-col gap-4">
      <div className="flex items-start gap-3">
        <Checkbox checked={task.status === 'done'} onCheckedChange={() => useTasks.getState().toggleTask(task.id)} className="mt-2" aria-label="Done" />
        <Textarea value={task.title} onChange={e => u({ title: e.target.value })} rows={1} className="min-h-0 resize-none border-transparent bg-transparent px-0 text-lg font-semibold focus:border-transparent focus:ring-0" aria-label="Task title" />
      </div>
      <Field label="Description"><Textarea value={task.description} onChange={e => u({ description: e.target.value })} placeholder="Add details…" rows={3} /></Field>
      <div className="grid grid-cols-2 gap-3">
        <Field label="Due date"><Input type="date" value={task.dueDate ?? ''} onChange={e => u({ dueDate: e.target.value || null })} /></Field>
        <Field label="Due time"><Input type="time" value={task.dueTime ?? ''} onChange={e => u({ dueTime: e.target.value || null })} disabled={!task.dueDate} /></Field>
        <Field label="Priority"><Select value={task.priority} onValueChange={v => u({ priority: v as Priority })} options={(['none', 'low', 'medium', 'high'] as Priority[]).map(p => ({ value: p, label: <span className="flex items-center gap-2"><Flag className="size-3.5" style={{ color: PRIORITY[p].color }} />{PRIORITY[p].label}</span> }))} /></Field>
        <Field label="Status"><Select value={task.status} onValueChange={v => u({ status: v as Task['status'], completedAt: v === 'done' ? new Date().toISOString() : null })} options={[{ value: 'todo', label: 'To do' }, { value: 'in_progress', label: 'In progress' }, { value: 'done', label: 'Done' }]} /></Field>
        <Field label="Project"><Select value={task.listId ?? 'inbox'} onValueChange={v => u({ listId: v === 'inbox' ? null : v })} options={[{ value: 'inbox', label: 'Inbox' }, ...lists.map(l => ({ value: l.id, label: l.name }))]} /></Field>
        <Field label="Category"><Input value={task.category} onChange={e => u({ category: e.target.value })} placeholder="e.g. Errands" /></Field>
        <Field label="Repeat"><Select value={task.recurrence} onValueChange={v => u({ recurrence: v as Task['recurrence'] })} options={[{ value: 'none', label: 'Does not repeat' }, { value: 'daily', label: 'Daily' }, { value: 'weekly', label: 'Weekly' }, { value: 'monthly', label: 'Monthly' }, { value: 'yearly', label: 'Yearly' }]} /></Field>
        <Field label="Reminder"><Select value={task.reminderMinutes == null ? 'none' : String(task.reminderMinutes)} onValueChange={v => u({ reminderMinutes: v === 'none' ? null : Number(v) })} options={[['none', 'None'], ['0', 'At due time'], ['10', '10 min before'], ['30', '30 min before'], ['60', '1 hour before'], ['1440', '1 day before']].map(([value, label]) => ({ value, label }))} /></Field>
      </div>
      {task.recurrence !== 'none' && !task.dueDate && <p className="-mt-2 text-xs text-warning">Set a due date so the next occurrence can be scheduled.</p>}

      <div>
        <p className="mb-1.5 text-xs font-medium text-muted">Tags</p>
        <div className="flex flex-wrap items-center gap-1.5">
          {task.tags.map(t => <Badge key={t} className="gap-1">#{t}<button onClick={() => u({ tags: task.tags.filter(x => x !== t) })} aria-label={`Remove tag ${t}`}><X className="size-3" /></button></Badge>)}
          <form onSubmit={e => { e.preventDefault(); const v = tag.trim().replace(/^#/, ''); if (v && !task.tags.includes(v)) u({ tags: [...task.tags, v] }); setTag(''); }} className="flex items-center gap-1"><Tag className="size-3.5 text-muted" /><input value={tag} onChange={e => setTag(e.target.value)} placeholder="Add tag" className="w-24 bg-transparent text-xs outline-none placeholder:text-muted" aria-label="Add tag" /></form>
        </div>
      </div>

      <div>
        <p className="mb-1.5 text-xs font-medium text-muted">Subtasks {task.subtasks.length > 0 && `· ${task.subtasks.filter(s => s.done).length}/${task.subtasks.length}`}</p>
        <ul className="flex flex-col gap-0.5">
          {task.subtasks.map(s => (
            <li key={s.id} className="group flex items-center gap-2 rounded-md px-1 py-1 hover:bg-hover">
              <Checkbox checked={s.done} onCheckedChange={v => u({ subtasks: task.subtasks.map(x => (x.id === s.id ? { ...x, done: !!v } : x)) })} aria-label={`Complete ${s.title}`} />
              <input value={s.title} onChange={e => u({ subtasks: task.subtasks.map(x => (x.id === s.id ? { ...x, title: e.target.value } : x)) })} className={cn('flex-1 bg-transparent text-[13px] outline-none', s.done && 'text-muted line-through')} aria-label="Subtask title" />
              <button onClick={() => u({ subtasks: task.subtasks.filter(x => x.id !== s.id) })} className="text-muted opacity-0 hover:text-danger group-hover:opacity-100" aria-label={`Delete ${s.title}`}><X className="size-3.5" /></button>
            </li>
          ))}
        </ul>
        <form onSubmit={e => { e.preventDefault(); if (sub.trim()) { u({ subtasks: [...task.subtasks, { id: uid(), title: sub.trim(), done: false }] }); setSub(''); } }} className="mt-1 flex items-center gap-2 px-1"><Plus className="size-3.5 text-muted" /><input value={sub} onChange={e => setSub(e.target.value)} placeholder="Add subtask" className="flex-1 bg-transparent text-[13px] outline-none placeholder:text-muted" aria-label="New subtask" /></form>
      </div>

      <div className="flex flex-wrap gap-2 border-t border-border pt-4">
        <Button variant="secondary" size="sm" onClick={toEvent}><CalendarPlus /> Add to calendar</Button>
        <Button variant="ghost" size="sm" className="ml-auto text-danger" onClick={() => { const copy = task; deleteTask(task.id); onClose(); toast('Task deleted', { action: { label: 'Undo', onClick: () => useTasks.setState(s => ({ tasks: [copy, ...s.tasks] })) } }); }}><Trash2 /> Delete</Button>
      </div>
      <p className="text-[11px] text-muted">Created {fmtDate(task.createdAt)}{task.completedAt && ` · Completed ${fmtDate(task.completedAt)}`}</p>
    </div>
  );

  // Side panel on wide screens, dialog otherwise (only one is ever mounted)
  return wide ? (
    <Card className="ds-rise flex w-[380px] shrink-0 flex-col overflow-y-auto p-5">
      <div className="-mt-1 mb-2 flex justify-end"><Button variant="subtle" size="icon-xs" onClick={onClose} aria-label="Close details"><X /></Button></div>
      {panel}
    </Card>
  ) : (
    <Dialog open onOpenChange={o => !o && onClose()}><DialogContent title="Task details" className="max-w-lg">{panel}</DialogContent></Dialog>
  );
}

function TaskStats() {
  const tasks = useTasks(s => s.tasks);
  const weekStart = useSettings(s => s.weekStart);
  const [open, setOpen] = useState(true);
  const since = startOfWeek(new Date(), { weekStartsOn: weekStart });
  const doneWeek = tasks.filter(t => t.completedAt && isAfter(new Date(t.completedAt), since)).length;
  const days = Array.from({ length: 7 }, (_, i) => subDays(new Date(), 6 - i));
  const perDay = days.map(d => tasks.filter(t => t.completedAt && new Date(t.completedAt).toDateString() === d.toDateString()).length);
  const max = Math.max(1, ...perDay);
  const rate = tasks.length ? Math.round((tasks.filter(t => t.status === 'done').length / tasks.length) * 100) : 0;
  return (
    <Card className="mt-4 hidden p-3 lg:block">
      <button onClick={() => setOpen(!open)} className="flex w-full items-center justify-between text-xs font-medium text-muted" aria-expanded={open}>Statistics <ChevronDown className={cn('size-3.5 transition-transform', !open && '-rotate-90')} /></button>
      {open && <>
        <div className="mt-2 grid grid-cols-2 gap-2"><div><p className="text-lg font-semibold tnum">{doneWeek}</p><p className="text-[11px] text-muted">done this week</p></div><div><p className="text-lg font-semibold tnum">{rate}%</p><p className="text-[11px] text-muted">completion</p></div></div>
        <div className="mt-3 flex h-14 items-end gap-1" aria-label="Tasks completed per day, last 7 days">
          {perDay.map((n, i) => <div key={i} className="flex flex-1 flex-col items-center gap-1"><div className="w-full rounded-sm bg-primary/70" style={{ height: `${(n / max) * 40 + 2}px` }} title={`${n} on ${format(days[i], 'EEE')}`} /><span className="text-[9px] text-muted">{format(days[i], 'EEEEE')}</span></div>)}
        </div>
      </>}
    </Card>
  );
}
