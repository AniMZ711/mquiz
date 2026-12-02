import { describe, expect, it, vi } from 'vitest'
import { SpotifyWebPlaybackClient } from '@/infrastructure/spotify/SpotifyWebPlaybackClient'
import { MusicProviderError } from '@/domain/music-provider/MusicProvider'
import type {
  FetchLike,
  SpotifyPlayer,
  SpotifyPlayerReadyEvent,
} from '@/infrastructure/spotify/types'

function jsonResponse(status: number, body: unknown = {}): Response {
  return { ok: status >= 200 && status < 300, status, json: async () => body } as Response
}

function fakePlayer(): SpotifyPlayer & { emitReady: (deviceId: string) => void } {
  let readyHandler: ((event: SpotifyPlayerReadyEvent) => void) | null = null
  return {
    connect: vi.fn().mockResolvedValue(true),
    disconnect: vi.fn(),
    activateElement: vi.fn().mockResolvedValue(undefined),
    pause: vi.fn().mockResolvedValue(undefined),
    addListener: vi.fn((event: string, callback: (...args: unknown[]) => void) => {
      if (event === 'ready') readyHandler = callback as (event: SpotifyPlayerReadyEvent) => void
    }),
    emitReady(deviceId: string) {
      readyHandler?.({ device_id: deviceId })
    },
  }
}

describe('SpotifyWebPlaybackClient', () => {
  it('connects: loads the SDK script, creates the player, and resolves once ready fires', async () => {
    const player = fakePlayer()
    const createPlayer = vi.fn().mockImplementation(() => {
      queueMicrotask(() => player.emitReady('device-1'))
      return player
    })
    const loadScript = vi.fn().mockResolvedValue(undefined)
    const client = new SpotifyWebPlaybackClient({
      getAccessToken: async () => 'token',
      loadScript,
      createPlayer,
    })

    await client.connect()

    expect(loadScript).toHaveBeenCalledTimes(1)
    expect(createPlayer).toHaveBeenCalledWith(
      expect.objectContaining({ name: 'MQuiz', volume: 0.8, getOAuthToken: expect.any(Function) }),
    )
    expect(player.connect).toHaveBeenCalledTimes(1)
    expect(client.isConnected()).toBe(true)
  })

  it('forwards getOAuthToken callbacks to the injected token getter', async () => {
    const player = fakePlayer()
    const getAccessToken = vi.fn().mockResolvedValue('the-token')
    let capturedOptions: { getOAuthToken: (cb: (token: string) => void) => void } | null = null
    const createPlayer = vi.fn().mockImplementation((options) => {
      capturedOptions = options
      queueMicrotask(() => player.emitReady('device-1'))
      return player
    })
    const client = new SpotifyWebPlaybackClient({
      getAccessToken,
      loadScript: async () => {},
      createPlayer,
    })
    await client.connect()

    const received = await new Promise<string>((resolve) => capturedOptions!.getOAuthToken(resolve))
    expect(received).toBe('the-token')
  })

  it('activateElement delegates to the underlying player', async () => {
    const player = fakePlayer()
    const client = new SpotifyWebPlaybackClient({
      getAccessToken: async () => 'token',
      loadScript: async () => {},
      createPlayer: () => {
        queueMicrotask(() => player.emitReady('device-1'))
        return player
      },
    })
    await client.connect()

    await client.activateElement()

    expect(player.activateElement).toHaveBeenCalledTimes(1)
  })

  it('playAt throws DEVICE_NOT_READY before connect() has completed', async () => {
    const client = new SpotifyWebPlaybackClient({ getAccessToken: async () => 'token' })

    await expect(client.playAt('spotify:track:abc', 1000)).rejects.toMatchObject({
      code: 'DEVICE_NOT_READY',
    } satisfies Partial<MusicProviderError>)
  })

  it('playAt PUTs to the play endpoint with the device id, uri and position', async () => {
    const player = fakePlayer()
    const fetchFn = vi.fn<FetchLike>().mockResolvedValue(jsonResponse(204))
    const client = new SpotifyWebPlaybackClient({
      getAccessToken: async () => 'token-abc',
      fetchFn,
      loadScript: async () => {},
      createPlayer: () => {
        queueMicrotask(() => player.emitReady('device-42'))
        return player
      },
    })
    await client.connect()

    await client.playAt('spotify:track:xyz', 15_000)

    expect(fetchFn).toHaveBeenCalledWith(
      'https://api.spotify.com/v1/me/player/play?device_id=device-42',
      expect.objectContaining({ method: 'PUT' }),
    )
    const [, options] = fetchFn.mock.calls[0] as [string, RequestInit]
    expect(JSON.parse(options.body as string)).toEqual({
      uris: ['spotify:track:xyz'],
      position_ms: 15_000,
    })
    expect((options.headers as Record<string, string>).Authorization).toBe('Bearer token-abc')
  })

  it('playAt maps a non-ok response to a MusicProviderError', async () => {
    const player = fakePlayer()
    const fetchFn = vi.fn<FetchLike>().mockResolvedValue(jsonResponse(403))
    const client = new SpotifyWebPlaybackClient({
      getAccessToken: async () => 'token',
      fetchFn,
      loadScript: async () => {},
      createPlayer: () => {
        queueMicrotask(() => player.emitReady('device-1'))
        return player
      },
    })
    await client.connect()

    await expect(client.playAt('spotify:track:xyz', 0)).rejects.toMatchObject({
      code: 'PREMIUM_REQUIRED',
    } satisfies Partial<MusicProviderError>)
  })

  it('pause() delegates to the underlying player', async () => {
    const player = fakePlayer()
    const client = new SpotifyWebPlaybackClient({
      getAccessToken: async () => 'token',
      loadScript: async () => {},
      createPlayer: () => {
        queueMicrotask(() => player.emitReady('device-1'))
        return player
      },
    })
    await client.connect()

    await client.pause()

    expect(player.pause).toHaveBeenCalledTimes(1)
  })

  it('disconnect() tears down the player and clears connection state', async () => {
    const player = fakePlayer()
    const client = new SpotifyWebPlaybackClient({
      getAccessToken: async () => 'token',
      loadScript: async () => {},
      createPlayer: () => {
        queueMicrotask(() => player.emitReady('device-1'))
        return player
      },
    })
    await client.connect()

    client.disconnect()

    expect(player.disconnect).toHaveBeenCalledTimes(1)
    expect(client.isConnected()).toBe(false)
  })
})
