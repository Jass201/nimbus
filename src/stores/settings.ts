import { createPersisted } from './persist';
import type { CardStyle, RadiusStyle, NavLayout, FontId, SurfaceKey } from '@/app/themes';

export type ThemeMode = 'dark' | 'light' | 'system';
export interface StandbySettings {
  enabled: boolean;
  idleMinutes: number;
  clock: 'digital' | 'analog' | 'minimal';
  showSeconds: boolean;
  showDate: boolean;
  showWeather: boolean;
  showEvents: boolean;
  showMusic: boolean;
  showLyrics: boolean;
  video: 'featured' | 'corner';
  background: 'app' | 'theme' | 'black' | 'gradient' | 'aurora' | 'image' | 'artwork';
  brightness: number;
  imageDim: number;
  motion: boolean;
  keepAwake: boolean;
}
export interface Settings {
  profileName: string;
  profileEmoji: string;
  theme: ThemeMode;
  accent: string;
  secondaryAccent: string;
  dynamicColor: 'off' | 'accent' | 'tint';
  ambience: boolean;
  ambienceStrength: number;
  onlineLyrics: boolean;
  musicProvider: 'spotify' | 'youtube';
  googleClientId: string;
  themePreset: string;
  surfaceOverrides: Partial<Record<SurfaceKey, string>>;
  background: 'plain' | 'gradient' | 'aurora' | 'dots' | 'grid' | 'image';
  bgDim: number;
  cardStyle: CardStyle;
  radius: RadiusStyle;
  font: FontId;
  navLayout: NavLayout;
  contentWidth: 'normal' | 'wide' | 'full';
  standby: StandbySettings;
  density: 'comfortable' | 'compact';
  sidebar: 'expanded' | 'collapsed' | 'auto';
  sidebarCollapsed: boolean;
  sidebarPeek: boolean;
  pageTransition: 'panorama' | 'fade' | 'none';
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

export const STANDBY_DEFAULTS: StandbySettings = { enabled: true, idleMinutes: 5, clock: 'digital', showSeconds: false, showDate: true, showWeather: true, showEvents: true, showMusic: true, showLyrics: true, video: 'featured', background: 'app', brightness: 100, imageDim: 35, motion: true, keepAwake: false };
/** Stored standby settings merged over defaults, so older saves gain new options. */
export const useStandbySettings = () => ({ ...STANDBY_DEFAULTS, ...useSettings(s => s.standby) });

const defaults: Omit<Settings, 'set' | 'reset'> = {
  profileName: '',
  profileEmoji: '',
  theme: 'dark',
  accent: '#9585F5',
  secondaryAccent: '#729CF5',
  dynamicColor: 'off',
  ambience: false,
  ambienceStrength: 45,
  onlineLyrics: true,
  musicProvider: 'spotify',
  googleClientId: '',
  themePreset: 'charcoal',
  surfaceOverrides: {},
  background: 'plain',
  bgDim: 30,
  cardStyle: 'bordered',
  radius: 'default',
  font: 'inter',
  navLayout: 'sidebar',
  contentWidth: 'wide',
  standby: STANDBY_DEFAULTS,
  density: 'comfortable',
  sidebar: 'expanded',
  sidebarCollapsed: false,
  sidebarPeek: true,
  pageTransition: 'panorama',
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

export const ACCENTS = ['#9585F5', '#729CF5', '#6C9EF8', '#5EC4D6', '#4FC3C7', '#75C99A', '#B8D46A', '#E8B66D', '#E0A872', '#E88E6D', '#E87979', '#E58FB0', '#E079C4', '#C49BE8', '#D4D4D8'];
