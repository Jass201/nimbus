import { store, emit } from './core.js';

const DEFAULTS = {
  scene: 'fireside', accent: null, particles: true, reduceMotion: false,
  bg: { kind: 'scene', value: null }, bgDim: 35, bgBlur: 0, bgMotion: 'both',
  name: '', clock24: true, units: 'celsius', weekStart: 1,
  showLinks: true, showQuote: true, searchEngine: 'ddg',
};

const saved = store.get('settings', {});
// migrate from v1 (themes) → v2 (scenes)
if (saved.bg && saved.bg.kind === 'preset') saved.bg = { kind: 'scene', value: null };
export const settings = { ...DEFAULTS, ...saved };

export function set(key, value) {
  settings[key] = value;
  store.set('settings', settings);
  emit('settings', { key, value });
}
