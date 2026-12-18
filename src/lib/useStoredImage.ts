import { useEffect, useState } from 'react';
import { get as idbGet } from 'idb-keyval';

/** Object URL for an image kept in IndexedDB. Pass a version to reload after the image changes. */
export function useStoredImage(key: string | null, version?: unknown) {
  const [url, setUrl] = useState<string | null>(null);
  useEffect(() => {
    if (!key) { setUrl(null); return; }
    let u: string | null = null, live = true;
    idbGet<Blob>(key).then(b => { if (!live) return; if (b) { u = URL.createObjectURL(b); setUrl(u); } else setUrl(null); });
    return () => { live = false; if (u) URL.revokeObjectURL(u); };
  }, [key, version]);
  return url;
}
