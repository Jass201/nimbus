import { useEffect } from 'react';
import { useSettings } from '@/stores/settings';
import { get as idbGet } from 'idb-keyval';
import { readableOn } from '@/lib/utils';
import { themeById, FONTS, type SurfaceKey } from './themes';
import { useDynamicColor } from '@/stores/dynamicColor';
import { useThemeOverride, useEffectiveBackground } from '@/stores/themeOverride';
import { toneForAccent, mixHex } from '@/features/music/color';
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
  const dyn = useDynamicColor(d => d.colors);
  const overrideAccent = useThemeOverride(o => o.accent);
  const overridePreset = useThemeOverride(o => o.preset);
  const background = useEffectiveBackground();
  useEffect(() => {
    const root = document.documentElement;
    const mq = matchMedia('(prefers-color-scheme: light)');
    const apply = () => {
      const light = s.theme === 'light' || (s.theme === 'system' && mq.matches);
      root.classList.toggle('light', light);
      root.classList.toggle('dark', !light);
      const presetDef = themeById(overridePreset ?? s.themePreset);
      const surface = { ...presetDef[light ? 'light' : 'dark'], ...(overridePreset ? {} : s.surfaceOverrides) };
      const dynamic = s.dynamicColor !== 'off' && dyn;
      const accent = dynamic ? toneForAccent(dyn[0], light) : overrideAccent ?? (overridePreset ? presetDef.accent : s.accent);
      const secondary = dynamic ? toneForAccent(dyn[1], light) : overridePreset ? presetDef.secondary : s.secondaryAccent;
      if (dynamic && s.dynamicColor === 'tint') {
        // a soft wash of the album colour over the theme surfaces
        const k = light ? 0.6 : 1;
        const amount: Partial<Record<SurfaceKey, number>> = { bg: 0.07, sidebar: 0.075, card: 0.085, elevated: 0.1, border: 0.14 };
        for (const [key, t] of Object.entries(amount) as [SurfaceKey, number][]) surface[key] = mixHex(surface[key], accent, t * k);
      }
      for (const k of SURFACE_VARS) root.style.setProperty(`--${k}`, surface[k]);
      root.style.setProperty('--hover', light ? 'rgba(0,0,0,0.04)' : 'rgba(255,255,255,0.045)');
      root.style.setProperty('--primary', accent);
      root.style.setProperty('--primary-fg', readableOn(accent));
      root.style.setProperty('--secondary', secondary);
      document.querySelector('meta[name="theme-color"]')?.setAttribute('content', surface.bg);
    };
    apply();
    // enable colour transitions only after the saved theme has painted, so page loads don't fade in from the defaults
    if (!root.classList.contains('ds-ready')) requestAnimationFrame(() => requestAnimationFrame(() => root.classList.add('ds-ready')));
    mq.addEventListener('change', apply);
    return () => mq.removeEventListener('change', apply);
  }, [s.theme, s.themePreset, s.surfaceOverrides, s.accent, s.secondaryAccent, s.dynamicColor, dyn, overrideAccent, overridePreset]);

  useEffect(() => {
    const root = document.documentElement;
    root.classList.remove('cards-bordered', 'cards-flat', 'cards-elevated', 'cards-outline', 'radius-sharp', 'radius-default', 'radius-round');
    root.classList.add(`cards-${s.cardStyle}`, `radius-${s.radius}`);
    root.style.setProperty('--app-font', (FONTS.find(f => f.id === s.font) ?? FONTS[0]).stack);
    root.style.setProperty('--bg-dim', `${s.bgDim}%`);
  }, [s.cardStyle, s.radius, s.font, s.bgDim]);

  useEffect(() => { document.documentElement.classList.toggle('compact', s.density === 'compact'); }, [s.density]);
  useEffect(() => { document.documentElement.classList.toggle('show-scrollbars', s.showScrollbars); }, [s.showScrollbars]);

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
    if (background === 'gradient' || background === 'dots' || background === 'grid') body.classList.add(`bg-${background}`);
    if (background === 'image') {
      idbGet<Blob>('background-image').then(blob => {
        if (!blob) return;
        url = URL.createObjectURL(blob);
        body.style.setProperty('--app-bg-image', `url("${url}")`);
        body.classList.add('has-bg-image');
      });
    }
    return () => { if (url) URL.revokeObjectURL(url); };
  }, [background]);
}

export function usePrefersReducedMotion() {
  const anim = useSettings(s => s.animations);
  return anim === 'reduced' || (anim === 'system' && typeof matchMedia !== 'undefined' && matchMedia('(prefers-reduced-motion: reduce)').matches);
}
