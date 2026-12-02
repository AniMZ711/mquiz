import type { Difficulty } from './difficulty'
import type { RevealTiming } from './revealTiming'
import type { ClipStart } from './clipStart'

export interface PersistedSettings {
  schemaVersion: 1
  lastPlaylistId?: string
  lastPlaylistName?: string
  lastDifficulty?: Difficulty
  lastTotalRounds?: number
  lastRevealTiming?: RevealTiming
  lastClipStart?: ClipStart
  providerId?: string
}
