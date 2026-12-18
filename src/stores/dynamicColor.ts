import { create } from 'zustand';

/** Vivid colours from the album that's playing, used by the "dynamic colour" setting. Not persisted. */
export const useDynamicColor = create<{ colors: [string, string] | null; set: (c: [string, string] | null) => void }>(set => ({
  colors: null,
  set: colors => set({ colors }),
}));
