import { store, emit } from './core.js';

const DEFAULTS = {
  theme: 'glass', appearance: 'auto', accent: null, reduceMotion: false,
  bg: { kind: 'theme', value: null }, bgDim: 20, bgBlur: 0, bgAnim: true,
  name: '', clock24: true, clockSeconds: false, units: 'celsius', weekStart: 1,
  hidden: [], order: null, searchEngine: 'ddg',
};

export const settings = { ...DEFAULTS, ...store.get('settings', {}) };

export function set(key, value) {
  settings[key] = value;
  store.set('settings', settings);
  emit('settings', { key, value });
}

export const THEMES = [
  { id: 'glass', name: 'Glass', desc: 'Sleek & frosted', sw: 'linear-gradient(135deg,#5b6cff,#ff6fb5 60%,#33d6c6)' },
  { id: 'lofi', name: 'Lo-Fi', desc: 'Warm & grainy', sw: 'linear-gradient(160deg,#2b2340,#5a3d5c 40%,#c9796b 75%,#f2b880)' },
  { id: 'neon', name: 'Neon', desc: 'Futuristic', sw: 'radial-gradient(circle at 80% 0,#00f0ff88,transparent 60%),radial-gradient(circle at 0 100%,#ff2bd688,transparent 60%),#05060d' },
  { id: 'minimal', name: 'Minimal', desc: 'Calm & clean', sw: 'linear-gradient(135deg,#f4f4f2 50%,#111 50%)' },
  { id: 'sunset', name: 'Sunset', desc: 'Soft dusk', sw: 'linear-gradient(180deg,#1b1446,#5b2a86 35%,#e05f7a 70%,#ffb36b)' },
  { id: 'terminal', name: 'Terminal', desc: 'Retro CRT', sw: 'radial-gradient(#06200f,#020805)' },
  { id: 'paper', name: 'Paper', desc: 'Editorial', sw: '#efe9df' },
];
