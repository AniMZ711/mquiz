import { ref, watch, type Ref } from 'vue'

export interface LocalStorageRefOptions<T> {
  storage?: Storage
  serialize?: (value: T) => string
  deserialize?: (raw: string) => T
}

/**
 * A ref that mirrors itself into localStorage (or an injected Storage for tests).
 * Read/parse failures (corrupted JSON, private-mode quota errors, …) fall back
 * to `defaultValue` instead of throwing — persistence is a convenience, not a
 * requirement for the app to run.
 */
export function useLocalStorageRef<T>(
  key: string,
  defaultValue: T,
  options: LocalStorageRefOptions<T> = {},
): Ref<T> {
  const storage = options.storage ?? window.localStorage
  const serialize = options.serialize ?? ((value: T) => JSON.stringify(value))
  const deserialize = options.deserialize ?? ((raw: string) => JSON.parse(raw) as T)

  let initial = defaultValue
  try {
    const raw = storage.getItem(key)
    if (raw !== null) initial = deserialize(raw)
  } catch {
    initial = defaultValue
  }

  const state = ref(initial) as Ref<T>

  watch(
    state,
    (value) => {
      try {
        storage.setItem(key, serialize(value))
      } catch {
        // storage full/unavailable: keep working in-memory for this session
      }
    },
    { deep: true },
  )

  return state
}
