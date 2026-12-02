import { describe, expect, it } from 'vitest'
import {
  endSession,
  loadTrackPool,
  recordSongPlayed,
  replayClip,
  startSession,
  stopPlayback,
  stopSession,
  toggleReveal,
  ValidationError,
} from '@/domain/game/model/commands'

describe('startSession', () => {
  const validInput = {
    playlistId: 'p1',
    playlistName: 'Party Mix',
    difficulty: 'medium',
    totalRounds: 10,
    availableTrackCount: 20,
    revealTiming: 'anytime',
  }

  it('builds a SessionStarted event for valid input', () => {
    expect(startSession(validInput)).toEqual({
      type: 'SessionStarted',
      payload: {
        playlistId: 'p1',
        playlistName: 'Party Mix',
        difficulty: 'medium',
        totalRounds: 10,
        revealTiming: 'anytime',
        clipStart: 'random',
      },
    })
  })

  it('builds a SessionStarted event for end-only revealTiming', () => {
    expect(startSession({ ...validInput, revealTiming: 'end-only' })).toEqual({
      type: 'SessionStarted',
      payload: {
        playlistId: 'p1',
        playlistName: 'Party Mix',
        difficulty: 'medium',
        totalRounds: 10,
        revealTiming: 'end-only',
        clipStart: 'random',
      },
    })
  })

  it('stores clipStart "beginning" when chosen', () => {
    const result = startSession({ ...validInput, clipStart: 'beginning' })
    expect(result.type === 'SessionStarted' && result.payload.clipStart).toBe('beginning')
  })

  it('rejects an unknown clipStart', () => {
    expect(() => startSession({ ...validInput, clipStart: 'middle' })).toThrow(ValidationError)
  })

  it('rejects an unknown revealTiming', () => {
    expect(() => startSession({ ...validInput, revealTiming: 'whenever' })).toThrow(ValidationError)
  })

  it('rejects a blank playlist id', () => {
    expect(() => startSession({ ...validInput, playlistId: '  ' })).toThrow(ValidationError)
  })

  it('rejects an unknown difficulty', () => {
    expect(() => startSession({ ...validInput, difficulty: 'nightmare' })).toThrow(ValidationError)
  })

  it('rejects a non-positive round count', () => {
    expect(() => startSession({ ...validInput, totalRounds: 0 })).toThrow(ValidationError)
    expect(() => startSession({ ...validInput, totalRounds: -1 })).toThrow(ValidationError)
  })

  it('rejects a non-integer round count', () => {
    expect(() => startSession({ ...validInput, totalRounds: 2.5 })).toThrow(ValidationError)
  })

  it('rejects a round count exceeding the playlist size', () => {
    expect(() => startSession({ ...validInput, totalRounds: 30, availableTrackCount: 20 })).toThrow(
      ValidationError,
    )
  })

  it('skips the size check when the playlist size is unknown', () => {
    expect(() =>
      startSession({ ...validInput, totalRounds: 30, availableTrackCount: null }),
    ).not.toThrow()
  })
})

describe('recordSongPlayed', () => {
  const validInput = {
    round: 1,
    trackId: 't1',
    title: 'Song',
    artist: 'Artist',
    startMs: 0,
    durationMs: 8000,
  }

  it('builds a SongPlayed event for valid input', () => {
    expect(recordSongPlayed(validInput)).toEqual({ type: 'SongPlayed', payload: validInput })
  })

  it('rejects a non-positive round', () => {
    expect(() => recordSongPlayed({ ...validInput, round: 0 })).toThrow(ValidationError)
  })

  it('rejects a blank trackId', () => {
    expect(() => recordSongPlayed({ ...validInput, trackId: '' })).toThrow(ValidationError)
  })

  it('rejects a negative startMs', () => {
    expect(() => recordSongPlayed({ ...validInput, startMs: -1 })).toThrow(ValidationError)
  })

  it('rejects a non-positive durationMs', () => {
    expect(() => recordSongPlayed({ ...validInput, durationMs: 0 })).toThrow(ValidationError)
  })
})

describe('stopPlayback', () => {
  it('builds a SongPlaybackStopped event', () => {
    expect(stopPlayback(3)).toEqual({ type: 'SongPlaybackStopped', payload: { round: 3 } })
  })

  it('rejects a non-positive round', () => {
    expect(() => stopPlayback(0)).toThrow(ValidationError)
  })
})

describe('toggleReveal', () => {
  it('builds a RevealToggled event', () => {
    expect(toggleReveal(true)).toEqual({ type: 'RevealToggled', payload: { revealed: true } })
    expect(toggleReveal(false)).toEqual({ type: 'RevealToggled', payload: { revealed: false } })
  })
})

describe('stopSession', () => {
  it('builds a SessionStopped event', () => {
    expect(stopSession(5, 'host-stop')).toEqual({
      type: 'SessionStopped',
      payload: { atRound: 5, reason: 'host-stop' },
    })
  })

  it('rejects a negative round', () => {
    expect(() => stopSession(-1, 'host-stop')).toThrow(ValidationError)
  })
})

describe('endSession', () => {
  it('builds a SessionEnded event', () => {
    expect(endSession()).toEqual({ type: 'SessionEnded', payload: {} })
  })
})

describe('loadTrackPool', () => {
  const tracks = [{ id: 'a', title: 'A', artist: 'X', durationMs: 180_000 }]

  it('builds a TrackPoolLoaded event with a copy of the tracks', () => {
    const event = loadTrackPool('fake', tracks)
    expect(event).toEqual({ type: 'TrackPoolLoaded', payload: { providerId: 'fake', tracks } })
    if (event.type === 'TrackPoolLoaded') expect(event.payload.tracks[0]).not.toBe(tracks[0])
  })

  it('rejects a missing provider id or an empty pool', () => {
    expect(() => loadTrackPool(' ', tracks)).toThrow(ValidationError)
    expect(() => loadTrackPool('fake', [])).toThrow(ValidationError)
  })

  it('builds an empty, hidden pool for playlists whose songs are unknown', () => {
    expect(loadTrackPool('fake', [], { hidden: true })).toEqual({
      type: 'TrackPoolLoaded',
      payload: { providerId: 'fake', tracks: [], hidden: true },
    })
  })
})

describe('replayClip', () => {
  it('builds a ClipReplayed event', () => {
    expect(
      replayClip({ round: 2, startMs: 1_000, durationMs: 8_000, mode: 'new-segment' }),
    ).toEqual({
      type: 'ClipReplayed',
      payload: { round: 2, startMs: 1_000, durationMs: 8_000, mode: 'new-segment' },
    })
  })

  it('validates round, offset and duration', () => {
    const valid = { round: 1, startMs: 0, durationMs: 8_000, mode: 'same' as const }
    expect(() => replayClip({ ...valid, round: 0 })).toThrow(ValidationError)
    expect(() => replayClip({ ...valid, startMs: -1 })).toThrow(ValidationError)
    expect(() => replayClip({ ...valid, durationMs: 0 })).toThrow(ValidationError)
  })
})
