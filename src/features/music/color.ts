import { useEffect, useState } from 'react';

/* Extracts a dominant + secondary colour from album artwork and adjusts them for readable contrast. */
/** primary/secondary are darkened for backgrounds; vivid holds the original colours for accents. */
export interface Palette { primary: string; secondary: string; vivid?: [string, string]; }
const cache = new Map<string, Palette>();
const FALLBACK: Palette = { primary: '#3a3560', secondary: '#1d1e24' };

const toHex = (r: number, g: number, b: number) => '#' + [r, g, b].map(v => Math.round(v).toString(16).padStart(2, '0')).join('');
function rgbToHsl(r: number, g: number, b: number) {
  r /= 255; g /= 255; b /= 255;
  const max = Math.max(r, g, b), min = Math.min(r, g, b), l = (max + min) / 2;
  if (max === min) return [0, 0, l];
  const d = max - min, s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
  const h = max === r ? (g - b) / d + (g < b ? 6 : 0) : max === g ? (b - r) / d + 2 : (r - g) / d + 4;
  return [h / 6, s, l];
}
function hslToHex(h: number, s: number, l: number) {
  const f = (n: number) => { const k = (n + h * 12) % 12, a = s * Math.min(l, 1 - l); return l - a * Math.max(-1, Math.min(k - 3, 9 - k, 1)); };
  return toHex(f(0) * 255, f(8) * 255, f(4) * 255);
}

export async function extractPalette(url: string): Promise<Palette> {
  if (cache.has(url)) return cache.get(url)!;
  const img = new Image();
  img.crossOrigin = 'anonymous';
  img.src = url;
  await img.decode();
  const c = document.createElement('canvas'); c.width = c.height = 40;
  const g = c.getContext('2d', { willReadFrequently: true })!;
  g.drawImage(img, 0, 0, 40, 40);
  const data = g.getImageData(0, 0, 40, 40).data; // throws if CORS-tainted
  const buckets = new Map<string, { n: number; r: number; g: number; b: number; s: number }>();
  for (let i = 0; i < data.length; i += 4) {
    const r = data[i], gg = data[i + 1], b = data[i + 2];
    const [, s, l] = rgbToHsl(r, gg, b);
    if (l < 0.08 || l > 0.94) continue;
    const key = `${r >> 5}-${gg >> 5}-${b >> 5}`;
    const e = buckets.get(key) ?? { n: 0, r: 0, g: 0, b: 0, s: 0 };
    e.n++; e.r += r; e.g += gg; e.b += b; e.s += s;
    buckets.set(key, e);
  }
  const ranked = [...buckets.values()].map(e => ({ r: e.r / e.n, g: e.g / e.n, b: e.b / e.n, score: e.n * (0.4 + e.s / e.n) })).sort((a, b) => b.score - a.score);
  if (!ranked.length) return FALLBACK;
  // Keep colours dark enough for white text (lightness ≤ 0.38)
  const adjust = (x: { r: number; g: number; b: number }, maxL: number) => { const [h, s, l] = rgbToHsl(x.r, x.g, x.b); return hslToHex(h, Math.min(0.75, s * 1.1), Math.min(maxL, Math.max(0.16, l))); };
  const first = ranked[0];
  const second = ranked.find(x => Math.abs(x.r - first.r) + Math.abs(x.g - first.g) + Math.abs(x.b - first.b) > 90) ?? ranked[1] ?? first;
  const p: Palette = { primary: adjust(first, 0.38), secondary: adjust(second, 0.24), vivid: [toHex(first.r, first.g, first.b), toHex(second.r, second.g, second.b)] };
  cache.set(url, p);
  return p;
}

export function usePalette(url: string | undefined) {
  const [p, setP] = useState<Palette>(FALLBACK);
  useEffect(() => {
    if (!url) { setP(FALLBACK); return; }
    let alive = true;
    extractPalette(url).then(x => alive && setP(x)).catch(() => alive && setP(FALLBACK));
    return () => { alive = false; };
  }, [url]);
  return p;
}

const hexToRgb = (hex: string) => { const n = parseInt(hex.replace('#', '').slice(0, 6), 16); return [(n >> 16) & 255, (n >> 8) & 255, n & 255] as const; };

/** Re-tones an album colour so it works as an accent on a dark or light interface. */
export function toneForAccent(hex: string, light: boolean) {
  const [h, s, l] = rgbToHsl(...hexToRgb(hex));
  const sat = s < 0.12 ? s : Math.min(0.85, Math.max(0.45, s));
  const lum = light ? Math.min(0.5, Math.max(0.38, l)) : Math.min(0.74, Math.max(0.62, l));
  return hslToHex(h, sat, lum);
}

/** Mixes b into a by t (0–1). */
export function mixHex(a: string, b: string, t: number) {
  const x = hexToRgb(a), y = hexToRgb(b);
  return toHex(x[0] + (y[0] - x[0]) * t, x[1] + (y[1] - x[1]) * t, x[2] + (y[2] - x[2]) * t);
}
