/** Theme presets, interface styles and font options. */

export type SurfaceKey = 'bg' | 'sidebar' | 'card' | 'elevated' | 'border' | 'text' | 'muted';
export type Surface = Record<SurfaceKey, string>;

export interface ThemePreset {
  id: string;
  name: string;
  dark: Surface;
  light: Surface;
  accent: string;
  secondary: string;
}

const s = (bg: string, sidebar: string, card: string, elevated: string, border: string, text: string, muted: string): Surface => ({ bg, sidebar, card, elevated, border, text, muted });

const LIGHT_DEFAULT = s('#f4f4f7', '#ececf1', '#ffffff', '#f7f7fa', '#dfe0e6', '#1b1c22', '#6b6e7b');

export const THEMES: ThemePreset[] = [
  { id: 'pulse', name: 'Pulse', accent: '#2fc8f5', secondary: '#22d36b', dark: s('#18153d', '#1c1946', '#272559', '#302e66', '#3a3874', '#f4f4ff', '#a9abd6'), light: s('#eef0fb', '#e4e6f6', '#ffffff', '#f5f6fd', '#d9dcef', '#17153a', '#5f6290') },
  { id: 'charcoal', name: 'Charcoal', accent: '#9585F5', secondary: '#729CF5', dark: s('#17181d', '#1d1e24', '#23252c', '#292b33', '#353740', '#f1f1f5', '#9295a3'), light: LIGHT_DEFAULT },
  { id: 'midnight', name: 'Midnight', accent: '#6C9EF8', secondary: '#5EC4D6', dark: s('#0f1420', '#131a28', '#18202f', '#1e2738', '#2a3447', '#e8edf7', '#8b95a9'), light: s('#f3f6fb', '#e9eef6', '#ffffff', '#f6f8fc', '#d9e0eb', '#141a26', '#66708a') },
  { id: 'graphite', name: 'Graphite', accent: '#D4D4D8', secondary: '#A1A1AA', dark: s('#161616', '#1b1b1b', '#212121', '#282828', '#343434', '#ededed', '#9a9a9a'), light: s('#f5f5f5', '#ededed', '#ffffff', '#fafafa', '#e0e0e0', '#1a1a1a', '#6e6e6e') },
  { id: 'oled', name: 'Pure black', accent: '#9585F5', secondary: '#729CF5', dark: s('#000000', '#070707', '#0e0e10', '#151518', '#232328', '#f2f2f5', '#8a8a94'), light: LIGHT_DEFAULT },
  { id: 'forest', name: 'Forest', accent: '#75C99A', secondary: '#B8D46A', dark: s('#121814', '#161e19', '#1b241e', '#212c25', '#2e3a32', '#e9f0ea', '#8fa094'), light: s('#f3f6f2', '#e8eee7', '#ffffff', '#f7f9f6', '#d9e2d8', '#18211a', '#66766a') },
  { id: 'ocean', name: 'Ocean', accent: '#4FC3C7', secondary: '#729CF5', dark: s('#0f191c', '#132024', '#17272b', '#1d2f34', '#2a4046', '#e6f2f3', '#86a2a6'), light: s('#f0f7f8', '#e4eff1', '#ffffff', '#f6fafb', '#d3e3e6', '#12262a', '#5d7a7f') },
  { id: 'nord', name: 'Nord', accent: '#88C0D0', secondary: '#81A1C1', dark: s('#242933', '#2a303b', '#2e3440', '#353c4a', '#434c5e', '#eceff4', '#a3abbb'), light: s('#eceff4', '#e5e9f0', '#ffffff', '#f4f6f9', '#d8dee9', '#2e3440', '#5e6779') },
  { id: 'mocha', name: 'Mocha', accent: '#E0A872', secondary: '#E88E6D', dark: s('#1a1614', '#201b18', '#26201c', '#2d2621', '#3b322c', '#f3ece6', '#a3968b'), light: s('#f7f3ef', '#efe8e1', '#fffdfb', '#faf6f2', '#e5dbd1', '#2a211b', '#7a6c60') },
  { id: 'rose', name: 'Rosé', accent: '#E58FB0', secondary: '#C49BE8', dark: s('#1b1619', '#211a1e', '#281f24', '#2f252b', '#3e3138', '#f5ecf0', '#a8939d'), light: s('#fbf4f6', '#f4eaee', '#ffffff', '#fcf7f9', '#ecdbe2', '#2b1d23', '#81697a') },
  { id: 'sunset', name: 'Sunset', accent: '#F2A06B', secondary: '#E079C4', dark: s('#1a1520', '#1f1926', '#261f2e', '#2d2536', '#3c3247', '#f4eef8', '#a497b0'), light: s('#faf5f8', '#f2eaf0', '#ffffff', '#fcf8fa', '#e7dbe4', '#261c2c', '#7b6d85') },
];

