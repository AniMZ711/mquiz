import { readSpotifyErrorDetails, spotifyHttpError } from './errors'
import type { AccessTokenGetter, FetchLike } from './types'

const MAX_TRANSIENT_RETRIES = 2
const DEFAULT_RETRY_DELAY_MS = 500
const MAX_RETRY_DELAY_MS = 5_000

export type Sleep = (ms: number) => Promise<void>

export const defaultSleep: Sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms))

export interface AuthorizedRequestDeps {
  fetchFn: FetchLike
  getAccessToken: AccessTokenGetter
  sleep: Sleep
}

function isTransient(status: number): boolean {
  return status === 429 || status === 502 || status === 503 || status === 504
}

function retryDelayMs(response: Response): number {
  const retryAfter = Number(response.headers?.get?.('Retry-After'))
  if (Number.isFinite(retryAfter) && retryAfter > 0) {
    return Math.min(retryAfter * 1000, MAX_RETRY_DELAY_MS)
  }
  return DEFAULT_RETRY_DELAY_MS
}

/**
 * Sends a bearer-authorized request to the Spotify Web API.
 * - 401: forces one token refresh and retries once (token revoked/rotated elsewhere).
 * - 429/502/503/504: waits (honouring Retry-After) and retries a couple of times.
 * Any remaining non-ok response becomes a MusicProviderError carrying Spotify's reason.
 */
export async function sendAuthorized(
  deps: AuthorizedRequestDeps,
  url: string,
  init: RequestInit,
  context: string,
): Promise<Response> {
  let forceRefresh = false
  let refreshedAfter401 = false
  let transientRetries = 0

  for (;;) {
    const token = await deps.getAccessToken({ forceRefresh })
    forceRefresh = false
    const response = await deps.fetchFn(url, {
      ...init,
      headers: { ...(init.headers as Record<string, string>), Authorization: `Bearer ${token}` },
    })
    if (response.ok) return response

    if (response.status === 401 && !refreshedAfter401) {
      refreshedAfter401 = true
      forceRefresh = true
      continue
    }
    if (isTransient(response.status) && transientRetries < MAX_TRANSIENT_RETRIES) {
      transientRetries += 1
      await deps.sleep(retryDelayMs(response))
      continue
    }
    throw spotifyHttpError(response.status, context, await readSpotifyErrorDetails(response))
  }
}
