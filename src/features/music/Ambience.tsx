import { useSettings } from '@/stores/settings';
import { useDynamicColor } from '@/stores/dynamicColor';
import { cn } from '@/lib/utils';
import { usePlayer } from './player';

/** Slowly moving glow in the colours of the song that's playing, blended over the app background.
 *  It uses only the cover's colours (never the video itself), so it can sit behind everything. */
export function MusicAmbience({ className }: { className?: string }) {
  const on = useSettings(s => s.ambience);
  const strength = useSettings(s => s.ambienceStrength);
  const colors = useDynamicColor(d => d.colors);
  const p = usePlayer();
  const playing = !!p.state?.isPlaying;
  const visible = on && !!colors && !!p.state?.track;
  const opacity = visible ? (strength / 100) * (playing ? 1 : 0.55) : 0;
  return (
    <div aria-hidden data-parallax="2" className={cn('ds-ambience pointer-events-none', className ?? 'fixed inset-0')}
      style={{ opacity, '--amb1': colors?.[0] ?? 'transparent', '--amb2': colors?.[1] ?? 'transparent' } as React.CSSProperties} />
  );
}
