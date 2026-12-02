import { describe, expect, it, vi } from 'vitest'
import { SpotifyApiClient } from '@/infrastructure/spotify/SpotifyApiClient'
import { MusicProviderError } from '@/domain/music-provider/MusicProvider'
import type { FetchLike } from '@/infrastructure/spotify/types'

function jsonResponse(status: number, body: unknown): Response {
  return { ok: status >= 200 && status < 300, status, json: async () => body } as Response
}

function track(id: string, name: string, durationMs = 180_000, isLocal = false) {
  return {
    track: {
      id,
      name,
      duration_ms: durationMs,
      is_local: isLocal,
      artists: [{ name: `Artist ${id}` }],
    },
  }
}

describe('SpotifyApiClient', () => {
  it('loads playlist meta and a single page of tracks', async () => {
    const fetchFn = vi.fn<FetchLike>()
    fetchFn
      .mockResolvedValueOnce(jsonResponse(200, { id: 'p1', name: 'Party Mix' }))
      .mockResolvedValueOnce(
        jsonResponse(200, { items: [track('t1', 'Song A'), track('t2', 'Song B')], next: null }),
      )

    const client = new SpotifyApiClient({ getAccessToken: async () => 'token-1', fetchFn })
    const playlist = await client.loadPlaylist('p1')

    expect(playlist).toEqual({
      id: 'p1',
      name: 'Party Mix',
      tracks: [
        { id: 't1', title: 'Song A', artist: 'Artist t1', durationMs: 180_000 },
        { id: 't2', title: 'Song B', artist: 'Artist t2', durationMs: 180_000 },
      ],
    })
  })

  it('follows pagination until next is null', async () => {
    const fetchFn = vi.fn<FetchLike>()
    fetchFn
      .mockResolvedValueOnce(jsonResponse(200, { id: 'p1', name: 'Big Playlist' }))
      .mockResolvedValueOnce(
        jsonResponse(200, {
          items: [track('t1', 'Song A')],
          next: 'https://api.spotify.com/v1/next-page',
        }),
      )
      .mockResolvedValueOnce(jsonResponse(200, { items: [track('t2', 'Song B')], next: null }))

    const client = new SpotifyApiClient({ getAccessToken: async () => 'token-1', fetchFn })
    const playlist = await client.loadPlaylist('p1')

    expect(fetchFn).toHaveBeenCalledTimes(3)
    expect(playlist.tracks.map((t) => t.id)).toEqual(['t1', 't2'])
  })

  it('filters out local tracks and null track entries', async () => {
    const fetchFn = vi.fn<FetchLike>()
    fetchFn
      .mockResolvedValueOnce(jsonResponse(200, { id: 'p1', name: 'Mix' }))
      .mockResolvedValueOnce(
        jsonResponse(200, {
          items: [track('t1', 'Song A'), { track: null }, track('t2', 'Local Song', 180_000, true)],
          next: null,
        }),
      )

    const client = new SpotifyApiClient({ getAccessToken: async () => 'token-1', fetchFn })
    const playlist = await client.loadPlaylist('p1')

    expect(playlist.tracks.map((t) => t.id)).toEqual(['t1'])
  })

  it('sends the bearer token on every request', async () => {
    const fetchFn = vi.fn<FetchLike>()
    fetchFn
      .mockResolvedValueOnce(jsonResponse(200, { id: 'p1', name: 'Mix' }))
      .mockResolvedValueOnce(jsonResponse(200, { items: [], next: null }))
    const getAccessToken = vi.fn().mockResolvedValue('token-xyz')

    const client = new SpotifyApiClient({ getAccessToken, fetchFn })
    await client.loadPlaylist('p1')

    for (const call of fetchFn.mock.calls) {
      const [, options] = call as [string, RequestInit]
      expect((options.headers as Record<string, string>).Authorization).toBe('Bearer token-xyz')
    }
  })

  it('maps a 403 with reason PREMIUM_REQUIRED to a PREMIUM_REQUIRED MusicProviderError', async () => {
    const fetchFn = vi.fn<FetchLike>().mockResolvedValue(
      jsonResponse(403, {
        error: { status: 403, message: 'Premium', reason: 'PREMIUM_REQUIRED' },
      }),
    )
    const client = new SpotifyApiClient({ getAccessToken: async () => 'token', fetchFn })

    await expect(client.loadPlaylist('p1')).rejects.toMatchObject({
      code: 'PREMIUM_REQUIRED',
    } satisfies Partial<MusicProviderError>)
  })

  it('maps a 404 response to a NOT_FOUND MusicProviderError', async () => {
    const fetchFn = vi.fn<FetchLike>().mockResolvedValue(jsonResponse(404, {}))
    const client = new SpotifyApiClient({ getAccessToken: async () => 'token', fetchFn })

    await expect(client.loadPlaylist('missing')).rejects.toMatchObject({
      code: 'NOT_FOUND',
    } satisfies Partial<MusicProviderError>)
  })

  it("maps any other 403 to PLAYBACK_FAILED and keeps Spotify's message", async () => {
    const fetchFn = vi
      .fn<FetchLike>()
      .mockResolvedValue(
        jsonResponse(403, { error: { status: 403, message: 'Restriction violated' } }),
      )
    const client = new SpotifyApiClient({ getAccessToken: async () => 'token', fetchFn })

    await expect(client.loadPlaylist('p1')).rejects.toMatchObject({
      code: 'PLAYBACK_FAILED',
      message: expect.stringContaining('Restriction violated'),
    })
  })

  it("requests tracks for the user's market and drops unplayable ones", async () => {
    const fetchFn = vi.fn<FetchLike>()
    const blocked = track('t2', 'Blocked')
    ;(blocked.track as { is_playable?: boolean }).is_playable = false
    fetchFn
      .mockResolvedValueOnce(jsonResponse(200, { id: 'p1', name: 'Mix' }))
      .mockResolvedValueOnce(
        jsonResponse(200, { items: [track('t1', 'Song A'), blocked], next: null }),
      )
    const client = new SpotifyApiClient({ getAccessToken: async () => 'token', fetchFn })

    const playlist = await client.loadPlaylist('p1')

    expect(fetchFn.mock.calls[1][0]).toContain('market=from_token')
    expect(playlist.tracks.map((t) => t.id)).toEqual(['t1'])
  })

  it('on 401 forces one token refresh and retries the request', async () => {
    const fetchFn = vi.fn<FetchLike>()
    fetchFn
      .mockResolvedValueOnce(jsonResponse(401, { error: { status: 401 } }))
      .mockResolvedValueOnce(jsonResponse(200, { id: 'p1', name: 'Mix' }))
      .mockResolvedValueOnce(jsonResponse(200, { items: [], next: null }))
    const getAccessToken = vi
      .fn()
      .mockResolvedValueOnce('stale-token')
      .mockResolvedValue('fresh-token')
    const client = new SpotifyApiClient({ getAccessToken, fetchFn })

    await expect(client.loadPlaylist('p1')).resolves.toMatchObject({ id: 'p1' })
    expect(getAccessToken).toHaveBeenNthCalledWith(2, { forceRefresh: true })
    const [, retryOptions] = fetchFn.mock.calls[1] as [string, RequestInit]
    expect((retryOptions.headers as Record<string, string>).Authorization).toBe(
      'Bearer fresh-token',
    )
  })

  it('gives up with AUTH_REQUIRED when the API still answers 401 after a refresh', async () => {
    const fetchFn = vi.fn<FetchLike>().mockResolvedValue(jsonResponse(401, {}))
    const client = new SpotifyApiClient({ getAccessToken: async () => 'token', fetchFn })

    await expect(client.loadPlaylist('p1')).rejects.toMatchObject({ code: 'AUTH_REQUIRED' })
    expect(fetchFn).toHaveBeenCalledTimes(2)
  })

  it('waits and retries on 429 rate limiting', async () => {
    const rateLimited = {
      ...jsonResponse(429, {}),
      headers: new Headers({ 'Retry-After': '2' }),
    } as Response
    const fetchFn = vi.fn<FetchLike>()
    fetchFn
      .mockResolvedValueOnce(rateLimited)
      .mockResolvedValueOnce(jsonResponse(200, { id: 'p1', name: 'Mix' }))
      .mockResolvedValueOnce(jsonResponse(200, { items: [], next: null }))
    const sleep = vi.fn().mockResolvedValue(undefined)
    const client = new SpotifyApiClient({ getAccessToken: async () => 'token', fetchFn, sleep })

    await expect(client.loadPlaylist('p1')).resolves.toMatchObject({ id: 'p1' })
    expect(sleep).toHaveBeenCalledWith(2000)
  })

  it('marks a playlist the user does not own as tracksHidden when Spotify refuses its songs (403)', async () => {
    const fetchFn = vi.fn<FetchLike>()
    fetchFn
      .mockResolvedValueOnce(jsonResponse(200, { id: 'p9', name: 'Someone Else' }))
      .mockResolvedValueOnce(jsonResponse(403, { error: { status: 403, message: 'Forbidden' } }))
    const client = new SpotifyApiClient({ getAccessToken: async () => 'token', fetchFn })

    expect(await client.loadPlaylist('p9')).toEqual({
      id: 'p9',
      name: 'Someone Else',
      tracks: [],
      tracksHidden: true,
    })
  })

  it('marks a playlist as tracksHidden when Spotify returns no songs for it', async () => {
    const fetchFn = vi.fn<FetchLike>()
    fetchFn
      .mockResolvedValueOnce(jsonResponse(200, { id: 'p9', name: 'Someone Else' }))
      .mockResolvedValueOnce(jsonResponse(200, { items: [], next: null }))
    const client = new SpotifyApiClient({ getAccessToken: async () => 'token', fetchFn })

    expect(await client.loadPlaylist('p9')).toMatchObject({ tracks: [], tracksHidden: true })
  })
})
