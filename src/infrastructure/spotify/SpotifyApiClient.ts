import type { PlaylistSummary, TrackSummary } from '@/domain/music-provider/MusicProvider'
import { spotifyHttpError } from './errors'
import type { FetchLike, SpotifyPaginatedTracksResponse, SpotifyPlaylistMeta } from './types'

const API_BASE = 'https://api.spotify.com/v1'
const PAGE_SIZE = 100
const TRACK_FIELDS = 'items(track(id,name,duration_ms,is_local,artists(name))),next'

export interface SpotifyApiClientDeps {
  getAccessToken: () => Promise<string>
  fetchFn?: FetchLike
}

/** Reads playlist metadata/tracks from the Spotify Web API, paginating as needed. */
export class SpotifyApiClient {
  private readonly getAccessToken: () => Promise<string>
  private readonly fetchFn: FetchLike

  constructor(deps: SpotifyApiClientDeps) {
    this.getAccessToken = deps.getAccessToken
    this.fetchFn = deps.fetchFn ?? globalThis.fetch.bind(globalThis)
  }

  async loadPlaylist(playlistId: string): Promise<PlaylistSummary> {
    const meta = await this.getJson<SpotifyPlaylistMeta>(
      `${API_BASE}/playlists/${playlistId}?fields=id,name`,
    )
    const tracks = await this.loadAllTracks(playlistId)
    return { id: meta.id, name: meta.name, tracks }
  }

  private async loadAllTracks(playlistId: string): Promise<TrackSummary[]> {
    const tracks: TrackSummary[] = []
    let url: string | null =
      `${API_BASE}/playlists/${playlistId}/tracks?limit=${PAGE_SIZE}&fields=${encodeURIComponent(TRACK_FIELDS)}`

    while (url) {
      const page: SpotifyPaginatedTracksResponse =
        await this.getJson<SpotifyPaginatedTracksResponse>(url)
      for (const item of page.items) {
        const track = item.track
        if (!track || track.is_local || !track.id) continue
        tracks.push({
          id: track.id,
          title: track.name,
          artist: track.artists.map((artist) => artist.name).join(', '),
          durationMs: track.duration_ms,
        })
      }
      url = page.next
    }
    return tracks
  }

  private async getJson<T>(url: string): Promise<T> {
    const token = await this.getAccessToken()
    const response = await this.fetchFn(url, { headers: { Authorization: `Bearer ${token}` } })
    if (!response.ok) {
      throw spotifyHttpError(response.status, 'Spotify-Playlist-Abfrage')
    }
    return (await response.json()) as T
  }
}
