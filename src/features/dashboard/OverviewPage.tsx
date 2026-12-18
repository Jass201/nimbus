import { useEffect, useRef, useState, useCallback } from 'react';
import { Link } from 'react-router-dom';
import { DndContext, KeyboardSensor, PointerSensor, closestCenter, useSensor, useSensors, type DragEndEvent, DragOverlay, type DragStartEvent } from '@dnd-kit/core';
import { SortableContext, rectSortingStrategy, sortableKeyboardCoordinates, useSortable } from '@dnd-kit/sortable';
import { CSS } from '@dnd-kit/utilities';
import { motion, AnimatePresence } from 'framer-motion';
import { GripVertical, MoreHorizontal, Plus, Settings2, Minus, Maximize2, Trash2, LayoutGrid, Pencil, Copy, RotateCcw, Check, ArrowUpRight, Search } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input, Field } from '@/components/ui/input';
import { Dialog, DialogContent, DialogFooter } from '@/components/ui/dialog';
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuSeparator, DropdownMenuTrigger } from '@/components/ui/menu';
import { Switch, Select, Tooltip, Segmented } from '@/components/ui/misc';
import { ErrorBoundary } from '@/components/layout/ErrorBoundary';
import { useDashboards, useActiveDashboard } from '@/stores/dashboards';
import { useSettings } from '@/stores/settings';
import { WIDGETS, type WidgetDef } from '@/features/widgets/registry';
import { cn, clamp } from '@/lib/utils';
import type { DashboardKind, WidgetInstance, WidgetType } from '@/types';
import { toast } from 'sonner';

const ROW = 76; // px per grid row
const GAP = 16;

function useColumns() {
  const [cols, setCols] = useState(12);
  useEffect(() => {
    const f = () => setCols(innerWidth < 768 ? 1 : innerWidth < 1200 ? 6 : 12);
    f(); addEventListener('resize', f); return () => removeEventListener('resize', f);
  }, []);
  return cols;
}
const span = (w: number, cols: number) => (cols === 12 ? w : cols === 6 ? clamp(Math.round(w / 2), 1, 6) : 1);

