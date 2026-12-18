/** Thumbnail URL for a video. */
export const thumb = (id: string, size: 'mq' | 'hq' = 'hq') => `https://i.ytimg.com/vi/${id}/${size}default.jpg`;

const NOISE = /\s*[([](official( music| lyric| audio)? video|official audio|official visualizer|audio|lyrics?|lyric video|visualizer|hd|hq|4k|remastered( \d{4})?|mv|m\/v)[)\]]/gi;

/** Turns a YouTube title and channel into a song name and artist, as best it can. */
export function parseTitle(title: string, channel: string) {
  const clean = (title ?? '').replace(NOISE, '').trim();
  const topic = / - Topic$/.test(channel ?? '');
  const ch = (channel ?? '').replace(/ - Topic$/, '').replace(/VEVO$/i, '').trim();
  if (!topic) {
    const m = clean.match(/^(.+?)\s+[-–—]\s+(.+)$/);
    if (m) return { artist: m[1].trim(), name: m[2].trim() };
  }
  return { artist: ch, name: clean };
}

/** Video or playlist ID from a YouTube or YouTube Music link (or a bare ID). */
export function parseYouTubeLink(input: string): { videoId?: string; listId?: string } | null {
  const s = input.trim();
  if (/^[\w-]{11}$/.test(s)) return { videoId: s };
  if (/^(PL|OL|RD|UU|LL|FL)[\w-]{10,}$/.test(s)) return { listId: s };
  let u: URL;
  try { u = new URL(s.startsWith('http') ? s : `https://${s}`); } catch { return null; }
  if (!/(^|\.)youtube\.com$|(^|\.)youtu\.be$|(^|\.)youtube-nocookie\.com$/.test(u.hostname)) return null;
  const list = u.searchParams.get('list') ?? undefined;
  let v = u.searchParams.get('v') ?? undefined;
  if (u.hostname.endsWith('youtu.be')) v = u.pathname.slice(1) || undefined;
  const m = u.pathname.match(/^\/(shorts|embed|live)\/([\w-]{11})/);
  if (m) v = m[2];
  if (!v && !list) return null;
  return { videoId: v, listId: list };
}
