import { createPersisted } from './persist';

export type ThemeMode = 'dark' | 'light' | 'system';
export interface Settings {
  profileName: string;
  profileEmoji: string;
  theme: ThemeMode;
  accent: string;
  secondaryAccent: string;
  background: 'plain' | 'gradient' | 'image';
  density: 'comfortable' | 'compact';
  sidebar: 'expanded' | 'collapsed' | 'auto';
  sidebarCollapsed: boolean;
  animations: 'system' | 'full' | 'reduced';
  language: 'en';
  dateFormat: string;
  timeFormat: '24h' | '12h';
  weekStart: 0 | 1;
  weatherUnits: 'celsius' | 'fahrenheit';
  weatherLocation: { name: string; lat: number; lon: number } | null;
  worldClocks: { id: string; tz: string; label: string }[];
  notify: { browser: boolean; sound: boolean; event: boolean; task: boolean; overdue: boolean; habit: boolean; timer: boolean; alarm: boolean; habitTime: string };
  defaultDashboardId: string | null;
  spotifyClientId: string;
  supabaseUrl: string;
  supabaseAnonKey: string;
  onboarded: boolean;
  set: (patch: Partial<Omit<Settings, 'set' | 'reset'>>) => void;
  reset: () => void;
}

const defaults: Omit<Settings, 'set' | 'reset'> = {
  profileName: '',
  profileEmoji: '',
  theme: 'dark',
  accent: '#9585F5',
  secondaryAccent: '#729CF5',
  background: 'plain',
  density: 'comfortable',
  sidebar: 'expanded',
  sidebarCollapsed: false,
  animations: 'system',
  language: 'en',
  dateFormat: 'EEE, d MMM yyyy',
  timeFormat: '24h',
  weekStart: 1,
  weatherUnits: 'celsius',
  weatherLocation: null,
  worldClocks: [],
  notify: { browser: false, sound: true, event: true, task: true, overdue: true, habit: true, timer: true, alarm: true, habitTime: '20:00' },
  defaultDashboardId: null,
  spotifyClientId: import.meta.env.VITE_SPOTIFY_CLIENT_ID ?? '',
  supabaseUrl: import.meta.env.VITE_SUPABASE_URL ?? '',
  supabaseAnonKey: import.meta.env.VITE_SUPABASE_ANON_KEY ?? '',
  onboarded: false,
};

export const useSettings = createPersisted<Settings>('settings', set => ({
  ...defaults,
  set: patch => set(patch),
  reset: () => set({ ...defaults }),
}));

export const ACCENTS = ['#9585F5', '#729CF5', '#5EC4D6', '#75C99A', '#E8B66D', '#E88E6D', '#E87979', '#E079C4'];
