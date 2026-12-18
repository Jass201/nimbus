import { createPersisted } from './persist';
import { uid, nowIso } from '@/lib/utils';
import { useSettings } from './settings';
import type { AppNotification, NotificationKind } from '@/types';
import { toast } from 'sonner';

interface S {
  items: AppNotification[];
  fired: Record<string, string>; // dedupe keys → when fired
  push: (n: { kind: NotificationKind; title: string; body?: string; link?: string; key?: string }) => void;
  markRead: (id: string) => void;
  markAllRead: () => void;
  dismiss: (id: string) => void;
  clear: () => void;
}

let audioCtx: AudioContext | null = null;
export function chime() {
  try {
    audioCtx ??= new AudioContext();
    const c = audioCtx;
    [660, 880, 990].forEach((f, i) => {
      const o = c.createOscillator(), g = c.createGain();
      o.frequency.value = f; o.type = 'sine';
      const t = c.currentTime + i * 0.16;
      g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(0.18, t + 0.02); g.gain.exponentialRampToValueAtTime(0.001, t + 0.9);
      o.connect(g).connect(c.destination); o.start(t); o.stop(t + 1);
    });
  } catch { /* audio not available */ }
}

export const useNotifications = createPersisted<S>('notifications', (set, get) => ({
  items: [],
  fired: {},
  push: ({ kind, title, body = '', link, key }) => {
    if (key && get().fired[key]) return;
    const prefs = useSettings.getState().notify;
    if (kind !== 'system' && prefs[kind] === false) return;
    const n: AppNotification = { id: uid(), kind, title, body, link, createdAt: nowIso(), read: false };
    set(s => ({ items: [n, ...s.items].slice(0, 100), fired: key ? { ...s.fired, [key]: nowIso() } : s.fired }));
    toast(title, { description: body || undefined });
    if (prefs.sound && kind !== 'system') chime();
    if (prefs.browser && 'Notification' in window && Notification.permission === 'granted' && document.visibilityState !== 'visible') {
      try { new Notification(title, { body, icon: `${import.meta.env.BASE_URL}favicon.svg`, tag: key }); } catch { /* ignore */ }
    }
  },
  markRead: id => set(s => ({ items: s.items.map(n => (n.id === id ? { ...n, read: true } : n)) })),
  markAllRead: () => set(s => ({ items: s.items.map(n => ({ ...n, read: true })) })),
  dismiss: id => set(s => ({ items: s.items.filter(n => n.id !== id) })),
  clear: () => set({ items: [] }),
}));
export const notify = (n: Parameters<S['push']>[0]) => useNotifications.getState().push(n);
