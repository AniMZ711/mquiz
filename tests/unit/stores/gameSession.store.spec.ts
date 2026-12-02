import { beforeEach, describe, expect, it, vi } from 'vitest'
import { nextTick } from 'vue'
import { createPinia, setActivePinia } from 'pinia'
import { useGameSessionStore } from '@/stores/gameSession.store'
import type {
  MusicProvider,
  PlaylistSummary,
  TrackSummary,
} from '@/domain/music-provider/MusicProvider'

function track(id: string, durationMs = 180_000): TrackSummary {
  return { id, title: `Title ${id}`, artist: `Artist ${id}`, durationMs }
}

function fakeMusicProvider(): MusicProvider {
  return {
    id: 'fake',
    authenticate: vi.fn().mockResolvedValue(undefined),
    isAuthenticated: vi.fn().mockReturnValue(true),
    loadPlaylist: vi.fn(),
    playClip: vi.fn().mockResolvedValue(undefined),
    stop: vi.fn().mockResolvedValue(undefined),
    dispose: vi.fn(),
    on: vi.fn(),
    off: vi.fn(),
  }
}

function playlist(trackCount: number): PlaylistSummary {
  return {
    id: 'p1',
    name: 'Party Mix',
    tracks: Array.from({ length: trackCount }, (_, i) => track(`t${i}`)),
  }
}

beforeEach(() => {
  window.localStorage.clear()
  setActivePinia(createPinia())
})

