import { reactive } from 'vue'
import { defineStore } from 'pinia'
import { LocalStorageSettingsRepository } from '@/domain/settings/settings-repository'
import type { Difficulty } from '@/domain/settings/difficulty'
import type { RevealTiming } from '@/domain/settings/revealTiming'
import { DEFAULT_CLIP_START, isClipStart, type ClipStart } from '@/domain/settings/clipStart'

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
    clipStart: (loaded?.lastClipStart && isClipStart(loaded.lastClipStart)
      ? loaded.lastClipStart
      : DEFAULT_CLIP_START) as ClipStart,
    providerId: (loaded?.providerId ?? 'demo') as ProviderId,
  })

  function persist(): void {
    repository.save({
      lastPlaylistId: form.playlistId,
      lastPlaylistName: form.playlistName,
      lastDifficulty: form.difficulty,
      lastTotalRounds: form.totalRounds,
      lastRevealTiming: form.revealTiming,
      lastClipStart: form.clipStart,
      providerId: form.providerId,
    })
  }

  return { form, persist }
})
