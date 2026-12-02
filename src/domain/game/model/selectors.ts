import { rebuild } from './aggregate'
import type { GameEvent } from './events'
import type { GameSessionState, PlayedSongRecord, VisiblePlayedSong } from './types'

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

/** True while a round's clip has been started but its auto/manual stop hasn't been recorded yet. */
export function isClipPlaying(events: readonly GameEvent[]): boolean {
  let playingRound: number | null = null
  for (const event of events) {
    if (event.type === 'SongPlayed') playingRound = event.payload.round
    if (event.type === 'SongPlaybackStopped' && event.payload.round === playingRound)
      playingRound = null
  }
  return playingRound !== null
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
