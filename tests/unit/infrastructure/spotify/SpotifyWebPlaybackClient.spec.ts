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
    const fetchFn = vi
      .fn<FetchLike>()
      .mockResolvedValue(jsonResponse(403, { error: { status: 403, reason: 'PREMIUM_REQUIRED' } }))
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

  it('connect() disconnects a previous player before creating a new one', async () => {
    const first = fakePlayer()
    const second = fakePlayer()
    const players = [first, second]
    const client = new SpotifyWebPlaybackClient({
      getAccessToken: async () => 'token',
      loadScript: async () => {},
      createPlayer: () => {
        const player = players.shift()!
        queueMicrotask(() => player.emitReady('device'))
        return player
      },
    })

    await client.connect()
    await client.connect()

    expect(first.disconnect).toHaveBeenCalledTimes(1)
    expect(second.disconnect).not.toHaveBeenCalled()
  })

  it('connect() rejects and cleans up on an SDK authentication_error', async () => {
    const player = fakePlayer()
    const listeners = new Map<string, (event: { message: string }) => void>()
    player.addListener = vi.fn((event: string, callback: (...args: unknown[]) => void) => {
      listeners.set(event, callback as (event: { message: string }) => void)
    }) as SpotifyPlayer['addListener']
    const client = new SpotifyWebPlaybackClient({
      getAccessToken: async () => 'token',
      loadScript: async () => {},
      createPlayer: () => {
        queueMicrotask(() => listeners.get('authentication_error')?.({ message: 'bad token' }))
        return player
      },
    })

    await expect(client.connect()).rejects.toMatchObject({ code: 'AUTH_REQUIRED' })
    expect(player.disconnect).toHaveBeenCalled()
    expect(client.isConnected()).toBe(false)
  })

  it('connect() times out instead of hanging when the player never becomes ready', async () => {
    const player = fakePlayer()
    const client = new SpotifyWebPlaybackClient({
      getAccessToken: async () => 'token',
      loadScript: async () => {},
      createPlayer: () => player,
      connectTimeoutMs: 5,
    })

    await expect(client.connect()).rejects.toMatchObject({ code: 'DEVICE_NOT_READY' })
    expect(client.isConnected()).toBe(false)
  })

  it('getOAuthToken swallows token errors instead of leaving an unhandled rejection', async () => {
    const player = fakePlayer()
    let capturedOptions: { getOAuthToken: (cb: (token: string) => void) => void } | null = null
    const callback = vi.fn()
    const client = new SpotifyWebPlaybackClient({
      getAccessToken: () => Promise.reject(new Error('no token')),
      loadScript: async () => {},
      createPlayer: (options) => {
        capturedOptions = options
        queueMicrotask(() => player.emitReady('device-1'))
        return player
      },
    })
    await client.connect()

    capturedOptions!.getOAuthToken(callback)
    await new Promise((resolve) => setTimeout(resolve, 0))

    expect(callback).not.toHaveBeenCalled()
  })

  it('playAt retries once with a forced token refresh after a 401', async () => {
    const player = fakePlayer()
    const fetchFn = vi
      .fn<FetchLike>()
      .mockResolvedValueOnce(jsonResponse(401))
      .mockResolvedValueOnce(jsonResponse(204))
    const getAccessToken = vi.fn().mockResolvedValue('token')
    const client = new SpotifyWebPlaybackClient({
      getAccessToken,
      fetchFn,
      loadScript: async () => {},
      createPlayer: () => {
        queueMicrotask(() => player.emitReady('device-1'))
        return player
      },
    })
    await client.connect()

    await client.playAt('spotify:track:xyz', 0)

    expect(fetchFn).toHaveBeenCalledTimes(2)
    expect(getAccessToken).toHaveBeenLastCalledWith({ forceRefresh: true })
  })
})
