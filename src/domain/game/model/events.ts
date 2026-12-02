import type { SessionConfig, SessionStopReason } from './types'

export interface SongPlayedPayload {
  round: number
  trackId: string
  title: string
  artist: string
  startMs: number
  durationMs: number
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
  | { type: 'SongPlayed'; payload: SongPlayedPayload }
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
