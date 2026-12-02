export interface TrackSummary {
  id: string
  title: string
  artist: string
  durationMs: number
}

export interface PlaylistSummary {
  id: string
  name: string
  /** Empty when `tracksHidden` is set. */
  tracks: TrackSummary[]
  /**
   * The provider may play this playlist but not list its songs (e.g. Spotify only lists
   * playlists the user owns). Songs are then discovered one by one via `playRandomFromPlaylist`.
   */
  tracksHidden?: boolean
}

export interface PlaybackRequest {
  track: TrackSummary
  startMs: number
  durationMs: number
}

export interface RandomClipRequest {
  playlistId: string
  /** Songs already used this session — the provider skips past them. */
  excludeTrackIds: readonly string[]
  /** Called once the song (and its length) is known; returns where the clip starts. */
  chooseStartMs: (track: TrackSummary) => number
}

export interface RandomClipResult {
  track: TrackSummary
  startMs: number
}

export type MusicProviderErrorCode =
  | 'AUTH_REQUIRED'
  | 'PREMIUM_REQUIRED'
  | 'DEVICE_NOT_READY'
  | 'PLAYBACK_FAILED'
  | 'NOT_FOUND'
  /** Every song of the playlist was already played this session. */
  | 'PLAYLIST_EXHAUSTED'

export class MusicProviderError extends Error {
  readonly code: MusicProviderErrorCode

  constructor(message: string, code: MusicProviderErrorCode) {
    super(message)
    this.name = 'MusicProviderError'
    this.code = code
  }
}

export interface MusicProviderEventMap {
  playbackStarted: (track: TrackSummary) => void
  playbackStopped: () => void
  error: (error: MusicProviderError) => void
}

/**
 * Port implemented by every music source (Spotify now, others later) so the
 * game domain never depends on a concrete provider.
 */
export interface MusicProvider {
  readonly id: string
  authenticate(): Promise<void>
  isAuthenticated(): boolean
  loadPlaylist(playlistRef: string): Promise<PlaylistSummary>
  playClip(request: PlaybackRequest): Promise<void>
  /**
   * Plays a not-yet-used song from a playlist whose contents are hidden (`tracksHidden`).
   * Only providers that can return such playlists implement it.
   */
  playRandomFromPlaylist?(request: RandomClipRequest): Promise<RandomClipResult>
  stop(): Promise<void>
  /** Releases connections/devices held by this provider. Safe to call more than once. */
  dispose(): void
  on<K extends keyof MusicProviderEventMap>(event: K, handler: MusicProviderEventMap[K]): void
  off<K extends keyof MusicProviderEventMap>(event: K, handler: MusicProviderEventMap[K]): void
}
