import { computed, shallowRef } from 'vue'
import { defineStore } from 'pinia'
import { useLocalStorageRef } from '@/composables/useLocalStorageRef'
import { DIFFICULTY_CLIP_DURATION_MS } from '@/domain/settings/difficulty'
import * as commands from '@/domain/game/model/commands'
import {
  defaultEventStamper,
  stampEvent,
  type GameEvent,
  type GameEventInput,
} from '@/domain/game/model/events'
import * as selectors from '@/domain/game/model/selectors'
import type { Difficulty, RevealTiming, SessionStopReason } from '@/domain/game/model/types'
import { GameSessionOrchestrator } from '@/domain/game/session-orchestrator'
import type { MusicProvider, PlaylistSummary } from '@/domain/music-provider/MusicProvider'

const STORAGE_KEY = 'mquiz.gameSession.v1'
const SCHEMA_VERSION = 1

interface PersistedLog {
  schemaVersion: number
  events: GameEvent[]
}

const emptyLog = (): PersistedLog => ({ schemaVersion: SCHEMA_VERSION, events: [] })

function deserializeLog(raw: string): PersistedLog {
  const parsed = JSON.parse(raw) as PersistedLog
  if (parsed.schemaVersion !== SCHEMA_VERSION || !Array.isArray(parsed.events)) {
    return emptyLog()
  }
  return parsed
}

export interface StartSessionOptions {
  playlist: PlaylistSummary
  difficulty: Difficulty
  totalRounds: number
  revealTiming: RevealTiming
}

export const useGameSessionStore = defineStore('gameSession', () => {
  const log = useLocalStorageRef<PersistedLog>(STORAGE_KEY, emptyLog(), {
    deserialize: deserializeLog,
  })
  const orchestrator = shallowRef<GameSessionOrchestrator | null>(null)

  function append(input: GameEventInput): GameEvent {
    const event = stampEvent(input, defaultEventStamper)
    log.value = { ...log.value, events: [...log.value.events, event] }
    return event
  }

  /** Must be called once a MusicProvider (Demo or Spotify) has been chosen, before startSession. */
  function configureProvider(provider: MusicProvider): void {
    orchestrator.value = new GameSessionOrchestrator({ provider, emit: append })
  }

  function requireOrchestrator(): GameSessionOrchestrator {
    if (!orchestrator.value) {
      throw new Error('configureProvider() must be called before starting a session')
    }
    return orchestrator.value
  }

  function startSession(options: StartSessionOptions): void {
    const event = commands.startSession({
      playlistId: options.playlist.id,
      playlistName: options.playlist.name,
      difficulty: options.difficulty,
      totalRounds: options.totalRounds,
      availableTrackCount: options.playlist.tracks.length,
      revealTiming: options.revealTiming,
    })
    log.value = emptyLog()
    append(event)
    requireOrchestrator().setTrackPool(options.playlist.tracks)
  }

  async function playNextRound(): Promise<void> {
    const current = state.value
    if (!current.config) throw new Error('no active session')
    const clipDurationMs = DIFFICULTY_CLIP_DURATION_MS[current.config.difficulty]
    await requireOrchestrator().playNextRound(current.playedSongs.length + 1, clipDurationMs)
  }

  async function stopAndReveal(): Promise<void> {
    if (!canRevealNow.value) {
      throw new Error('In diesem Modus wird erst nach der letzten Runde aufgedeckt')
    }
    await requireOrchestrator().stopCurrentClip()
    append(commands.toggleReveal(true))
  }

  function hideAndContinue(): void {
    append(commands.toggleReveal(false))
  }

  /** Ending always reveals first — the summary screen must always show real titles. */
  function endSession(reason: SessionStopReason): void {
    if (!isRevealed.value) {
      append(commands.toggleReveal(true))
    }
    append(commands.stopSession(currentRound.value, reason))
    append(commands.endSession())
  }

  function reset(): void {
    log.value = emptyLog()
  }

  const events = computed(() => log.value.events)
  const state = computed(() => selectors.getState(events.value))
  const visiblePlayedSongs = computed(() => selectors.visiblePlayedSongs(events.value))
  const isRevealed = computed(() => selectors.isRevealed(events.value))
  const currentRound = computed(() => selectors.currentRound(events.value))
  const isSessionActive = computed(() => selectors.isSessionActive(events.value))
  const isComplete = computed(() => selectors.isComplete(events.value))
  const isClipPlaying = computed(() => selectors.isClipPlaying(events.value))
  const canRevealNow = computed(() => selectors.canRevealNow(events.value))

  return {
    events,
    state,
    visiblePlayedSongs,
    isRevealed,
    currentRound,
    isSessionActive,
    isComplete,
    isClipPlaying,
    canRevealNow,
    configureProvider,
    startSession,
    playNextRound,
    stopAndReveal,
    hideAndContinue,
    endSession,
    reset,
  }
})
