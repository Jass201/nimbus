import { useState } from 'react';
import { faviconFor } from '@/stores/utilities';
import { cn } from '@/lib/utils';

/** Site icon with a letter fallback when the favicon can't be loaded. */
export function Favicon({ url, title, icon, className }: { url: string; title: string; icon?: string; className?: string }) {
  const [failed, setFailed] = useState(false);
  if (icon) return /^https?:/.test(icon) ? <img src={icon} alt="" className={cn('size-5 rounded', className)} /> : <span className={className}>{icon}</span>;
  if (failed) return <span className={cn('text-sm font-semibold text-muted', className)}>{(title || '?')[0].toUpperCase()}</span>;
  return <img src={faviconFor(url)} alt="" onError={() => setFailed(true)} className={cn('size-5 rounded', className)} />;
}
