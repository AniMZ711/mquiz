import { describe, expect, it, vi } from 'vitest'
import { LocalStorageSettingsRepository } from '@/domain/settings/settings-repository'

function fakeStorage(): Storage {
  const data = new Map<string, string>()
  return {
    getItem: vi.fn((key: string) => data.get(key) ?? null),
    setItem: vi.fn((key: string, value: string) => data.set(key, value)),
    removeItem: vi.fn((key: string) => data.delete(key)),
    clear: vi.fn(() => data.clear()),
    key: vi.fn(() => null),
    get length() {
      return data.size
    },
  }
}

describe('LocalStorageSettingsRepository', () => {
  it('returns null when nothing was saved yet', () => {
    const repo = new LocalStorageSettingsRepository(fakeStorage())
    expect(repo.load()).toBeNull()
  })

  it('round-trips saved settings', () => {
    const storage = fakeStorage()
    const repo = new LocalStorageSettingsRepository(storage)
    repo.save({ lastPlaylistId: 'abc', lastDifficulty: 'medium', lastTotalRounds: 20 })

    expect(repo.load()).toEqual({
      schemaVersion: 1,
      lastPlaylistId: 'abc',
      lastDifficulty: 'medium',
      lastTotalRounds: 20,
    })
  })

  it('ignores data stored under a future schema version', () => {
    const storage = fakeStorage()
    storage.setItem(
      'mquiz.settings.v1',
      JSON.stringify({ schemaVersion: 2, lastPlaylistId: 'abc' }),
    )
    const repo = new LocalStorageSettingsRepository(storage)

    expect(repo.load()).toBeNull()
  })

  it('ignores corrupted JSON instead of throwing', () => {
    const storage = fakeStorage()
    storage.setItem('mquiz.settings.v1', 'not json')
    const repo = new LocalStorageSettingsRepository(storage)

    expect(repo.load()).toBeNull()
  })

  it('clear() removes any saved settings', () => {
    const storage = fakeStorage()
    const repo = new LocalStorageSettingsRepository(storage)
    repo.save({ lastPlaylistId: 'abc' })
    repo.clear()

    expect(repo.load()).toBeNull()
  })
})
