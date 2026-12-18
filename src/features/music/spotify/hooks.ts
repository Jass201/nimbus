import { useInfiniteQuery, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { sp, qs } from './api';
import { useSpotifyAuth } from './auth';
import type { Paging, PlayHistory, PlaylistItem, SpAlbum, SpArtist, SpPlaylist, SpTrack, SpUser, SpDevice } from './types';

export const useSpotifyConnected = () => useSpotifyAuth(s => !!s.tokens && !s.expired);
const useEnabled = () => useSpotifyConnected();

export function useSpotifyProfile() {
  const enabled = useEnabled();
  return useQuery({ queryKey: ['sp', 'me'], queryFn: () => sp<SpUser>('/me'), enabled, staleTime: 10 * 60e3 });
}
export function useRecentlyPlayed(limit = 20) {
  const enabled = useEnabled();
  return useQuery({ queryKey: ['sp', 'recent', limit], queryFn: () => sp<Paging<PlayHistory>>(`/me/player/recently-played${qs({ limit })}`), enabled, staleTime: 60e3 });
}
export function usePlaylists() {
  const enabled = useEnabled();
  return useQuery({ queryKey: ['sp', 'playlists'], queryFn: () => sp<Paging<SpPlaylist>>(`/me/playlists${qs({ limit: 50 })}`), enabled });
}
export function useSavedAlbums() {
  const enabled = useEnabled();
  return useQuery({ queryKey: ['sp', 'albums'], queryFn: () => sp<Paging<{ added_at: string; album: SpAlbum }>>(`/me/albums${qs({ limit: 30 })}`), enabled });
}
export function useSavedTracks() {
  const enabled = useEnabled();
  return useInfiniteQuery({
    queryKey: ['sp', 'liked'],
    queryFn: ({ pageParam }) => sp<Paging<{ added_at: string; track: SpTrack }>>(`/me/tracks${qs({ limit: 50, offset: pageParam })}`),
    initialPageParam: 0,
    getNextPageParam: last => (last.next ? last.offset + last.limit : undefined),
    enabled,
  });
}
export function useTop<T extends 'artists' | 'tracks'>(type: T, range: 'short_term' | 'medium_term' | 'long_term' = 'medium_term', limit = 20) {
  const enabled = useEnabled();
  return useQuery({ queryKey: ['sp', 'top', type, range, limit], queryFn: () => sp<Paging<T extends 'artists' ? SpArtist : SpTrack>>(`/me/top/${type}${qs({ time_range: range, limit })}`), enabled, staleTime: 30 * 60e3 });
}
export function usePlaylist(id: string | undefined) {
  const enabled = useEnabled() && !!id;
  return useQuery({ queryKey: ['sp', 'playlist', id], queryFn: () => sp<SpPlaylist>(`/playlists/${id}${qs({ fields: 'id,name,uri,description,images,owner(id,display_name),items(total),tracks(total)' })}`), enabled });
}
export function usePlaylistItems(id: string | undefined) {
  const enabled = useEnabled() && !!id;
  return useInfiniteQuery({
    queryKey: ['sp', 'playlist-items', id],
    queryFn: ({ pageParam }) => sp<Paging<PlaylistItem>>(`/playlists/${id}/items${qs({ limit: 50, offset: pageParam })}`),
    initialPageParam: 0,
    getNextPageParam: last => (last.next ? last.offset + last.limit : undefined),
    enabled,
  });
}
export function useAlbum(id: string | undefined) {
  const enabled = useEnabled() && !!id;
  return useQuery({ queryKey: ['sp', 'album', id], queryFn: () => sp<SpAlbum>(`/albums/${id}`), enabled });
}
export function useArtist(id: string | undefined) {
  const enabled = useEnabled() && !!id;
  return useQuery({ queryKey: ['sp', 'artist', id], queryFn: () => sp<SpArtist>(`/artists/${id}`), enabled });
}
/** Search is capped at 10 results per type for Development Mode apps (Feb 2026). */
export function useSearch(q: string, types = 'track,artist,album,playlist') {
  const enabled = useEnabled() && q.trim().length > 1;
  return useQuery({
    queryKey: ['sp', 'search', q, types],
    queryFn: () => sp<{ tracks?: Paging<SpTrack>; artists?: Paging<SpArtist>; albums?: Paging<SpAlbum>; playlists?: Paging<SpPlaylist | null> }>(`/search${qs({ q, type: types, limit: 10 })}`),
    enabled,
    staleTime: 5 * 60e3,
  });
}
export function useDevices(enabled = true) {
  const on = useEnabled() && enabled;
  return useQuery({ queryKey: ['sp', 'devices'], queryFn: () => sp<{ devices: SpDevice[] }>('/me/player/devices'), enabled: on, refetchInterval: on ? 10_000 : false });
}
export function useQueue(enabled = true) {
  const on = useEnabled() && enabled;
  return useQuery({ queryKey: ['sp', 'queue'], queryFn: () => sp<{ currently_playing: SpTrack | null; queue: SpTrack[] }>('/me/player/queue'), enabled: on, refetchInterval: on ? 15_000 : false });
}
export function useIsSaved(uri: string | undefined) {
  const enabled = useEnabled() && !!uri;
  return useQuery({ queryKey: ['sp', 'saved', uri], queryFn: async () => (await sp<boolean[]>(`/me/library/contains${qs({ uris: uri })}`))?.[0] ?? false, enabled, staleTime: 5 * 60e3 });
}
export function useToggleSaved() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async ({ uri, saved }: { uri: string; saved: boolean }) => sp(`/me/library${qs({ uris: uri })}`, { method: saved ? 'DELETE' : 'PUT' }),
    onMutate: ({ uri, saved }) => { qc.setQueryData(['sp', 'saved', uri], !saved); },
    onError: (_e, { uri, saved }) => { qc.setQueryData(['sp', 'saved', uri], saved); },
    onSettled: () => { qc.invalidateQueries({ queryKey: ['sp', 'liked'] }); },
  });
}

export const bestImage = (imgs: { url: string; width?: number | null }[] | null | undefined, min = 200) => {
  if (!imgs?.length) return undefined;
  const sorted = [...imgs].sort((a, b) => (a.width ?? 0) - (b.width ?? 0));
  return (sorted.find(i => (i.width ?? 640) >= min) ?? sorted[sorted.length - 1]).url;
};
