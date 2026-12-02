import { describe, expect, it } from 'vitest'
import { initialState, rebuild, reduce } from '@/domain/game/model/aggregate'
import type { GameEvent, GameEventInput } from '@/domain/game/model/events'
import type { SessionConfig } from '@/domain/game/model/types'

let counter = 0
function event(input: GameEventInput): GameEvent {
  counter += 1
  return { ...input, id: `e${counter}`, occurredAt: `2026-01-01T00:00:0${counter}.000Z` }
}

describe('game session aggregate', () => {
  it('starts idle with no config and no played songs', () => {
    expect(initialState()).toEqual({
      status: 'idle',
      config: null,
      playedSongs: [],
      revealed: false,
      stoppedAtRound: null,
      stopReason: null,
      providerId: null,
      trackPool: [],
      trackPoolHidden: false,
    })
  })

  it('stores the provider and track pool on TrackPoolLoaded', () => {
    const tracks = [{ id: 'a', title: 'A', artist: 'X', durationMs: 180_000 }]
    const state = reduce(
      initialState(),
      event({ type: 'TrackPoolLoaded', payload: { providerId: 'fake', tracks } }),
    )
    expect(state.providerId).toBe('fake')
    expect(state.trackPool).toEqual(tracks)
  })

  it('does not add a round on ClipReplayed', () => {
    const state = reduce(
      initialState(),
      event({
        type: 'ClipReplayed',
        payload: { round: 1, startMs: 0, durationMs: 8_000, mode: 'same' },
      }),
    )
    expect(state.playedSongs).toEqual([])
  })

  it('activates the session and stores the config on SessionStarted', () => {
    const config = {
      playlistId: 'p1',
      playlistName: 'Party Mix',
      difficulty: 'medium' as const,
      totalRounds: 10,
      revealTiming: 'anytime' as const,
      clipStart: 'random' as const,
    }
    const state = reduce(initialState(), event({ type: 'SessionStarted', payload: config }))

    expect(state.status).toBe('active')
    expect(state.config).toEqual(config)
  })

  it('defaults clipStart to random for sessions logged before the setting existed', () => {
    const legacyPayload = {
      playlistId: 'p1',
      playlistName: 'Old',
      difficulty: 'easy',
      totalRounds: 3,
      revealTiming: 'anytime',
    } as unknown as SessionConfig
    const state = reduce(initialState(), event({ type: 'SessionStarted', payload: legacyPayload }))

    expect(state.config?.clipStart).toBe('random')
  })

  it('appends played songs in order', () => {
    const base = reduce(
      initialState(),
      event({
        type: 'SessionStarted',
        payload: {
          playlistId: 'p1',
          playlistName: 'Mix',
          difficulty: 'easy',
          totalRounds: 5,
          revealTiming: 'anytime',
          clipStart: 'random',
        },
      }),
    )
    const afterRound1 = reduce(
      base,
      event({
        type: 'SongPlayed',
        payload: {
          round: 1,
          trackId: 't1',
          title: 'Song A',
          artist: 'Artist A',
          startMs: 1000,
          durationMs: 15000,
        },
      }),
    )
    const afterRound2 = reduce(
      afterRound1,
      event({
        type: 'SongPlayed',
        payload: {
          round: 2,
          trackId: 't2',
          title: 'Song B',
          artist: 'Artist B',
          startMs: 2000,
          durationMs: 15000,
        },
      }),
    )

    expect(afterRound2.playedSongs.map((s) => s.title)).toEqual(['Song A', 'Song B'])
  })

  it('tracks reveal state from the latest RevealToggled event', () => {
    const revealed = reduce(
      initialState(),
      event({ type: 'RevealToggled', payload: { revealed: true } }),
    )
    expect(revealed.revealed).toBe(true)

    const hiddenAgain = reduce(
      revealed,
      event({ type: 'RevealToggled', payload: { revealed: false } }),
    )
    expect(hiddenAgain.revealed).toBe(false)
  })

  it('records the stop round and reason on SessionStopped', () => {
    const state = reduce(
      initialState(),
      event({ type: 'SessionStopped', payload: { atRound: 7, reason: 'host-stop' } }),
    )
    expect(state.status).toBe('stopped')
    expect(state.stoppedAtRound).toBe(7)
    expect(state.stopReason).toBe('host-stop')
  })

  it('marks the session ended on SessionEnded', () => {
    const state = reduce(initialState(), event({ type: 'SessionEnded', payload: {} }))
    expect(state.status).toBe('ended')
  })

  it('rebuild folds a whole event log from scratch', () => {
    const events = [
      event({
        type: 'SessionStarted',
        payload: {
          playlistId: 'p1',
          playlistName: 'Mix',
          difficulty: 'hard',
          totalRounds: 2,
          revealTiming: 'anytime',
          clipStart: 'random',
        },
      }),
      event({
        type: 'SongPlayed',
        payload: {
          round: 1,
          trackId: 't1',
          title: 'Song A',
          artist: 'Artist A',
          startMs: 0,
          durationMs: 4000,
        },
      }),
      event({ type: 'SessionStopped', payload: { atRound: 1, reason: 'host-stop' } }),
      event({ type: 'SessionEnded', payload: {} }),
    ]

    const state = rebuild(events)
    expect(state.status).toBe('ended')
    expect(state.playedSongs).toHaveLength(1)
    expect(state.stoppedAtRound).toBe(1)
  })
})
