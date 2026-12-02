import { reactive } from 'vue'
import { defineStore } from 'pinia'
import { LocalStorageSettingsRepository } from '@/domain/settings/settings-repository'
import type { Difficulty } from '@/domain/settings/difficulty'
import type { RevealTiming } from '@/domain/settings/revealTiming'

export type ProviderId = 'demo' | 'spotify'

export const useSettingsStore = defineStore('settings', () => {
  const repository = new LocalStorageSettingsRepository(window.localStorage)
  const loaded = repository.load()

  const form = reactive({
    playlistId: loaded?.lastPlaylistId ?? '',
    playlistName: loaded?.lastPlaylistName ?? '',
    difficulty: (loaded?.lastDifficulty ?? 'medium') as Difficulty,
    totalRounds: loaded?.lastTotalRounds ?? 20,
    revealTiming: (loaded?.lastRevealTiming ?? 'anytime') as RevealTiming,
    providerId: (loaded?.providerId ?? 'demo') as ProviderId,
  })

  function persist(): void {
    repository.save({
      lastPlaylistId: form.playlistId,
      lastPlaylistName: form.playlistName,
      lastDifficulty: form.difficulty,
      lastTotalRounds: form.totalRounds,
      lastRevealTiming: form.revealTiming,
      providerId: form.providerId,
    })
  }

  return { form, persist }
})
