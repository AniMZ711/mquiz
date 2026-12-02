import type { PlaylistSummary, TrackSummary } from '@/domain/music-provider/MusicProvider'
import { SpotifyHttpError } from './errors'
import { defaultSleep, sendAuthorized, type Sleep } from './http'
import type {
  AccessTokenGetter,
  FetchLike,
  SpotifyPaginatedTracksResponse,
  SpotifyPlaylistMeta,
} from './types'

const API_BASE = 'https://api.spotify.com/v1'
const PAGE_SIZE = 100

export interface SpotifyApiClientDeps {
  getAccessToken: AccessTokenGetter
  fetchFn?: FetchLike
  sleep?: Sleep
}

/** Reads playlist metadata/tracks from the Spotify Web API, paginating as needed. */
export class SpotifyApiClient {
  private readonly getAccessToken: AccessTokenGetter
  private readonly fetchFn: FetchLike
  private readonly sleep: Sleep

  constructor(deps: SpotifyApiClientDeps) {
    this.getAccessToken = deps.getAccessToken
    this.fetchFn = deps.fetchFn ?? globalThis.fetch.bind(globalThis)
    this.sleep = deps.sleep ?? defaultSleep
  }

  async loadPlaylist(playlistId: string): Promise<PlaylistSummary> {
    const id = encodeURIComponent(playlistId)
    const meta = await this.getJson<SpotifyPlaylistMeta>(
      `${API_BASE}/playlists/${id}?fields=id,name`,
    )
    let tracks: TrackSummary[]
    try {
      tracks = await this.loadAllTracks(id)
    } catch (error) {
      // Since Feb 2026 Spotify only lists the songs of playlists the user owns or
      // collaborates on; any other playlist answers 403 here but can still be played.
      if (error instanceof SpotifyHttpError && error.status === 403) {
        return { id: meta.id, name: meta.name, tracks: [], tracksHidden: true }
      }
      throw error
    }
    if (tracks.length === 0) {
      // Same restriction, answered with an empty list instead of a 403.
      return { id: meta.id, name: meta.name, tracks: [], tracksHidden: true }
    }
    return { id: meta.id, name: meta.name, tracks }
  }

  private async loadAllTracks(playlistId: string): Promise<TrackSummary[]> {
    const tracks: TrackSummary[] = []
    // market=from_token makes Spotify report `is_playable` for the logged-in user's country,
    // so region-locked/removed tracks never reach the game (they fail with 403 on play).
    let url: string | null =
      `${API_BASE}/playlists/${playlistId}/items?limit=${PAGE_SIZE}&market=from_token`

    while (url) {
      const page: SpotifyPaginatedTracksResponse =
        await this.getJson<SpotifyPaginatedTracksResponse>(url)
      for (const item of page.items ?? []) {
        // Feb 2026 API renamed `track` → `item`; accept both for safety.
        const track = item?.item ?? item?.track
        if (!track || track.is_local || !track.id) continue
        if (track.is_playable === false) continue
        tracks.push({
          id: track.id,
          title: track.name,
          artist: (track.artists ?? []).map((artist) => artist.name).join(', '),
          durationMs: track.duration_ms,
        })
      }
      url = page.next
    }
    return tracks
  }

  private async getJson<T>(url: string): Promise<T> {
    const response = await sendAuthorized(
      { fetchFn: this.fetchFn, getAccessToken: this.getAccessToken, sleep: this.sleep },
      url,
      {},
      'Spotify-Playlist-Abfrage',
    )
    return (await response.json()) as T
  }
}
