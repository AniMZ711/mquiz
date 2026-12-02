/** Non-overloaded fetch shape — easier to match structurally against vi.fn() mocks than `typeof fetch`. */
export type FetchLike = (input: RequestInfo | URL, init?: RequestInit) => Promise<Response>

export interface AccessTokenOptions {
  /** Ignore the cached token and refresh now (e.g. after the API answered 401). */
  forceRefresh?: boolean
}

export type AccessTokenGetter = (options?: AccessTokenOptions) => Promise<string>

export interface SpotifyTokenResponse {
  access_token: string
  token_type: string
  scope: string
  expires_in: number
  refresh_token?: string
}

export interface StoredSpotifyToken {
  accessToken: string
  refreshToken: string
  expiresAt: number
}

export interface SpotifyArtist {
  name: string
}

export interface SpotifyTrack {
  id: string | null
  name: string
  duration_ms: number
  is_local: boolean
  /** Only present when the request passes `market` (we use `from_token`). */
  is_playable?: boolean
  artists: SpotifyArtist[]
}

export interface SpotifyPlaylistTrackItem {
  item?: SpotifyTrack | null
  /** Pre-Feb-2026 field name. */
  track?: SpotifyTrack | null
}

export interface SpotifyPaginatedTracksResponse {
  items: SpotifyPlaylistTrackItem[]
  next: string | null
}

export interface SpotifyPlaylistMeta {
  id: string
  name: string
}

export interface SpotifyPlayerInit {
  name: string
  getOAuthToken: (callback: (token: string) => void) => void
  volume?: number
}

export interface SpotifyPlayerReadyEvent {
  device_id: string
}

/** The parts of the Web Playback SDK's state object MQuiz reads. */
export interface SpotifyPlaybackState {
  paused: boolean
  position: number
  duration: number
  track_window: {
    current_track: {
      id: string | null
      uri: string
      name: string
      duration_ms: number
      artists: SpotifyArtist[]
    } | null
  }
}

export interface SpotifyPlayer {
  connect(): Promise<boolean>
  disconnect(): void
  activateElement(): Promise<void>
  pause(): Promise<void>
  resume(): Promise<void>
  seek(positionMs: number): Promise<void>
  nextTrack(): Promise<void>
  setVolume(volume: number): Promise<void>
  getCurrentState(): Promise<SpotifyPlaybackState | null>
  addListener(
    event: 'ready' | 'not_ready',
    callback: (event: SpotifyPlayerReadyEvent) => void,
  ): void
  addListener(
    event: 'initialization_error' | 'authentication_error' | 'account_error',
    callback: (event: { message: string }) => void,
  ): void
  addListener(event: string, callback: (...args: unknown[]) => void): void
}

declare global {
  interface Window {
    Spotify?: { Player: new (init: SpotifyPlayerInit) => SpotifyPlayer }
    onSpotifyWebPlaybackSDKReady?: () => void
  }
}
