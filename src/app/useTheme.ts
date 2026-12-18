import { useEffect } from 'react';
import { useSettings } from '@/stores/settings';
import { get as idbGet } from 'idb-keyval';
import { readableOn } from '@/lib/utils';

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
      document.querySelector('meta[name="theme-color"]')?.setAttribute('content', light ? '#f4f4f7' : '#17181D');
    };
    apply();
    mq.addEventListener('change', apply);
    return () => mq.removeEventListener('change', apply);
  }, [s.theme]);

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
    body.classList.remove('has-bg-image', 'bg-gradient');
    let url: string | null = null;
    if (s.background === 'gradient') body.classList.add('bg-gradient');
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
