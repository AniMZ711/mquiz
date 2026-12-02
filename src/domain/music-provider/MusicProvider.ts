export interface TrackSummary {
  id: string
  title: string
  artist: string
  durationMs: number
}

export interface PlaylistSummary {
  id: string
  name: string
  tracks: TrackSummary[]
}

export interface PlaybackRequest {
  track: TrackSummary
  startMs: number
  durationMs: number
}

export type MusicProviderErrorCode =
  'AUTH_REQUIRED' | 'PREMIUM_REQUIRED' | 'DEVICE_NOT_READY' | 'PLAYBACK_FAILED' | 'NOT_FOUND'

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
  stop(): Promise<void>
  /** Releases connections/devices held by this provider. Safe to call more than once. */
  dispose(): void
  on<K extends keyof MusicProviderEventMap>(event: K, handler: MusicProviderEventMap[K]): void
  off<K extends keyof MusicProviderEventMap>(event: K, handler: MusicProviderEventMap[K]): void
}
