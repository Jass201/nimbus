import { useEffect, useRef } from 'react';
import { useSettings } from '@/stores/settings';
import { usePrefersReducedMotion } from '@/app/useTheme';
import { cn } from '@/lib/utils';

/* The background reacts to the mouse.
   - A soft light follows the pointer. On dots and grid it lights the pattern up in the accent colour; on an image it
     shows that part of the image undimmed, like a torch; on everything else it's a gentle accent glow.
   - Layers marked data-parallax (the image, the aurora, the music ambience) drift a little against the pointer.
   - Cards and tiles get a light along their border that follows the pointer.
   Everything moves with transforms only, so the page doesn't repaint while you move the mouse. */

export type HoverKind = 'plain' | 'black' | 'gradient' | 'aurora' | 'dots' | 'grid' | 'image' | 'artwork';

const LENS = 620;
const CARDS = '.ds-card, .ds-tile';

function spring(pos: number, vel: number, target: number, omega: number, dt: number): [number, number] {
  const x = pos - target, e = Math.exp(-omega * dt), t = (vel + omega * x) * dt;
  return [target + (x + t) * e, (vel - omega * t) * e];
}

export function BackgroundHover({ kind, image, contained }: { kind: HoverKind; image?: string; contained?: boolean }) {
  const on = useSettings(s => s.bgHover);
  const reduced = usePrefersReducedMotion();
  const lens = useRef<HTMLDivElement>(null);
  const inner = useRef<HTMLDivElement>(null);
  const enabled = on && typeof matchMedia !== 'undefined' && matchMedia('(hover: hover)').matches;

  useEffect(() => {
    if (!enabled) return;
    const L = lens.current!, I = inner.current;
    const scope = (contained ? L.parentElement : document) as ParentNode;
    let layers: HTMLElement[] = [], found = 0;
    let px = -9999, py = -9999, lx = -9999, ly = -9999, lvx = 0, lvy = 0;
    let ox = 0, oy = 0, ovx = 0, ovy = 0; // parallax offset
    let shown = false, raf = 0, prev = 0;
    let lit: HTMLElement | null = null;

    const frame = (now: number) => {
      const dt = Math.min(0.05, prev ? (now - prev) / 1000 : 1 / 60);
      prev = now;
      if (now - found > 1000) { layers = Array.from(scope.querySelectorAll<HTMLElement>('[data-parallax]')).filter(el => contained || !el.closest('.ds-standby-root')); found = now; }
      [lx, lvx] = spring(lx, lvx, px, reduced ? 400 : 16, dt);
      [ly, lvy] = spring(ly, lvy, py, reduced ? 400 : 16, dt);
      const W = innerWidth, H = innerHeight;
      const tx = reduced || !shown ? 0 : -((px / W) - 0.5) * 2, ty = reduced || !shown ? 0 : -((py / H) - 0.5) * 2;
      [ox, ovx] = spring(ox, ovx, tx, 5, dt);
      [oy, ovy] = spring(oy, ovy, ty, 5, dt);
      const lxp = lx - LENS / 2, lyp = ly - LENS / 2;
      L.style.transform = `translate3d(${lxp}px, ${lyp}px, 0)`;
      if (I) I.style.transform = `translate3d(${-lxp}px, ${-lyp}px, 0)`;
      for (const el of layers) {
        const s = parseFloat(el.dataset.parallax || '1') * 18;
        el.style.translate = `${ox * s}px ${oy * s}px`;
      }
      const moving = Math.abs(lx - px) + Math.abs(ly - py) > 0.2 || Math.abs(ox - tx) + Math.abs(oy - ty) > 0.002;
      raf = moving ? requestAnimationFrame(frame) : 0;
      if (!raf) prev = 0;
    };
    const kick = () => { if (!raf) raf = requestAnimationFrame(frame); };
    const show = (v: boolean) => { if (v !== shown) { shown = v; L.style.opacity = v ? '1' : '0'; kick(); } };

    const unlight = () => { if (lit) { lit.classList.remove('is-lit'); lit = null; } };
    const move = (e: PointerEvent) => {
      if (e.pointerType === 'touch') return;
      px = e.clientX; py = e.clientY;
      if (lx < -9000) { lx = px; ly = py; }
      show(true);
      kick();
      // the card under the pointer gets a light along its edge
      if (contained) return; // the app-wide instance handles cards everywhere, standby tiles included
      const card = (e.target as Element | null)?.closest<HTMLElement>(CARDS) ?? null;
      if (card !== lit) { unlight(); if (card) { lit = card; card.classList.add('is-lit'); } }
      if (lit) {
        const r = lit.getBoundingClientRect();
        lit.style.setProperty('--cx', `${px - r.left}px`);
        lit.style.setProperty('--cy', `${py - r.top}px`);
      }
    };
    const leave = () => { show(false); unlight(); };
    addEventListener('pointermove', move, { passive: true });
    document.documentElement.addEventListener('mouseleave', leave);
    addEventListener('blur', leave);
    return () => {
      cancelAnimationFrame(raf);
      removeEventListener('pointermove', move);
      document.documentElement.removeEventListener('mouseleave', leave);
      removeEventListener('blur', leave);
      unlight();
      scope.querySelectorAll<HTMLElement>('[data-parallax]').forEach(el => { el.style.translate = ''; });
    };
  }, [enabled, reduced, contained]);

  if (!enabled) return null;
  const pattern = kind === 'dots' || kind === 'grid';
  const reveal = kind === 'image' && !!image;
  return (
    <div ref={lens} aria-hidden data-bg-hover={kind}
      className={cn('ds-lens pointer-events-none left-0 top-0 overflow-hidden', contained ? 'absolute' : 'fixed', `ds-lens-${pattern ? kind : reveal ? 'image' : 'glow'}`)}
      style={{ width: LENS, height: LENS, opacity: 0 }}>
      {(pattern || reveal) && (
        <div ref={inner} className="absolute left-0 top-0 h-screen w-screen">
          {pattern && <div className={`absolute inset-0 ds-lens-${kind}-pattern`} />}
          {reveal && <div data-parallax="1" className="absolute -inset-[30px] bg-cover bg-center" style={{ backgroundImage: image }} />}
        </div>
      )}
    </div>
  );
}