export default function OverviewPage() {
  const dash = useActiveDashboard();
  const { dashboards, activeId, setActive, editing, setEditing, moveWidget } = useDashboards();
  const defaultId = useSettings(s => s.defaultDashboardId);
  const cols = useColumns();
  const [libraryOpen, setLibraryOpen] = useState(false);
  const [newOpen, setNewOpen] = useState(false);
  const [dragId, setDragId] = useState<string | null>(null);
  const sensors = useSensors(useSensor(PointerSensor, { activationConstraint: { distance: 6 } }), useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates }));

  // open the default dashboard on first visit of a session
  useEffect(() => {
    if (defaultId && !sessionStorage.getItem('ds:dash-init') && dashboards.some(d => d.id === defaultId)) setActive(defaultId);
    sessionStorage.setItem('ds:dash-init', '1');
  }, []); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { const f = () => setNewOpen(true); addEventListener('ds:new-dashboard', f); return () => removeEventListener('ds:new-dashboard', f); }, []);

  const onDragStart = (e: DragStartEvent) => setDragId(String(e.active.id));
  const onDragEnd = (e: DragEndEvent) => { setDragId(null); if (e.over && e.active.id !== e.over.id) moveWidget(String(e.active.id), String(e.over.id)); };
  const dragged = dash.widgets.find(w => w.id === dragId);

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap items-center gap-2">
        <div className="flex min-w-0 basis-full items-center gap-1 overflow-x-auto sm:flex-1 sm:basis-auto" role="tablist" aria-label="Dashboards">
          {dashboards.map(d => (
            <button key={d.id} role="tab" aria-selected={d.id === activeId} onClick={() => setActive(d.id)}
              className={cn('relative shrink-0 rounded-lg px-3 py-1.5 text-[13px] font-medium transition-colors duration-200', d.id === activeId ? 'text-text' : 'text-muted hover:text-text')}>
              {d.id === activeId && <motion.span layoutId="dash-tab" className="absolute inset-0 rounded-lg border border-border bg-card" aria-hidden />}
              <span className="relative">{d.name}</span>
            </button>
          ))}
          <Tooltip content="New dashboard"><Button variant="subtle" size="icon-xs" onClick={() => setNewOpen(true)} aria-label="New dashboard"><Plus /></Button></Tooltip>
        </div>
        <div className="ml-auto flex items-center gap-1.5">
          <Button size="sm" variant="secondary" onClick={() => setLibraryOpen(true)}><Plus /> Add widget</Button>
          <Button size="sm" variant={editing ? 'default' : 'secondary'} onClick={() => setEditing(!editing)} aria-pressed={editing}>{editing ? <><Check /> Done</> : <><LayoutGrid /> Edit layout</>}</Button>
          <DashboardMenu />
        </div>
      </div>

      {dash.widgets.length === 0 ? (
        <div className="flex flex-col items-center gap-3 rounded-xl border border-dashed border-border py-20 text-center">
          <LayoutGrid className="size-7 text-muted" /><p className="font-medium">This dashboard is empty</p>
          <Button onClick={() => setLibraryOpen(true)}><Plus /> Add your first widget</Button>
        </div>
      ) : (
        <DndContext sensors={sensors} collisionDetection={closestCenter} onDragStart={onDragStart} onDragEnd={onDragEnd} onDragCancel={() => setDragId(null)}>
          <SortableContext items={dash.widgets.map(w => w.id)} strategy={rectSortingStrategy}>
            <div key={dash.id} className="grid grid-flow-row-dense" style={{ gridTemplateColumns: `repeat(${cols}, minmax(0, 1fr))`, gridAutoRows: `${ROW}px`, gap: GAP }}>
              {dash.widgets.map((w, i) => <SortableWidget key={w.id} widget={w} cols={cols} editing={editing} index={i} />)}
            </div>
          </SortableContext>
          <DragOverlay dropAnimation={{ duration: 220, easing: 'cubic-bezier(0.16, 1, 0.3, 1)' }}>{dragged ? <div className="h-full rounded-xl border border-primary/60 bg-card/95 shadow-2xl shadow-black/40 ring-4 ring-primary/10" style={{ height: (dragged.minimized ? 1 : dragged.h) * ROW + ((dragged.minimized ? 1 : dragged.h) - 1) * GAP }}><div className="flex items-center gap-2 p-4 text-sm font-medium">{(() => { const I = WIDGETS[dragged.type].icon; return <I className="size-4 text-primary" />; })()}{WIDGETS[dragged.type].title}</div></div> : null}</DragOverlay>
        </DndContext>
      )}

      <WidgetLibrary open={libraryOpen} onOpenChange={setLibraryOpen} />
      <NewDashboardDialog open={newOpen} onOpenChange={setNewOpen} />
    </div>
  );
}

function SortableWidget({ widget, cols, editing, index }: { widget: WidgetInstance; cols: number; editing: boolean; index: number }) {
  const { attributes, listeners, setNodeRef, setActivatorNodeRef, transform, transition, isDragging } = useSortable({ id: widget.id });
  const def = WIDGETS[widget.type];
  const rows = widget.minimized ? 1 : cols === 1 ? Math.max(def.min.h, Math.min(widget.h, 5)) : widget.h;
  return (
    <div ref={setNodeRef} style={{ gridColumn: `span ${span(widget.w, cols)}`, gridRow: `span ${rows}`, transform: CSS.Translate.toString(transform), transition, animationDelay: `${Math.min(index, 12) * 35}ms` }} className={cn('ds-rise min-w-0 transition-opacity duration-200', isDragging && 'opacity-30')}>
      <WidgetFrame widget={widget} def={def} cols={cols} editing={editing} handle={<button ref={setActivatorNodeRef} {...attributes} {...listeners} aria-label={`Move ${def.title}`} className="cursor-grab touch-none rounded p-0.5 text-muted hover:bg-hover hover:text-text active:cursor-grabbing"><GripVertical className="size-4" /></button>} />
    </div>
  );
}