describe('gameSession store', () => {
  it('starts empty with no active session', () => {
    const store = useGameSessionStore()
    expect(store.isSessionActive).toBe(false)
    expect(store.events).toEqual([])
  })

  it('startSession appends SessionStarted and loads the track pool into the orchestrator', () => {
    const store = useGameSessionStore()
    store.configureProvider(fakeMusicProvider())

    store.startSession({
      playlist: playlist(5),
      difficulty: 'medium',
      totalRounds: 3,
      revealTiming: 'anytime',
    })

    expect(store.isSessionActive).toBe(true)
    expect(store.state.config).toEqual({
      playlistId: 'p1',
      playlistName: 'Party Mix',
      difficulty: 'medium',
      totalRounds: 3,
      revealTiming: 'anytime',
    })
  })

  it('disposes the previous provider when a new one is configured', () => {
    const store = useGameSessionStore()
    const first = fakeMusicProvider()
    const second = fakeMusicProvider()

    store.configureProvider(first)
    store.configureProvider(second)
    store.configureProvider(second)

    expect(first.dispose).toHaveBeenCalledTimes(1)
    expect(second.dispose).not.toHaveBeenCalled()
  })

  it('throws a clear error if startSession is called before configureProvider', () => {
    const store = useGameSessionStore()
    expect(() =>
      store.startSession({
        playlist: playlist(5),
        difficulty: 'medium',
        totalRounds: 3,
        revealTiming: 'anytime',
      }),
    ).toThrow(/configureProvider/)
  })

  it('playNextRound asks the provider to play a clip and records a SongPlayed event', async () => {
    const provider = fakeMusicProvider()
    const store = useGameSessionStore()
    store.configureProvider(provider)
    store.startSession({
      playlist: playlist(5),
      difficulty: 'hard',
      totalRounds: 3,
      revealTiming: 'anytime',
    })

    await store.playNextRound()

    expect(provider.playClip).toHaveBeenCalledTimes(1)
    expect(store.currentRound).toBe(1)
    expect(store.visiblePlayedSongs).toEqual([{ round: 1, title: null, artist: null }])
  })

  it('stopAndReveal reveals titles and hideAndContinue hides them again', async () => {
    const provider = fakeMusicProvider()
    const store = useGameSessionStore()
    store.configureProvider(provider)
    store.startSession({
      playlist: playlist(5),
      difficulty: 'hard',
      totalRounds: 3,
      revealTiming: 'anytime',
    })
    await store.playNextRound()

    await store.stopAndReveal()
    expect(store.isRevealed).toBe(true)
    expect(store.visiblePlayedSongs[0].title).not.toBeNull()

    store.hideAndContinue()
    expect(store.isRevealed).toBe(false)
    expect(store.visiblePlayedSongs[0].title).toBeNull()
  })

  it('endSession marks the session stopped and ended', async () => {
    const provider = fakeMusicProvider()
    const store = useGameSessionStore()
    store.configureProvider(provider)
    store.startSession({
      playlist: playlist(5),
      difficulty: 'hard',
      totalRounds: 1,
      revealTiming: 'anytime',
    })
    await store.playNextRound()

    store.endSession('rounds-exhausted')

    expect(store.state.status).toBe('ended')
    expect(store.state.stopReason).toBe('rounds-exhausted')
    expect(store.isComplete).toBe(true)
  })

  it('reset clears the log back to an empty, idle session', async () => {
    const provider = fakeMusicProvider()
    const store = useGameSessionStore()
    store.configureProvider(provider)
    store.startSession({
      playlist: playlist(5),
      difficulty: 'hard',
      totalRounds: 1,
      revealTiming: 'anytime',
    })
    await store.playNextRound()

    store.reset()

    expect(store.events).toEqual([])
    expect(store.isSessionActive).toBe(false)
  })

  describe('end-only reveal timing', () => {
    it('canRevealNow is false until all rounds are played, then true', async () => {
      const provider = fakeMusicProvider()
      const store = useGameSessionStore()
      store.configureProvider(provider)
      store.startSession({
        playlist: playlist(5),
        difficulty: 'hard',
        totalRounds: 2,
        revealTiming: 'end-only',
      })

      expect(store.canRevealNow).toBe(false)
      await store.playNextRound()
      expect(store.canRevealNow).toBe(false)

      await store.playNextRound()
      expect(store.canRevealNow).toBe(true)
    })

    it('stopAndReveal rejects an early reveal attempt', async () => {
      const provider = fakeMusicProvider()
      const store = useGameSessionStore()
      store.configureProvider(provider)
      store.startSession({
        playlist: playlist(5),
        difficulty: 'hard',
        totalRounds: 2,
        revealTiming: 'end-only',
      })
      await store.playNextRound()

      await expect(store.stopAndReveal()).rejects.toThrow()
      expect(store.isRevealed).toBe(false)
    })

    it('endSession auto-reveals even though nothing was revealed yet', async () => {
      const provider = fakeMusicProvider()
      const store = useGameSessionStore()
      store.configureProvider(provider)
      store.startSession({
        playlist: playlist(5),
        difficulty: 'hard',
        totalRounds: 1,
        revealTiming: 'end-only',
      })
      await store.playNextRound()
      expect(store.isRevealed).toBe(false)

      store.endSession('rounds-exhausted')

      expect(store.isRevealed).toBe(true)
      expect(store.visiblePlayedSongs[0].title).not.toBeNull()
    })
  })

  describe('replay & other part', () => {
    function startedStore(provider = fakeMusicProvider()) {
      const store = useGameSessionStore()
      store.configureProvider(provider)
      store.startSession({
        playlist: playlist(5),
        difficulty: 'hard',
        totalRounds: 3,
        revealTiming: 'anytime',
      })
      return store
    }

    it('rejects a replay before any clip finished', async () => {
      const store = startedStore()
      await expect(store.replayClip()).rejects.toThrow()
      await store.playNextRound()
      expect(store.canReplay).toBe(false) // clip still playing
    })

    it('replays the current track without adding a round', async () => {
      const provider = fakeMusicProvider()
      const store = startedStore(provider)
      await store.playNextRound()
      await store.stopClip()
      expect(store.canReplay).toBe(true)

      const firstRequest = vi.mocked(provider.playClip).mock.calls[0][0]
      await store.replayClip()

      expect(provider.playClip).toHaveBeenLastCalledWith(firstRequest)
      expect(store.currentRound).toBe(1)
      expect(store.isClipPlaying).toBe(true)
    })

    it('plays another part of the same track', async () => {
      const provider = fakeMusicProvider()
      const store = startedStore(provider)
      await store.playNextRound()
      await store.stopClip()
      const first = vi.mocked(provider.playClip).mock.calls[0][0]

      await store.playOtherSegment()

      const second = vi.mocked(provider.playClip).mock.calls[1][0]
      expect(second.track).toEqual(first.track)
      expect(Math.abs(second.startMs - first.startMs)).toBeGreaterThanOrEqual(4_000)
      expect(store.currentRound).toBe(1)
    })
  })

  describe('restoring after a reload', () => {
    it('keeps the log in storage and resumes with the remaining tracks', async () => {
      const store = useGameSessionStore()
      store.configureProvider(fakeMusicProvider())
      store.startSession({
        playlist: playlist(3),
        difficulty: 'hard',
        totalRounds: 3,
        revealTiming: 'anytime',
      })
      await store.playNextRound()
      const firstTrack = store.state.playedSongs[0].trackId
      await nextTick() // flush the localStorage watcher

      // simulate a page reload: fresh pinia, same localStorage
      setActivePinia(createPinia())
      const restored = useGameSessionStore()
      expect(restored.isSessionActive).toBe(true)
      expect(restored.hasProvider).toBe(false)

      const provider = fakeMusicProvider()
      restored.restoreProvider(provider)

      // the clip that was playing during the "reload" is closed out
      expect(restored.isClipPlaying).toBe(false)
      expect(provider.authenticate).not.toHaveBeenCalled()

      await restored.replayClip()
      expect(provider.authenticate).toHaveBeenCalledTimes(1)
      expect(vi.mocked(provider.playClip).mock.calls[0][0].track.id).toBe(firstTrack)
      await restored.stopClip()

      await restored.playNextRound()
      await restored.stopClip()
      await restored.playNextRound()
      const played = restored.state.playedSongs.map((song) => song.trackId)
      expect(new Set(played).size).toBe(3)
      expect(provider.authenticate).toHaveBeenCalledTimes(1)
    })

    it('refuses a provider that does not match the session', () => {
      const store = useGameSessionStore()
      store.configureProvider(fakeMusicProvider())
      store.startSession({
        playlist: playlist(3),
        difficulty: 'hard',
        totalRounds: 3,
        revealTiming: 'anytime',
      })
      expect(() => store.restoreProvider({ ...fakeMusicProvider(), id: 'spotify' })).toThrow()
    })
  })
})
