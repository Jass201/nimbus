import { getAccessToken } from './auth';

export class SpotifyError extends Error {
  constructor(public status: number, message: string, public reason?: string) { super(message); }
}

const friendly = (status: number, msg: string, reason?: string) => {
  if (reason === 'NO_ACTIVE_DEVICE') return 'No active Spotify device. Open Spotify somewhere, or choose “Play in this browser”.';
  if (reason === 'PREMIUM_REQUIRED' || /premium/i.test(msg)) return 'This needs Spotify Premium.';
  if (status === 403) return msg || 'Spotify did not allow this action for your account or app (permissions or Development Mode limits).';
  if (status === 429) return 'Spotify rate limit reached. Please wait a moment.';
  if (status === 404) return msg || 'Not found on Spotify.';
  return msg || `Spotify request failed (${status})`;
};

const sleep = (ms: number) => new Promise(r => setTimeout(r, ms));

/** Typed fetch wrapper: adds auth, refreshes on 401, respects Retry-After on 429. */
export async function sp<T = unknown>(path: string, init: RequestInit = {}, attempt = 0): Promise<T> {
  const token = await getAccessToken();
  if (!token) throw new SpotifyError(401, 'Not connected to Spotify');
  const url = path.startsWith('http') ? path : `https://api.spotify.com/v1${path}`;
  const res = await fetch(url, { ...init, headers: { Authorization: `Bearer ${token}`, ...(init.body ? { 'Content-Type': 'application/json' } : {}), ...init.headers } });
  if (res.status === 401 && attempt === 0) { await getAccessToken(true); return sp<T>(path, init, 1); }
  if (res.status === 429 && attempt < 2) {
    const wait = Math.min(10, Number(res.headers.get('Retry-After') || 2));
    await sleep(wait * 1000);
    return sp<T>(path, init, attempt + 1);
  }
  if (res.status === 204 || res.status === 202) return null as T;
  const text = await res.text();
  const json = text ? (() => { try { return JSON.parse(text); } catch { return text; } })() : null;
  if (!res.ok) {
    const e = (json as { error?: { message?: string; reason?: string } } | null)?.error;
    throw new SpotifyError(res.status, friendly(res.status, e?.message ?? '', e?.reason), e?.reason);
  }
  return json as T;
}

export const qs = (o: Record<string, string | number | boolean | undefined | null>) =>
  '?' + Object.entries(o).filter(([, v]) => v !== undefined && v !== null && v !== '').map(([k, v]) => `${k}=${encodeURIComponent(String(v))}`).join('&');
