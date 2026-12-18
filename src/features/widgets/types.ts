import type { WidgetInstance } from '@/types';
export interface WidgetProps<S = Record<string, unknown>> {
  widget: WidgetInstance;
  settings: S;
  setSettings: (patch: Partial<S>) => void;
}
export type SettingField =
  | { key: string; label: string; type: 'boolean' }
  | { key: string; label: string; type: 'select'; options: { value: string; label: string }[] }
  | { key: string; label: string; type: 'text'; placeholder?: string }
  | { key: string; label: string; type: 'number'; min?: number; max?: number };
