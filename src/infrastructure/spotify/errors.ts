import {
  MusicProviderError,
  type MusicProviderErrorCode,
} from '@/domain/music-provider/MusicProvider'

export function mapHttpStatusToErrorCode(status: number): MusicProviderErrorCode {
  if (status === 401) return 'AUTH_REQUIRED'
  if (status === 403) return 'PREMIUM_REQUIRED'
  if (status === 404) return 'NOT_FOUND'
  return 'PLAYBACK_FAILED'
}

export function spotifyHttpError(status: number, context: string): MusicProviderError {
  return new MusicProviderError(
    `${context} failed (HTTP ${status})`,
    mapHttpStatusToErrorCode(status),
  )
}
