import { isDifficulty } from '../../settings/difficulty'
import { isRevealTiming } from '../../settings/revealTiming'
import { DEFAULT_CLIP_START, isClipStart } from '../../settings/clipStart'
import type { TrackSummary } from '../../music-provider/MusicProvider'
import type { ClipReplayMode, GameEventInput } from './events'
import type { SessionConfig, SessionStopReason } from './types'

export class ValidationError extends Error {}

export interface StartSessionInput {
  playlistId: string
  playlistName: string
  difficulty: string
  totalRounds: number
  /** null when the playlist's size is unknown (hidden contents) — the check is skipped. */
  availableTrackCount: number | null
  revealTiming: string
  /** Defaults to 'random'. */
  clipStart?: string
}

export function startSession(input: StartSessionInput): GameEventInput {
  if (!input.playlistId.trim()) {
    throw new ValidationError('playlistId is required')
  }
  if (!isDifficulty(input.difficulty)) {
    throw new ValidationError(`unknown difficulty: ${input.difficulty}`)
  }
  if (!isRevealTiming(input.revealTiming)) {
    throw new ValidationError(`unknown revealTiming: ${input.revealTiming}`)
  }
  const clipStart = input.clipStart ?? DEFAULT_CLIP_START
  if (!isClipStart(clipStart)) {
    throw new ValidationError(`unknown clipStart: ${clipStart}`)
  }
  if (!Number.isInteger(input.totalRounds) || input.totalRounds <= 0) {
    throw new ValidationError('totalRounds must be a positive integer')
  }
  if (input.availableTrackCount !== null && input.availableTrackCount < input.totalRounds) {
    throw new ValidationError(
      `playlist has only ${input.availableTrackCount} tracks, need at least ${input.totalRounds}`,
    )
  }

  const config: SessionConfig = {
    playlistId: input.playlistId,
    playlistName: input.playlistName,
    difficulty: input.difficulty,
    totalRounds: input.totalRounds,
    revealTiming: input.revealTiming,
    clipStart,
  }
  return { type: 'SessionStarted', payload: config }
}

/** Records the session's track pool. A hidden pool has no tracks; songs are discovered while playing. */
export function loadTrackPool(
  providerId: string,
  tracks: readonly TrackSummary[],
  options: { hidden?: boolean } = {},
): GameEventInput {
  if (!providerId.trim()) {
    throw new ValidationError('providerId is required')
  }
  if (options.hidden) {
    return { type: 'TrackPoolLoaded', payload: { providerId, tracks: [], hidden: true } }
  }
  if (tracks.length === 0) {
    throw new ValidationError('track pool cannot be empty')
  }
  return {
    type: 'TrackPoolLoaded',
    payload: { providerId, tracks: tracks.map((track) => ({ ...track })) },
  }
}

export interface RecordSongPlayedInput {
  round: number
  trackId: string
  title: string
  artist: string
  startMs: number
  durationMs: number
  trackDurationMs?: number
}

export function recordSongPlayed(input: RecordSongPlayedInput): GameEventInput {
  if (!Number.isInteger(input.round) || input.round <= 0) {
    throw new ValidationError('round must be a positive integer')
  }
  if (!input.trackId.trim()) {
    throw new ValidationError('trackId is required')
  }
  if (input.startMs < 0) {
    throw new ValidationError('startMs cannot be negative')
  }
  if (input.durationMs <= 0) {
    throw new ValidationError('durationMs must be positive')
  }
  return { type: 'SongPlayed', payload: { ...input } }
}

export interface ReplayClipInput {
  round: number
  startMs: number
  durationMs: number
  mode: ClipReplayMode
}

export function replayClip(input: ReplayClipInput): GameEventInput {
  if (!Number.isInteger(input.round) || input.round <= 0) {
    throw new ValidationError('round must be a positive integer')
  }
  if (input.startMs < 0) {
    throw new ValidationError('startMs cannot be negative')
  }
  if (input.durationMs <= 0) {
    throw new ValidationError('durationMs must be positive')
  }
  if (input.mode !== 'same' && input.mode !== 'new-segment') {
    throw new ValidationError(`unknown replay mode: ${String(input.mode)}`)
  }
  return { type: 'ClipReplayed', payload: { ...input } }
}

export function stopPlayback(round: number): GameEventInput {
  if (!Number.isInteger(round) || round <= 0) {
    throw new ValidationError('round must be a positive integer')
  }
  return { type: 'SongPlaybackStopped', payload: { round } }
}

export function toggleReveal(revealed: boolean): GameEventInput {
  return { type: 'RevealToggled', payload: { revealed } }
}

export function stopSession(atRound: number, reason: SessionStopReason): GameEventInput {
  if (!Number.isInteger(atRound) || atRound < 0) {
    throw new ValidationError('atRound cannot be negative')
  }
  return { type: 'SessionStopped', payload: { atRound, reason } }
}

export function endSession(): GameEventInput {
  return { type: 'SessionEnded', payload: {} }
}
