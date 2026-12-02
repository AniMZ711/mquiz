import {
  MusicProviderError,
  type MusicProvider,
  type MusicProviderEventMap,
  type PlaybackRequest,
  type PlaylistSummary,
  type RandomClipRequest,
  type RandomClipResult,
  type TrackSummary,
} from '@/domain/music-provider/MusicProvider'
import type { SpotifyAuthClient } from './SpotifyAuthClient'
import { SpotifyApiClient } from './SpotifyApiClient'
import { DEFAULT_VOLUME, SpotifyWebPlaybackClient } from './SpotifyWebPlaybackClient'
import type { AccessTokenGetter } from './types'

/** How many already-used songs we skip past before deciding the playlist is used up. */
const MAX_SKIPS = 30

type Handler<K extends keyof MusicProviderEventMap> = MusicProviderEventMap[K]

/** Composes auth + Web API + Web Playback SDK behind the MusicProvider port. */
export class SpotifyProvider implements MusicProvider {
  readonly id = 'spotify'

  private readonly auth: SpotifyAuthClient
  private readonly api: SpotifyApiClient
  private readonly playback: SpotifyWebPlaybackClient
  private deviceConnected = false
  /** The playlist currently loaded on the device in shuffle mode, if any. */
  private shuffledContextUri: string | null = null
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
    const current = this.shuffledContextUri ? await this.playback.currentTrack() : null
    if (current?.id === request.track.id) {
      // Replaying the song the shuffled playlist is on: seek, so the playlist stays loaded.
      await this.playback.seek(request.startMs)
      await this.playback.resume()
    } else {
      await this.playback.playAt(`spotify:track:${request.track.id}`, request.startMs)
      this.shuffledContextUri = null
    }
    for (const handler of this.listeners.playbackStarted) handler(request.track)
  }

  /**
   * Plays a song from a playlist whose song list Spotify won't hand out: the playlist
   * runs on shuffle on our device and we skip ahead (muted) until a song comes up that
   * wasn't used yet, then read title/artist/length from the player and jump to the clip.
   */
  async playRandomFromPlaylist(request: RandomClipRequest): Promise<RandomClipResult> {
    const contextUri = `spotify:playlist:${request.playlistId}`
    const excluded = new Set(request.excludeTrackIds)
    await this.playback.setVolume(0)
    try {
      if (this.shuffledContextUri !== contextUri) {
        const before = await this.playback.currentTrack()
        await this.playback.playContext(contextUri)
        this.shuffledContextUri = contextUri
        await this.playback.waitForTrackChange(before?.id ?? null)
        await this.playback.setShuffle(true)
      }

      const track = await this.skipToUnusedTrack(excluded)
      const startMs = request.chooseStartMs(track)
      await this.playback.seek(startMs)
      await this.playback.resume()
      for (const handler of this.listeners.playbackStarted) handler(track)
      return { track, startMs }
    } catch (error) {
      // Leave nothing half-started (and maybe muted) behind; the next round starts over.
      this.shuffledContextUri = null
      await this.playback.pause().catch(() => undefined)
      throw error
    } finally {
      await this.playback.setVolume(DEFAULT_VOLUME).catch(() => undefined)
    }
  }

  private async skipToUnusedTrack(excluded: ReadonlySet<string>): Promise<TrackSummary> {
    let current = await this.playback.currentTrack()
    for (let skips = 0; skips < MAX_SKIPS; skips += 1) {
      await this.playback.nextTrack()
      current = await this.playback.waitForTrackChange(current?.id ?? null)
      if (!excluded.has(current.id)) return current
    }
    throw new MusicProviderError(
      'In dieser Playlist sind keine neuen Songs mehr übrig',
      'PLAYLIST_EXHAUSTED',
    )
  }

  async stop(): Promise<void> {
    await this.playback.pause()
    for (const handler of this.listeners.playbackStopped) handler()
  }

  dispose(): void {
    this.playback.disconnect()
    this.deviceConnected = false
    this.shuffledContextUri = null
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
