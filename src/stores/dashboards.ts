import { createPersisted } from './persist';
import { tomb } from './tombstones';
import { uid, nowIso } from '@/lib/utils';
import type { Dashboard, DashboardKind, DashboardLook, WidgetInstance, WidgetType } from '@/types';

const w = (type: WidgetType, width: number, height: number, settings: Record<string, unknown> = {}): WidgetInstance => ({ id: uid(), type, w: width, h: height, minimized: false, settings });

export function presetWidgets(kind: DashboardKind): WidgetInstance[] {
  switch (kind) {
    case 'pulse':
      // order matters: the grid packs densely, so this fills a 12 × 10 wall like a TV dashboard
      return [w('pulse-tasks', 3, 7), w('pulse-agenda', 3, 7), w('pulse-habits', 3, 3), w('pulse-week', 3, 3), w('pulse-map', 6, 7), w('pulse-gauge', 3, 3), w('pulse-activity', 3, 3)];
    case 'work':
      return [w('greeting', 12, 2, { style: 'accent' }), w('upcoming', 4, 4), w('tasks', 4, 4), w('calendar', 4, 4), w('focus', 3, 3), w('progress', 3, 3), w('quicknote', 3, 3), w('worldclock', 3, 3), w('bookmarks', 6, 2, { category: 'Work' }), w('stats', 6, 2)];
    case 'entertainment':
      return [w('greeting', 12, 2, { style: 'album' }), w('music', 8, 4), w('lyrics', 4, 4), w('quote', 4, 2), w('habits', 4, 3), w('bookmarks', 4, 3, { category: 'Entertainment' })];
    case 'custom':
      return [w('greeting', 12, 2)];
    default:
      return [w('greeting', 12, 2, { style: 'accent' }), w('upcoming', 4, 4), w('tasks', 4, 4), w('quicknote', 4, 4), w('music', 5, 3), w('weather', 2, 3), w('focus', 2, 3), w('quote', 3, 3), w('habits', 4, 3), w('calendar', 4, 4), w('progress', 4, 3)];
  }
}

export const PULSE_LOOK: DashboardLook = { theme: 'pulse', footer: true, titles: 'large', icons: false };
const make = (name: string, kind: DashboardKind): Dashboard => ({ id: uid(), name, kind, widgets: presetWidgets(kind), look: kind === 'pulse' ? { ...PULSE_LOOK } : {}, createdAt: nowIso(), updatedAt: nowIso() });

interface S {
  dashboards: Dashboard[];
  activeId: string;
  editing: boolean;
  setActive: (id: string) => void;
  setEditing: (v: boolean) => void;
  create: (name: string, kind: DashboardKind) => string;
  rename: (id: string, name: string) => void;
  duplicate: (id: string) => void;
  remove: (id: string) => void;
  resetDashboard: (id: string) => void;
  addWidget: (type: WidgetType, size: { w: number; h: number }, settings?: Record<string, unknown>) => void;
  setLook: (id: string, patch: Partial<DashboardLook> | null) => void;
  updateWidget: (wid: string, patch: Partial<WidgetInstance>) => void;
  updateWidgetSettings: (wid: string, patch: Record<string, unknown>) => void;
  removeWidget: (wid: string) => void;
  moveWidget: (fromId: string, toId: string) => void;
  /** the Daily pulse tiles now live in standby; this removes the dashboard added automatically before */
  pulseRemoved: boolean;
  removeAutoPulse: () => void;
}

const initial = [make('Personal', 'personal'), make('Work', 'work'), make('Entertainment', 'entertainment')];

export const useDashboards = createPersisted<S>('dashboards', (set, get) => {
  const mutateActive = (fn: (widgets: WidgetInstance[]) => WidgetInstance[]) =>
    set(s => ({ dashboards: s.dashboards.map(d => (d.id === s.activeId ? { ...d, widgets: fn(d.widgets), updatedAt: nowIso() } : d)) }));
  return {
    dashboards: initial,
    activeId: initial[0].id,
    editing: false,
    pulseRemoved: false,
    removeAutoPulse: () => {
      const s = get(); if (s.pulseRemoved) return;
      const auto = s.dashboards.filter(d => d.kind === 'pulse' && d.name === 'Daily pulse');
      auto.forEach(d => tomb('dashboards', d.id));
      const rest = s.dashboards.filter(d => !auto.includes(d));
      if (!rest.length) { set({ pulseRemoved: true }); return; }
      set({ dashboards: rest, activeId: rest.some(d => d.id === s.activeId) ? s.activeId : rest[0].id, pulseRemoved: true });
    },
    setActive: activeId => set({ activeId }),
    setEditing: editing => set({ editing }),
    create: (name, kind) => { const d = make(name, kind); set(s => ({ dashboards: [...s.dashboards, d], activeId: d.id })); return d.id; },
    rename: (id, name) => set(s => ({ dashboards: s.dashboards.map(d => (d.id === id ? { ...d, name, updatedAt: nowIso() } : d)) })),
    duplicate: id => {
      const src = get().dashboards.find(d => d.id === id); if (!src) return;
      const copy: Dashboard = { ...src, id: uid(), name: `${src.name} copy`, kind: 'custom', widgets: src.widgets.map(x => ({ ...x, id: uid() })), createdAt: nowIso(), updatedAt: nowIso() };
      set(s => ({ dashboards: [...s.dashboards, copy], activeId: copy.id }));
    },
    remove: id => {
      if (get().dashboards.length <= 1) return;
      tomb('dashboards', id);
      set(s => { const rest = s.dashboards.filter(d => d.id !== id); return { dashboards: rest, activeId: s.activeId === id ? rest[0].id : s.activeId }; });
    },
    resetDashboard: id => set(s => ({ dashboards: s.dashboards.map(d => (d.id === id ? { ...d, widgets: presetWidgets(d.kind), ...(d.kind === 'pulse' ? { look: { ...PULSE_LOOK } } : {}), updatedAt: nowIso() } : d)) })),
    addWidget: (type, size, settings) => mutateActive(ws => [...ws, w(type, size.w, size.h, settings ?? {})]),
    setLook: (id, patch) => set(s => ({ dashboards: s.dashboards.map(d => (d.id === id ? { ...d, look: patch ? { ...d.look, ...patch } : {}, updatedAt: nowIso() } : d)) })),
    updateWidget: (wid, patch) => mutateActive(ws => ws.map(x => (x.id === wid ? { ...x, ...patch } : x))),
    updateWidgetSettings: (wid, patch) => mutateActive(ws => ws.map(x => (x.id === wid ? { ...x, settings: { ...x.settings, ...patch } } : x))),
    removeWidget: wid => mutateActive(ws => ws.filter(x => x.id !== wid)),
    moveWidget: (fromId, toId) => mutateActive(ws => {
      const from = ws.findIndex(x => x.id === fromId), to = ws.findIndex(x => x.id === toId);
      if (from < 0 || to < 0) return ws;
      const next = [...ws]; const [it] = next.splice(from, 1); next.splice(to, 0, it); return next;
    }),
  };
});

export const useActiveDashboard = () => useDashboards(s => s.dashboards.find(d => d.id === s.activeId) ?? s.dashboards[0]);
