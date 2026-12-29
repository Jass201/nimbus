import { create } from 'zustand';
import { useSettings } from './settings';

type Bg = 'plain' | 'gradient' | 'aurora' | 'dots' | 'grid';

/** Temporary appearance overrides, e.g. a dashboard with its own accent or background. Not persisted. */
export const useThemeOverride = create<{ accent: string | null; background: Bg | null; preset: string | null; set: (p: { accent?: string | null; background?: Bg | null; preset?: string | null }) => void }>(set => ({
  accent: null,
  preset: null,
  background: null,
  set: p => set(p),
}));

export function useEffectiveBackground() {
  const app = useSettings(s => s.background);
  const o = useThemeOverride(s => s.background);
  return o ?? app;
}
