import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { create } from 'zustand';
import { toast } from 'sonner';
import type { NowPlaying } from '../spotify/types';
import type { PlayerApi, QueueItem } from '../player';
import { useYtHistory } from './history';
import { parseTitle, thumb } from './util';

/* YouTube Music has no official API for playback control, so DAYSPACE plays music with YouTube's
   official embedded player (IFrame Player API). YouTube requires that player to stay visible
   (at least 200×200 px) while it plays, so it's always shown in a small video card or the full player. */

interface YTPlayer {
  playVideo(): void; pauseVideo(): void; stopVideo(): void; seekTo(s: number, allow: boolean): void;
  nextVideo(): void; previousVideo(): void; playVideoAt(i: number): void;
  loadPlaylist(o: string[] | { list: string; listType?: string; index?: number; startSeconds?: number }, index?: number, startSeconds?: number): void;
  setVolume(v: number): void; getVolume(): number; mute(): void; unMute(): void; isMuted(): boolean;
  setShuffle(v: boolean): void; setLoop(v: boolean): void;
  getCurrentTime(): number; getDuration(): number; getPlayerState(): number;
  getPlaylist(): string[] | null; getPlaylistIndex(): number;
  getVideoData(): { video_id: string; title: string; author: string };
  destroy(): void;
}
declare global { interface Window { YT?: { Player: new (el: HTMLElement, o: unknown) => YTPlayer; PlayerState: Record<string, number> }; onYouTubeIframeAPIReady?: () => void } }

const ENDED = 0, PLAYING = 1, BUFFERING = 3;
let apiPromise: Promise<void> | null = null;
function loadApi() {
  if (window.YT?.Player) return Promise.resolve();
  if (!apiPromise) apiPromise = new Promise<void>((resolve, reject) => {
    const prev = window.onYouTubeIframeAPIReady;
    window.onYouTubeIframeAPIReady = () => { prev?.(); resolve(); };
    const s = document.createElement('script');
    s.src = 'https://www.youtube.com/iframe_api';
    s.async = true;
    s.onerror = () => { apiPromise = null; reject(new Error('Could not load the YouTube player')); };
    document.head.appendChild(s);
  });
  return apiPromise;
}

/* ---------- where the visible player sits ---------- */
export interface Slot { id: string; el: HTMLElement; z: number }
export const useYtSurface = create<{ slots: Slot[]; hidden: boolean; add: (s: Slot) => void; remove: (id: string) => void; setHidden: (v: boolean) => void }>(set => ({
  slots: [],
  hidden: false,
  add: s => set(st => ({ slots: [...st.slots.filter(x => x.id !== s.id), s] })),
  remove: id => set(st => ({ slots: st.slots.filter(x => x.id !== id) })),
  setHidden: hidden => set({ hidden }),
}));

/** The single player element lives outside React so it survives moving between places. */
function hostElement() {
  let host = document.getElementById('ds-yt-host');
  if (!host) {
    host = document.createElement('div');
    host.id = 'ds-yt-host';
    host.setAttribute('aria-label', 'YouTube player');
    Object.assign(host.style, { position: 'fixed', left: '-10000px', top: '0', width: '356px', height: '200px', overflow: 'hidden', borderRadius: '12px', zIndex: '35', background: '#000', transition: 'border-radius .2s' });
    const inner = document.createElement('div');
    host.appendChild(inner);
    document.body.appendChild(host);
  }
  return host;
}

/** Keeps the player on top of the highest-priority slot; off-screen (and paused) when there is none. */
function useSurfacePositioning(active: boolean, onNoSlot: () => void) {
  const slots = useYtSurface(s => s.slots);
  useEffect(() => {
    const host = hostElement();
    if (!active) { host.style.left = '-10000px'; return; }
    const top = [...slots].sort((a, b) => b.z - a.z)[0];
    if (!top) {
      host.style.left = '-10000px';
      // give a newly shown slot a moment to register before pausing
      const t = setTimeout(() => { if (!useYtSurface.getState().slots.length) onNoSlot(); }, 400);
      return () => clearTimeout(t);
    }
    let raf = 0;
    const place = () => {
      const r = top.el.getBoundingClientRect();
      Object.assign(host.style, { left: `${r.left}px`, top: `${r.top}px`, width: `${r.width}px`, height: `${r.height}px`, zIndex: String(top.z) });
      raf = requestAnimationFrame(place);
    };
    place();
    return () => cancelAnimationFrame(raf);
  }, [slots, active, onNoSlot]);
}

