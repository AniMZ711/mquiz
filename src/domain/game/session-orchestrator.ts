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
  /** Set when the playlist's songs are hidden: the provider picks them while playing. */
  private hiddenPlaylist: { id: string; playedTrackIds: Set<string> } | null = null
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
    this.hiddenPlaylist = null
  }

  /**
   * Draws songs straight from a playlist whose contents are hidden. `playedTrackIds`
   * restores the songs already used (after a reload) so they are not played twice.
   */
  setHiddenPlaylist(playlistId: string, playedTrackIds: readonly string[] = []): void {
    if (!this.provider.playRandomFromPlaylist) {
      throw new Error(`provider ${this.provider.id} cannot play hidden playlists`)
    }
    this.remainingTracks = []
    this.hiddenPlaylist = { id: playlistId, playedTrackIds: new Set(playedTrackIds) }
  }

  /** For a hidden playlist the size is unknown, so this stays true until the provider runs dry. */
  hasTracksRemaining(): boolean {
    return this.hiddenPlaylist !== null || this.remainingTracks.length > 0
  }

  async playNextRound(
    round: number,
    clipDurationMs: number,
    clipStart: ClipStart = 'random',
  ): Promise<void> {
    const chooseStartMs = (track: TrackSummary): number =>
      clipStart === 'beginning'
        ? 0
        : randomStartMs(track.durationMs, clipDurationMs, this.clipBufferMs, this.rng)

    if (this.hiddenPlaylist) {
      await this.playNextHiddenRound(round, clipDurationMs, chooseStartMs)
      return
    }

    const { track, rest } = pickNextTrack(this.remainingTracks, this.rng)
    this.remainingTracks = rest
    const startMs = chooseStartMs(track)

    await this.startClip(
      round,
      () => this.provider.playClip({ track, startMs, durationMs: clipDurationMs }),
      clipDurationMs,
      () =>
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

  private async playNextHiddenRound(
    round: number,
    clipDurationMs: number,
    chooseStartMs: (track: TrackSummary) => number,
  ): Promise<void> {
    const hidden = this.hiddenPlaylist!
    let result: { track: TrackSummary; startMs: number } | null = null
    await this.startClip(
      round,
      async () => {
        result = await this.provider.playRandomFromPlaylist!({
          playlistId: hidden.id,
          excludeTrackIds: [...hidden.playedTrackIds],
          chooseStartMs,
        })
        hidden.playedTrackIds.add(result.track.id)
      },
      clipDurationMs,
      () => {
        const { track, startMs } = result!
        return recordSongPlayed({
          round,
          trackId: track.id,
          title: track.title,
          artist: track.artist,
          startMs,
          durationMs: clipDurationMs,
          trackDurationMs: track.durationMs,
        })
      },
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
      () => this.provider.playClip({ track, startMs, durationMs: clipDurationMs }),
      clipDurationMs,
      () => replayClip({ round, startMs, durationMs: clipDurationMs, mode: 'same' }),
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
      () => this.provider.playClip({ track, startMs, durationMs: clipDurationMs }),
      clipDurationMs,
      () => replayClip({ round, startMs, durationMs: clipDurationMs, mode: 'new-segment' }),
    )
  }

  /** Starts playback, then emits the event (built only after playback succeeded) and arms auto-stop. */
  private async startClip(
    round: number,
    play: () => Promise<void>,
    clipDurationMs: number,
    startedEvent: () => GameEventInput,
  ): Promise<void> {
    if (this.activeTimeoutHandle !== null) {
      this.cancelTimeout(this.activeTimeoutHandle)
      this.activeTimeoutHandle = null
    }

    await play()

    this.activeRound = round
    this.emit(startedEvent())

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
