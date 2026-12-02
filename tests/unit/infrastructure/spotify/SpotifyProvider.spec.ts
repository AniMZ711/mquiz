import { describe, expect, it, vi } from 'vitest'
import { SpotifyProvider } from '@/infrastructure/spotify/SpotifyProvider'
import type { SpotifyAuthClient } from '@/infrastructure/spotify/SpotifyAuthClient'
import type { SpotifyApiClient } from '@/infrastructure/spotify/SpotifyApiClient'
import type { SpotifyWebPlaybackClient } from '@/infrastructure/spotify/SpotifyWebPlaybackClient'
import type { TrackSummary } from '@/domain/music-provider/MusicProvider'

function track(id: string, durationMs = 200_000): TrackSummary {
  return { id, title: `Song ${id}`, artist: `Artist ${id}`, durationMs }
}

/**
 * A fake device that "plays" a fixed shuffle order: playContext loads the first song,
 * every nextTrack moves one song further.
 */
function fakePlayback(order: TrackSummary[]) {
  let index = -1
  const playback = {
    setVolume: vi.fn().mockResolvedValue(undefined),
    playContext: vi.fn(async () => {
      index = 0
    }),
    setShuffle: vi.fn().mockResolvedValue(undefined),
    nextTrack: vi.fn(async () => {
      index += 1
    }),
    currentTrack: vi.fn(async () => (index >= 0 && index < order.length ? order[index] : null)),
    waitForTrackChange: vi.fn(async (previousId: string | null) => {
      const current = index >= 0 && index < order.length ? order[index] : null
      if (!current || current.id === previousId) throw new Error('no new song')
      return current
    }),
    seek: vi.fn().mockResolvedValue(undefined),
    resume: vi.fn().mockResolvedValue(undefined),
    pause: vi.fn().mockResolvedValue(undefined),
    playAt: vi.fn().mockResolvedValue(undefined),
    disconnect: vi.fn(),
  }
  return playback
}

function provider(playback: ReturnType<typeof fakePlayback>) {
  return new SpotifyProvider(
    {} as SpotifyAuthClient,
    {} as SpotifyApiClient,
    playback as unknown as SpotifyWebPlaybackClient,
  )
}

describe('SpotifyProvider.playRandomFromPlaylist', () => {
  it('starts the playlist muted on shuffle, skips to the next song and plays the clip there', async () => {
    const playback = fakePlayback([track('first'), track('picked', 240_000)])
    const chooseStartMs = vi.fn().mockReturnValue(61_000)

    const result = await provider(playback).playRandomFromPlaylist({
      playlistId: 'p1',
      excludeTrackIds: [],
      chooseStartMs,
    })

    expect(playback.playContext).toHaveBeenCalledWith('spotify:playlist:p1')
    expect(playback.setShuffle).toHaveBeenCalledWith(true)
    expect(chooseStartMs).toHaveBeenCalledWith(track('picked', 240_000))
    expect(playback.seek).toHaveBeenCalledWith(61_000)
    expect(playback.resume).toHaveBeenCalled()
    expect(result).toEqual({ track: track('picked', 240_000), startMs: 61_000 })
    // muted while skipping, loud again afterwards
    expect(playback.setVolume.mock.calls).toEqual([[0], [0.8]])
  })

  it('skips songs that were already used this session', async () => {
    const playback = fakePlayback([track('first'), track('used'), track('fresh')])

    const result = await provider(playback).playRandomFromPlaylist({
      playlistId: 'p1',
      excludeTrackIds: ['used'],
      chooseStartMs: () => 0,
    })

    expect(result.track.id).toBe('fresh')
    expect(playback.nextTrack).toHaveBeenCalledTimes(2)
  })

  it('keeps the shuffled playlist loaded between rounds instead of restarting it', async () => {
    const playback = fakePlayback([track('first'), track('a'), track('b')])
    const spotify = provider(playback)
    const request = { playlistId: 'p1', excludeTrackIds: [], chooseStartMs: () => 0 }

    await spotify.playRandomFromPlaylist(request)
    const second = await spotify.playRandomFromPlaylist({ ...request, excludeTrackIds: ['a'] })

    expect(second.track.id).toBe('b')
    expect(playback.playContext).toHaveBeenCalledTimes(1)
  })

  it('replays the current playlist song by seeking, so the playlist stays loaded', async () => {
    const playback = fakePlayback([track('first'), track('a')])
    const spotify = provider(playback)
    const { track: played } = await spotify.playRandomFromPlaylist({
      playlistId: 'p1',
      excludeTrackIds: [],
      chooseStartMs: () => 0,
    })

    await spotify.playClip({ track: played, startMs: 30_000, durationMs: 8_000 })

    expect(playback.playAt).not.toHaveBeenCalled()
    expect(playback.seek).toHaveBeenLastCalledWith(30_000)
  })

  it('restarts the playlist after another song was played on its own', async () => {
    const playback = fakePlayback([track('first'), track('a'), track('b')])
    const spotify = provider(playback)
    const request = { playlistId: 'p1', excludeTrackIds: [], chooseStartMs: () => 0 }
    await spotify.playRandomFromPlaylist(request)

    await spotify.playClip({ track: track('elsewhere'), startMs: 0, durationMs: 8_000 })
    await spotify.playRandomFromPlaylist(request)

    expect(playback.playAt).toHaveBeenCalledWith('spotify:track:elsewhere', 0)
    expect(playback.playContext).toHaveBeenCalledTimes(2)
  })

  it('fails with PLAYLIST_EXHAUSTED, pauses and restores the volume when every song was used', async () => {
    const playback = fakePlayback([track('first'), track('used')])
    // the device keeps reporting the same used song after the playlist ran out
    playback.waitForTrackChange.mockImplementation(async () => track('used'))

    await expect(
      provider(playback).playRandomFromPlaylist({
        playlistId: 'p1',
        excludeTrackIds: ['used'],
        chooseStartMs: () => 0,
      }),
    ).rejects.toMatchObject({ code: 'PLAYLIST_EXHAUSTED' })

    expect(playback.pause).toHaveBeenCalled()
    expect(playback.setVolume).toHaveBeenLastCalledWith(0.8)
  })
})
