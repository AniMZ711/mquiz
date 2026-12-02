import type {
  MusicProvider,
  MusicProviderEventMap,
  PlaybackRequest,
  PlaylistSummary,
} from '@/domain/music-provider/MusicProvider'
import type { SpotifyAuthClient } from './SpotifyAuthClient'
import { SpotifyApiClient } from './SpotifyApiClient'
import { SpotifyWebPlaybackClient } from './SpotifyWebPlaybackClient'
import type { AccessTokenGetter } from './types'

type Handler<K extends keyof MusicProviderEventMap> = MusicProviderEventMap[K]

/** Composes auth + Web API + Web Playback SDK behind the MusicProvider port. */
export class SpotifyProvider implements MusicProvider {
  readonly id = 'spotify'

  private readonly auth: SpotifyAuthClient
  private readonly api: SpotifyApiClient
  private readonly playback: SpotifyWebPlaybackClient
  private deviceConnected = false
  private readonly listeners: {
    playbackStarted: Set<Handler<'playbackStarted'>>
    playbackStopped: Set<Handler<'playbackStopped'>>
    error: Set<Handler<'error'>>
  } = { playbackStarted: new Set(), playbackStopped: new Set(), error: new Set() }

  constructor(auth: SpotifyAuthClient, api: SpotifyApiClient, playback: SpotifyWebPlaybackClient) {
    this.auth = auth
    this.api = api
    this.playback = playback
  }

  /**
   * Redirects to Spotify login if not authenticated yet (the promise never
   * resolves in that case — the browser navigates away). If already
   * authenticated, connects the Web Playback SDK device.
   */
  async authenticate(): Promise<void> {
    if (!this.auth.isAuthenticated()) {
      window.location.assign(await this.auth.buildAuthorizeUrl())
      return
    }
    if (!this.deviceConnected || !this.playback.isConnected()) {
      await this.playback.connect()
      await this.playback.activateElement()
      this.deviceConnected = true
    }
  }

  isAuthenticated(): boolean {
    return this.auth.isAuthenticated()
  }

  async loadPlaylist(playlistRef: string): Promise<PlaylistSummary> {
    return this.api.loadPlaylist(playlistRef)
  }

  async playClip(request: PlaybackRequest): Promise<void> {
    await this.playback.playAt(`spotify:track:${request.track.id}`, request.startMs)
    for (const handler of this.listeners.playbackStarted) handler(request.track)
  }

  async stop(): Promise<void> {
    await this.playback.pause()
    for (const handler of this.listeners.playbackStopped) handler()
  }

  dispose(): void {
    this.playback.disconnect()
    this.deviceConnected = false
    this.listeners.playbackStarted.clear()
    this.listeners.playbackStopped.clear()
    this.listeners.error.clear()
  }

  on<K extends keyof MusicProviderEventMap>(event: K, handler: MusicProviderEventMap[K]): void {
    this.listeners[event].add(handler as never)
  }

  off<K extends keyof MusicProviderEventMap>(event: K, handler: MusicProviderEventMap[K]): void {
    this.listeners[event].delete(handler as never)
  }
}

export function createSpotifyProvider(auth: SpotifyAuthClient): SpotifyProvider {
  const getAccessToken: AccessTokenGetter = (options) => auth.getAccessToken(options)
  const api = new SpotifyApiClient({ getAccessToken })
  const playback = new SpotifyWebPlaybackClient({ getAccessToken })
  return new SpotifyProvider(auth, api, playback)
}
