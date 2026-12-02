import { describe, expect, it } from 'vitest'
import { pickNextTrack, randomStartMs } from '@/domain/game/track-selection'
import type { TrackSummary } from '@/domain/music-provider/MusicProvider'

function track(id: string, durationMs = 180_000): TrackSummary {
  return { id, title: `Title ${id}`, artist: `Artist ${id}`, durationMs }
}

describe('pickNextTrack', () => {
  it('picks the track at the rng-chosen index and returns the rest without it', () => {
    const tracks = [track('a'), track('b'), track('c')]
    const { track: picked, rest } = pickNextTrack(tracks, () => 0.5) // floor(0.5*3) = 1 -> 'b'

    expect(picked.id).toBe('b')
    expect(rest.map((t) => t.id)).toEqual(['a', 'c'])
  })

  it('never mutates the input array', () => {
    const tracks = [track('a'), track('b')]
    pickNextTrack(tracks, () => 0)
    expect(tracks.map((t) => t.id)).toEqual(['a', 'b'])
  })

  it('throws when there are no tracks left', () => {
    expect(() => pickNextTrack([], () => 0)).toThrow(/no tracks remaining/)
  })
})

describe('randomStartMs', () => {
  it('stays within [0, durationMs - clipDurationMs - bufferMs)', () => {
    const start = randomStartMs(180_000, 8_000, 5_000, () => 0.999999)
    expect(start).toBeGreaterThanOrEqual(0)
    expect(start).toBeLessThan(180_000 - 8_000 - 5_000)
  })

  it('returns 0 when the track is too short for a clip plus buffer', () => {
    expect(randomStartMs(10_000, 8_000, 5_000, () => 0.5)).toBe(0)
  })

  it('is deterministic for a fixed rng', () => {
    const rng = () => 0
    expect(randomStartMs(180_000, 8_000, 5_000, rng)).toBe(0)
  })
})
