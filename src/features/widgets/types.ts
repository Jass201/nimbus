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
  | { key: string; label: string; type: 'number'; min?: number; max?: number }
  | { key: string; label: string; type: 'textarea'; placeholder?: string; hint?: string }
  | { key: string; label: string; type: 'datetime' }
  | { key: string; label: string; type: 'image'; hint?: string; showIf?: { key: string; value: string } }
  | { key: string; label: string; type: 'zones'; hint?: string };

/** IndexedDB key for an image a widget keeps. */
export const widgetImageKey = (widgetId: string, key: string) => `widget-image:${widgetId}:${key}`;
