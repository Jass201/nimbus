import { useEffect, useRef, useState } from 'react';
import { animate } from 'framer-motion';

/** Counts from the previous value to the new one (from 0 the first time). Respects reduced motion. */
export function useCountUp(value: number, duration = 0.9) {
  const [shown, setShown] = useState(() => (document.documentElement.classList.contains('reduce-motion') ? value : 0));
  const from = useRef(shown);
  useEffect(() => {
    if (document.documentElement.classList.contains('reduce-motion')) { setShown(value); from.current = value; return; }
    const c = animate(from.current, value, { duration, ease: [0.16, 1, 0.3, 1], onUpdate: v => setShown(v) });
    from.current = value;
    return () => c.stop();
  }, [value, duration]);
  return shown;
}

/** A number that counts up; keeps the same number of decimals as the target. */
export function CountUp({ value, decimals, className }: { value: number; decimals?: number; className?: string }) {
  const d = decimals ?? (Number.isInteger(value) ? 0 : 1);
  const v = useCountUp(value);
  return <span className={className}>{v.toFixed(d)}</span>;
}
