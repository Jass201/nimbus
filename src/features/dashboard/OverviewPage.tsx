import { createContext, useContext, useEffect, useRef, useState, useCallback } from 'react';
import { set as idbSet, del as idbDel } from 'idb-keyval';
import { Link } from 'react-router-dom';
import { DndContext, KeyboardSensor, PointerSensor, closestCenter, useSensor, useSensors, type DragEndEvent, DragOverlay, type DragStartEvent } from '@dnd-kit/core';
import { SortableContext, rectSortingStrategy, sortableKeyboardCoordinates, useSortable } from '@dnd-kit/sortable';
import { CSS } from '@dnd-kit/utilities';
import { motion, AnimatePresence } from 'framer-motion';
import { GripVertical, MoreHorizontal, Plus, Settings2, Minus, Maximize2, Trash2, LayoutGrid, Pencil, Copy, RotateCcw, Check, ArrowUpRight, Search, Paintbrush, ImagePlus, Square, Sunrise, Waves, Grip, Grid3x3, Layers } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input, Field } from '@/components/ui/input';
import { Dialog, DialogContent, DialogFooter } from '@/components/ui/dialog';
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuSeparator, DropdownMenuTrigger } from '@/components/ui/menu';
import { Switch, Select, Tooltip, Segmented, Popover, PopoverTrigger, PopoverContent } from '@/components/ui/misc';
import { Textarea } from '@/components/ui/input';
import { useThemeOverride } from '@/stores/themeOverride';
import { widgetImageKey } from '@/features/widgets/types';
import { DEFAULT_CITIES } from '@/features/widgets/pulse';
import { useNow } from '@/features/widgets/basic';
import { ZONES } from '@/lib/zones';
import { THEMES } from '@/app/themes';
import { Logo } from '@/components/layout/Logo';
import { format } from 'date-fns';
import { ErrorBoundary } from '@/components/layout/ErrorBoundary';
import { useDashboards, useActiveDashboard } from '@/stores/dashboards';
import { useSettings, ACCENTS } from '@/stores/settings';
import { WIDGETS, type WidgetDef } from '@/features/widgets/registry';
import { cn, clamp } from '@/lib/utils';
import type { DashboardKind, DashboardLook, WidgetInstance, WidgetStyle, WidgetType } from '@/types';
import { toast } from 'sonner';

