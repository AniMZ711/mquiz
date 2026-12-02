import { describe, expect, it, vi } from 'vitest'
import { GameSessionOrchestrator } from '@/domain/game/session-orchestrator'
import type { MusicProvider, TrackSummary } from '@/domain/music-provider/MusicProvider'
import type { GameEventInput } from '@/domain/game/model/events'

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

/** A manually-driven fake scheduler so tests control exactly when the auto-stop timer fires. */
function fakeScheduler() {
  let nextHandle = 0
  const pending = new Map<number, () => void>()
  return {
    scheduleTimeout: vi.fn((callback: () => void) => {
      nextHandle += 1
      pending.set(nextHandle, callback)
      return nextHandle
    }),
    cancelTimeout: vi.fn((handle: unknown) => {
      pending.delete(handle as number)
    }),
    fire(handle: number) {
      pending.get(handle)?.()
    },
  }
}

describe('GameSessionOrchestrator', () => {
  it('reports no tracks remaining until a pool is set', () => {
    const orchestrator = new GameSessionOrchestrator({
      provider: fakeMusicProvider(),
      emit: vi.fn(),
    })
    expect(orchestrator.hasTracksRemaining()).toBe(false)

    orchestrator.setTrackPool([track('a')])
    expect(orchestrator.hasTracksRemaining()).toBe(true)
  })

  it('plays a clip at a random offset and emits SongPlayed', async () => {
    const provider = fakeMusicProvider()
    const emitted: GameEventInput[] = []
    const scheduler = fakeScheduler()
    const orchestrator = new GameSessionOrchestrator({
      provider,
      emit: (input) => emitted.push(input),
      rng: () => 0, // picks index 0, and offset 0
      ...scheduler,
    })
    orchestrator.setTrackPool([track('a', 180_000)])

    await orchestrator.playNextRound(1, 8_000)

    expect(provider.playClip).toHaveBeenCalledWith({
      track: track('a', 180_000),
      startMs: 0,
      durationMs: 8_000,
    })
    expect(emitted).toEqual([
      {
        type: 'SongPlayed',
        payload: {
          round: 1,
          trackId: 'a',
          title: 'Title a',
          artist: 'Artist a',
          startMs: 0,
          durationMs: 8_000,
        },
      },
    ])
    expect(orchestrator.hasTracksRemaining()).toBe(false)
  })

  it('starts at a random offset by default and at 0 for clipStart "beginning"', async () => {
    const provider = fakeMusicProvider()
    const orchestrator = new GameSessionOrchestrator({
      provider,
      emit: vi.fn(),
      rng: () => 0.5,
      ...fakeScheduler(),
    })
    orchestrator.setTrackPool([track('a', 180_000), track('b', 180_000)])

    await orchestrator.playNextRound(1, 8_000)
    await orchestrator.playNextRound(2, 8_000, 'beginning')

    const [randomCall, beginningCall] = vi.mocked(provider.playClip).mock.calls
    expect(randomCall[0].startMs).toBeGreaterThan(0)
    expect(beginningCall[0].startMs).toBe(0)
  })

  it('removes the played track from the pool so it cannot repeat', async () => {
    const provider = fakeMusicProvider()
    const scheduler = fakeScheduler()
    const orchestrator = new GameSessionOrchestrator({
      provider,
      emit: vi.fn(),
      rng: () => 0,
      ...scheduler,
    })
    orchestrator.setTrackPool([track('a'), track('b')])

    await orchestrator.playNextRound(1, 8_000)

    expect(provider.playClip).toHaveBeenCalledWith(expect.objectContaining({ track: track('a') }))
    expect(orchestrator.hasTracksRemaining()).toBe(true) // 'b' is still left
  })

  it('auto-stops the clip after clipDurationMs and emits SongPlaybackStopped', async () => {
    const provider = fakeMusicProvider()
    const emitted: GameEventInput[] = []
    const scheduler = fakeScheduler()
    const orchestrator = new GameSessionOrchestrator({
      provider,
      emit: (input) => emitted.push(input),
      rng: () => 0,
      ...scheduler,
    })
    orchestrator.setTrackPool([track('a')])

    await orchestrator.playNextRound(1, 8_000)
    expect(scheduler.scheduleTimeout).toHaveBeenCalledWith(expect.any(Function), 8_000)

    scheduler.fire(1)

    expect(provider.stop).toHaveBeenCalledTimes(1)
    expect(emitted).toContainEqual({ type: 'SongPlaybackStopped', payload: { round: 1 } })
  })

  it('stopCurrentClip cancels the pending auto-stop timer and stops playback once', async () => {
    const provider = fakeMusicProvider()
    const emitted: GameEventInput[] = []
    const scheduler = fakeScheduler()
    const orchestrator = new GameSessionOrchestrator({
      provider,
      emit: (input) => emitted.push(input),
      rng: () => 0,
      ...scheduler,
    })
    orchestrator.setTrackPool([track('a')])
    await orchestrator.playNextRound(1, 8_000)

    await orchestrator.stopCurrentClip()

    expect(scheduler.cancelTimeout).toHaveBeenCalledWith(1)
    expect(provider.stop).toHaveBeenCalledTimes(1)
    expect(emitted).toContainEqual({ type: 'SongPlaybackStopped', payload: { round: 1 } })

    // firing the (cancelled) timer afterwards must not stop playback again
    scheduler.fire(1)
    expect(provider.stop).toHaveBeenCalledTimes(1)
  })

  it('stopCurrentClip is a no-op when no clip is active', async () => {
    const provider = fakeMusicProvider()
    const emitted: GameEventInput[] = []
    const orchestrator = new GameSessionOrchestrator({
      provider,
      emit: (input) => emitted.push(input),
    })

    await orchestrator.stopCurrentClip()

    expect(provider.stop).toHaveBeenCalledTimes(1)
    expect(emitted).toEqual([])
  })

  it('replayClip plays the same offset again and emits ClipReplayed', async () => {
    const provider = fakeMusicProvider()
    const emitted: GameEventInput[] = []
    const scheduler = fakeScheduler()
    const orchestrator = new GameSessionOrchestrator({
      provider,
      emit: (input) => emitted.push(input),
      ...scheduler,
    })

    await orchestrator.replayClip(3, track('a'), 12_000, 8_000)

    expect(provider.playClip).toHaveBeenCalledWith({
      track: track('a'),
      startMs: 12_000,
      durationMs: 8_000,
    })
    expect(emitted).toEqual([
      {
        type: 'ClipReplayed',
        payload: { round: 3, startMs: 12_000, durationMs: 8_000, mode: 'same' },
      },
    ])
    scheduler.fire(1)
    expect(emitted).toContainEqual({ type: 'SongPlaybackStopped', payload: { round: 3 } })
  })

  it('playOtherSegment picks a new offset away from the previous one', async () => {
    const provider = fakeMusicProvider()
    const emitted: GameEventInput[] = []
    const orchestrator = new GameSessionOrchestrator({
      provider,
      emit: (input) => emitted.push(input),
      rng: () => 0,
      ...fakeScheduler(),
    })

    // previous offset 0 -> window [0, 8s) is skipped, rng 0 lands right after it
    await orchestrator.playOtherSegment(1, track('a', 180_000), 0, 8_000)

    expect(provider.playClip).toHaveBeenCalledWith(expect.objectContaining({ startMs: 8_000 }))
    expect(emitted).toEqual([
      {
        type: 'ClipReplayed',
        payload: { round: 1, startMs: 8_000, durationMs: 8_000, mode: 'new-segment' },
      },
    ])
  })

  it('does not emit a second stop when stopCurrentClip follows an auto-stop', async () => {
    const provider = fakeMusicProvider()
    const emitted: GameEventInput[] = []
    const scheduler = fakeScheduler()
    const orchestrator = new GameSessionOrchestrator({
      provider,
      emit: (input) => emitted.push(input),
      rng: () => 0,
      ...scheduler,
    })
    orchestrator.setTrackPool([track('a')])
    await orchestrator.playNextRound(1, 8_000)
    scheduler.fire(1)

    await orchestrator.stopCurrentClip()

    expect(emitted.filter((e) => e.type === 'SongPlaybackStopped')).toHaveLength(1)
  })

  describe('hidden playlists', () => {
    function hiddenProvider(picks: TrackSummary[]) {
      const provider = fakeMusicProvider()
      const queue = [...picks]
      provider.playRandomFromPlaylist = vi.fn(async ({ chooseStartMs }) => {
        const picked = queue.shift()!
        return { track: picked, startMs: chooseStartMs(picked) }
      })
      return provider
    }

    it('lets the provider pick the song and records it with its full length', async () => {
      const provider = hiddenProvider([track('x', 240_000)])
      const emitted: GameEventInput[] = []
      const orchestrator = new GameSessionOrchestrator({
        provider,
        emit: (input) => emitted.push(input),
        rng: () => 0,
        ...fakeScheduler(),
      })
      orchestrator.setHiddenPlaylist('p1')

      await orchestrator.playNextRound(1, 8_000, 'beginning')

      expect(provider.playRandomFromPlaylist).toHaveBeenCalledWith(
        expect.objectContaining({ playlistId: 'p1', excludeTrackIds: [] }),
      )
      expect(provider.playClip).not.toHaveBeenCalled()
      expect(emitted).toEqual([
        {
          type: 'SongPlayed',
          payload: {
            round: 1,
            trackId: 'x',
            title: 'Title x',
            artist: 'Artist x',
            startMs: 0,
            durationMs: 8_000,
            trackDurationMs: 240_000,
          },
        },
      ])
    })

    it('tells the provider which songs were already used, including restored ones', async () => {
      const provider = hiddenProvider([track('b'), track('c')])
      const orchestrator = new GameSessionOrchestrator({
        provider,
        emit: vi.fn(),
        ...fakeScheduler(),
      })
      orchestrator.setHiddenPlaylist('p1', ['a'])

      await orchestrator.playNextRound(2, 8_000)
      await orchestrator.playNextRound(3, 8_000)

      const calls = vi.mocked(provider.playRandomFromPlaylist!).mock.calls
      expect(calls[0][0].excludeTrackIds).toEqual(['a'])
      expect(calls[1][0].excludeTrackIds).toEqual(['a', 'b'])
      expect(orchestrator.hasTracksRemaining()).toBe(true)
    })

    it('picks the clip start from the song length the provider reports', async () => {
      const provider = hiddenProvider([track('x', 200_000)])
      const orchestrator = new GameSessionOrchestrator({
        provider,
        emit: vi.fn(),
        rng: () => 0.5,
        clipBufferMs: 5_000,
        ...fakeScheduler(),
      })
      orchestrator.setHiddenPlaylist('p1')

      await orchestrator.playNextRound(1, 8_000)

      const [{ chooseStartMs }] = vi.mocked(provider.playRandomFromPlaylist!).mock.calls[0]
      expect(chooseStartMs(track('x', 200_000))).toBe(Math.floor(0.5 * (200_000 - 8_000 - 5_000)))
    })

    it('emits nothing when the provider cannot find a song', async () => {
      const provider = fakeMusicProvider()
      provider.playRandomFromPlaylist = vi.fn().mockRejectedValue(new Error('used up'))
      const emit = vi.fn()
      const orchestrator = new GameSessionOrchestrator({ provider, emit, ...fakeScheduler() })
      orchestrator.setHiddenPlaylist('p1')

      await expect(orchestrator.playNextRound(1, 8_000)).rejects.toThrow('used up')
      expect(emit).not.toHaveBeenCalled()
    })

    it('refuses a provider that cannot play hidden playlists', () => {
      const orchestrator = new GameSessionOrchestrator({
        provider: fakeMusicProvider(),
        emit: vi.fn(),
      })
      expect(() => orchestrator.setHiddenPlaylist('p1')).toThrow()
    })
  })
})
