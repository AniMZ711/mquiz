import { describe, expect, it } from 'vitest'
import {
  canRevealNow,
  currentRound,
  isClipPlaying,
  isComplete,
  isRevealed,
  isSessionActive,
  playedSongs,
  visiblePlayedSongs,
} from '@/domain/game/model/selectors'
import type { GameEvent, GameEventInput } from '@/domain/game/model/events'
import type { RevealTiming } from '@/domain/game/model/types'

let counter = 0
function event(input: GameEventInput): GameEvent {
  counter += 1
  return { ...input, id: `e${counter}`, occurredAt: `2026-01-01T00:00:0${counter}.000Z` }
}

function started(totalRounds: number, revealTiming: RevealTiming = 'anytime') {
  return event({
    type: 'SessionStarted',
    payload: {
      playlistId: 'p1',
      playlistName: 'Mix',
      difficulty: 'medium',
      totalRounds,
      revealTiming,
    },
  })
}

function songPlayed(round: number, title = `Song ${round}`) {
  return event({
    type: 'SongPlayed',
    payload: {
      round,
      trackId: `t${round}`,
      title,
      artist: `Artist ${round}`,
      startMs: 0,
      durationMs: 8000,
    },
  })
}

describe('game session selectors', () => {
  it('hides played songs until revealed', () => {
    const events = [started(5), songPlayed(1), songPlayed(2)]

    const hidden = visiblePlayedSongs(events)
    expect(hidden).toEqual([
      { round: 1, title: null, artist: null },
      { round: 2, title: null, artist: null },
    ])

    const afterReveal = [...events, event({ type: 'RevealToggled', payload: { revealed: true } })]
    const revealed = visiblePlayedSongs(afterReveal)
    expect(revealed).toEqual([
      { round: 1, title: 'Song 1', artist: 'Artist 1' },
      { round: 2, title: 'Song 2', artist: 'Artist 2' },
    ])
  })

  it('hides again after a RevealToggled(false) following a reveal', () => {
    const events = [
      started(5),
      songPlayed(1),
      event({ type: 'RevealToggled', payload: { revealed: true } }),
      event({ type: 'RevealToggled', payload: { revealed: false } }),
    ]

    expect(visiblePlayedSongs(events)).toEqual([{ round: 1, title: null, artist: null }])
    expect(isRevealed(events)).toBe(false)
  })

  it('playedSongs always carries the real titles regardless of reveal state', () => {
    const events = [started(5), songPlayed(1)]
    expect(playedSongs(events)[0].title).toBe('Song 1')
  })

  it('currentRound counts how many songs have played', () => {
    expect(currentRound([started(5)])).toBe(0)
    expect(currentRound([started(5), songPlayed(1), songPlayed(2)])).toBe(2)
  })

  it('isSessionActive reflects the status from the latest lifecycle event', () => {
    expect(isSessionActive([])).toBe(false)
    expect(isSessionActive([started(5)])).toBe(true)
    expect(isSessionActive([started(5), event({ type: 'SessionEnded', payload: {} })])).toBe(false)
  })

  it('isComplete is true once playedSongs reaches totalRounds', () => {
    const events = [started(2), songPlayed(1)]
    expect(isComplete(events)).toBe(false)
    expect(isComplete([...events, songPlayed(2)])).toBe(true)
  })

  it('isComplete is false before a session has started', () => {
    expect(isComplete([])).toBe(false)
  })

  it('isClipPlaying is true after SongPlayed and false after the matching SongPlaybackStopped', () => {
    const events = [started(5), songPlayed(1)]
    expect(isClipPlaying(events)).toBe(true)

    const stopped = [...events, event({ type: 'SongPlaybackStopped', payload: { round: 1 } })]
    expect(isClipPlaying(stopped)).toBe(false)
  })

  it('isClipPlaying tracks the latest round even across multiple plays', () => {
    const events = [
      started(5),
      songPlayed(1),
      event({ type: 'SongPlaybackStopped', payload: { round: 1 } }),
      songPlayed(2),
    ]
    expect(isClipPlaying(events)).toBe(true)
  })

  describe('canRevealNow', () => {
    it('is false before any session has started', () => {
      expect(canRevealNow([])).toBe(false)
    })

    it('is always true in anytime mode, complete or not', () => {
      const events = [started(5, 'anytime'), songPlayed(1)]
      expect(canRevealNow(events)).toBe(true)
    })

    it('is false in end-only mode until all rounds have been played', () => {
      const events = [started(2, 'end-only'), songPlayed(1)]
      expect(canRevealNow(events)).toBe(false)

      expect(canRevealNow([...events, songPlayed(2)])).toBe(true)
    })
  })
})
