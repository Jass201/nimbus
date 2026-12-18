import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import { create } from 'zustand';
import { useSettings } from '@/stores/settings';
import { useYouTubePlayer } from './youtube/player';
import { sp, qs, SpotifyError } from './spotify/api';
import { getAccessToken, hasScope, useSpotifyAuth } from './spotify/auth';
import type { NowPlaying, SpPlayback, SpTrack } from './spotify/types';

/* ------------------------------------------------------------------
   PlayerProvider keeps one source of truth for "what is playing".
   - If this browser is the active Spotify Connect device (Web Playback SDK,
     Premium only) state comes from the SDK.
   - Otherwise DAYSPACE is a remote control for another device and state is
     polled from the Web API. The UI always says which device is playing.
------------------------------------------------------------------- */

declare global {
  interface Window { onSpotifyWebPlaybackSDKReady?: () => void; Spotify?: { Player: new (o: { name: string; getOAuthToken: (cb: (t: string) => void) => void; volume?: number }) => SdkPlayer }; }
}
interface SdkState { paused: boolean; position: number; duration: number; shuffle: boolean; repeat_mode: 0 | 1 | 2; context: { uri: string | null }; track_window: { current_track: { id: string; uri: string; name: string; duration_ms: number; artists: { name: string; uri: string }[]; album: { name: string; uri: string; images: { url: string }[] } } }; }
interface SdkPlayer {
  connect(): Promise<boolean>; disconnect(): void; activateElement(): Promise<void>;
  addListener(ev: string, cb: (arg: never) => void): boolean;
  togglePlay(): Promise<void>; nextTrack(): Promise<void>; previousTrack(): Promise<void>; seek(ms: number): Promise<void>;
  setVolume(v: number): Promise<void>; getVolume(): Promise<number>;
}

export type SdkStatus = 'idle' | 'loading' | 'ready' | 'unsupported' | 'error';
export const useExpandedPlayer = create<{ open: boolean; tab: 'queue' | 'lyrics' | 'details'; set: (p: Partial<{ open: boolean; tab: 'queue' | 'lyrics' | 'details' }>) => void }>(set => ({ open: false, tab: 'queue', set: p => set(p) }));

export interface QueueItem { id: string; name: string; artist: string; image?: string }
export interface PlayerApi {
  provider: 'spotify' | 'youtube';
  connected: boolean;
  state: NowPlaying | null;
  sdkStatus: SdkStatus;
  sdkError: string | null;
  sdkDeviceId: string | null;
  loading: boolean;
  progress: () => number;
  togglePlay: () => Promise<void>;
  next: () => Promise<void>;
  previous: () => Promise<void>;
  seek: (ms: number) => Promise<void>;
  setVolume: (v: number) => Promise<void>;
  setShuffle: (v: boolean) => Promise<void>;
  cycleRepeat: () => Promise<void>;
  transfer: (deviceId: string, play?: boolean) => Promise<void>;
  playHere: () => Promise<void>;
  playContext: (contextUri: string, offset?: { uri?: string; position?: number }) => Promise<void>;
  playTracks: (uris: string[], offsetUri?: string) => Promise<void>;
  addToQueue: (uri: string) => Promise<void>;
  refresh: () => void;
  /** YouTube only: the player's current list and position */
  queue?: QueueItem[];
  queueIndex?: number;
  playAt?: (index: number) => void;
  playYouTube?: (o: { videoIds?: string[]; listId?: string; index?: number }) => void;
}

const Ctx = createContext<PlayerApi | null>(null);
export const usePlayer = () => {
  const c = useContext(Ctx);
  if (!c) throw new Error('usePlayer must be used inside PlayerProvider');
  return c;
};

