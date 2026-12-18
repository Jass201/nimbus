import { createPersisted } from '@/stores/persist';

/** What you played with the YouTube player in DAYSPACE, kept on this device (last 40). */
export interface YtHistoryItem { id: string; name: string; artist: string; at: string }
export const useYtHistory = createPersisted<{ items: YtHistoryItem[]; push: (i: Omit<YtHistoryItem, 'at'>) => void; clear: () => void }>('yt-history', set => ({
  items: [],
  push: i => set(s => ({ items: [{ ...i, at: new Date().toISOString() }, ...s.items.filter(x => x.id !== i.id)].slice(0, 40) })),
  clear: () => set({ items: [] }),
}));
