import { computed, ref, shallowRef } from 'vue'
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
import type {
  ClipStart,
  Difficulty,
  PlayedSongRecord,
  RevealTiming,
  SessionStopReason,
} from '@/domain/game/model/types'
import { GameSessionOrchestrator } from '@/domain/game/session-orchestrator'
import type {
  MusicProvider,
  PlaylistSummary,
  TrackSummary,
} from '@/domain/music-provider/MusicProvider'

const STORAGE_KEY = 'mquiz.gameSession.v1'
/** v2: sessions log their track pool (TrackPoolLoaded) so they survive a page reload. */
const SCHEMA_VERSION = 2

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
  /** Defaults to 'random'. */
  clipStart?: ClipStart
}

export const useGameSessionStore = defineStore('gameSession', () => {
  const log = useLocalStorageRef<PersistedLog>(STORAGE_KEY, emptyLog(), {
    deserialize: deserializeLog,
  })
  const orchestrator = shallowRef<GameSessionOrchestrator | null>(null)
  const provider = shallowRef<MusicProvider | null>(null)
  /** False after a reload until the provider has been (re)connected inside a user gesture. */
  const providerReady = ref(false)
  /** Round whose clip is being replayed from the summary screen (not part of the game log). */
  const summaryPlayingRound = ref<number | null>(null)
  let summaryStopHandle: ReturnType<typeof setTimeout> | null = null
  /** Bumped on every summary play/stop so a slow, superseded play request can't win. */
  let summaryPlayToken = 0

  function append(input: GameEventInput): GameEvent {
    const event = stampEvent(input, defaultEventStamper)
    log.value = { ...log.value, events: [...log.value.events, event] }
    return event
  }

  /** Must be called once a MusicProvider (Demo or Spotify) has been chosen, before startSession. */
  function configureProvider(musicProvider: MusicProvider): void {
    // Release the previous provider's connection (e.g. its Spotify player device) so old
    // players don't keep running and racing the new one for token refreshes.
    if (provider.value && provider.value !== musicProvider) {
      try {
        provider.value.dispose()
      } catch {
        // A failing teardown must never block starting the next game.
      }
    }
    provider.value = musicProvider
    providerReady.value = true
    orchestrator.value = new GameSessionOrchestrator({ provider: musicProvider, emit: append })
  }

  /**
   * Re-attaches a freshly created provider to a session restored from storage
   * (page reload). The provider is only connected on the next playback action,
   * because e.g. Spotify's player must be activated inside a user gesture.
   */
  function restoreProvider(musicProvider: MusicProvider): void {
    if (!isSessionActive.value) throw new Error('no active session to restore')
    if (state.value.providerId !== null && state.value.providerId !== musicProvider.id) {
      throw new Error(`session was started with ${state.value.providerId}, got ${musicProvider.id}`)
    }
    configureProvider(musicProvider)
    providerReady.value = false
    if (state.value.trackPoolHidden) {
      requireOrchestrator().setHiddenPlaylist(
        state.value.config!.playlistId,
        state.value.playedSongs.map((song) => song.trackId),
      )
    } else {
      requireOrchestrator().setTrackPool(selectors.remainingTracks(events.value))
    }
    // A clip that was playing when the page unloaded has no auto-stop timer anymore.
    if (isClipPlaying.value) {
      append(commands.stopPlayback(currentRound.value))
    }
  }

  /**
   * Attaches a provider to a finished game restored from storage (page reload on the
   * summary screen), so songs can be replayed there. Connects lazily on first play.
   */
  function attachProviderForSummary(musicProvider: MusicProvider): void {
    if (state.value.status !== 'ended') throw new Error('no finished session to attach to')
    if (state.value.providerId !== null && state.value.providerId !== musicProvider.id) {
      throw new Error(`session was started with ${state.value.providerId}, got ${musicProvider.id}`)
    }
    if (provider.value && provider.value !== musicProvider) provider.value.dispose()
    provider.value = musicProvider
    providerReady.value = false
  }

  function clearSummaryStopTimer(): void {
    if (summaryStopHandle !== null) {
      clearTimeout(summaryStopHandle)
      summaryStopHandle = null
    }
  }

  /**
   * Replays one round's clip (same offset and length as in the game) from the summary.
   * Must be called from a click handler: Spotify's player needs a user gesture to connect.
   */
  async function playSummarySong(round: number): Promise<void> {
    if (state.value.status !== 'ended') throw new Error('the game is not finished yet')
    const song = state.value.playedSongs.find((played) => played.round === round)
    if (!song) throw new Error(`no song played in round ${round}`)
    const track = trackForPlayedSong(song)

    const token = ++summaryPlayToken
    clearSummaryStopTimer()
    summaryPlayingRound.value = round
    try {
      await ensureProviderReady()
      await provider.value!.playClip({
        track,
        startMs: song.startMs,
        durationMs: song.durationMs,
      })
    } catch (error) {
      if (token === summaryPlayToken) summaryPlayingRound.value = null
      throw error
    }
    if (token !== summaryPlayToken) return // another song was clicked meanwhile

    summaryStopHandle = setTimeout(() => {
      summaryStopHandle = null
      if (token !== summaryPlayToken) return
      summaryPlayingRound.value = null
      void provider.value?.stop().catch(() => undefined)
    }, song.durationMs)
  }

  /** Stops a summary replay. Never throws: used on navigation and restart. */
  async function stopSummarySong(): Promise<void> {
    summaryPlayToken += 1
    clearSummaryStopTimer()
    const wasPlaying = summaryPlayingRound.value !== null
    summaryPlayingRound.value = null
    if (wasPlaying && providerReady.value) {
      await provider.value?.stop().catch(() => undefined)
    }
  }

  async function ensureProviderReady(): Promise<void> {
    if (providerReady.value) return
    if (!provider.value) throw new Error('configureProvider() must be called first')
    await provider.value.authenticate()
    providerReady.value = true
  }

  function clipDurationMs(): number {
    const config = state.value.config
    if (!config) throw new Error('no active session')
    return DIFFICULTY_CLIP_DURATION_MS[config.difficulty]
  }

  /** The pool entry for a played song, or (hidden playlists) one rebuilt from the play record. */
  function trackForPlayedSong(song: PlayedSongRecord): TrackSummary {
    return (
      state.value.trackPool.find((candidate) => candidate.id === song.trackId) ?? {
        id: song.trackId,
        title: song.title,
        artist: song.artist,
        durationMs: song.trackDurationMs ?? song.startMs + song.durationMs,
      }
    )
  }

  function currentTrack(): { track: TrackSummary; startMs: number; round: number } {
    const clip = currentClip.value
    if (!clip) throw new Error('no clip played yet')
    const song = state.value.playedSongs.find((played) => played.round === clip.round)
    if (!song) throw new Error(`no song played in round ${clip.round}`)
    return { track: trackForPlayedSong(song), startMs: clip.startMs, round: clip.round }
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
      availableTrackCount: options.playlist.tracksHidden ? null : options.playlist.tracks.length,
      revealTiming: options.revealTiming,
      clipStart: options.clipStart,
    })
    const orchestratorInstance = requireOrchestrator()
    const hidden = options.playlist.tracksHidden === true
    const poolEvent = commands.loadTrackPool(provider.value?.id ?? '', options.playlist.tracks, {
      hidden,
    })
    if (hidden) {
      orchestratorInstance.setHiddenPlaylist(options.playlist.id)
    } else {
      orchestratorInstance.setTrackPool(options.playlist.tracks)
    }
    log.value = emptyLog()
    append(event)
    append(poolEvent)
  }

  async function playNextRound(): Promise<void> {
    const duration = clipDurationMs()
    await ensureProviderReady()
    await requireOrchestrator().playNextRound(
      state.value.playedSongs.length + 1,
      duration,
      state.value.config?.clipStart,
    )
  }

  /** Plays the current round's song again from the same spot. */
  async function replayClip(): Promise<void> {
    if (!canReplay.value) throw new Error('nothing to replay right now')
    const { track, startMs, round } = currentTrack()
    const duration = clipDurationMs()
    await ensureProviderReady()
    await requireOrchestrator().replayClip(round, track, startMs, duration)
  }

  /** Plays the current round's song again from a different part of the track. */
  async function playOtherSegment(): Promise<void> {
    if (!canReplay.value) throw new Error('nothing to replay right now')
    const { track, startMs, round } = currentTrack()
    const duration = clipDurationMs()
    await ensureProviderReady()
    await requireOrchestrator().playOtherSegment(round, track, startMs, duration)
  }

  /** Stops whatever clip is playing (e.g. before ending the game). No-op without a provider. */
  async function stopClip(): Promise<void> {
    if (!orchestrator.value || !providerReady.value) return
    await orchestrator.value.stopCurrentClip()
  }

  async function stopAndReveal(): Promise<void> {
    if (!canRevealNow.value) {
      throw new Error('In diesem Modus wird erst nach der letzten Runde aufgedeckt')
    }
    if (providerReady.value) {
      await requireOrchestrator().stopCurrentClip()
    }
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
    void stopSummarySong()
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
  const canReplay = computed(() => selectors.canReplay(events.value))
  const currentClip = computed(() => selectors.currentClip(events.value))
  const hasProvider = computed(() => orchestrator.value !== null)
  const hasAnyProvider = computed(() => provider.value !== null)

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
    canReplay,
    currentClip,
    hasProvider,
    hasAnyProvider,
    summaryPlayingRound,
    configureProvider,
    attachProviderForSummary,
    playSummarySong,
    stopSummarySong,
    restoreProvider,
    startSession,
    playNextRound,
    replayClip,
    playOtherSegment,
    stopClip,
    stopAndReveal,
    hideAndContinue,
    endSession,
    reset,
  }
})
