import type { TrackSummary } from '../../music-provider/MusicProvider'
import type { SessionConfig, SessionStopReason } from './types'

export interface SongPlayedPayload {
  round: number
  trackId: string
  title: string
  artist: string
  startMs: number
  durationMs: number
  /** Full song length; recorded for songs that are not in the (hidden) track pool. */
  trackDurationMs?: number
}

export interface TrackPoolLoadedPayload {
  providerId: string
  tracks: TrackSummary[]
  /** The playlist's songs are unknown upfront and discovered while playing. */
  hidden?: boolean
}

export type ClipReplayMode = 'same' | 'new-segment'

/** The current round's song played again — same offset or a different part. Never adds a round. */
export interface ClipReplayedPayload {
  round: number
  startMs: number
  durationMs: number
  mode: ClipReplayMode
}

export interface SongPlaybackStoppedPayload {
  round: number
}

export interface RevealToggledPayload {
  revealed: boolean
}

export interface SessionStoppedPayload {
  atRound: number
  reason: SessionStopReason
}

/** Event shape before id/occurredAt are stamped — what `commands.ts` builders return. */
export type GameEventInput =
  | { type: 'SessionStarted'; payload: SessionConfig }
  | { type: 'TrackPoolLoaded'; payload: TrackPoolLoadedPayload }
  | { type: 'SongPlayed'; payload: SongPlayedPayload }
  | { type: 'ClipReplayed'; payload: ClipReplayedPayload }
  | { type: 'SongPlaybackStopped'; payload: SongPlaybackStoppedPayload }
  | { type: 'RevealToggled'; payload: RevealToggledPayload }
  | { type: 'SessionStopped'; payload: SessionStoppedPayload }
  | { type: 'SessionEnded'; payload: Record<string, never> }

export type GameEventType = GameEventInput['type']

/** The persisted, append-only log entry: an input stamped with identity and time. */
export type GameEvent = GameEventInput & { id: string; occurredAt: string }

export interface EventStamper {
  nextId(): string
  now(): string
}

export function stampEvent(input: GameEventInput, stamper: EventStamper): GameEvent {
  return { ...input, id: stamper.nextId(), occurredAt: stamper.now() }
}

export const defaultEventStamper: EventStamper = {
  nextId: () => crypto.randomUUID(),
  now: () => new Date().toISOString(),
}
