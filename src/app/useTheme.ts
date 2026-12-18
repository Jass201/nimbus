import { useEffect } from 'react';
import { useSettings } from '@/stores/settings';
import { get as idbGet } from 'idb-keyval';
import { readableOn } from '@/lib/utils';
import { themeById, FONTS, type SurfaceKey } from './themes';
import '@fontsource-variable/inter';
import '@fontsource-variable/manrope';
import '@fontsource-variable/nunito';
import '@fontsource-variable/space-grotesk';
import '@fontsource-variable/fraunces';
import '@fontsource-variable/jetbrains-mono';

const SURFACE_VARS: SurfaceKey[] = ['bg', 'sidebar', 'card', 'elevated', 'border', 'text', 'muted'];

/** Applies theme, accent, density, background and motion preferences to <html>/<body>. */
export function useThemeEffect() {
  const s = useSettings();
  useEffect(() => {
    const root = document.documentElement;
    const mq = matchMedia('(prefers-color-scheme: light)');
    const apply = () => {
      const light = s.theme === 'light' || (s.theme === 'system' && mq.matches);
      root.classList.toggle('light', light);
      root.classList.toggle('dark', !light);
      const surface = { ...themeById(s.themePreset)[light ? 'light' : 'dark'], ...s.surfaceOverrides };
      for (const k of SURFACE_VARS) root.style.setProperty(`--${k}`, surface[k]);
      root.style.setProperty('--hover', light ? 'rgba(0,0,0,0.04)' : 'rgba(255,255,255,0.045)');
      document.querySelector('meta[name="theme-color"]')?.setAttribute('content', surface.bg);
    };
    apply();
    mq.addEventListener('change', apply);
    return () => mq.removeEventListener('change', apply);
  }, [s.theme, s.themePreset, s.surfaceOverrides]);

  useEffect(() => {
    const root = document.documentElement;
    root.classList.remove('cards-bordered', 'cards-flat', 'cards-elevated', 'cards-outline', 'radius-sharp', 'radius-default', 'radius-round');
    root.classList.add(`cards-${s.cardStyle}`, `radius-${s.radius}`);
    root.style.setProperty('--app-font', (FONTS.find(f => f.id === s.font) ?? FONTS[0]).stack);
    root.style.setProperty('--bg-dim', `${s.bgDim}%`);
  }, [s.cardStyle, s.radius, s.font, s.bgDim]);

  useEffect(() => {
    const root = document.documentElement;
    root.style.setProperty('--primary', s.accent);
    root.style.setProperty('--primary-fg', readableOn(s.accent));
    root.style.setProperty('--secondary', s.secondaryAccent);
    root.classList.toggle('compact', s.density === 'compact');
  }, [s.accent, s.secondaryAccent, s.density]);

  useEffect(() => {
    const mq = matchMedia('(prefers-reduced-motion: reduce)');
    const apply = () => document.documentElement.classList.toggle('reduce-motion', s.animations === 'reduced' || (s.animations === 'system' && mq.matches));
    apply();
    mq.addEventListener('change', apply);
    return () => mq.removeEventListener('change', apply);
  }, [s.animations]);

  useEffect(() => {
    const body = document.body;
    body.classList.remove('has-bg-image', 'bg-gradient', 'bg-dots', 'bg-grid');
    let url: string | null = null;
    if (s.background === 'gradient' || s.background === 'dots' || s.background === 'grid') body.classList.add(`bg-${s.background}`);
    if (s.background === 'image') {
      idbGet<Blob>('background-image').then(blob => {
        if (!blob) return;
        url = URL.createObjectURL(blob);
        body.style.setProperty('--app-bg-image', `url("${url}")`);
        body.classList.add('has-bg-image');
      });
    }
    return () => { if (url) URL.revokeObjectURL(url); };
  }, [s.background]);
}

export function usePrefersReducedMotion() {
  const anim = useSettings(s => s.animations);
  return anim === 'reduced' || (anim === 'system' && typeof matchMedia !== 'undefined' && matchMedia('(prefers-reduced-motion: reduce)').matches);
}
