import { MusicProviderError } from '@/domain/music-provider/MusicProvider'
import { defaultSleep, sendAuthorized, type Sleep } from './http'
import type { AccessTokenGetter, FetchLike, SpotifyPlayer, SpotifyPlayerInit } from './types'

const SDK_SCRIPT_URL = 'https://sdk.scdn.co/spotify-player.js'
const PLAY_ENDPOINT = 'https://api.spotify.com/v1/me/player/play'
const DEFAULT_CONNECT_TIMEOUT_MS = 20_000

export interface SpotifyWebPlaybackClientDeps {
  getAccessToken: AccessTokenGetter
  fetchFn?: FetchLike
  sleep?: Sleep
  playerName?: string
  connectTimeoutMs?: number
  loadScript?: () => Promise<void>
  createPlayer?: (options: SpotifyPlayerInit) => SpotifyPlayer
}

let sdkScriptPromise: Promise<void> | null = null

function defaultLoadScript(): Promise<void> {
  if (window.Spotify) return Promise.resolve()
  // Load the SDK script only once, even if several clients connect.
  sdkScriptPromise ??= new Promise<void>((resolve, reject) => {
    window.onSpotifyWebPlaybackSDKReady = () => resolve()
    const script = document.createElement('script')
    script.src = SDK_SCRIPT_URL
    script.onerror = () => {
      sdkScriptPromise = null
      reject(
        new MusicProviderError(
          'Spotify Web Playback SDK konnte nicht geladen werden (Werbeblocker?)',
          'DEVICE_NOT_READY',
        ),
      )
    }
    document.head.appendChild(script)
  })
  return sdkScriptPromise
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
  private readonly getAccessToken: AccessTokenGetter
  private readonly fetchFn: FetchLike
  private readonly sleep: Sleep
  private readonly playerName: string
  private readonly connectTimeoutMs: number
  private readonly loadScript: () => Promise<void>
  private readonly createPlayer: (options: SpotifyPlayerInit) => SpotifyPlayer

  private player: SpotifyPlayer | null = null
  private deviceId: string | null = null

  constructor(deps: SpotifyWebPlaybackClientDeps) {
    this.getAccessToken = deps.getAccessToken
    this.fetchFn = deps.fetchFn ?? globalThis.fetch.bind(globalThis)
    this.sleep = deps.sleep ?? defaultSleep
    this.playerName = deps.playerName ?? 'MQuiz'
    this.connectTimeoutMs = deps.connectTimeoutMs ?? DEFAULT_CONNECT_TIMEOUT_MS
    this.loadScript = deps.loadScript ?? defaultLoadScript
    this.createPlayer = deps.createPlayer ?? defaultCreatePlayer
  }

  isConnected(): boolean {
    return this.deviceId !== null
  }

  async connect(): Promise<void> {
    // Never leave a previous player running alongside a new one.
    this.disconnect()
    await this.loadScript()

    const player = this.createPlayer({
      name: this.playerName,
      getOAuthToken: (callback) => {
        // On failure the SDK emits authentication_error, which rejects connect() below.
        this.getAccessToken().then(callback, () => {})
      },
      volume: 0.8,
    })
    this.player = player

    let timeoutHandle: ReturnType<typeof setTimeout> | undefined
    const ready = new Promise<string>((resolve, reject) => {
      player.addListener('ready', ({ device_id }) => {
        // Also fires again after a reconnect (e.g. network blip) — keep the id current.
        if (this.player === player) this.deviceId = device_id
        resolve(device_id)
      })
      player.addListener('not_ready', () => {
        if (this.player === player) this.deviceId = null
      })
      const fail =
        (code: 'AUTH_REQUIRED' | 'PREMIUM_REQUIRED' | 'DEVICE_NOT_READY') =>
        ({ message }: { message: string }) =>
          reject(new MusicProviderError(`Spotify-Player: ${message}`, code))
      player.addListener('initialization_error', fail('DEVICE_NOT_READY'))
      player.addListener('authentication_error', fail('AUTH_REQUIRED'))
      player.addListener('account_error', fail('PREMIUM_REQUIRED'))
      timeoutHandle = setTimeout(
        () =>
          reject(
            new MusicProviderError(
              'Spotify-Player wurde nicht rechtzeitig bereit',
              'DEVICE_NOT_READY',
            ),
          ),
        this.connectTimeoutMs,
      )
    })

    try {
      const connected = await player.connect()
      if (!connected) {
        throw new MusicProviderError(
          'Spotify-Player konnte sich nicht verbinden',
          'DEVICE_NOT_READY',
        )
      }
      this.deviceId = await ready
    } catch (error) {
      if (this.player === player) this.disconnect()
      throw error
    } finally {
      clearTimeout(timeoutHandle)
    }
  }

  /** Must be invoked from inside a real user-gesture click handler (browser autoplay policy). */
  async activateElement(): Promise<void> {
    await this.player?.activateElement()
  }

  async playAt(trackUri: string, positionMs: number): Promise<void> {
    const deviceId = this.deviceId
    if (!deviceId) {
      throw new MusicProviderError('Spotify-Gerät ist noch nicht bereit', 'DEVICE_NOT_READY')
    }
    await sendAuthorized(
      { fetchFn: this.fetchFn, getAccessToken: this.getAccessToken, sleep: this.sleep },
      `${PLAY_ENDPOINT}?device_id=${encodeURIComponent(deviceId)}`,
      {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ uris: [trackUri], position_ms: positionMs }),
      },
      'Spotify-Wiedergabestart',
    )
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
