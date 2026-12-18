import { create } from 'zustand';
import { useSettings } from '@/stores/settings';

/* Spotify Authorization Code flow with PKCE. No client secret is ever used or stored.
   Tokens live in this browser's localStorage only. */

export const SCOPES = [
  'user-read-private', 'user-read-email',
  'user-read-playback-state', 'user-modify-playback-state', 'user-read-currently-playing',
  'streaming', // Web Playback SDK (Premium)
  'user-read-recently-played', 'user-top-read',
  'user-library-read', 'user-library-modify',
  'playlist-read-private', 'playlist-read-collaborative',
];

const TOKEN_KEY = 'dayspace:spotify-auth';
const VERIFIER_KEY = 'dayspace:spotify-pkce';

export interface Tokens { accessToken: string; refreshToken: string; expiresAt: number; scope: string; }
interface AuthState { tokens: Tokens | null; error: string | null; expired: boolean; set: (p: Partial<AuthState>) => void; }

const load = (): Tokens | null => { try { return JSON.parse(localStorage.getItem(TOKEN_KEY) || 'null'); } catch { return null; } };
export const useSpotifyAuth = create<AuthState>(set => ({ tokens: load(), error: null, expired: false, set: p => set(p) }));
const save = (t: Tokens | null) => { t ? localStorage.setItem(TOKEN_KEY, JSON.stringify(t)) : localStorage.removeItem(TOKEN_KEY); useSpotifyAuth.getState().set({ tokens: t, expired: false }); };

export const redirectUri = () => `${location.origin}${import.meta.env.BASE_URL}`;
export const getClientId = () => useSettings.getState().spotifyClientId.trim();

const b64url = (buf: ArrayBuffer | Uint8Array) => btoa(String.fromCharCode(...new Uint8Array(buf))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
const randomString = (len = 64) => b64url(crypto.getRandomValues(new Uint8Array(len))).slice(0, len);

export async function login() {
  const clientId = getClientId();
  if (!clientId) throw new Error('Add your Spotify Client ID in Settings → Integrations first.');
  const verifier = randomString(96);
  const state = randomString(24);
  const challenge = b64url(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(verifier)));
  sessionStorage.setItem(VERIFIER_KEY, JSON.stringify({ verifier, state, returnTo: location.hash || '#/music' }));
  const params = new URLSearchParams({ client_id: clientId, response_type: 'code', redirect_uri: redirectUri(), code_challenge_method: 'S256', code_challenge: challenge, state, scope: SCOPES.join(' ') });
  location.assign(`https://accounts.spotify.com/authorize?${params}`);
}

async function tokenRequest(body: Record<string, string>) {
  const res = await fetch('https://accounts.spotify.com/api/token', { method: 'POST', headers: { 'Content-Type': 'application/x-www-form-urlencoded' }, body: new URLSearchParams(body) });
  const json = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(json.error_description || json.error || `Token request failed (${res.status})`);
  return json as { access_token: string; refresh_token?: string; expires_in: number; scope: string };
}

/** Called once on page load: completes the OAuth redirect if one is in the URL. */
export async function handleSpotifyCallback() {
  const url = new URL(location.href);
  const code = url.searchParams.get('code'), state = url.searchParams.get('state'), err = url.searchParams.get('error');
  if (!code && !err) return;
  const stored = JSON.parse(sessionStorage.getItem(VERIFIER_KEY) || 'null') as { verifier: string; state: string; returnTo: string } | null;
  sessionStorage.removeItem(VERIFIER_KEY);
  const clean = () => history.replaceState(null, '', `${url.origin}${url.pathname}${stored?.returnTo ?? '#/music'}`);
  if (err) { useSpotifyAuth.getState().set({ error: err === 'access_denied' ? 'Spotify access was declined.' : `Spotify error: ${err}` }); clean(); return; }
  if (!stored || stored.state !== state) { useSpotifyAuth.getState().set({ error: 'Spotify login could not be verified (state mismatch). Please try again.' }); clean(); return; }
  try {
    const t = await tokenRequest({ grant_type: 'authorization_code', code: code!, redirect_uri: redirectUri(), client_id: getClientId(), code_verifier: stored.verifier });
    save({ accessToken: t.access_token, refreshToken: t.refresh_token ?? '', expiresAt: Date.now() + t.expires_in * 1000, scope: t.scope });
    useSpotifyAuth.getState().set({ error: null });
  } catch (e) {
    useSpotifyAuth.getState().set({ error: (e as Error).message });
  }
  clean();
}

let refreshing: Promise<string | null> | null = null;
/** Returns a valid access token, refreshing it when it is about to expire. */
export async function getAccessToken(force = false): Promise<string | null> {
  const t = useSpotifyAuth.getState().tokens;
  if (!t) return null;
  if (!force && t.expiresAt - Date.now() > 60_000) return t.accessToken;
  refreshing ??= (async () => {
    try {
      const r = await tokenRequest({ grant_type: 'refresh_token', refresh_token: t.refreshToken, client_id: getClientId() });
      const next = { accessToken: r.access_token, refreshToken: r.refresh_token ?? t.refreshToken, expiresAt: Date.now() + r.expires_in * 1000, scope: r.scope || t.scope };
      save(next);
      return next.accessToken;
    } catch {
      useSpotifyAuth.getState().set({ expired: true, error: 'Your Spotify session expired. Please reconnect.' });
      return null;
    } finally { refreshing = null; }
  })();
  return refreshing;
}

export function disconnect() { save(null); useSpotifyAuth.getState().set({ error: null }); }
export const hasScope = (s: string) => (useSpotifyAuth.getState().tokens?.scope ?? '').split(' ').includes(s);