/* ---------- the player hook ---------- */
export function useYouTubePlayer(enabled: boolean): PlayerApi {
  const playerRef = useRef<YTPlayer | null>(null);
  const [ready, setReady] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [state, setState] = useState<NowPlaying | null>(null);
  const [queue, setQueue] = useState<QueueItem[]>([]);
  const [queueIndex, setQueueIndex] = useState(-1);
  const titles = useRef(new Map<string, { name: string; artist: string }>());
  const repeatRef = useRef<'off' | 'context'>('off');
  const shuffleRef = useRef(false);
  const pushHistory = useYtHistory(s => s.push);
  const lastLogged = useRef('');

  const read = useCallback(() => {
    const p = playerRef.current;
    if (!p || typeof p.getPlayerState !== 'function') return;
    const data = p.getVideoData?.();
    const id = data?.video_id;
    if (!id) { setState(null); return; }
    const parsed = parseTitle(data.title, data.author);
    if (data.title) titles.current.set(id, parsed);
    const ps = p.getPlayerState();
    const list = p.getPlaylist() ?? [id];
    setQueue(list.map(v => ({ id: v, name: titles.current.get(v)?.name ?? '', artist: titles.current.get(v)?.artist ?? '', image: thumb(v, 'mq') })));
    setQueueIndex(Math.max(0, p.getPlaylistIndex()));
    setState({
      track: { id, uri: `youtube:video:${id}`, name: parsed.name || 'YouTube', artists: [{ id: '', uri: '', name: parsed.artist }] as never, album: { id: '', name: '', uri: '', images: [{ url: thumb(id, 'hq'), width: 480, height: 360 }] } as never, durationMs: Math.round((p.getDuration() || 0) * 1000) },
      isPlaying: ps === PLAYING || ps === BUFFERING,
      progressMs: Math.round((p.getCurrentTime() || 0) * 1000),
      updatedAt: Date.now(),
      shuffle: shuffleRef.current,
      repeat: repeatRef.current,
      volume: p.isMuted() ? 0 : p.getVolume(),
      device: { id: 'youtube', name: 'YouTube player', type: 'Computer', isThisBrowser: true, supportsVolume: true },
      contextUri: null,
    });
    if ((ps === PLAYING) && data.title && lastLogged.current !== id) { lastLogged.current = id; pushHistory({ id, name: parsed.name, artist: parsed.artist }); }
  }, [pushHistory]);

  const ensurePlayer = useCallback(async () => {
    if (playerRef.current) return playerRef.current;
    await loadApi();
    const host = hostElement();
    const mount = host.firstElementChild as HTMLElement;
    return new Promise<YTPlayer>(resolve => {
      const pl = new window.YT!.Player(mount, {
        width: '100%', height: '100%',
        playerVars: { playsinline: 1, rel: 0, modestbranding: 1, origin: location.origin },
        events: {
          onReady: () => { playerRef.current = pl; setReady(true); resolve(pl); },
          onStateChange: (e: { data: number }) => { read(); if (e.data === ENDED && repeatRef.current === 'off' && pl.getPlaylistIndex() >= (pl.getPlaylist()?.length ?? 1) - 1) read(); },
          onError: (e: { data: number }) => {
            const msg = e.data === 101 || e.data === 150 ? 'The owner of this video doesn’t allow it to be played outside YouTube. Skipping.' : e.data === 100 ? 'This video was removed or is private. Skipping.' : 'YouTube couldn’t play this video.';
            toast.error(msg);
            if ((pl.getPlaylist()?.length ?? 0) > 1) pl.nextVideo();
          },
        },
      });
    });
  }, [read]);

  // load the API (not the player) as soon as YouTube is the selected service
  useEffect(() => { if (enabled) loadApi().catch(e => setError((e as Error).message)); }, [enabled]);

  // pause when switching away from YouTube
  useEffect(() => { if (!enabled) playerRef.current?.pauseVideo(); }, [enabled]);

  // tick while playing
  useEffect(() => {
    if (!enabled || !ready) return;
    const id = setInterval(read, state?.isPlaying ? 1000 : 4000);
    return () => clearInterval(id);
  }, [enabled, ready, read, state?.isPlaying]);

  // YouTube's rules: the player must be visible while it plays, so with no visible place we pause.
  const onNoSlot = useCallback(() => { playerRef.current?.pauseVideo(); }, []);
  useSurfacePositioning(enabled && ready && !!state, onNoSlot);

  const withPlayer = useCallback((fn: (p: YTPlayer) => void) => { const p = playerRef.current; if (p) { fn(p); setTimeout(read, 250); } }, [read]);

  const playYouTube = useCallback(async (o: { videoIds?: string[]; listId?: string; index?: number }) => {
    try {
      useYtSurface.getState().setHidden(false);
      const p = await ensurePlayer();
      if (o.listId) p.loadPlaylist({ list: o.listId, listType: 'playlist', index: o.index ?? 0 });
      else if (o.videoIds?.length) p.loadPlaylist(o.videoIds.slice(0, 200), o.index ?? 0);
      setTimeout(read, 600);
    } catch (e) { toast.error((e as Error).message); }
  }, [ensurePlayer, read]);

  const rememberTitles = useCallback((items: { id: string; name: string; artist: string }[]) => { for (const it of items) titles.current.set(it.id, { name: it.name, artist: it.artist }); }, []);
  useEffect(() => { ytTitleCache.remember = rememberTitles; }, [rememberTitles]);

  const progress = useCallback(() => { const s = state; if (!s) return 0; return Math.min(s.track?.durationMs ?? 0, s.progressMs + (s.isPlaying ? Date.now() - s.updatedAt : 0)); }, [state]);
  const idsFrom = (uris: string[]) => uris.map(u => u.replace(/^youtube:video:/, '')).filter(Boolean);
  const noop = async () => { toast('YouTube plays right here in DAYSPACE. Other devices aren’t available.'); };

  return useMemo<PlayerApi>(() => ({
    provider: 'youtube',
    connected: enabled,
    state,
    sdkStatus: error ? 'error' : ready ? 'ready' : 'idle',
    sdkError: error,
    sdkDeviceId: 'youtube',
    loading: false,
    progress,
    togglePlay: async () => withPlayer(p => (p.getPlayerState() === PLAYING ? p.pauseVideo() : (useYtSurface.getState().setHidden(false), p.playVideo()))),
    next: async () => withPlayer(p => ((p.getPlaylist()?.length ?? 0) > 1 ? p.nextVideo() : p.seekTo(p.getDuration(), true))),
    previous: async () => withPlayer(p => (p.getCurrentTime() > 4 || p.getPlaylistIndex() <= 0 ? p.seekTo(0, true) : p.previousVideo())),
    seek: async ms => withPlayer(p => p.seekTo(ms / 1000, true)),
    setVolume: async v => withPlayer(p => { p.setVolume(v); if (v > 0) p.unMute(); else p.mute(); }),
    setShuffle: async v => withPlayer(p => { shuffleRef.current = v; p.setShuffle(v); }),
    cycleRepeat: async () => withPlayer(p => { repeatRef.current = repeatRef.current === 'off' ? 'context' : 'off'; p.setLoop(repeatRef.current === 'context'); }),
    transfer: noop,
    playHere: async () => undefined,
    playContext: async uri => playYouTube({ listId: uri.replace(/^youtube:playlist:/, '') }),
    playTracks: async (uris, offsetUri) => { const ids = idsFrom(uris); playYouTube({ videoIds: ids, index: offsetUri ? Math.max(0, ids.indexOf(offsetUri.replace(/^youtube:video:/, ''))) : 0 }); },
    addToQueue: async uri => withPlayer(p => {
      const id = uri.replace(/^youtube:video:/, '');
      const list = p.getPlaylist() ?? [p.getVideoData().video_id];
      const i = Math.max(0, p.getPlaylistIndex());
      const next = [...list.slice(0, i + 1), id, ...list.slice(i + 1)];
      p.loadPlaylist(next, i, p.getCurrentTime());
      toast.success('Added to queue');
    }),
    refresh: read,
    queue,
    queueIndex,
    playAt: i => withPlayer(p => p.playVideoAt(i)),
    playYouTube,
  }), [enabled, state, error, ready, progress, withPlayer, playYouTube, read, queue, queueIndex]);
}

/** Lets pages tell the player the titles of videos they list (the player only knows the current one). */
export const ytTitleCache: { remember: (items: { id: string; name: string; artist: string }[]) => void } = { remember: () => {} };
