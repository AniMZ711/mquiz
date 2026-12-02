import type { Difficulty } from '../../settings/difficulty'
import type { RevealTiming } from '../../settings/revealTiming'

export type { Difficulty, RevealTiming }

export interface SessionConfig {
  playlistId: string
  playlistName: string
  difficulty: Difficulty
  totalRounds: number
  revealTiming: RevealTiming
}

export interface PlayedSongRecord {
  round: number
  trackId: string
  title: string
  artist: string
  startMs: number
  durationMs: number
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
}