const fromApi = (p: SpPlayback | null, sdkDeviceId: string | null): NowPlaying | null => {
  if (!p) return null;
  const t = p.item && p.item.type !== 'episode' ? p.item : p.item;
  return {
    track: t ? { id: t.id, uri: t.uri, name: t.name, artists: t.artists ?? [], album: { id: t.album?.id, name: t.album?.name ?? '', uri: t.album?.uri, images: t.album?.images ?? [] }, durationMs: t.duration_ms } : null,
    isPlaying: p.is_playing,
    progressMs: p.progress_ms ?? 0,
    updatedAt: Date.now(),
    shuffle: p.shuffle_state,
    repeat: p.repeat_state,
    volume: p.device?.volume_percent ?? null,
    device: p.device ? { id: p.device.id, name: p.device.name, type: p.device.type, isThisBrowser: !!sdkDeviceId && p.device.id === sdkDeviceId, supportsVolume: p.device.supports_volume !== false && p.device.volume_percent != null } : null,
    contextUri: p.context?.uri ?? null,
  };
};
const idFromUri = (uri: string) => uri.split(':').pop() ?? '';

/** Provides whichever music service is selected. Both hooks stay mounted so switching never reloads the app. */
export function PlayerProvider({ children }: { children: ReactNode }) {
  const provider = useSettings(s => s.musicProvider);
  const spotify = useSpotifyPlayer(provider === 'spotify');
  const youtube = useYouTubePlayer(provider === 'youtube');
  return <Ctx.Provider value={provider === 'youtube' ? youtube : spotify}>{children}</Ctx.Provider>;
}