function WidgetFrame({ widget, def, cols, editing, handle }: { widget: WidgetInstance; def: WidgetDef; cols: number; editing: boolean; handle: React.ReactNode }) {
  const { updateWidget, updateWidgetSettings, removeWidget } = useDashboards();
  const [configOpen, setConfigOpen] = useState(false);
  const frameRef = useRef<HTMLDivElement>(null);
  const Comp = def.component as unknown as React.ComponentType<{ widget: WidgetInstance; settings: Record<string, unknown>; setSettings: (p: Record<string, unknown>) => void }>;
  const setSettings = useCallback((p: Record<string, unknown>) => updateWidgetSettings(widget.id, p), [updateWidgetSettings, widget.id]);
  const chromeless = def.chromeless && !editing;

  // drag-to-resize from the bottom-right corner
  const startResize = (e: React.PointerEvent) => {
    e.preventDefault(); e.stopPropagation();
    const grid = frameRef.current?.parentElement?.parentElement;
    if (!grid) return;
    const colW = (grid.clientWidth - GAP * (cols - 1)) / cols;
    const unit = cols === 6 ? 2 : 1;
    const start = { x: e.clientX, y: e.clientY, w: widget.w, h: widget.h };
    const move = (ev: PointerEvent) => {
      const dw = Math.round((ev.clientX - start.x) / (colW + GAP)) * unit;
      const dh = Math.round((ev.clientY - start.y) / (ROW + GAP));
      const w = clamp(start.w + dw, def.min.w, def.max.w), h = clamp(start.h + dh, def.min.h, def.max.h);
      if (w !== widget.w || h !== widget.h) updateWidget(widget.id, { w, h, minimized: false });
    };
    const up = () => { removeEventListener('pointermove', move); removeEventListener('pointerup', up); document.body.style.cursor = ''; };
    addEventListener('pointermove', move); addEventListener('pointerup', up);
    document.body.style.cursor = 'nwse-resize';
  };
  const nudge = (dw: number, dh: number) => updateWidget(widget.id, { w: clamp(widget.w + dw, def.min.w, def.max.w), h: clamp(widget.h + dh, def.min.h, def.max.h) });

  return (
    <section ref={frameRef} aria-label={def.title} className={cn('group relative flex h-full flex-col rounded-xl border bg-card transition-[border-color,box-shadow] duration-300 hover:shadow-lg hover:shadow-black/10', chromeless ? 'border-transparent bg-transparent' : 'ds-card border-border', editing && 'border-dashed border-primary/40 ring-1 ring-primary/10')}>
      {!chromeless ? (
        <header className="flex h-12 shrink-0 items-center gap-1.5 px-4">
          <span className={cn('absolute left-1 top-3.5 transition-opacity', editing ? 'opacity-100' : 'opacity-0 group-hover:opacity-100 focus-within:opacity-100')}>{handle}</span>
          {def.link ? <Link to={def.link} className="group/t flex min-w-0 items-center gap-1 truncate text-[15px] font-semibold hover:text-primary">{def.title}<ArrowUpRight className="size-3.5 opacity-0 group-hover/t:opacity-100" /></Link> : <h3 className="truncate text-[15px] font-semibold">{def.title}</h3>}
          <div className="ml-auto flex items-center">
            <DropdownMenu>
              <DropdownMenuTrigger asChild><Button variant="subtle" size="icon-xs" aria-label={`${def.title} options`}><MoreHorizontal /></Button></DropdownMenuTrigger>
              <DropdownMenuContent>
                {def.settings && <DropdownMenuItem onSelect={() => setConfigOpen(true)}><Settings2 /> Configure</DropdownMenuItem>}
                <DropdownMenuItem onSelect={() => updateWidget(widget.id, { minimized: !widget.minimized })}>{widget.minimized ? <><Maximize2 /> Expand</> : <><Minus /> Minimize</>}</DropdownMenuItem>
                <DropdownMenuItem onSelect={() => nudge(widget.w < def.max.w ? (cols === 6 ? 2 : 1) : 0, 0)} disabled={widget.w >= def.max.w}>Wider</DropdownMenuItem>
                <DropdownMenuItem onSelect={() => nudge(widget.w > def.min.w ? -(cols === 6 ? 2 : 1) : 0, 0)} disabled={widget.w <= def.min.w}>Narrower</DropdownMenuItem>
                <DropdownMenuItem onSelect={() => nudge(0, 1)} disabled={widget.h >= def.max.h}>Taller</DropdownMenuItem>
                <DropdownMenuItem onSelect={() => nudge(0, -1)} disabled={widget.h <= def.min.h}>Shorter</DropdownMenuItem>
                <DropdownMenuSeparator />
                <DropdownMenuItem danger onSelect={() => { removeWidget(widget.id); toast(`${def.title} removed`); }}><Trash2 /> Remove</DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          </div>
        </header>
      ) : (
        <div className="absolute right-2 top-2 z-10 flex gap-1 opacity-0 transition-opacity group-hover:opacity-100 focus-within:opacity-100">
          {handle}
          {def.settings && <Button variant="subtle" size="icon-xs" onClick={() => setConfigOpen(true)} aria-label={`Configure ${def.title}`}><Settings2 /></Button>}
        </div>
      )}
      <AnimatePresence initial={false}>
        {!widget.minimized && (
          <motion.div key="body" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.18 }} className={cn('min-h-0 flex-1 overflow-hidden', chromeless ? 'px-1' : 'px-4 pb-4')}>
            <ErrorBoundary compact><Comp widget={widget} settings={widget.settings} setSettings={setSettings} /></ErrorBoundary>
          </motion.div>
        )}
      </AnimatePresence>
      {editing && cols > 1 && (
        <>
          <button onClick={() => removeWidget(widget.id)} className="absolute -right-2 -top-2 z-10 grid size-6 place-items-center rounded-full border border-border bg-elevated text-muted hover:text-danger" aria-label={`Remove ${def.title}`}><Trash2 className="size-3" /></button>
          <div onPointerDown={startResize} role="slider" tabIndex={0} aria-label={`Resize ${def.title}. Use arrow keys.`} aria-valuetext={`${widget.w} by ${widget.h}`}
            onKeyDown={e => { const m: Record<string, [number, number]> = { ArrowRight: [1, 0], ArrowLeft: [-1, 0], ArrowDown: [0, 1], ArrowUp: [0, -1] }; if (m[e.key]) { e.preventDefault(); nudge(...m[e.key]); } }}
            className="absolute bottom-1 right-1 z-10 size-5 cursor-nwse-resize rounded-sm text-primary focus:outline-2" title="Drag to resize">
            <svg viewBox="0 0 10 10" className="size-full"><path d="M9 3v6H3" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" /></svg>
          </div>
        </>
      )}
      <WidgetSettingsDialog open={configOpen} onOpenChange={setConfigOpen} def={def} widget={widget} onChange={setSettings} />
    </section>
  );
}

