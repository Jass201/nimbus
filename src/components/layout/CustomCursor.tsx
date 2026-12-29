import { useEffect, useRef } from 'react';
import { useSettings } from '@/stores/settings';
import { usePrefersReducedMotion } from '@/app/useTheme';

/* A cursor in the theme's accent colour, drawn on top of the page.
   Styles: 'ring' (dot + trailing ring), 'dot' (a single dot that grows) and 'glow' (dot with a soft glow).
   The real cursor is hidden only where this one is drawn: text fields, resize handles, the YouTube player and
   anything else with its own cursor keep the normal one. Mice and trackpads only; touch screens are unchanged. */

const CLICKABLE = 'a, button, [role="button"], [role="tab"], [role="radio"], [role="switch"], [role="menuitem"], [role="option"], [role="checkbox"], [role="slider"], summary, label, select, [data-cursor="pointer"]';

export function CustomCursor() {
  const style = useSettings(s => s.cursor);
  const reduced = usePrefersReducedMotion();
  const dot = useRef<HTMLDivElement>(null);
  const ring = useRef<HTMLDivElement>(null);
  const enabled = style !== 'system' && typeof matchMedia !== 'undefined' && matchMedia('(pointer: fine) and (hover: hover)').matches;

  useEffect(() => {
    const root = document.documentElement;
    root.classList.toggle('custom-cursor', enabled);
    if (!enabled) return;
    const d = dot.current!, r = ring.current!;
    let x = -100, y = -100, rx = -100, ry = -100, raf = 0;
    let hover = false, down = false, shown = false;
    const follow = reduced ? 1 : style === 'glow' ? 0.12 : 0.2;

    const paint = () => {
      rx += (x - rx) * follow; ry += (y - ry) * follow;
      const ds = down ? 0.7 : hover ? (style === 'dot' ? 2.6 : 0.6) : 1;
      const rs = down ? 0.8 : hover ? 1.55 : 1;
      d.style.transform = `translate3d(${x}px, ${y}px, 0) translate(-50%, -50%) scale(${ds})`;
      r.style.transform = `translate3d(${rx}px, ${ry}px, 0) translate(-50%, -50%) scale(${rs})`;
      raf = Math.abs(x - rx) + Math.abs(y - ry) > 0.2 ? requestAnimationFrame(paint) : 0;
    };
    const kick = () => { if (!raf) raf = requestAnimationFrame(paint); };
    const setShown = (v: boolean) => { if (v === shown) return; shown = v; d.style.opacity = r.style.opacity = v ? '1' : '0'; };

    const move = (e: PointerEvent) => {
      if (e.pointerType !== 'mouse') { setShown(false); return; }
      x = e.clientX; y = e.clientY;
      const el = e.target as Element | null;
      // draw only where the real cursor is hidden (so text fields and resize handles keep theirs)
      const native = el ? getComputedStyle(el).cursor : 'auto';
      const hidden = !!el?.closest('[data-hide-cursor]');
      setShown(native === 'none' && !hidden);
      const h = !!el?.closest(CLICKABLE);
      if (h !== hover) { hover = h; d.classList.toggle('is-hover', h); r.classList.toggle('is-hover', h); }
      if (rx < 0) { rx = x; ry = y; }
      kick();
    };
    const press = () => { down = true; r.classList.add('is-down'); kick(); };
    const release = () => {
      down = false; r.classList.remove('is-down'); kick();
      if (!reduced) { r.classList.remove('is-click'); void r.offsetWidth; r.classList.add('is-click'); }
    };
    const leave = () => setShown(false);
    addEventListener('pointermove', move, { passive: true });
    addEventListener('pointerdown', press, { passive: true });
    addEventListener('pointerup', release, { passive: true });
    document.documentElement.addEventListener('mouseleave', leave);
    addEventListener('blur', leave);
    return () => {
      cancelAnimationFrame(raf);
      removeEventListener('pointermove', move);
      removeEventListener('pointerdown', press);
      removeEventListener('pointerup', release);
      document.documentElement.removeEventListener('mouseleave', leave);
      removeEventListener('blur', leave);
      root.classList.remove('custom-cursor');
    };
  }, [enabled, style, reduced]);

  if (!enabled) return null;
  return (
    <>
      <div ref={ring} aria-hidden className={`ds-cursor-ring ds-cursor-${style}`} />
      <div ref={dot} aria-hidden className={`ds-cursor-dot ds-cursor-${style}`} />
    </>
  );
}
