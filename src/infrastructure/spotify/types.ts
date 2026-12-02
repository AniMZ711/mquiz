/** Non-overloaded fetch shape — easier to match structurally against vi.fn() mocks than `typeof fetch`. */
export type FetchLike = (input: RequestInfo | URL, init?: RequestInit) => Promise<Response>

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

export interface SpotifyPlayer {
  connect(): Promise<boolean>
  disconnect(): void
  activateElement(): Promise<void>
  pause(): Promise<void>
  addListener(event: 'ready', callback: (event: SpotifyPlayerReadyEvent) => void): void
  addListener(event: string, callback: (...args: unknown[]) => void): void
}

declare global {
  interface Window {
    Spotify?: { Player: new (init: SpotifyPlayerInit) => SpotifyPlayer }
    onSpotifyWebPlaybackSDKReady?: () => void
  }
}
