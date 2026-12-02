import { rebuild } from './aggregate'
import type { GameEvent } from './events'
import type { TrackSummary } from '../../music-provider/MusicProvider'
import type { CurrentClip, GameSessionState, PlayedSongRecord, VisiblePlayedSong } from './types'

export function getState(events: readonly GameEvent[]): GameSessionState {
  return rebuild(events)
}

export function playedSongs(events: readonly GameEvent[]): PlayedSongRecord[] {
  return getState(events).playedSongs
}

export function isRevealed(events: readonly GameEvent[]): boolean {
  return getState(events).revealed
}

/**
 * The hide-until-revealed UX falls out of folding the log: titles are only
 * substituted in when the last RevealToggled event set revealed=true.
 */
export function visiblePlayedSongs(events: readonly GameEvent[]): VisiblePlayedSong[] {
  const state = getState(events)
  return state.playedSongs.map((song) => ({
    round: song.round,
    title: state.revealed ? song.title : null,
    artist: state.revealed ? song.artist : null,
  }))
}

export function currentRound(events: readonly GameEvent[]): number {
  return playedSongs(events).length
}

export function isSessionActive(events: readonly GameEvent[]): boolean {
  return getState(events).status === 'active'
}

export function isComplete(events: readonly GameEvent[]): boolean {
  const state = getState(events)
  return state.config !== null && state.playedSongs.length >= state.config.totalRounds
}

/**
 * True while a clip (first play or replay) has been started but its auto/manual
 * stop hasn't been recorded yet.
 */
export function isClipPlaying(events: readonly GameEvent[]): boolean {
  let playingRound: number | null = null
  for (const event of events) {
    if (event.type === 'SongPlayed' || event.type === 'ClipReplayed')
      playingRound = event.payload.round
    if (event.type === 'SongPlaybackStopped' && event.payload.round === playingRound)
      playingRound = null
  }
  return playingRound !== null
}

/** The most recently started clip of the current round, or null before the first round. */
export function currentClip(events: readonly GameEvent[]): CurrentClip | null {
  let clip: CurrentClip | null = null
  for (const event of events) {
    if (event.type === 'SessionStarted') clip = null
    if (event.type === 'SongPlayed') {
      clip = {
        round: event.payload.round,
        trackId: event.payload.trackId,
        startMs: event.payload.startMs,
        durationMs: event.payload.durationMs,
        eventId: event.id,
      }
    }
    if (event.type === 'ClipReplayed' && clip && clip.round === event.payload.round) {
      clip = {
        ...clip,
        startMs: event.payload.startMs,
        durationMs: event.payload.durationMs,
        eventId: event.id,
      }
    }
  }
  return clip
}

/** How often each round's song was replayed (same part or another part). */
export function replayCount(events: readonly GameEvent[], round: number): number {
  return events.filter((event) => event.type === 'ClipReplayed' && event.payload.round === round)
    .length
}

/** The pool tracks not yet played this session — what a restored orchestrator draws from. */
export function remainingTracks(events: readonly GameEvent[]): TrackSummary[] {
  const state = getState(events)
  const played = new Set(state.playedSongs.map((song) => song.trackId))
  return state.trackPool.filter((track) => !played.has(track.id))
}

/** Replay/other-part is offered once a round's clip has finished and the list is hidden. */
export function canReplay(events: readonly GameEvent[]): boolean {
  const state = getState(events)
  return (
    state.status === 'active' &&
    state.playedSongs.length > 0 &&
    !state.revealed &&
    !isClipPlaying(events)
  )
}

/**
 * In 'end-only' mode the list stays hidden for the whole session — players hand
 * their paper to the referee whenever they're ready, but checking only happens
 * once the full song pool has been played, so reveals before that are refused.
 */
export function canRevealNow(events: readonly GameEvent[]): boolean {
  const state = getState(events)
  if (!state.config) return false
  return state.config.revealTiming === 'anytime' || isComplete(events)
}
