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

  it('maps a 403 response to a PREMIUM_REQUIRED MusicProviderError', async () => {
    const fetchFn = vi.fn<FetchLike>().mockResolvedValue(jsonResponse(403, {}))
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
})
