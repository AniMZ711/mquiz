import { MusicProviderError } from '@/domain/music-provider/MusicProvider'
import { spotifyHttpError } from './errors'
import type { FetchLike, SpotifyPlayer, SpotifyPlayerInit } from './types'

const SDK_SCRIPT_URL = 'https://sdk.scdn.co/spotify-player.js'
const PLAY_ENDPOINT = 'https://api.spotify.com/v1/me/player/play'

export interface SpotifyWebPlaybackClientDeps {
  getAccessToken: () => Promise<string>
  fetchFn?: FetchLike
  playerName?: string
  loadScript?: () => Promise<void>
  createPlayer?: (options: SpotifyPlayerInit) => SpotifyPlayer
}

function defaultLoadScript(): Promise<void> {
  if (window.Spotify) return Promise.resolve()
  return new Promise((resolve) => {
    window.onSpotifyWebPlaybackSDKReady = () => resolve()
    const script = document.createElement('script')
    script.src = SDK_SCRIPT_URL
    document.head.appendChild(script)
  })
}

function defaultCreatePlayer(options: SpotifyPlayerInit): SpotifyPlayer {
  if (!window.Spotify) {
    throw new MusicProviderError('Spotify Web Playback SDK ist nicht geladen', 'DEVICE_NOT_READY')
  }
  return new window.Spotify.Player(options)
}

/**
 * Thin wrapper around the Spotify Web Playback SDK: registers a browser
 * "device", then uses the Web API play/pause endpoints for clip control
 * (position_ms seek + pause), since the SDK itself has no seek call.
 */
export class SpotifyWebPlaybackClient {
  private readonly getAccessToken: () => Promise<string>
  private readonly fetchFn: FetchLike
  private readonly playerName: string
  private readonly loadScript: () => Promise<void>
  private readonly createPlayer: (options: SpotifyPlayerInit) => SpotifyPlayer

  private player: SpotifyPlayer | null = null
  private deviceId: string | null = null

  constructor(deps: SpotifyWebPlaybackClientDeps) {
    this.getAccessToken = deps.getAccessToken
    this.fetchFn = deps.fetchFn ?? globalThis.fetch.bind(globalThis)
    this.playerName = deps.playerName ?? 'MQuiz'
    this.loadScript = deps.loadScript ?? defaultLoadScript
    this.createPlayer = deps.createPlayer ?? defaultCreatePlayer
  }

  isConnected(): boolean {
    return this.deviceId !== null
  }

  async connect(): Promise<void> {
    await this.loadScript()
    this.player = this.createPlayer({
      name: this.playerName,
      getOAuthToken: (callback) => {
        void this.getAccessToken().then(callback)
      },
      volume: 0.8,
    })

    const ready = new Promise<string>((resolve) => {
      this.player?.addListener('ready', ({ device_id }) => resolve(device_id))
    })
    await this.player.connect()
    this.deviceId = await ready
  }

  /** Must be invoked from inside a real user-gesture click handler (browser autoplay policy). */
  async activateElement(): Promise<void> {
    await this.player?.activateElement()
  }

  async playAt(trackUri: string, positionMs: number): Promise<void> {
    if (!this.deviceId) {
      throw new MusicProviderError('Spotify-Gerät ist noch nicht bereit', 'DEVICE_NOT_READY')
    }
    const token = await this.getAccessToken()
    const response = await this.fetchFn(`${PLAY_ENDPOINT}?device_id=${this.deviceId}`, {
      method: 'PUT',
      headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ uris: [trackUri], position_ms: positionMs }),
    })
    if (!response.ok) {
      throw spotifyHttpError(response.status, 'Spotify-Wiedergabestart')
    }
  }

  async pause(): Promise<void> {
    await this.player?.pause()
  }

  disconnect(): void {
    this.player?.disconnect()
    this.player = null
    this.deviceId = null
  }
}
