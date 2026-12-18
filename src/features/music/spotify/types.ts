export interface SpImage { url: string; width?: number | null; height?: number | null; }
export interface SpArtistLite { id: string; name: string; uri: string; }
export interface SpArtist extends SpArtistLite { images?: SpImage[]; genres?: string[]; }
export interface SpAlbum { id: string; name: string; uri: string; images: SpImage[]; artists: SpArtistLite[]; release_date?: string; total_tracks?: number; album_type?: string; tracks?: { items: SpTrack[]; next: string | null }; }
export interface SpTrack { id: string; name: string; uri: string; duration_ms: number; artists: SpArtistLite[]; album: SpAlbum; explicit?: boolean; is_local?: boolean; type?: 'track' | 'episode'; }
export interface SpPlaylist { id: string; name: string; uri: string; description?: string; images: SpImage[] | null; owner: { id: string; display_name?: string }; items?: { total: number }; tracks?: { total: number }; }
export interface SpUser { id: string; display_name: string; email?: string; product?: 'premium' | 'free' | 'open'; images?: SpImage[]; country?: string; }
export interface SpDevice { id: string | null; name: string; type: string; is_active: boolean; is_restricted: boolean; volume_percent: number | null; supports_volume?: boolean; }
export interface SpPlayback {
  device: SpDevice;
  shuffle_state: boolean;
  repeat_state: 'off' | 'context' | 'track';
  progress_ms: number | null;
  is_playing: boolean;
  item: SpTrack | null;
  context: { uri: string; type: string } | null;
  currently_playing_type?: string;
}
export interface Paging<T> { items: T[]; next: string | null; total: number; limit: number; offset: number; }
export interface PlayHistory { track: SpTrack; played_at: string; context: { uri: string; type: string } | null; }
export interface PlaylistItem { added_at: string; item?: SpTrack | null; track?: SpTrack | null; }

/** Player-agnostic state used by the UI */
export interface NowPlaying {
  track: { id: string; uri: string; name: string; artists: SpArtistLite[]; album: { id: string; name: string; uri: string; images: SpImage[] }; durationMs: number } | null;
  isPlaying: boolean;
  progressMs: number;
  updatedAt: number; // when progressMs was measured
  shuffle: boolean;
  repeat: 'off' | 'context' | 'track';
  volume: number | null;
  device: { id: string | null; name: string; type: string; isThisBrowser: boolean; supportsVolume: boolean } | null;
  contextUri: string | null;
}
