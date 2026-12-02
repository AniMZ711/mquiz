import type { PersistedSettings } from './types'

const STORAGE_KEY = 'mquiz.settings.v1'
const SCHEMA_VERSION = 1

export interface SettingsRepository {
  load(): PersistedSettings | null
  save(settings: Omit<PersistedSettings, 'schemaVersion'>): void
  clear(): void
}

/** `storage` is injectable so tests can pass a fake instead of touching window.localStorage. */
export class LocalStorageSettingsRepository implements SettingsRepository {
  private readonly storage: Storage

  constructor(storage: Storage) {
    this.storage = storage
  }

  load(): PersistedSettings | null {
    try {
      const raw = this.storage.getItem(STORAGE_KEY)
      if (!raw) return null
      const parsed = JSON.parse(raw) as PersistedSettings
      if (parsed.schemaVersion !== SCHEMA_VERSION) return null
      return parsed
    } catch {
      return null
    }
  }

  save(settings: Omit<PersistedSettings, 'schemaVersion'>): void {
    const toStore: PersistedSettings = { ...settings, schemaVersion: SCHEMA_VERSION }
    this.storage.setItem(STORAGE_KEY, JSON.stringify(toStore))
  }

  clear(): void {
    this.storage.removeItem(STORAGE_KEY)
  }
}
