import { DEFAULT_CLIP_START } from '../../settings/clipStart'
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
    providerId: null,
    trackPool: [],
    trackPoolHidden: false,
  }
}

export function reduce(state: GameSessionState, event: GameEvent): GameSessionState {
  switch (event.type) {
    case 'SessionStarted':
      return {
        ...initialState(),
        status: 'active',
        // Sessions logged before the setting existed always used random starts.
        config: { ...event.payload, clipStart: event.payload.clipStart ?? DEFAULT_CLIP_START },
      }

    case 'TrackPoolLoaded':
      return {
        ...state,
        providerId: event.payload.providerId,
        trackPool: event.payload.tracks.map((track) => ({ ...track })),
        trackPoolHidden: event.payload.hidden === true,
      }

    case 'SongPlayed':
      return { ...state, playedSongs: [...state.playedSongs, { ...event.payload }] }

    case 'ClipReplayed':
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
