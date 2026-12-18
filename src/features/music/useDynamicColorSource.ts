import { useEffect } from 'react';
import { useSettings } from '@/stores/settings';
import { useDynamicColor } from '@/stores/dynamicColor';
import { usePlayer } from './player';
import { extractPalette } from './color';

/** Feeds the album colours of the current track into the dynamic colour store. */
export function useDynamicColorSource() {
  const mode = useSettings(s => s.dynamicColor);
  const ambience = useSettings(s => s.ambience);
  const wanted = mode !== 'off' || ambience;
  const player = usePlayer();
  const images = player.state?.track?.album.images ?? [];
  // a small image is enough for colour extraction
  const url = [...images].sort((a, b) => (a.width ?? 0) - (b.width ?? 0)).find(i => (i.width ?? 300) >= 64)?.url ?? images[0]?.url;

  useEffect(() => {
    const set = useDynamicColor.getState().set;
    if (!wanted || !url) { set(null); return; }
    let alive = true;
    // keep the previous colours until the new cover has been read, so there's no flash between songs
    extractPalette(url).then(p => { if (alive && p.vivid) set(p.vivid); }).catch(() => {});
    return () => { alive = false; };
  }, [wanted, url]);
}
