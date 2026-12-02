import type { MusicProvider } from '@/domain/music-provider/MusicProvider'
import type { SpotifyAuthClient } from '@/infrastructure/spotify/SpotifyAuthClient'
import { createSpotifyProvider } from '@/infrastructure/spotify/SpotifyProvider'
import { FakeMusicProvider } from '@examples/fake-music-provider/FakeMusicProvider'

/** Maps a session's stored providerId back to a concrete MusicProvider (used after reloads). */
export function createMusicProvider(
  providerId: string,
  spotifyAuth: SpotifyAuthClient | null,
): MusicProvider {
  if (providerId === 'spotify') {
    if (!spotifyAuth) throw new Error('Spotify ist nicht konfiguriert')
    return createSpotifyProvider(spotifyAuth)
  }
  if (providerId === 'fake') return new FakeMusicProvider()
  throw new Error(`unknown music provider: ${providerId}`)
}
