import type {
  MusicProvider,
  MusicProviderEventMap,
  PlaybackRequest,
  PlaylistSummary,
  TrackSummary,
} from '@/domain/music-provider/MusicProvider'

const TITLE_WORDS = [
  'Midnight',
  'Paper',
  'Static',
  'Low',
  'Neon',
  'Borrowed',
  'Glasshouse',
  'Common',
  'Velvet',
  'Hollow',
  'Electric',
  'Quiet',
  'Golden',
  'Broken',
  'Wild',
] as const
const TITLE_NOUNS = [
  'Drive',
  'Moon',
  'Gold',
  'Tide',
  'Rust',
  'Time',
  'Static',
  'Hour',
  'Horizon',
  'Signal',
] as const
const ARTISTS = [
  'The Nightcrawlers',
  'Clara Voss',
  'Echo Parade',
  'Juniper Lane',
  'Kilo Hearts',
  'The Paper Owls',
  'Marlowe & Vale',
] as const

/** 30 generated tracks — comfortably above every round-count preset the Setup screen offers. */
const DEMO_TRACKS: TrackSummary[] = Array.from({ length: 30 }, (_, i) => ({
  id: `demo-${i + 1}`,
  title: `${TITLE_WORDS[i % TITLE_WORDS.length]} ${TITLE_NOUNS[i % TITLE_NOUNS.length]}`,
  artist: ARTISTS[i % ARTISTS.length],
  durationMs: 180_000 + ((i * 7919) % 90_000), // varied, deterministic 3:00–4:30
}))

type Handler<K extends keyof MusicProviderEventMap> = MusicProviderEventMap[K]

/**
 * Reference MusicProvider implementation with no real audio or network calls —
 * doubles as the app's "Demo Mode" (verify game flow without Spotify) and as
 * the template for writing a second real provider later.
 */
export class FakeMusicProvider implements MusicProvider {
  readonly id = 'fake'

  private authenticated = false
  private readonly listeners: {
    playbackStarted: Set<Handler<'playbackStarted'>>
    playbackStopped: Set<Handler<'playbackStopped'>>
    error: Set<Handler<'error'>>
  } = { playbackStarted: new Set(), playbackStopped: new Set(), error: new Set() }

  async authenticate(): Promise<void> {
    this.authenticated = true
  }

  isAuthenticated(): boolean {
    return this.authenticated
  }

  async loadPlaylist(playlistRef: string): Promise<PlaylistSummary> {
    return { id: playlistRef, name: 'Demo-Playlist', tracks: DEMO_TRACKS }
  }

  async playClip(request: PlaybackRequest): Promise<void> {
    for (const handler of this.listeners.playbackStarted) handler(request.track)
  }

  async stop(): Promise<void> {
    for (const handler of this.listeners.playbackStopped) handler()
  }

  dispose(): void {}

  on<K extends keyof MusicProviderEventMap>(event: K, handler: MusicProviderEventMap[K]): void {
    this.listeners[event].add(handler as never)
  }

  off<K extends keyof MusicProviderEventMap>(event: K, handler: MusicProviderEventMap[K]): void {
    this.listeners[event].delete(handler as never)
  }
}
