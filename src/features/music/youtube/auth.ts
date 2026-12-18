import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import { useSettings } from '@/stores/settings';
import { STORAGE_PREFIX } from '@/stores/persist';

/* Google sign-in uses Google Identity Services' token model: a popup returns a short-lived
   access token straight to the browser. There is no client secret and no refresh token.
   The token stays in this browser only and is never synced. */

export const YT_SCOPE = 'https://www.googleapis.com/auth/youtube.readonly';

interface TokenClient { requestAccessToken(o?: { prompt?: string }): void }
interface TokenResponse { access_token?: string; expires_in?: number; scope?: string; error?: string; error_description?: string }
declare global {
  interface Window {
    google?: { accounts: { oauth2: { initTokenClient(o: { client_id: string; scope: string; callback: (r: TokenResponse) => void; error_callback?: (e: { type: string; message?: string }) => void }): TokenClient; revoke(token: string, done?: () => void): void } } };
  }
}

interface GoogleAuth { token: string | null; expiresAt: number; set: (p: Partial<Pick<GoogleAuth, 'token' | 'expiresAt'>>) => void }
export const useGoogleAuth = create<GoogleAuth>()(persist(set => ({ token: null, expiresAt: 0, set: p => set(p) }), { name: `${STORAGE_PREFIX}google-auth`, partialize: s => ({ token: s.token, expiresAt: s.expiresAt }) as GoogleAuth }));

export const googleClientId = () => useSettings.getState().googleClientId || import.meta.env.VITE_GOOGLE_CLIENT_ID || '';
export const useGoogleClientId = () => useSettings(s => s.googleClientId) || import.meta.env.VITE_GOOGLE_CLIENT_ID || '';

let gisPromise: Promise<void> | null = null;
function loadGis() {
  if (window.google?.accounts?.oauth2) return Promise.resolve();
  if (!gisPromise) gisPromise = new Promise<void>((resolve, reject) => {
    const s = document.createElement('script');
    s.src = 'https://accounts.google.com/gsi/client';
    s.async = true;
    s.onload = () => resolve();
    s.onerror = () => { gisPromise = null; reject(new Error('Could not load Google sign-in')); };
    document.head.appendChild(s);
  });
  return gisPromise;
}

/** Opens Google's sign-in popup. Must be called from a click. */
export async function googleLogin(): Promise<void> {
  const clientId = googleClientId();
  if (!clientId) throw new Error('Add your Google OAuth client ID in Settings → Integrations first.');
  await loadGis();
  return new Promise((resolve, reject) => {
    const client = window.google!.accounts.oauth2.initTokenClient({
      client_id: clientId,
      scope: YT_SCOPE,
      callback: r => {
        if (r.error || !r.access_token) { reject(new Error(r.error_description || r.error || 'Google sign-in failed')); return; }
        if (!(r.scope ?? '').includes(YT_SCOPE)) { reject(new Error('YouTube access wasn’t granted. Please allow it to see your playlists.')); return; }
        useGoogleAuth.getState().set({ token: r.access_token, expiresAt: Date.now() + (r.expires_in ?? 3600) * 1000 - 60_000 });
        resolve();
      },
      error_callback: e => reject(new Error(e.type === 'popup_closed' ? 'Sign-in window was closed.' : e.message || 'Google sign-in failed')),
    });
    client.requestAccessToken({ prompt: useGoogleAuth.getState().token ? '' : 'consent' });
  });
}

export function googleLogout() {
  const { token } = useGoogleAuth.getState();
  useGoogleAuth.getState().set({ token: null, expiresAt: 0 });
  // revoke with Google too (the sign-in script may not be loaded yet after a page reload)
  if (token) loadGis().then(() => window.google?.accounts.oauth2.revoke(token)).catch(() => {});
}

export function validToken() {
  const { token, expiresAt } = useGoogleAuth.getState();
  return token && Date.now() < expiresAt ? token : null;
}

/** 'connected' | 'expired' (signed in before, needs a click to renew) | 'none' */
export function useGoogleStatus() {
  const { token, expiresAt } = useGoogleAuth();
  if (!token) return 'none' as const;
  return Date.now() < expiresAt ? ('connected' as const) : ('expired' as const);
}