function useSpotifyPlayer(enabled: boolean): PlayerApi {
  const connected = useSpotifyAuth(s => !!s.tokens && !s.expired) && enabled;
  const qc = useQueryClient();
  const [state, setState] = useState<NowPlaying | null>(null);
  const [loading, setLoading] = useState(false);
  const [sdkStatus, setSdkStatus] = useState<SdkStatus>('idle');
  const [sdkError, setSdkError] = useState<string | null>(null);
  const [sdkDeviceId, setSdkDeviceId] = useState<string | null>(null);
  const sdkRef = useRef<SdkPlayer | null>(null);
  const sdkActive = useRef(false);
  const stateRef = useRef(state); stateRef.current = state;
  const deviceRef = useRef(sdkDeviceId); deviceRef.current = sdkDeviceId;

  /* ---------- polling the Web API ---------- */
  const poll = useCallback(async () => {
    if (sdkActive.current) return;
    try {
      const p = await sp<SpPlayback | null>('/me/player?additional_types=track');
      setState(fromApi(p, deviceRef.current));
    } catch (e) {
      if (e instanceof SpotifyError && e.status === 401) setState(null);
    }
  }, []);

  useEffect(() => {
    if (!connected) { setState(null); return; }
    setLoading(true);
    poll().finally(() => setLoading(false));
    let id: ReturnType<typeof setTimeout>;
    const loop = () => {
      const playing = stateRef.current?.isPlaying;
      id = setTimeout(async () => { if (document.visibilityState === 'visible') await poll(); loop(); }, playing ? 4000 : 10000);
    };
    loop();
    const onVis = () => document.visibilityState === 'visible' && poll();
    document.addEventListener('visibilitychange', onVis);
    return () => { clearTimeout(id); document.removeEventListener('visibilitychange', onVis); };
  }, [connected, poll]);

  // refresh queue + liked status when the track changes
  const trackId = state?.track?.id;
  useEffect(() => { if (trackId) { qc.invalidateQueries({ queryKey: ['sp', 'queue'] }); qc.invalidateQueries({ queryKey: ['sp', 'recent'] }); } }, [trackId, qc]);

  /* ---------- Web Playback SDK (Premium, browsers with EME) ---------- */
  useEffect(() => {
    if (!connected) return;
    if (!hasScope('streaming')) { setSdkStatus('unsupported'); setSdkError('Reconnect Spotify to allow in-browser playback.'); return; }
    let cancelled = false;
    setSdkStatus('loading');
    const init = () => {
      if (cancelled || !window.Spotify) return;
      const player = new window.Spotify.Player({ name: 'DAYSPACE (this browser)', volume: 0.7, getOAuthToken: cb => { getAccessToken().then(t => t && cb(t)); } });
      sdkRef.current = player;
      player.addListener('ready', (({ device_id }: { device_id: string }) => { setSdkDeviceId(device_id); setSdkStatus('ready'); setSdkError(null); }) as never);
      player.addListener('not_ready', (() => { setSdkDeviceId(null); sdkActive.current = false; }) as never);
      player.addListener('initialization_error', (({ message }: { message: string }) => { setSdkStatus('unsupported'); setSdkError(`This browser can't play Spotify directly (${message}). You can still control other devices.`); }) as never);
      player.addListener('authentication_error', (({ message }: { message: string }) => { setSdkStatus('error'); setSdkError(`Spotify authentication failed: ${message}`); }) as never);
      player.addListener('account_error', (() => { setSdkStatus('unsupported'); setSdkError('In-browser playback requires Spotify Premium. You can still control other devices.'); }) as never);
      player.addListener('playback_error', (({ message }: { message: string }) => toast.error(`Playback error: ${message}`)) as never);
      player.addListener('autoplay_failed', (() => toast('Click play to start audio in this browser.')) as never);
      player.addListener('player_state_changed', (async (s: SdkState | null) => {
        if (!s) { sdkActive.current = false; poll(); return; }
        sdkActive.current = true;
        const ct = s.track_window.current_track;
        const vol = await player.getVolume().catch(() => 0.7);
        setState({
          track: { id: ct.id, uri: ct.uri, name: ct.name, durationMs: s.duration || ct.duration_ms, artists: ct.artists.map(a => ({ id: idFromUri(a.uri), uri: a.uri, name: a.name })), album: { id: idFromUri(ct.album.uri), name: ct.album.name, uri: ct.album.uri, images: ct.album.images } },
          isPlaying: !s.paused, progressMs: s.position, updatedAt: Date.now(), shuffle: s.shuffle, repeat: (['off', 'context', 'track'] as const)[s.repeat_mode],
          volume: Math.round(vol * 100), device: { id: deviceRef.current, name: 'This browser', type: 'Computer', isThisBrowser: true, supportsVolume: true }, contextUri: s.context?.uri ?? null,
        });
      }) as never);
      player.connect().then(ok => { if (!ok && !cancelled) { setSdkStatus('error'); setSdkError('Could not start the in-browser player.'); } });
    };
    if (window.Spotify) init();
    else {
      window.onSpotifyWebPlaybackSDKReady = init;
      if (!document.getElementById('spotify-sdk')) {
        const s = document.createElement('script'); s.id = 'spotify-sdk'; s.src = 'https://sdk.scdn.co/spotify-player.js'; s.async = true;
        s.onerror = () => { setSdkStatus('error'); setSdkError('Could not load the Spotify player script.'); };
        document.body.appendChild(s);
      }
    }
    return () => { cancelled = true; sdkRef.current?.disconnect(); sdkRef.current = null; sdkActive.current = false; setSdkDeviceId(null); };
  }, [connected, poll]);

  /* ---------- controls ---------- */
  const guard = useCallback(async (fn: () => Promise<unknown>, optimistic?: (s: NowPlaying) => NowPlaying) => {
    const prev = stateRef.current;
    if (optimistic && prev) setState(optimistic(prev));
    try { await fn(); setTimeout(poll, 600); }
    catch (e) {
      if (prev) setState(prev);
      const err = e as SpotifyError;
      if (err.reason === 'NO_ACTIVE_DEVICE' && deviceRef.current) {
        toast('No active device. Starting playback in this browser…');
        try { await sdkRef.current?.activateElement(); await sp('/me/player', { method: 'PUT', body: JSON.stringify({ device_ids: [deviceRef.current], play: false }) }); await new Promise(r => setTimeout(r, 700)); await fn(); setTimeout(poll, 600); return; } catch (e2) { toast.error((e2 as Error).message); return; }
      }
      toast.error(err.message);
    }
  }, [poll]);

  const curProgress = () => { const s = stateRef.current; if (!s) return 0; return Math.min(s.track?.durationMs ?? 0, s.progressMs + (s.isPlaying ? Date.now() - s.updatedAt : 0)); };
  const dev = () => (deviceRef.current && !stateRef.current?.device ? { device_id: deviceRef.current } : {});

  const api = useMemo<PlayerApi>(() => ({
    provider: 'spotify', connected, state, sdkStatus, sdkError, sdkDeviceId, loading,
    progress: curProgress,
    togglePlay: (): Promise<void> => {
      const s = stateRef.current;
      if (sdkActive.current && sdkRef.current) return guard(() => sdkRef.current!.togglePlay());
      return guard(() => sp(`/me/player/${s?.isPlaying ? 'pause' : 'play'}${qs(dev())}`, { method: 'PUT' }), x => ({ ...x, isPlaying: !x.isPlaying, progressMs: curProgress(), updatedAt: Date.now() }));
    },
    next: () => (sdkActive.current && sdkRef.current ? guard(() => sdkRef.current!.nextTrack()) : guard(() => sp('/me/player/next', { method: 'POST' }))),
    previous: () => (sdkActive.current && sdkRef.current ? guard(() => sdkRef.current!.previousTrack()) : guard(() => sp('/me/player/previous', { method: 'POST' }))),
    seek: ms => (sdkActive.current && sdkRef.current ? guard(() => sdkRef.current!.seek(ms)) : guard(() => sp(`/me/player/seek${qs({ position_ms: Math.round(ms) })}`, { method: 'PUT' }), x => ({ ...x, progressMs: ms, updatedAt: Date.now() }))),
    setVolume: v => (sdkActive.current && sdkRef.current ? guard(() => sdkRef.current!.setVolume(v / 100), x => ({ ...x, volume: v })) : guard(() => sp(`/me/player/volume${qs({ volume_percent: Math.round(v) })}`, { method: 'PUT' }), x => ({ ...x, volume: v }))),
    setShuffle: v => guard(() => sp(`/me/player/shuffle${qs({ state: v })}`, { method: 'PUT' }), x => ({ ...x, shuffle: v })),
    cycleRepeat: () => { const next = ({ off: 'context', context: 'track', track: 'off' } as const)[stateRef.current?.repeat ?? 'off']; return guard(() => sp(`/me/player/repeat${qs({ state: next })}`, { method: 'PUT' }), x => ({ ...x, repeat: next })); },
    transfer: (deviceId, play = true) => guard(async () => { if (deviceId === deviceRef.current) await sdkRef.current?.activateElement(); await sp('/me/player', { method: 'PUT', body: JSON.stringify({ device_ids: [deviceId], play }) }); }),
    playHere: async () => { if (!deviceRef.current) { toast.error(sdkError ?? 'The in-browser player is not ready yet.'); return; } await sdkRef.current?.activateElement(); return guard(() => sp('/me/player', { method: 'PUT', body: JSON.stringify({ device_ids: [deviceRef.current], play: true }) })); },
    playContext: (context_uri, offset) => guard(async () => { await sdkRef.current?.activateElement().catch(() => undefined); return sp(`/me/player/play${qs(dev())}`, { method: 'PUT', body: JSON.stringify({ context_uri, ...(offset ? { offset } : {}) }) }); }),
    playTracks: (uris, offsetUri) => guard(async () => { await sdkRef.current?.activateElement().catch(() => undefined); return sp(`/me/player/play${qs(dev())}`, { method: 'PUT', body: JSON.stringify({ uris: uris.slice(0, 100), ...(offsetUri ? { offset: { uri: offsetUri } } : {}) }) }); }),
    addToQueue: uri => guard(async () => { await sp(`/me/player/queue${qs({ uri })}`, { method: 'POST' }); toast.success('Added to queue'); qc.invalidateQueries({ queryKey: ['sp', 'queue'] }); }),
    refresh: () => { poll(); },
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }), [connected, state, sdkStatus, sdkError, sdkDeviceId, loading, guard, poll, qc]);

  return api;
}

/** Re-render on an interval to animate the progress bar between polls. */
export function useProgress(intervalMs = 500) {
  const { progress, state } = usePlayer();
  const [, force] = useState(0);
  useEffect(() => {
    if (!state?.isPlaying) return;
    const id = setInterval(() => force(x => x + 1), intervalMs);
    return () => clearInterval(id);
  }, [state?.isPlaying, intervalMs]);
  return progress();
}

export const trackFromSp = (t: SpTrack) => t;