function WidgetSettingsDialog({ open, onOpenChange, def, widget, onChange }: { open: boolean; onOpenChange: (v: boolean) => void; def: WidgetDef; widget: WidgetInstance; onChange: (p: Record<string, unknown>) => void }) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent title={`Configure ${def.title}`}>
        <div className="flex flex-col gap-4">
          {def.settings?.map(f => {
            const v = widget.settings[f.key];
            if (f.type === 'boolean') return <label key={f.key} className="flex items-center justify-between text-sm">{f.label}<Switch checked={v !== false && v !== undefined ? !!v : f.key === 'showWeather'} onCheckedChange={x => onChange({ [f.key]: x })} /></label>;
            if (f.type === 'select') return <Field key={f.key} label={f.label}><Select value={String(v ?? f.options[0].value)} onValueChange={x => onChange({ [f.key]: x })} options={f.options} /></Field>;
            return <Field key={f.key} label={f.label}><Input type={f.type === 'number' ? 'number' : 'text'} defaultValue={String(v ?? '')} placeholder={'placeholder' in f ? f.placeholder : undefined} onChange={e => onChange({ [f.key]: f.type === 'number' ? Number(e.target.value) : e.target.value })} /></Field>;
          })}
        </div>
        <DialogFooter><Button onClick={() => onOpenChange(false)}>Done</Button></DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

function WidgetLibrary({ open, onOpenChange }: { open: boolean; onOpenChange: (v: boolean) => void }) {
  const addWidget = useDashboards(s => s.addWidget);
  const dash = useActiveDashboard();
  const [q, setQ] = useState('');
  const list = Object.values(WIDGETS).filter(w => `${w.title} ${w.description}`.toLowerCase().includes(q.toLowerCase()));
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent title="Widget library" description="Every widget works on its own and can be added more than once." className="max-w-2xl">
        <div className="relative mb-3"><Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted" /><Input value={q} onChange={e => setQ(e.target.value)} placeholder="Search widgets" className="pl-9" aria-label="Search widgets" /></div>
        <div className="ds-stagger grid gap-2 sm:grid-cols-2">
          {list.map(w => {
            const count = dash.widgets.filter(x => x.type === w.type).length;
            return (
              <button key={w.type} onClick={() => { addWidget(w.type as WidgetType, w.size); toast.success(`${w.title} added`); onOpenChange(false); }}
                className="flex items-start gap-3 rounded-xl border border-border bg-elevated p-3 text-left transition-[border-color,transform] duration-200 hover:-translate-y-0.5 hover:border-primary/50">
                <span className="grid size-9 shrink-0 place-items-center rounded-lg bg-[color-mix(in_srgb,var(--primary)_15%,transparent)] text-primary"><w.icon className="size-4" /></span>
                <span className="min-w-0"><span className="flex items-center gap-2 text-sm font-medium">{w.title}{count > 0 && <span className="rounded bg-card px-1.5 text-[10px] text-muted">on dashboard</span>}</span><span className="block text-xs text-muted">{w.description}</span></span>
              </button>
            );
          })}
        </div>
      </DialogContent>
    </Dialog>
  );
}

