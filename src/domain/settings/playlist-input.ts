export class PlaylistInputError extends Error {}

const URL_PATTERN = /open\.spotify\.com\/(?:intl-[a-z]+\/)?playlist\/([a-zA-Z0-9]+)/
const URI_PATTERN = /^spotify:playlist:([a-zA-Z0-9]+)$/
const BARE_ID_PATTERN = /^[a-zA-Z0-9]{10,}$/

/** Accepts a Spotify playlist share URL, a spotify:playlist: URI, or a bare playlist id. */
export function parsePlaylistReference(raw: string): string {
  const trimmed = raw.trim()
  if (!trimmed) {
    throw new PlaylistInputError('Playlist-Link oder -ID darf nicht leer sein')
  }

  const urlMatch = trimmed.match(URL_PATTERN)
  if (urlMatch) return urlMatch[1]

  const uriMatch = trimmed.match(URI_PATTERN)
  if (uriMatch) return uriMatch[1]

  if (BARE_ID_PATTERN.test(trimmed)) return trimmed

  throw new PlaylistInputError('Ungültiger Spotify-Playlist-Link oder -ID')
}
