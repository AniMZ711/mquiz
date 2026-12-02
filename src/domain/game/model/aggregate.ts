import type { GameEvent } from './events'
import type { GameSessionState } from './types'

export function initialState(): GameSessionState {
  return {
    status: 'idle',
    config: null,
    playedSongs: [],
    revealed: false,
    stoppedAtRound: null,
    stopReason: null,
  }
}

export function reduce(state: GameSessionState, event: GameEvent): GameSessionState {
  switch (event.type) {
    case 'SessionStarted':
      return { ...initialState(), status: 'active', config: { ...event.payload } }

    case 'SongPlayed':
      return { ...state, playedSongs: [...state.playedSongs, { ...event.payload }] }

    case 'SongPlaybackStopped':
      return state

    case 'RevealToggled':
      return { ...state, revealed: event.payload.revealed }

    case 'SessionStopped':
      return {
        ...state,
        status: 'stopped',
        stoppedAtRound: event.payload.atRound,
        stopReason: event.payload.reason,
      }

    case 'SessionEnded':
      return { ...state, status: 'ended' }
  }
}

export function rebuild(events: readonly GameEvent[]): GameSessionState {
  return events.reduce(reduce, initialState())
}
