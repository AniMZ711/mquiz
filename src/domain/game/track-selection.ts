import type { TrackSummary } from '../music-provider/MusicProvider'

/** Returns a float in [0, 1); injectable so track pick & offset are deterministic in tests. */
export type Rng = () => number

export interface TrackPick {
  track: TrackSummary
  rest: TrackSummary[]
}

export function pickNextTrack(
  remaining: readonly TrackSummary[],
  rng: Rng = Math.random,
): TrackPick {
  if (remaining.length === 0) {
    throw new Error('no tracks remaining')
  }
  const index = Math.floor(rng() * remaining.length)
  const track = remaining[index]
  const rest = [...remaining.slice(0, index), ...remaining.slice(index + 1)]
  return { track, rest }
}

/**
 * Picks a random clip start offset, keeping a trailing buffer so the clip
 * doesn't run into a track's silent/fade-out tail.
 */
export function randomStartMs(
  durationMs: number,
  clipDurationMs: number,
  bufferMs = 5000,
  rng: Rng = Math.random,
): number {
  const maxStart = Math.max(0, durationMs - clipDurationMs - bufferMs)
  if (maxStart <= 0) return 0
  return Math.floor(rng() * maxStart)
}
