import type { MusicProvider, TrackSummary } from '../music-provider/MusicProvider'
import { recordSongPlayed, replayClip, stopPlayback } from './model/commands'
import type { GameEventInput } from './model/events'
import type { ClipStart } from './model/types'
import { otherStartMs, pickNextTrack, randomStartMs, type Rng } from './track-selection'

/** Opaque handle — real code gets a NodeJS/browser Timeout, tests can hand back anything. */
type TimeoutHandle = unknown

export interface GameSessionOrchestratorDeps {
  provider: MusicProvider
  emit: (input: GameEventInput) => void
  rng?: Rng
  clipBufferMs?: number
  scheduleTimeout?: (callback: () => void, ms: number) => TimeoutHandle
  cancelTimeout?: (handle: TimeoutHandle) => void
}

/**
 * The only piece that talks to a MusicProvider: drives one round at a time
 * (pick track -> random offset -> play -> auto-stop after clipDurationMs),
 * emitting domain events for the store to append to the session log.
 */
export class GameSessionOrchestrator {
  private readonly provider: MusicProvider
  private readonly emit: (input: GameEventInput) => void
  private readonly rng: Rng
  private readonly clipBufferMs: number
  private readonly scheduleTimeout: (callback: () => void, ms: number) => TimeoutHandle
  private readonly cancelTimeout: (handle: TimeoutHandle) => void

  private remainingTracks: TrackSummary[] = []
  private activeRound: number | null = null
  private activeTimeoutHandle: TimeoutHandle | null = null

  constructor(deps: GameSessionOrchestratorDeps) {
    this.provider = deps.provider
    this.emit = deps.emit
    this.rng = deps.rng ?? Math.random
    this.clipBufferMs = deps.clipBufferMs ?? 5000
    this.scheduleTimeout =
      deps.scheduleTimeout ?? ((callback, ms) => globalThis.setTimeout(callback, ms))
    this.cancelTimeout =
      deps.cancelTimeout ??
      ((handle) => globalThis.clearTimeout(handle as Parameters<typeof clearTimeout>[0]))
  }

  setTrackPool(tracks: readonly TrackSummary[]): void {
    this.remainingTracks = [...tracks]
  }

  hasTracksRemaining(): boolean {
    return this.remainingTracks.length > 0
  }

  async playNextRound(
    round: number,
    clipDurationMs: number,
    clipStart: ClipStart = 'random',
  ): Promise<void> {
    const { track, rest } = pickNextTrack(this.remainingTracks, this.rng)
    this.remainingTracks = rest

    const startMs =
      clipStart === 'beginning'
        ? 0
        : randomStartMs(track.durationMs, clipDurationMs, this.clipBufferMs, this.rng)

    await this.startClip(
      round,
      track,
      startMs,
      clipDurationMs,
      recordSongPlayed({
        round,
        trackId: track.id,
        title: track.title,
        artist: track.artist,
        startMs,
        durationMs: clipDurationMs,
      }),
    )
  }

  /** Plays the round's song again from exactly the same offset. */
  async replayClip(
    round: number,
    track: TrackSummary,
    startMs: number,
    clipDurationMs: number,
  ): Promise<void> {
    await this.startClip(
      round,
      track,
      startMs,
      clipDurationMs,
      replayClip({ round, startMs, durationMs: clipDurationMs, mode: 'same' }),
    )
  }

  /** Plays the round's song again from a different, random part of the track. */
  async playOtherSegment(
    round: number,
    track: TrackSummary,
    previousStartMs: number,
    clipDurationMs: number,
  ): Promise<void> {
    const startMs = otherStartMs(
      track.durationMs,
      clipDurationMs,
      previousStartMs,
      this.clipBufferMs,
      this.rng,
    )
    await this.startClip(
      round,
      track,
      startMs,
      clipDurationMs,
      replayClip({ round, startMs, durationMs: clipDurationMs, mode: 'new-segment' }),
    )
  }

  private async startClip(
    round: number,
    track: TrackSummary,
    startMs: number,
    clipDurationMs: number,
    startedEvent: GameEventInput,
  ): Promise<void> {
    if (this.activeTimeoutHandle !== null) {
      this.cancelTimeout(this.activeTimeoutHandle)
      this.activeTimeoutHandle = null
    }

    await this.provider.playClip({ track, startMs, durationMs: clipDurationMs })

    this.activeRound = round
    this.emit(startedEvent)

    this.activeTimeoutHandle = this.scheduleTimeout(() => {
      this.activeTimeoutHandle = null
      this.activeRound = null
      void this.provider.stop()
      this.emit(stopPlayback(round))
    }, clipDurationMs)
  }

  /** Stops the currently playing clip early (host pressed Stop & Reveal mid-clip). */
  async stopCurrentClip(): Promise<void> {
    if (this.activeTimeoutHandle !== null) {
      this.cancelTimeout(this.activeTimeoutHandle)
      this.activeTimeoutHandle = null
    }
    const round = this.activeRound
    this.activeRound = null
    await this.provider.stop()
    if (round !== null) {
      this.emit(stopPlayback(round))
    }
  }
}
