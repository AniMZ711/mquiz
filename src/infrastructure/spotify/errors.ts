import {
  MusicProviderError,
  type MusicProviderErrorCode,
} from '@/domain/music-provider/MusicProvider'

/** Spotify's error body: `{ error: { status, message, reason? } }`. */
interface SpotifyErrorBody {
  error?: { status?: number; message?: string; reason?: string }
}

export interface SpotifyErrorDetails {
  message?: string
  reason?: string
}

export function mapHttpStatusToErrorCode(
  status: number,
  details: SpotifyErrorDetails = {},
): MusicProviderErrorCode {
  if (status === 401) return 'AUTH_REQUIRED'
  // Spotify uses 403 for many things ("Restriction violated", non-owned playlists, ...).
  // Only the explicit PREMIUM_REQUIRED reason means the account lacks Premium.
  if (status === 403 && details.reason === 'PREMIUM_REQUIRED') return 'PREMIUM_REQUIRED'
  if (status === 404) return 'NOT_FOUND'
  return 'PLAYBACK_FAILED'
}

/** A MusicProviderError that also keeps the HTTP status Spotify answered with. */
export class SpotifyHttpError extends MusicProviderError {
  readonly status: number

  constructor(message: string, code: MusicProviderErrorCode, status: number) {
    super(message, code)
    this.status = status
  }
}

export function spotifyHttpError(
  status: number,
  context: string,
  details: SpotifyErrorDetails = {},
): SpotifyHttpError {
  const suffix = [details.message, details.reason].filter(Boolean).join(' / ')
  return new SpotifyHttpError(
    `${context} failed (HTTP ${status}${suffix ? `: ${suffix}` : ''})`,
    mapHttpStatusToErrorCode(status, details),
    status,
  )
}

/** Reads Spotify's JSON error body if there is one; never throws. */
export async function readSpotifyErrorDetails(response: Response): Promise<SpotifyErrorDetails> {
  try {
    const body = (await response.json()) as SpotifyErrorBody
    return { message: body?.error?.message, reason: body?.error?.reason }
  } catch {
    return {}
  }
}
