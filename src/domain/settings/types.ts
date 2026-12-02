import type { Difficulty } from './difficulty'
import type { RevealTiming } from './revealTiming'

export interface PersistedSettings {
  schemaVersion: 1
  lastPlaylistId?: string
  lastPlaylistName?: string
  lastDifficulty?: Difficulty
  lastTotalRounds?: number
  lastRevealTiming?: RevealTiming
  providerId?: string
}
