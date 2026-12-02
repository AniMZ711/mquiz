import { beforeEach, describe, expect, it, vi } from 'vitest'
import { SpotifyAuthClient } from '@/infrastructure/spotify/SpotifyAuthClient'
import { MusicProviderError } from '@/domain/music-provider/MusicProvider'
import type { FetchLike } from '@/infrastructure/spotify/types'

function fakeStorage(): Storage {
  const data = new Map<string, string>()
  return {
    getItem: vi.fn((key: string) => data.get(key) ?? null),
    setItem: vi.fn((key: string, value: string) => data.set(key, value)),
    removeItem: vi.fn((key: string) => data.delete(key)),
    clear: vi.fn(() => data.clear()),
    key: vi.fn(() => null),
    get length() {
      return data.size
    },
  }
}

function jsonResponse(status: number, body: unknown): Response {
  return { ok: status >= 200 && status < 300, status, json: async () => body } as Response
}

const config = {
  clientId: 'client-123',
  redirectUri: 'http://127.0.0.1:5173/callback',
  scopes: ['streaming', 'user-read-email'],
}

describe('SpotifyAuthClient', () => {
  let storage: Storage
  let fetchFn: ReturnType<typeof vi.fn<FetchLike>>

  beforeEach(() => {
    storage = fakeStorage()
    fetchFn = vi.fn<FetchLike>()
  })

  describe('buildAuthorizeUrl', () => {
    it('builds a PKCE /authorize URL and stashes the pending login', async () => {
      const client = new SpotifyAuthClient(config, { storage, fetchFn })
      const url = new URL(await client.buildAuthorizeUrl())

      expect(url.origin + url.pathname).toBe('https://accounts.spotify.com/authorize')
      expect(url.searchParams.get('response_type')).toBe('code')
      expect(url.searchParams.get('client_id')).toBe('client-123')
      expect(url.searchParams.get('redirect_uri')).toBe(config.redirectUri)
      expect(url.searchParams.get('scope')).toBe('streaming user-read-email')
      expect(url.searchParams.get('code_challenge_method')).toBe('S256')
      expect(url.searchParams.get('code_challenge')).toBeTruthy()
      expect(url.searchParams.get('state')).toBeTruthy()

      expect(storage.setItem).toHaveBeenCalledWith(
        'mquiz.spotifyAuth.pendingLogin.v1',
        expect.any(String),
      )
    })
  })

  describe('handleRedirectCallback', () => {
    it('rejects a callback carrying an error param', async () => {
      const client = new SpotifyAuthClient(config, { storage, fetchFn })
      await expect(
        client.handleRedirectCallback('http://127.0.0.1:5173/callback?error=access_denied'),
      ).rejects.toThrow(/abgelehnt/)
    })

    it('rejects a callback with no authorization code', async () => {
      const client = new SpotifyAuthClient(config, { storage, fetchFn })
      await expect(client.handleRedirectCallback('http://127.0.0.1:5173/callback')).rejects.toThrow(
        /Autorisierungscode/,
      )
    })

    it('rejects when there is no pending login in storage', async () => {
      const client = new SpotifyAuthClient(config, { storage, fetchFn })
      await expect(
        client.handleRedirectCallback('http://127.0.0.1:5173/callback?code=abc&state=xyz'),
      ).rejects.toThrow(/Kein laufender/)
    })

    it('rejects on a state mismatch', async () => {
      const client = new SpotifyAuthClient(config, { storage, fetchFn })
      const authorizeUrl = new URL(await client.buildAuthorizeUrl())

      await expect(
        client.handleRedirectCallback(
          `http://127.0.0.1:5173/callback?code=abc&state=${authorizeUrl.searchParams.get('state')}-wrong`,
        ),
      ).rejects.toThrow(/state/)
    })

    it('exchanges the code for a token and stores it on success', async () => {
      const client = new SpotifyAuthClient(config, { storage, fetchFn })
      const authorizeUrl = new URL(await client.buildAuthorizeUrl())
      const state = authorizeUrl.searchParams.get('state')

      fetchFn.mockResolvedValueOnce(
        jsonResponse(200, {
          access_token: 'access-1',
          token_type: 'Bearer',
          scope: 'streaming',
          expires_in: 3600,
          refresh_token: 'refresh-1',
        }),
      )

      await client.handleRedirectCallback(
        `http://127.0.0.1:5173/callback?code=abc123&state=${state}`,
      )

      expect(fetchFn).toHaveBeenCalledWith(
        'https://accounts.spotify.com/api/token',
        expect.objectContaining({ method: 'POST' }),
      )
      const [, options] = fetchFn.mock.calls[0] as [string, RequestInit]
      const body = options.body as URLSearchParams
      expect(body.get('grant_type')).toBe('authorization_code')
      expect(body.get('code')).toBe('abc123')

      expect(client.isAuthenticated()).toBe(true)
      expect(storage.removeItem).toHaveBeenCalledWith('mquiz.spotifyAuth.pendingLogin.v1')
    })
  })

  describe('getAccessToken', () => {
    it('throws AUTH_REQUIRED when nothing is stored', async () => {
      const client = new SpotifyAuthClient(config, { storage, fetchFn })
      await expect(client.getAccessToken()).rejects.toMatchObject({
        code: 'AUTH_REQUIRED',
      } satisfies Partial<MusicProviderError>)
    })

    it('returns the stored token without refreshing when it is still fresh', async () => {
      storage.setItem(
        'mquiz.spotifyAuth.token.v1',
        JSON.stringify({
          accessToken: 'fresh-token',
          refreshToken: 'r1',
          expiresAt: Date.now() + 60 * 60 * 1000,
        }),
      )
      const client = new SpotifyAuthClient(config, { storage, fetchFn })

      await expect(client.getAccessToken()).resolves.toBe('fresh-token')
      expect(fetchFn).not.toHaveBeenCalled()
    })

    it('refreshes when the token is close to expiring', async () => {
      storage.setItem(
        'mquiz.spotifyAuth.token.v1',
        JSON.stringify({
          accessToken: 'old-token',
          refreshToken: 'r1',
          expiresAt: Date.now() + 60 * 1000,
        }),
      )
      fetchFn.mockResolvedValueOnce(
        jsonResponse(200, {
          access_token: 'new-token',
          token_type: 'Bearer',
          scope: '',
          expires_in: 3600,
        }),
      )
      const client = new SpotifyAuthClient(config, { storage, fetchFn })

      await expect(client.getAccessToken()).resolves.toBe('new-token')
      const [, options] = fetchFn.mock.calls[0] as [string, RequestInit]
      const body = options.body as URLSearchParams
      expect(body.get('grant_type')).toBe('refresh_token')
      expect(body.get('refresh_token')).toBe('r1')
    })
  })

  describe('logout', () => {
    it('clears the stored token', () => {
      storage.setItem(
        'mquiz.spotifyAuth.token.v1',
        JSON.stringify({ accessToken: 'a', refreshToken: 'b', expiresAt: 0 }),
      )
      const client = new SpotifyAuthClient(config, { storage, fetchFn })

      client.logout()

      expect(client.isAuthenticated()).toBe(false)
    })
  })
})