const ROWS = { short: 64, normal: 76, tall: 92 } as const; // px per grid row
const GAPS = { tight: 10, normal: 16, roomy: 24 } as const;
interface DashCtxValue { row: number; gap: number; look: DashboardLook }
const DashCtx = createContext<DashCtxValue>({ row: 76, gap: 16, look: {} });
const useDash = () => useContext(DashCtx);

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
  const look = dash.look ?? {};
  // switching dashboards slides the grid in from the tab's side
  const pageTransition = useSettings(s => s.pageTransition);
  const panorama = pageTransition === 'panorama';
  const dashIdx = dashboards.findIndex(d => d.id === dash.id);
  const prevDash = useRef(dashIdx);
  const dashDirRef = useRef(1);
  if (prevDash.current !== dashIdx) { dashDirRef.current = dashIdx >= prevDash.current ? 1 : -1; prevDash.current = dashIdx; }
  const dashDir = dashDirRef.current;
  const ROW = ROWS[look.rowHeight ?? 'normal'];
  const GAP = GAPS[look.spacing ?? 'normal'];

  // a dashboard can bring its own accent and background while it's open
  const setOverride = useThemeOverride(s => s.set);
  useEffect(() => {
    setOverride({ accent: look.accent ?? null, preset: look.theme ?? null, background: look.background && look.background !== 'app' ? look.background : null });
  }, [look.accent, look.theme, look.background, setOverride]);
  useEffect(() => () => setOverride({ accent: null, preset: null, background: null }), [setOverride]);
  // the Daily pulse dashboard moved to standby: remove the copy that was added automatically before
  useEffect(() => { useDashboards.getState().removeAutoPulse(); }, []);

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
          <Button size="sm" variant="secondary" onClick={() => setLibraryOpen(true)} aria-label="Add widget"><Plus /><span className="hidden sm:inline">Add widget</span></Button>
          <CustomizePanel />
          <Button size="sm" variant={editing ? 'default' : 'secondary'} onClick={() => setEditing(!editing)} aria-pressed={editing} aria-label={editing ? 'Done' : 'Edit layout'}>{editing ? <><Check /> Done</> : <><LayoutGrid /><span className="hidden sm:inline">Edit layout</span></>}</Button>
          <DashboardMenu />
        </div>
      </div>

      {dash.widgets.length === 0 ? (
        <div className="flex flex-col items-center gap-3 rounded-xl border border-dashed border-border py-20 text-center">
          <LayoutGrid className="size-7 text-muted" /><p className="font-medium">This dashboard is empty</p>
          <Button onClick={() => setLibraryOpen(true)}><Plus /> Add your first widget</Button>
        </div>
      ) : (
        <>
        <DashCtx.Provider value={{ row: ROW, gap: GAP, look }}>
        <DndContext sensors={sensors} collisionDetection={closestCenter} onDragStart={onDragStart} onDragEnd={onDragEnd} onDragCancel={() => setDragId(null)}>
          <SortableContext items={dash.widgets.map(w => w.id)} strategy={rectSortingStrategy}>
            <motion.div key={dash.id} custom={dashDir} initial={panorama ? { x: dashDir * 80, opacity: 0 } : false} animate={{ x: 0, opacity: 1 }} transition={{ x: { type: 'spring', stiffness: 240, damping: 30 }, opacity: { duration: 0.3 } }} className="grid grid-flow-row-dense" style={{ gridTemplateColumns: `repeat(${cols}, minmax(0, 1fr))`, gridAutoRows: `${ROW}px`, gap: GAP }}>
              {dash.widgets.map((w, i) => <SortableWidget key={w.id} widget={w} cols={cols} editing={editing} index={i} />)}
            </motion.div>
          </SortableContext>
          <DragOverlay dropAnimation={{ duration: 220, easing: 'cubic-bezier(0.16, 1, 0.3, 1)' }}>{dragged ? <div className="h-full rounded-xl border border-primary/60 bg-card/95 shadow-2xl shadow-black/40 ring-4 ring-primary/10" style={{ height: (dragged.minimized ? 1 : dragged.h) * ROW + ((dragged.minimized ? 1 : dragged.h) - 1) * GAP }}><div className="flex items-center gap-2 p-4 text-sm font-medium">{(() => { const I = WIDGETS[dragged.type].icon; return <I className="size-4 text-primary" />; })()}{WIDGETS[dragged.type].title}</div></div> : null}</DragOverlay>
        </DndContext>
        </DashCtx.Provider>
        {look.footer && <DashboardFooter name={dash.name} />}
        </>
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
  const { row: ROW, gap: GAP, look } = useDash();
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

  // appearance: per widget first, then the dashboard's defaults
  const color = (widget.settings._color as string | undefined) || null;
  const ownStyle = widget.settings._style as WidgetStyle | 'inherit' | undefined;
  const style: WidgetStyle = ownStyle && ownStyle !== 'inherit' ? ownStyle : look.widgetStyle ?? 'default';
  const title = (widget.settings._title as string | undefined)?.trim() || def.title;
  const hideHeader = !def.chromeless && !editing && (widget.settings._header === 'hide' || (look.titles === 'hidden' && widget.settings._header !== 'show'));
  const smallTitle = look.titles === 'small';
  const largeTitle = look.titles === 'large';
  const showIcon = look.icons !== false;
  const wVar = { '--w': color ?? 'var(--primary)' } as React.CSSProperties;

  const menu = (
    <DropdownMenu>
      <DropdownMenuTrigger asChild><Button variant="subtle" size="icon-xs" aria-label={`${title} options`}><MoreHorizontal /></Button></DropdownMenuTrigger>
      <DropdownMenuContent>
        <DropdownMenuItem onSelect={() => setConfigOpen(true)}><Settings2 /> Customize</DropdownMenuItem>
        <DropdownMenuItem onSelect={() => updateWidget(widget.id, { minimized: !widget.minimized })}>{widget.minimized ? <><Maximize2 /> Expand</> : <><Minus /> Minimize</>}</DropdownMenuItem>
        <DropdownMenuItem onSelect={() => nudge(widget.w < def.max.w ? (cols === 6 ? 2 : 1) : 0, 0)} disabled={widget.w >= def.max.w}>Wider</DropdownMenuItem>
        <DropdownMenuItem onSelect={() => nudge(widget.w > def.min.w ? -(cols === 6 ? 2 : 1) : 0, 0)} disabled={widget.w <= def.min.w}>Narrower</DropdownMenuItem>
        <DropdownMenuItem onSelect={() => nudge(0, 1)} disabled={widget.h >= def.max.h}>Taller</DropdownMenuItem>
        <DropdownMenuItem onSelect={() => nudge(0, -1)} disabled={widget.h <= def.min.h}>Shorter</DropdownMenuItem>
        <DropdownMenuSeparator />
        <DropdownMenuItem danger onSelect={() => { removeWidget(widget.id); toast(`${title} removed`); }}><Trash2 /> Remove</DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );

  return (
    <section ref={frameRef} aria-label={title} style={wVar}
      className={cn('group relative flex h-full flex-col rounded-xl border bg-card transition-[border-color,box-shadow,background-color] duration-300 hover:shadow-lg hover:shadow-black/10',
        chromeless ? 'border-transparent bg-transparent hover:shadow-none' : cn('ds-card border-border', `w-${style}`),
        editing && 'border-dashed border-primary/40 ring-1 ring-primary/10')}>
      {!chromeless && !hideHeader ? (
        <header className={cn('flex shrink-0 items-center gap-2', smallTitle ? 'h-10 px-4' : largeTitle ? 'h-[60px] px-6 pt-1' : 'h-12 px-4')}>
          <span className={cn('absolute left-1 top-3.5 z-10 transition-opacity', editing ? 'opacity-100' : 'opacity-0 group-hover:opacity-100 focus-within:opacity-100')}>{handle}</span>
          {showIcon && <span className={cn('grid shrink-0 place-items-center rounded-md', smallTitle ? 'size-5' : 'size-6')} style={{ background: 'color-mix(in srgb, var(--w) 16%, transparent)', color: 'var(--w)' }}><def.icon className={smallTitle ? 'size-3' : 'size-3.5'} /></span>}
          {(() => {
            const cls = smallTitle ? 'truncate text-[11px] font-semibold uppercase tracking-wider text-muted' : largeTitle ? 'truncate text-[clamp(16px,1.35vw,22px)] font-bold tracking-tight' : 'truncate text-[15px] font-semibold';
            return def.link
              ? <Link to={def.link} className={cn('group/t flex min-w-0 items-center gap-1 hover:text-[var(--w)]', cls)}>{title}<ArrowUpRight className="size-3.5 shrink-0 opacity-0 group-hover/t:opacity-100" /></Link>
              : <h3 className={cls}>{title}</h3>;
          })()}
          <div className="ml-auto flex items-center">{menu}</div>
        </header>
      ) : (
        <div className="absolute right-2 top-2 z-10 flex gap-1 rounded-lg opacity-0 transition-opacity group-hover:opacity-100 focus-within:opacity-100 [&_button]:bg-[color-mix(in_srgb,var(--elevated)_85%,transparent)]">
          {handle}
          {chromeless ? <Button variant="subtle" size="icon-xs" onClick={() => setConfigOpen(true)} aria-label={`Customize ${title}`}><Settings2 /></Button> : menu}
        </div>
      )}
      <AnimatePresence initial={false}>
        {!widget.minimized && (
          <motion.div key="body" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.18 }} className={cn('min-h-0 flex-1 overflow-hidden', chromeless ? 'px-1' : hideHeader ? (widget.type === 'photo' ? 'p-1.5' : 'p-4') : largeTitle ? 'px-6 pb-6' : 'px-4 pb-4')}>
            <ErrorBoundary compact><Comp widget={widget} settings={widget.settings} setSettings={setSettings} /></ErrorBoundary>
          </motion.div>
        )}
      </AnimatePresence>
      {editing && cols > 1 && (
        <>
          <button onClick={() => removeWidget(widget.id)} className="absolute -right-2 -top-2 z-10 grid size-6 place-items-center rounded-full border border-border bg-elevated text-muted hover:text-danger" aria-label={`Remove ${title}`}><Trash2 className="size-3" /></button>
          <div onPointerDown={startResize} role="slider" tabIndex={0} aria-label={`Resize ${title}. Use arrow keys.`} aria-valuetext={`${widget.w} by ${widget.h}`}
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

const WIDGET_STYLES: { value: WidgetStyle; label: string }[] = [
  { value: 'default', label: 'Default' }, { value: 'tinted', label: 'Tinted' }, { value: 'bold', label: 'Bold' }, { value: 'bar', label: 'Accent bar' }, { value: 'transparent', label: 'Transparent' },
];

function ColorSwatches({ value, onChange, allowNone, noneLabel = 'Theme' }: { value: string | null | undefined; onChange: (v: string | null) => void; allowNone?: boolean; noneLabel?: string }) {
  return (
    <div className="flex flex-wrap items-center gap-1.5" role="radiogroup" aria-label="Colour">
      {allowNone && <button type="button" role="radio" aria-checked={!value} onClick={() => onChange(null)} className={cn('h-6 rounded-full border border-border px-2 text-[11px] text-muted hover:text-text', !value && 'border-primary text-text ring-2 ring-primary/30')}>{noneLabel}</button>}
      {ACCENTS.map(c => <button key={c} type="button" role="radio" aria-checked={value?.toLowerCase() === c.toLowerCase()} aria-label={`Colour ${c}`} onClick={() => onChange(c)} className={cn('size-6 rounded-full transition-transform hover:scale-110', value?.toLowerCase() === c.toLowerCase() && 'ring-2 ring-text ring-offset-2 ring-offset-[var(--elevated)]')} style={{ background: c }} />)}
      <input type="color" value={value ?? '#9585f5'} onChange={e => onChange(e.target.value)} className="size-6 cursor-pointer rounded-full border-0 bg-transparent" aria-label="Custom colour" />
    </div>
  );
}

function WidgetSettingsDialog({ open, onOpenChange, def, widget, onChange }: { open: boolean; onOpenChange: (v: boolean) => void; def: WidgetDef; widget: WidgetInstance; onChange: (p: Record<string, unknown>) => void }) {
  const st = widget.settings;
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent title={`Customize ${(st._title as string) || def.title}`} className="max-w-lg">
        <div className="flex max-h-[65vh] flex-col gap-5 overflow-y-auto pr-1">
          {!def.chromeless && (
            <section className="flex flex-col gap-3">
              <h4 className="text-xs font-semibold uppercase tracking-wider text-muted">Appearance</h4>
              <Field label="Title"><Input defaultValue={(st._title as string) ?? ''} placeholder={def.title} onChange={e => onChange({ _title: e.target.value })} /></Field>
              <div className="flex flex-col gap-1.5"><span className="text-[13px] font-medium">Colour</span><ColorSwatches value={st._color as string | undefined} onChange={v => onChange({ _color: v })} allowNone /></div>
              <Field label="Style"><Select value={(st._style as string) ?? 'inherit'} onValueChange={v => onChange({ _style: v })} options={[{ value: 'inherit', label: 'Same as dashboard' }, ...WIDGET_STYLES]} /></Field>
              <label className="flex items-center justify-between text-sm">Show title bar<Switch checked={st._header !== 'hide'} onCheckedChange={x => onChange({ _header: x ? 'show' : 'hide' })} /></label>
            </section>
          )}
          {def.settings && (
            <section className="flex flex-col gap-4">
              {!def.chromeless && <h4 className="text-xs font-semibold uppercase tracking-wider text-muted">Settings</h4>}
              {def.settings.map(f => {
                const v = st[f.key];
                if ('showIf' in f && f.showIf && String(st[f.showIf.key] ?? '') !== f.showIf.value) return null;
                if (f.type === 'boolean') return <label key={f.key} className="flex items-center justify-between text-sm">{f.label}<Switch checked={v === undefined ? ['showWeather', 'date', 'showEmoji', 'clocks', 'labels'].includes(f.key) : !!v} onCheckedChange={x => onChange({ [f.key]: x })} /></label>;
                if (f.type === 'select') return <Field key={f.key} label={f.label}><Select value={String(v ?? f.options[0].value)} onValueChange={x => onChange({ [f.key]: x })} options={f.options} /></Field>;
                if (f.type === 'textarea') return <Field key={f.key} label={f.label} hint={f.hint}><Textarea defaultValue={String(v ?? '')} placeholder={f.placeholder} onChange={e => onChange({ [f.key]: e.target.value })} className="min-h-28" /></Field>;
                if (f.type === 'zones') {
                  const sel = (v as string[] | undefined) ?? (widget.type === 'pulse-map' ? DEFAULT_CITIES : []);
                  return (
                    <div key={f.key} className="flex flex-col gap-1.5">
                      <span className="text-xs font-medium text-muted">{f.label}</span>
                      <div className="grid max-h-56 grid-cols-2 gap-x-3 gap-y-1 overflow-y-auto rounded-lg border border-border p-2 sm:grid-cols-3">
                        {Object.entries(ZONES).map(([tz, z]) => (
                          <label key={tz} className="flex items-center gap-2 text-[13px]"><input type="checkbox" className="accent-[var(--primary)]" checked={sel.includes(tz)} onChange={e => onChange({ [f.key]: e.target.checked ? [...sel, tz] : sel.filter(x => x !== tz) })} />{z.name}</label>
                        ))}
                      </div>
                      {f.hint && <span className="text-xs text-muted">{f.hint}</span>}
                    </div>
                  );
                }
                if (f.type === 'datetime') return <Field key={f.key} label={f.label}><Input type="datetime-local" defaultValue={String(v ?? '')} onChange={e => onChange({ [f.key]: e.target.value })} /></Field>;
                if (f.type === 'image') return <ImageField key={f.key} label={f.label} hint={f.hint} has={!!v} onPick={async file => { await idbSet(widgetImageKey(widget.id, f.key), file); onChange({ [f.key]: String(Date.now()) }); }} onRemove={async () => { await idbDel(widgetImageKey(widget.id, f.key)); onChange({ [f.key]: '' }); }} />;
                return <Field key={f.key} label={f.label}><Input type={f.type === 'number' ? 'number' : 'text'} defaultValue={String(v ?? '')} placeholder={'placeholder' in f ? f.placeholder : undefined} onChange={e => onChange({ [f.key]: f.type === 'number' ? Number(e.target.value) : e.target.value })} /></Field>;
              })}
            </section>
          )}
        </div>
        <DialogFooter><Button onClick={() => onOpenChange(false)}>Done</Button></DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

function ImageField({ label, hint, has, onPick, onRemove }: { label: string; hint?: string; has: boolean; onPick: (f: File) => void; onRemove: () => void }) {
  const ref = useRef<HTMLInputElement>(null);
  return (
    <div className="flex flex-col gap-1.5">
      <span className="text-[13px] font-medium">{label}</span>
      <div className="flex gap-2">
        <Button type="button" size="sm" variant="secondary" onClick={() => ref.current?.click()}><ImagePlus /> {has ? 'Change image' : 'Choose image'}</Button>
        {has && <Button type="button" size="sm" variant="ghost" onClick={onRemove}>Remove</Button>}
      </div>
      {hint && <span className="text-xs text-muted">{hint}</span>}
      <input ref={ref} type="file" accept="image/*" hidden aria-label={label} onChange={e => { const f = e.target.files?.[0]; if (!f) return; if (f.size > 12e6) { toast.error('Please choose an image under 12 MB'); return; } onPick(f); e.target.value = ''; }} />
    </div>
  );
}

/** Bottom bar like a wall display: logo, dashboard name and a big clock. */
function DashboardFooter({ name }: { name: string }) {
  const now = useNow(1000);
  const tf = useSettings(s => s.timeFormat);
  return (
    <motion.footer initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.2 }} className="mt-5 flex items-center justify-between gap-4 px-1" aria-label="Dashboard footer">
      <div className="flex min-w-0 items-center gap-3"><Logo size={34} /><span className="truncate text-[clamp(18px,1.7vw,28px)] font-medium tracking-tight">{name}</span></div>
      <span className="text-[clamp(22px,2vw,32px)] font-medium tracking-tight tnum">{format(now, tf === '24h' ? 'HH:mm' : 'h:mm a')}</span>
    </motion.footer>
  );
}

/** Dashboard-wide look: accent, background, widget style, titles and spacing. */
function CustomizePanel() {
  const dash = useActiveDashboard();
  const setLook = useDashboards(s => s.setLook);
  const look = dash.look ?? {};
  const set = (p: Partial<DashboardLook>) => setLook(dash.id, p);
  const bgs: { value: NonNullable<DashboardLook['background']>; label: string; icon: React.ComponentType<{ className?: string }> }[] = [
    { value: 'app', label: 'App', icon: Layers }, { value: 'plain', label: 'Plain', icon: Square }, { value: 'gradient', label: 'Gradient', icon: Sunrise },
    { value: 'aurora', label: 'Aurora', icon: Waves }, { value: 'dots', label: 'Dots', icon: Grip }, { value: 'grid', label: 'Grid', icon: Grid3x3 },
  ];
  const row = (label: string, children: React.ReactNode) => <div className="flex flex-col gap-1.5"><span className="text-[13px] font-medium">{label}</span>{children}</div>;
  return (
    <Popover>
      <PopoverTrigger asChild><Button size="sm" variant="secondary" aria-label="Customize"><Paintbrush /><span className="hidden sm:inline">Customize</span></Button></PopoverTrigger>
      <PopoverContent className="w-[min(92vw,380px)] p-0" aria-label="Customize dashboard">
        <div className="flex items-center justify-between border-b border-border px-4 py-3">
          <div><p className="text-sm font-semibold">Customize “{dash.name}”</p><p className="text-xs text-muted">Only affects this dashboard.</p></div>
          {Object.keys(look).length > 0 && <Button size="xs" variant="ghost" onClick={() => setLook(dash.id, null)}><RotateCcw /> Reset</Button>}
        </div>
        <div className="flex max-h-[min(70vh,560px)] flex-col gap-4 overflow-y-auto p-4">
          {row('Theme', <Select value={look.theme ?? 'app'} onValueChange={v => set({ theme: v === 'app' ? null : v })} ariaLabel="Dashboard theme" options={[{ value: 'app', label: 'Same as the app' }, ...THEMES.map(t => ({ value: t.id, label: t.name }))]} />)}
          {row('Accent colour', <ColorSwatches value={look.accent} onChange={v => set({ accent: v })} allowNone noneLabel={look.theme ? 'Theme accent' : 'App accent'} />)}
          {row('Background', (
            <div className="grid grid-cols-6 gap-1.5" role="radiogroup" aria-label="Dashboard background">
              {bgs.map(b => (
                <button key={b.value} type="button" role="radio" aria-checked={(look.background ?? 'app') === b.value} onClick={() => set({ background: b.value })}
                  className={cn('flex flex-col items-center gap-1 rounded-lg border px-1 py-2 text-[10px] transition-colors', (look.background ?? 'app') === b.value ? 'border-primary bg-primary/10 text-text' : 'border-border text-muted hover:text-text')}>
                  <b.icon className="size-3.5" />{b.label}
                </button>
              ))}
            </div>
          ))}
          {row('Widget style', (
            <div className="grid grid-cols-5 gap-1.5" role="radiogroup" aria-label="Widget style">
              {WIDGET_STYLES.map(s => (
                <button key={s.value} type="button" role="radio" aria-checked={(look.widgetStyle ?? 'default') === s.value} onClick={() => set({ widgetStyle: s.value })}
                  className={cn('flex flex-col items-center gap-1.5 rounded-lg border p-1.5 text-[10px] transition-colors', (look.widgetStyle ?? 'default') === s.value ? 'border-primary text-text' : 'border-border text-muted hover:text-text')}>
                  <span className={cn('ds-card block h-7 w-full rounded-md border border-border bg-card', `w-${s.value}`)} style={{ '--w': 'var(--primary)' } as React.CSSProperties} />
                  {s.label}
                </button>
              ))}
            </div>
          ))}
          {row('Widget titles', <Segmented value={look.titles ?? 'normal'} onChange={v => set({ titles: v })} options={[{ value: 'large', label: 'Large' }, { value: 'normal', label: 'Normal' }, { value: 'small', label: 'Small' }, { value: 'hidden', label: 'Hidden' }]} />)}
          <label className="flex items-center justify-between text-[13px] font-medium">Footer with name and clock<Switch checked={!!look.footer} onCheckedChange={v => set({ footer: v })} /></label>
          <label className="flex items-center justify-between text-[13px] font-medium">Icons in titles<Switch checked={look.icons !== false} onCheckedChange={v => set({ icons: v })} /></label>
          {row('Spacing', <Segmented value={look.spacing ?? 'normal'} onChange={v => set({ spacing: v })} options={[{ value: 'tight', label: 'Tight' }, { value: 'normal', label: 'Normal' }, { value: 'roomy', label: 'Roomy' }]} />)}
          {row('Row height', <Segmented value={look.rowHeight ?? 'normal'} onChange={v => set({ rowHeight: v })} options={[{ value: 'short', label: 'Short' }, { value: 'normal', label: 'Normal' }, { value: 'tall', label: 'Tall' }]} />)}
          <p className="text-xs text-muted">Tip: each widget can also get its own colour, style and title from its ••• menu → Customize.</p>
        </div>
      </PopoverContent>
    </Popover>
  );
}

function WidgetLibrary({ open, onOpenChange }: { open: boolean; onOpenChange: (v: boolean) => void }) {
  const addWidget = useDashboards(s => s.addWidget);
  const dash = useActiveDashboard();
  const [q, setQ] = useState('');
  const list = Object.values(WIDGETS).filter(w => !w.type.startsWith('pulse-') && `${w.title} ${w.description}`.toLowerCase().includes(q.toLowerCase()));
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent title="Widget library" description="Every widget works on its own and can be added more than once." className="max-w-2xl">
        <div className="relative mb-3"><Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted" /><Input value={q} onChange={e => setQ(e.target.value)} placeholder="Search widgets" className="pl-9" aria-label="Search widgets" /></div>
        <div className="ds-stagger grid gap-2 sm:grid-cols-2">
          {list.map(w => {
            const count = dash.widgets.filter(x => x.type === w.type).length;
            return (
              <button key={w.type} onClick={() => { addWidget(w.type as WidgetType, w.size, w.defaults); toast.success(`${w.title} added`); onOpenChange(false); }}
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
        <form onSubmit={e => { e.preventDefault(); create(name.trim() || { pulse: 'Daily pulse', personal: 'Personal', work: 'Work', entertainment: 'Entertainment', custom: 'My dashboard' }[kind], kind); onOpenChange(false); }} className="flex flex-col gap-4">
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