function NewDashboardDialog({ open, onOpenChange }: { open: boolean; onOpenChange: (v: boolean) => void }) {
  const create = useDashboards(s => s.create);
  const [name, setName] = useState('');
  const [kind, setKind] = useState<DashboardKind>('custom');
  useEffect(() => { if (open) { setName(''); setKind('custom'); } }, [open]);
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent title="New dashboard" description="Start from a template or an empty canvas.">
        <form onSubmit={e => { e.preventDefault(); create(name.trim() || { personal: 'Personal', work: 'Work', entertainment: 'Entertainment', custom: 'My dashboard' }[kind], kind); onOpenChange(false); }} className="flex flex-col gap-4">
          <Field label="Name"><Input autoFocus value={name} onChange={e => setName(e.target.value)} placeholder="e.g. Study" /></Field>
          <Field label="Template"><Segmented<DashboardKind> value={kind} onChange={setKind} options={[{ value: 'personal', label: 'Personal' }, { value: 'work', label: 'Work' }, { value: 'entertainment', label: 'Entertainment' }, { value: 'custom', label: 'Empty' }]} /></Field>
          <DialogFooter><Button type="button" variant="ghost" onClick={() => onOpenChange(false)}>Cancel</Button><Button type="submit">Create</Button></DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

function DashboardMenu() {
  const dash = useActiveDashboard();
  const { rename, duplicate, remove, resetDashboard, dashboards } = useDashboards();
  const setSettings = useSettings(s => s.set);
  const defaultId = useSettings(s => s.defaultDashboardId);
  const [renaming, setRenaming] = useState(false);
  const [name, setName] = useState(dash.name);
  const [confirmDelete, setConfirmDelete] = useState(false);
  return (
    <>
      <DropdownMenu>
        <DropdownMenuTrigger asChild><Button variant="secondary" size="icon-sm" aria-label="Dashboard options"><MoreHorizontal /></Button></DropdownMenuTrigger>
        <DropdownMenuContent>
          <DropdownMenuItem onSelect={() => { setName(dash.name); setRenaming(true); }}><Pencil /> Rename</DropdownMenuItem>
          <DropdownMenuItem onSelect={() => duplicate(dash.id)}><Copy /> Duplicate</DropdownMenuItem>
          <DropdownMenuItem onSelect={() => setSettings({ defaultDashboardId: dash.id })} disabled={defaultId === dash.id}><Check /> {defaultId === dash.id ? 'Default dashboard' : 'Make default'}</DropdownMenuItem>
          <DropdownMenuItem onSelect={() => { resetDashboard(dash.id); toast('Layout reset'); }}><RotateCcw /> Reset layout</DropdownMenuItem>
          <DropdownMenuSeparator />
          <DropdownMenuItem danger disabled={dashboards.length <= 1} onSelect={() => setConfirmDelete(true)}><Trash2 /> Delete dashboard</DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>
      <Dialog open={renaming} onOpenChange={setRenaming}>
        <DialogContent title="Rename dashboard">
          <form onSubmit={e => { e.preventDefault(); if (name.trim()) rename(dash.id, name.trim()); setRenaming(false); }}>
            <Input autoFocus value={name} onChange={e => setName(e.target.value)} aria-label="Dashboard name" />
            <DialogFooter><Button type="submit">Save</Button></DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
      <Dialog open={confirmDelete} onOpenChange={setConfirmDelete}>
        <DialogContent title={`Delete “${dash.name}”?`} description="Its widgets and layout will be removed. Your tasks, notes and events are not affected.">
          <DialogFooter><Button variant="ghost" onClick={() => setConfirmDelete(false)}>Cancel</Button><Button variant="danger" onClick={() => { remove(dash.id); setConfirmDelete(false); }}>Delete</Button></DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}
