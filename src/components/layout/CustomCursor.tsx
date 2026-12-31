import { useEffect, useRef } from 'react';
import { useSettings } from '@/stores/settings';
import { usePrefersReducedMotion } from '@/app/useTheme';

/* The cursor, in the theme's accent colour.

   The dot IS the real system cursor (an SVG cursor image recoloured to the accent), so it never lags behind the
   mouse, however busy the page is. On top of that a light overlay adds:
   - 'ring': a ring that follows on a fast spring, stretches with speed and wraps itself around whatever you hover
     (buttons, tabs, dock icons…) in that element's own shape, with a slight magnetic pull
   - 'dot':  just the dot; hovering something clickable lights it up with a soft highlight in its shape
   - 'glow': a soft halo that trails the dot and brightens over clickable things
   Text fields, resize handles and the YouTube player keep their normal cursor. Mice and trackpads only. */

const CLICKABLE = 'a[href], button:not(:disabled), [role="button"], [role="tab"], [role="radio"], [role="switch"], [role="menuitem"], [role="menuitemradio"], [role="menuitemcheckbox"], [role="option"], [role="checkbox"], [role="slider"], summary, label[for], select, [data-cursor="pointer"]';
const NATIVE = 'input:not([type=checkbox]):not([type=radio]):not([type=range]):not([type=color]):not([type=button]):not([type=submit]), textarea, [contenteditable="true"], [contenteditable=""], .ProseMirror, iframe, #ds-yt-host, .fc-event-resizer, [class*="cursor-"][class*="-resize"], [data-hide-cursor]';

/** Exact solution of a critically damped spring: smooth, no overshoot, frame-rate independent. */
function spring(pos: number, vel: number, target: number, omega: number, dt: number): [number, number] {
  const x = pos - target;
  const e = Math.exp(-omega * dt);
  const t = (vel + omega * x) * dt;
  return [target + (x + t) * e, (vel - omega * t) * e];
}

