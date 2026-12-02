import type { Difficulty } from '../../settings/difficulty'
import type { RevealTiming } from '../../settings/revealTiming'
import type { ClipStart } from '../../settings/clipStart'
import type { TrackSummary } from '../../music-provider/MusicProvider'

export type { ClipStart, Difficulty, RevealTiming }

export interface SessionConfig {
  playlistId: string
  playlistName: string
  difficulty: Difficulty
  totalRounds: number
  revealTiming: RevealTiming
  clipStart: ClipStart
}

export interface PlayedSongRecord {
  round: number
  trackId: string
  title: string
  artist: string
  startMs: number
  durationMs: number
  /** Full song length, only recorded for songs from a hidden track pool. */
  trackDurationMs?: number
}

/** The clip most recently started (first play or a replay) — what Replay/Other-Part act on. */
export interface CurrentClip {
  round: number
  trackId: string
  startMs: number
  durationMs: number
  /** Id of the event that started it — lets the UI restart progress animations per clip. */
  eventId: string
}

export interface VisiblePlayedSong {
  round: number
  title: string | null
  artist: string | null
}

export type SessionStatus = 'idle' | 'active' | 'stopped' | 'ended'
export type SessionStopReason = 'host-stop' | 'rounds-exhausted'

export interface GameSessionState {
  status: SessionStatus
  config: SessionConfig | null
  playedSongs: PlayedSongRecord[]
  revealed: boolean
  stoppedAtRound: number | null
  stopReason: SessionStopReason | null
  /** Which MusicProvider the session runs on, so it can be re-created after a reload. */
  providerId: string | null
  /** The full playlist the session draws from; remaining tracks = pool minus played. */
  trackPool: TrackSummary[]
  /** True when the playlist's songs are unknown upfront (trackPool stays empty). */
  trackPoolHidden: boolean
}