export const themeById = (id: string) => THEMES.find(t => t.id === id) ?? THEMES.find(t => t.id === 'charcoal')!;

export const FONTS = [
  { id: 'inter', name: 'Inter', stack: '"Inter Variable", "Inter", ui-sans-serif, system-ui, sans-serif' },
  { id: 'manrope', name: 'Manrope', stack: '"Manrope Variable", ui-sans-serif, system-ui, sans-serif' },
  { id: 'nunito', name: 'Nunito', stack: '"Nunito Variable", ui-rounded, ui-sans-serif, system-ui, sans-serif' },
  { id: 'space', name: 'Space Grotesk', stack: '"Space Grotesk Variable", ui-sans-serif, system-ui, sans-serif' },
  { id: 'fraunces', name: 'Fraunces', stack: '"Fraunces Variable", ui-serif, Georgia, serif' },
  { id: 'mono', name: 'JetBrains Mono', stack: '"JetBrains Mono Variable", ui-monospace, SFMono-Regular, monospace' },
  { id: 'system', name: 'System', stack: 'ui-sans-serif, system-ui, -apple-system, "Segoe UI", Roboto, sans-serif' },
] as const;
export type FontId = (typeof FONTS)[number]['id'];

export type CardStyle = 'bordered' | 'flat' | 'elevated' | 'outline';
export type RadiusStyle = 'sharp' | 'default' | 'round';
export type NavLayout = 'sidebar' | 'topbar' | 'dock';

/** Interface styles bundle several options; each stays adjustable afterwards. */
export const STYLES: { id: string; name: string; description: string; apply: { cardStyle: CardStyle; radius: RadiusStyle; font: FontId; navLayout: NavLayout; density: 'comfortable' | 'compact' } }[] = [
  { id: 'classic', name: 'Classic', description: 'Sidebar, bordered cards', apply: { cardStyle: 'bordered', radius: 'default', font: 'inter', navLayout: 'sidebar', density: 'comfortable' } },
  { id: 'minimal', name: 'Minimal', description: 'Top navigation, flat cards', apply: { cardStyle: 'flat', radius: 'default', font: 'manrope', navLayout: 'topbar', density: 'comfortable' } },
  { id: 'soft', name: 'Soft', description: 'Rounded, floating cards', apply: { cardStyle: 'elevated', radius: 'round', font: 'nunito', navLayout: 'sidebar', density: 'comfortable' } },
  { id: 'studio', name: 'Studio', description: 'Sharp, compact, technical', apply: { cardStyle: 'outline', radius: 'sharp', font: 'space', navLayout: 'sidebar', density: 'compact' } },
  { id: 'cupertino', name: 'Cupertino', description: 'Dock, rounded, floating', apply: { cardStyle: 'elevated', radius: 'round', font: 'system', navLayout: 'dock', density: 'comfortable' } },
  { id: 'editorial', name: 'Editorial', description: 'Serif type, quiet layout', apply: { cardStyle: 'flat', radius: 'sharp', font: 'fraunces', navLayout: 'topbar', density: 'comfortable' } },
];
