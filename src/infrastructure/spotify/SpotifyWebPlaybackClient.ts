import { MusicProviderError, type TrackSummary } from '@/domain/music-provider/MusicProvider'
import { defaultSleep, sendAuthorized, type Sleep } from './http'
import type {
  AccessTokenGetter,
  FetchLike,
  SpotifyPlaybackState,
  SpotifyPlayer,
  SpotifyPlayerInit,
} from './types'

const SDK_SCRIPT_URL = 'https://sdk.scdn.co/spotify-player.js'
const PLAYER_ENDPOINT = 'https://api.spotify.com/v1/me/player'
const PLAY_ENDPOINT = `${PLAYER_ENDPOINT}/play`
const DEFAULT_CONNECT_TIMEOUT_MS = 20_000
const DEFAULT_TRACK_WAIT_MS = 8_000
const TRACK_POLL_INTERVAL_MS = 150
export const DEFAULT_VOLUME = 0.8

function toTrackSummary(state: SpotifyPlaybackState | null): TrackSummary | null {
  const track = state?.track_window?.current_track
  if (!track?.id) return null
  return {
    id: track.id,
    title: track.name,
    artist: (track.artists ?? []).map((artist) => artist.name).join(', '),
    durationMs: track.duration_ms || state!.duration,
  }
}

export interface SpotifyWebPlaybackClientDeps {
  getAccessToken: AccessTokenGetter
  fetchFn?: FetchLike
  sleep?: Sleep
  playerName?: string
  connectTimeoutMs?: number
  /** How long to wait for the player to report a new song after a skip/start. */
  trackWaitMs?: number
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
  private readonly trackWaitMs: number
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
    this.trackWaitMs = deps.trackWaitMs ?? DEFAULT_TRACK_WAIT_MS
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
      volume: DEFAULT_VOLUME,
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
    await this.sendPlayerRequest(
      PLAY_ENDPOINT,
      { uris: [trackUri], position_ms: positionMs },
      'Spotify-Wiedergabestart',
    )
  }

  /** Starts a whole playlist/album (`spotify:playlist:…`) on this device. */
  async playContext(contextUri: string): Promise<void> {
    await this.sendPlayerRequest(
      PLAY_ENDPOINT,
      { context_uri: contextUri },
      'Spotify-Playlist-Wiedergabe',
    )
  }

  async setShuffle(enabled: boolean): Promise<void> {
    await this.sendPlayerRequest(
      `${PLAYER_ENDPOINT}/shuffle`,
      null,
      'Spotify-Zufallswiedergabe',
      `state=${enabled}`,
    )
  }

  async pause(): Promise<void> {
    await this.player?.pause()
  }

  async resume(): Promise<void> {
    await this.requirePlayer().resume()
  }

  async seek(positionMs: number): Promise<void> {
    await this.requirePlayer().seek(positionMs)
  }

  async nextTrack(): Promise<void> {
    await this.requirePlayer().nextTrack()
  }

  async setVolume(volume: number): Promise<void> {
    await this.requirePlayer().setVolume(volume)
  }

  /** The song the player currently has loaded, if any. */
  async currentTrack(): Promise<TrackSummary | null> {
    return toTrackSummary(await this.requirePlayer().getCurrentState())
  }

  /**
   * Resolves with the player's song once it differs from `previousTrackId`
   * (pass null to accept any song). Throws if nothing changes in time.
   */
  async waitForTrackChange(previousTrackId: string | null): Promise<TrackSummary> {
    const player = this.requirePlayer()
    const deadline = Date.now() + this.trackWaitMs
    for (;;) {
      const track = toTrackSummary(await player.getCurrentState())
      if (track && track.id !== previousTrackId) return track
      if (Date.now() >= deadline) {
        throw new MusicProviderError('Spotify hat keinen neuen Song gestartet', 'PLAYBACK_FAILED')
      }
      await this.sleep(TRACK_POLL_INTERVAL_MS)
    }
  }

  private requirePlayer(): SpotifyPlayer {
    if (!this.player) {
      throw new MusicProviderError('Spotify-Player ist nicht verbunden', 'DEVICE_NOT_READY')
    }
    return this.player
  }

  private async sendPlayerRequest(
    endpoint: string,
    body: unknown,
    context: string,
    query = '',
  ): Promise<void> {
    const deviceId = this.deviceId
    if (!deviceId) {
      throw new MusicProviderError('Spotify-Gerät ist noch nicht bereit', 'DEVICE_NOT_READY')
    }
    const params = `device_id=${encodeURIComponent(deviceId)}${query ? `&${query}` : ''}`
    await sendAuthorized(
      { fetchFn: this.fetchFn, getAccessToken: this.getAccessToken, sleep: this.sleep },
      `${endpoint}?${params}`,
      body === null
        ? { method: 'PUT' }
        : {
            method: 'PUT',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(body),
          },
      context,
    )
  }

  disconnect(): void {
    this.player?.disconnect()
    this.player = null
    this.deviceId = null
  }
}
