import { useQuery } from '@tanstack/react-query';
import { useGoogleAuth, useGoogleStatus, validToken } from './auth';
import { parseTitle } from './util';

/* YouTube Data API v3. Requests go straight from the browser to Google with your access token.
   Results are only kept in memory (YouTube's policies limit how long API data may be stored). */

const BASE = 'https://www.googleapis.com/youtube/v3';

export class YouTubeError extends Error { constructor(message: string, public status: number) { super(message); } }

export async function yt<T>(path: string, params: Record<string, string | number>): Promise<T> {
  const token = validToken();
  if (!token) throw new YouTubeError('Your Google session has ended. Sign in again to continue.', 401);
  const res = await fetch(`${BASE}${path}?${new URLSearchParams(Object.entries(params).map(([k, v]) => [k, String(v)]))}`, { headers: { Authorization: `Bearer ${token}` } });
  if (res.ok) return res.json();
  const body = await res.json().catch(() => ({}));
  const reason = body?.error?.errors?.[0]?.reason as string | undefined;
  if (res.status === 401) { useGoogleAuth.getState().set({ expiresAt: 0 }); throw new YouTubeError('Your Google session has ended. Sign in again to continue.', 401); }
  if (reason === 'quotaExceeded' || reason === 'dailyLimitExceeded') throw new YouTubeError('The daily YouTube API quota for your Google project is used up. It resets at midnight Pacific time.', 403);
  if (reason === 'accessNotConfigured' || reason === 'SERVICE_DISABLED') throw new YouTubeError('Enable the "YouTube Data API v3" in your Google Cloud project.', 403);
  throw new YouTubeError(body?.error?.message || `YouTube error (${res.status})`, res.status);
}

interface Thumbs { default?: { url: string }; medium?: { url: string }; high?: { url: string } }
export interface YtVideo { id: string; name: string; artist: string; image?: string }
export interface YtPlaylist { id: string; title: string; count: number; image?: string; owner: string }

const pick = (t?: Thumbs) => t?.medium?.url ?? t?.high?.url ?? t?.default?.url;

export function useYtPlaylists() {
  const status = useGoogleStatus();
  return useQuery({
    queryKey: ['yt', 'playlists'],
    enabled: status === 'connected',
    staleTime: 5 * 60e3,
    queryFn: async () => {
      const r = await yt<{ items: { id: string; snippet: { title: string; channelTitle: string; thumbnails: Thumbs }; contentDetails: { itemCount: number } }[] }>('/playlists', { part: 'snippet,contentDetails', mine: 'true', maxResults: 50 });
      return r.items.map<YtPlaylist>(p => ({ id: p.id, title: p.snippet.title, count: p.contentDetails.itemCount, image: pick(p.snippet.thumbnails), owner: p.snippet.channelTitle }));
    },
  });
}

/** Your "Liked videos" playlist (likes on YouTube and YouTube Music). */
export function useYtLikesId() {
  const status = useGoogleStatus();
  return useQuery({
    queryKey: ['yt', 'likes-id'],
    enabled: status === 'connected',
    staleTime: Infinity,
    queryFn: async () => {
      const r = await yt<{ items: { contentDetails: { relatedPlaylists: { likes?: string } } }[] }>('/channels', { part: 'contentDetails', mine: 'true' });
      return r.items[0]?.contentDetails.relatedPlaylists.likes ?? null;
    },
  });
}

export function useYtPlaylistItems(id: string | null | undefined) {
  const status = useGoogleStatus();
  return useQuery({
    queryKey: ['yt', 'items', id],
    enabled: status === 'connected' && !!id,
    staleTime: 5 * 60e3,
    queryFn: async () => {
      const r = await yt<{ items: { snippet: { title: string; videoOwnerChannelTitle?: string; thumbnails: Thumbs; resourceId: { videoId: string } } }[] }>('/playlistItems', { part: 'snippet', playlistId: id!, maxResults: 50 });
      return r.items
        .filter(i => i.snippet.title !== 'Private video' && i.snippet.title !== 'Deleted video')
        .map<YtVideo>(i => ({ id: i.snippet.resourceId.videoId, ...parseTitle(i.snippet.title, i.snippet.videoOwnerChannelTitle ?? ''), image: pick(i.snippet.thumbnails) }));
    },
  });
}

/** Music search (each search uses 100 of the project's 10,000 daily quota units, so it runs on submit). */
export function useYtSearch(q: string) {
  const status = useGoogleStatus();
  return useQuery({
    queryKey: ['yt', 'search', q],
    enabled: status === 'connected' && q.trim().length > 1,
    staleTime: 30 * 60e3,
    queryFn: async () => {
      const r = await yt<{ items: { id: { videoId: string }; snippet: { title: string; channelTitle: string; thumbnails: Thumbs } }[] }>('/search', { part: 'snippet', type: 'video', videoCategoryId: 10, maxResults: 20, q, safeSearch: 'none' });
      return r.items.map<YtVideo>(i => ({ id: i.id.videoId, ...parseTitle(decodeEntities(i.snippet.title), i.snippet.channelTitle), image: pick(i.snippet.thumbnails) }));
    },
  });
}

const decodeEntities = (s: string) => { const t = document.createElement('textarea'); t.innerHTML = s; return t.value; };