function cursorImage(color: string, r: number, outline: string) {
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="20" height="20" viewBox="0 0 20 20"><circle cx="10" cy="10" r="${r}" fill="${color}" stroke="${outline}" stroke-width="1.5"/></svg>`;
  return `url("data:image/svg+xml,${encodeURIComponent(svg)}") 10 10, auto`;
}

export function CustomCursor() {
  const style = useSettings(s => s.cursor);
  const reduced = usePrefersReducedMotion();
  const ring = useRef<HTMLDivElement>(null);
  const enabled = style !== 'system' && typeof matchMedia !== 'undefined' && matchMedia('(pointer: fine) and (hover: hover)').matches;

  // the system cursor image, kept in step with the accent colour (dynamic colour included)
  useEffect(() => {
    const root = document.documentElement;
    root.classList.toggle('custom-cursor', enabled);
    if (!enabled) { root.style.removeProperty('--ds-cursor'); root.style.removeProperty('--ds-cursor-hover'); return; }
    let last = '', timer = 0;
    const update = () => {
      const cs = getComputedStyle(root);
      const color = cs.getPropertyValue('--primary').trim() || '#7c8cff';
      const outline = root.classList.contains('light') ? 'rgba(255,255,255,0.9)' : 'rgba(0,0,0,0.55)';
      const key = color + outline;
      if (key === last) return;
      last = key;
      root.style.setProperty('--ds-cursor', cursorImage(color, 4.25, outline));
      root.style.setProperty('--ds-cursor-hover', cursorImage(color, style === 'ring' ? 2.5 : 3.25, outline));
    };
    update();
    // colours glide when they change, so check again once the transition has finished
    const mo = new MutationObserver(() => { update(); clearTimeout(timer); timer = window.setTimeout(update, 900); });
    mo.observe(root, { attributes: true, attributeFilter: ['style', 'class'] });
    return () => { mo.disconnect(); clearTimeout(timer); root.classList.remove('custom-cursor'); root.style.removeProperty('--ds-cursor'); root.style.removeProperty('--ds-cursor-hover'); };
  }, [enabled, style]);

  // the overlay
  useEffect(() => {
    if (!enabled) return;
    const el = ring.current!;
    const BASE = style === 'glow' ? 150 : style === 'ring' ? 32 : 0;
    const OMEGA = reduced ? 400 : style === 'glow' ? 26 : 50; // higher = snappier
    let px = -200, py = -200;                 // pointer
    let x = -200, y = -200, vx = 0, vy = 0;   // overlay centre
    let w = BASE, h = BASE, vw = 0, vh = 0, rad = BASE / 2;
    let target: Element | null = null, hoverEl: Element | null = null, morph = false;
    let visible = false, down = false, raf = 0, prev = 0;

    const setVisible = (v: boolean) => { if (v !== visible) { visible = v; el.style.opacity = v ? '' : '0'; } };

    const retarget = (t: Element | null) => {
      if (t === target) return;
      target = t;
      setVisible(!!t && !t.closest(NATIVE));
      const hv = t?.closest(CLICKABLE) ?? null;
      if (hv !== hoverEl) {
        hoverEl = hv;
        el.classList.toggle('is-hover', !!hv);
        if (hv) {
          const r = hv.getBoundingClientRect();
          morph = style !== 'glow' && r.width <= 520 && r.height <= 170 && r.width > 0;
          if (morph) {
            const br = parseFloat(getComputedStyle(hv).borderTopLeftRadius) || 6;
            rad = Math.min(br + (style === 'ring' ? 5 : 3), Math.min(r.width, r.height) / 2 + 6);
          }
        } else morph = false;
      }
      kick();
    };

    const frame = (now: number) => {
      const dt = Math.min(0.05, prev ? (now - prev) / 1000 : 1 / 60);
      prev = now;
      if (hoverEl && !hoverEl.isConnected) { hoverEl = null; morph = false; el.classList.remove('is-hover'); }
      let tx = px, ty = py, tw = BASE, th = BASE, r = BASE / 2;
      if (morph && hoverEl) {
        const b = hoverEl.getBoundingClientRect();
        const pad = style === 'ring' ? 5 : 3;
        const cx = b.left + b.width / 2, cy = b.top + b.height / 2;
        // sits on the element, pulled slightly toward the pointer
        tx = cx + (px - cx) * 0.12; ty = cy + (py - cy) * 0.12;
        tw = b.width + pad * 2; th = b.height + pad * 2; r = rad;
      } else if (hoverEl) {
        tw = th = style === 'glow' ? BASE * 0.8 : BASE * 1.4; r = tw / 2;
      }
      [x, vx] = spring(x, vx, tx, OMEGA, dt);
      [y, vy] = spring(y, vy, ty, OMEGA, dt);
      [w, vw] = spring(w, vw, tw, OMEGA * 0.9, dt);
      [h, vh] = spring(h, vh, th, OMEGA * 0.9, dt);
      // stretch along the direction of travel when it's a free-floating ring
      const speed = Math.hypot(vx, vy);
      const stretch = morph || reduced || style !== 'ring' ? 0 : Math.min(speed / 5000, 0.32);
      const angle = Math.atan2(vy, vx);
      const press = down ? 0.9 : 1;
      el.style.width = `${w}px`;
      el.style.height = `${h}px`;
      el.style.borderRadius = `${morph ? r : Math.max(w, h) / 2}px`;
      el.style.transform = `translate3d(${x - w / 2}px, ${y - h / 2}px, 0) rotate(${angle}rad) scale(${(1 + stretch) * press}, ${(1 - stretch * 0.55) * press}) rotate(${-angle}rad)`;
      const moving = Math.abs(x - tx) + Math.abs(y - ty) + Math.abs(w - tw) + Math.abs(h - th) > 0.15 || speed > 2 || Math.abs(vw) + Math.abs(vh) > 2;
      raf = moving || morph ? requestAnimationFrame(frame) : 0;
      if (!raf) prev = 0;
    };
    const kick = () => { if (!raf) raf = requestAnimationFrame(frame); };

    const move = (e: PointerEvent) => {
      if (e.pointerType !== 'mouse') { setVisible(false); return; }
      px = e.clientX; py = e.clientY;
      if (x < -100) { x = px; y = py; }
      retarget(e.target as Element | null);
      kick();
    };
    // scrolling moves things under a still pointer
    const scroll = () => { if (visible) retarget(document.elementFromPoint(px, py)); };
    const press = (e: PointerEvent) => { if (e.pointerType === 'mouse') { down = true; kick(); } };
    const release = () => {
      down = false; kick();
      if (!reduced) { el.classList.remove('is-click'); void el.offsetWidth; el.classList.add('is-click'); }
    };
    const leave = () => { setVisible(false); target = null; };
    addEventListener('pointermove', move, { passive: true });
    addEventListener('pointerdown', press, { passive: true });
    addEventListener('pointerup', release, { passive: true });
    addEventListener('scroll', scroll, { passive: true, capture: true });
    document.documentElement.addEventListener('mouseleave', leave);
    addEventListener('blur', leave);
    return () => {
      cancelAnimationFrame(raf);
      removeEventListener('pointermove', move);
      removeEventListener('pointerdown', press);
      removeEventListener('pointerup', release);
      removeEventListener('scroll', scroll, { capture: true });
      document.documentElement.removeEventListener('mouseleave', leave);
      removeEventListener('blur', leave);
    };
  }, [enabled, style, reduced]);

  if (!enabled) return null;
  return <div ref={ring} aria-hidden className={`ds-cursor ds-cursor-${style}`} style={{ opacity: 0 }} />;
}
